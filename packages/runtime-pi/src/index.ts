import {
  createAgentSession,
  DefaultResourceLoader,
  ModelRuntime,
  SessionManager,
  SettingsManager,
  type Skill,
} from "@earendil-works/pi-coding-agent";
import type {
  RuntimeAdapter,
  RuntimeContentPart,
  RuntimeEvent,
  RuntimeRunInput,
  RuntimeSession,
  RuntimeSessionInput,
} from "@enterprise-ai/runtime-api";
import { access, chmod, constants, cp, mkdir, writeFile } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";

const DEFAULT_TOOLS = [
  "read",
  "bash",
  "edit",
  "write",
  "grep",
  "find",
  "ls",
] as const;

function runtimeRoot() {
  return resolve(process.env.RUNTIME_DATA_DIR ?? "/tmp/enterprise-ai-runtime");
}

function conversationCwd(conversationId: string) {
  const root = runtimeRoot();
  const cwd = resolve(root, conversationId);
  const rel = relative(root, cwd);
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) {
    throw new Error("Invalid conversation workspace");
  }
  return cwd;
}

async function writeReadonlyFile(filePath: string, content: string) {
  try {
    await access(filePath, constants.F_OK);
    await chmod(filePath, 0o644);
  } catch {
    // file does not exist yet
  }
  await writeFile(filePath, content, { mode: 0o644 });
  await chmod(filePath, 0o444);
}

function toPiImages(parts: RuntimeContentPart[] = []) {
  return parts.flatMap((part) => {
    if (part.type !== "image_url") return [];
    const match = /^data:([^;,]+);base64,(.+)$/s.exec(part.image_url.url);
    if (!match) return [];
    return [
      {
        type: "image" as const,
        mimeType: match[1]!,
        data: match[2]!,
      },
    ];
  });
}

function previewResult(result: unknown) {
  try {
    const text =
      typeof result === "string"
        ? result
        : JSON.stringify(result, null, 0);
    return text.slice(0, 500);
  } catch {
    return undefined;
  }
}

function toolAllowlist() {
  const raw = process.env.PI_TOOLS?.trim();
  if (!raw) return [...DEFAULT_TOOLS];
  if (raw === "none") return [];
  return raw
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
}

export class PiRuntimeAdapter implements RuntimeAdapter {
  async createSession(input: RuntimeSessionInput): Promise<RuntimeSession> {
    const cwd = conversationCwd(input.conversationId);
    await mkdir(cwd, { recursive: true, mode: 0o700 });
    await mkdir(resolve(cwd, "uploads"), { recursive: true });
    await mkdir(resolve(cwd, "workspace"), { recursive: true });

    const skills: Skill[] = [];
    for (const s of input.skills) {
      const baseDir = `${cwd}/skills/${s.name}`;
      await mkdir(baseDir, { recursive: true });
      if (s.sourceDir) await cp(s.sourceDir, baseDir, { recursive: true, force: true });
      const filePath = `${baseDir}/SKILL.md`;
      await writeReadonlyFile(filePath, s.skillMd);
      skills.push({
        name: s.name,
        description: s.description,
        filePath,
        baseDir,
        sourceInfo: {} as Skill["sourceInfo"],
        disableModelInvocation: false,
      });
    }

    const fileHint = (input.workspaceFiles ?? [])
      .map((file) => `- ${file.relativePath} (${file.filename})`)
      .join("\n");

    const systemPrompt = [
      input.agentVersion.systemPrompt,
      "",
      "You are running inside an enterprise Pi agent workspace.",
      `Workspace root: ${cwd}`,
      "Use tools when helpful: read/grep/find/ls to inspect files, bash for shell commands, edit/write to modify files under this workspace.",
      "Prefer staying inside this conversation workspace. User uploads are under uploads/.",
      "When you create downloadable deliverables (xlsx/csv/pdf/etc), write them under workspace/ or the workspace root with clear filenames.",
      "Do not claim the user already has a download link; the product UI will attach download buttons for new files automatically.",
      fileHint ? `Available files:\n${fileHint}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const settingsManager = SettingsManager.inMemory({
      defaultProjectTrust: "never",
      enableInstallTelemetry: false,
    });

    const loader = new DefaultResourceLoader({
      cwd,
      agentDir: resolve(runtimeRoot(), ".pi-agent"),
      settingsManager,
      noExtensions: true,
      noContextFiles: true,
      noPromptTemplates: true,
      noThemes: true,
      noSkills: true,
      systemPromptOverride: () => systemPrompt,
      skillsOverride: () => ({
        skills,
        diagnostics: [],
      }),
    });
    await loader.reload();

    const modelRuntime = await ModelRuntime.create({
      modelsPath: null,
      refreshOnCreate: false,
    });
    modelRuntime.registerProvider("enterprise-local", {
      name: "Enterprise Local",
      baseUrl: input.model.baseUrl,
      apiKey: input.model.apiKey ?? "local",
      api: "openai-completions",
      models: [
        {
          id: input.model.modelName,
          name: input.model.modelName,
          api: "openai-completions",
          reasoning: false,
          input: ["text", "image"],
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
          contextWindow: 128000,
          maxTokens: 8192,
        },
      ],
    });
    await modelRuntime.setRuntimeApiKey(
      "enterprise-local",
      input.model.apiKey ?? "local",
    );
    const model = modelRuntime.getModel(
      "enterprise-local",
      input.model.modelName,
    );
    if (!model) throw new Error("Configured local model was not registered");

    const tools = toolAllowlist();
    const { session } = await createAgentSession({
      cwd,
      modelRuntime,
      model,
      settingsManager,
      sessionManager: SessionManager.inMemory(cwd),
      resourceLoader: loader,
      tools,
    });

    return {
      runtime: "pi",
      runtimeSessionId: crypto.randomUUID(),
      state: { session, input, cwd, tools },
    };
  }

  async *run(
    s: RuntimeSession,
    input: RuntimeRunInput,
  ): AsyncIterable<RuntimeEvent> {
    const state = s.state as {
      session: {
        subscribe: (
          cb: (e: any) => void | Promise<void>,
        ) => () => void;
        prompt: (
          text: string,
          options?: { images?: Array<{ type: "image"; mimeType: string; data: string }> },
        ) => Promise<void>;
        abort: () => void;
      };
      input: RuntimeSessionInput;
      cwd: string;
    };
    const session = state.session;
    const queue: RuntimeEvent[] = [];
    let wake: (() => void) | undefined;
    let done = false;
    let runError: Error | undefined;

    const push = (event: RuntimeEvent) => {
      queue.push(event);
      wake?.();
    };

    const unsubscribe = session.subscribe((e) => {
      if (
        e.type === "message_update" &&
        e.assistantMessageEvent?.type === "text_delta"
      ) {
        push({
          type: "assistant.delta",
          runId: input.runId,
          delta: e.assistantMessageEvent.delta,
        });
      }
      if (e.type === "tool_execution_start") {
        push({
          type: "tool.started",
          runId: input.runId,
          toolCallId: e.toolCallId,
          toolName: e.toolName,
          args: e.args,
        });
      }
      if (e.type === "tool_execution_end") {
        const preview = previewResult(e.result);
        if (preview) {
          push({
            type: "tool.completed",
            runId: input.runId,
            toolCallId: e.toolCallId,
            toolName: e.toolName,
            isError: !!e.isError,
            resultPreview: preview,
          });
        } else {
          push({
            type: "tool.completed",
            runId: input.runId,
            toolCallId: e.toolCallId,
            toolName: e.toolName,
            isError: !!e.isError,
          });
        }
      }
      if (e.type === "agent_end") {
        done = true;
        wake?.();
      }
    });

    yield { type: "run.started", runId: input.runId };

    const historyBits = state.input.history
      .map((m) => `${m.role}: ${m.text}`)
      .join("\n");
    const promptText = `${
      historyBits ? `Conversation history:\n${historyBits}\n\n` : ""
    }${input.message}`;
    const images = toPiImages(input.parts);

    void session
      .prompt(promptText, images.length ? { images } : undefined)
      .catch((error) => {
        runError =
          error instanceof Error ? error : new Error("Pi agent prompt failed");
        done = true;
        wake?.();
      });

    let text = "";
    while (!done || queue.length) {
      if (!queue.length)
        await new Promise<void>((r) => {
          wake = r;
        });
      while (queue.length) {
        const event = queue.shift()!;
        if (event.type === "assistant.delta") text += event.delta;
        yield event;
      }
    }
    unsubscribe();
    if (runError) {
      yield {
        type: "runtime.error",
        runId: input.runId,
        code: "RUNTIME_ERROR",
        message: runError.message,
      };
      return;
    }
    yield { type: "assistant.completed", runId: input.runId, text };
    yield { type: "run.completed", runId: input.runId };
  }

  async abort(s: RuntimeSession) {
    await ((s.state as any).session as { abort: () => Promise<void> | void }).abort();
  }

  async dispose(s: RuntimeSession) {
    ((s.state as any).session as { dispose: () => void }).dispose();
  }
}
