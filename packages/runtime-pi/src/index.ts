import {
  createAgentSession,
  DefaultResourceLoader,
  getAgentDir,
  ModelRuntime,
  SessionManager,
  type Skill,
} from "@earendil-works/pi-coding-agent";
import type {
  RuntimeAdapter,
  RuntimeEvent,
  RuntimeRunInput,
  RuntimeSession,
  RuntimeSessionInput,
} from "@enterprise-ai/runtime-api";
import { access, chmod, constants, cp, mkdir, writeFile } from "node:fs/promises";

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

export class PiRuntimeAdapter implements RuntimeAdapter {
  async createSession(input: RuntimeSessionInput): Promise<RuntimeSession> {
    const root = process.env.RUNTIME_DATA_DIR ?? "/tmp/enterprise-ai-runtime";
    const cwd = `${root}/${input.conversationId}`;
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
    const loader = new DefaultResourceLoader({
      cwd,
      agentDir: getAgentDir(),
      systemPromptOverride: () => input.agentVersion.systemPrompt,
      skillsOverride: (current) => ({
        skills: [...current.skills, ...skills],
        diagnostics: current.diagnostics,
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
          input: ["text"],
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
    const { session } = await createAgentSession({
      cwd,
      modelRuntime,
      model,
      sessionManager: SessionManager.inMemory(cwd),
      resourceLoader: loader,
      // Skills are loaded into Pi's prompt by the resource loader. Keeping the
      // base session tool-free also supports small local models that reject an
      // OpenAI request containing tool definitions.
      tools: [],
    });
    return {
      runtime: "pi",
      runtimeSessionId: crypto.randomUUID(),
      state: { session, input },
    };
  }
  async *run(
    s: RuntimeSession,
    input: RuntimeRunInput,
  ): AsyncIterable<RuntimeEvent> {
    const state = s.state as {
      session: {
        subscribe: (cb: (e: any) => void) => () => void;
        prompt: (v: string) => Promise<void>;
      };
      input: RuntimeSessionInput;
    };
    const session = state.session;
    const queue: RuntimeEvent[] = [];
    let wake: (() => void) | undefined;
    let done = false;
    const unsubscribe = session.subscribe((e) => {
      if (
        e.type === "message_update" &&
        e.assistantMessageEvent?.type === "text_delta"
      ) {
        queue.push({
          type: "assistant.delta",
          runId: input.runId,
          delta: e.assistantMessageEvent.delta,
        });
        wake?.();
      }
      if (e.type === "agent_end") {
        done = true;
        wake?.();
      }
    });
    yield { type: "run.started", runId: input.runId };
    const transcript = state.input.history
      .map((m) => `${m.role}: ${m.text}`)
      .join("\n");
    void session.prompt(
      `${transcript ? `Conversation history:\n${transcript}\n\n` : ""}${input.message}`,
    );
    let text = "";
    while (!done || queue.length) {
      if (!queue.length)
        await new Promise<void>((r) => {
          wake = r;
        });
      while (queue.length) {
        const e = queue.shift()!;
        if (e.type === "assistant.delta") text += e.delta;
        yield e;
      }
    }
    unsubscribe();
    yield { type: "assistant.completed", runId: input.runId, text };
    yield { type: "run.completed", runId: input.runId };
  }
  async abort(s: RuntimeSession) {
    await ((s.state as any).session as { abort: () => Promise<void> }).abort();
  }
  async dispose(s: RuntimeSession) {
    ((s.state as any).session as { dispose: () => void }).dispose();
  }
}
