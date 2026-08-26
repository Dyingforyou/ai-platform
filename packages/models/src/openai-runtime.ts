import type {
  RuntimeAdapter,
  RuntimeContentPart,
  RuntimeEvent,
  RuntimeMessage,
  RuntimeRunInput,
  RuntimeSession,
  RuntimeSessionInput,
} from "@enterprise-ai/runtime-api";

function toOpenAIContent(message: string, parts?: RuntimeContentPart[]) {
  if (!parts?.length) return message;
  const content: Array<Record<string, unknown>> = [];
  const text = [message, ...parts.filter((p) => p.type === "text").map((p) => p.text)]
    .filter(Boolean)
    .join("\n\n");
  if (text) content.push({ type: "text", text });
  for (const part of parts) {
    if (part.type === "image_url") content.push(part);
  }
  return content.length === 1 && content[0]?.type === "text" ? text : content;
}

function historyContent(m: RuntimeMessage) {
  if (m.parts?.length) return toOpenAIContent(m.text, m.parts);
  return m.text;
}

export class OpenAICompatibleRuntimeAdapter implements RuntimeAdapter {
  private controllers = new Map<string, AbortController>();
  async createSession(input: RuntimeSessionInput) {
    return {
      runtime: "openai-compatible",
      runtimeSessionId: crypto.randomUUID(),
      state: input,
    };
  }
  async *run(
    session: RuntimeSession,
    input: RuntimeRunInput,
  ): AsyncIterable<RuntimeEvent> {
    const state = session.state as RuntimeSessionInput;
    const controller = new AbortController();
    this.controllers.set(input.runId, controller);
    yield { type: "run.started", runId: input.runId };
    const skillText = state.skills
      .map((s) => `Skill ${s.name}: ${s.description}\n${s.skillMd}`)
      .join("\n\n");
    const response = await fetch(
      `${state.model.baseUrl.replace(/\/$/, "")}/chat/completions`,
      {
        method: "POST",
        signal: controller.signal,
        headers: {
          "content-type": "application/json",
          ...(state.model.apiKey
            ? { authorization: `Bearer ${state.model.apiKey}` }
            : {}),
        },
        body: JSON.stringify({
          model: state.model.modelName,
          stream: true,
          messages: [
            {
              role: "system",
              content: `${state.agentVersion.systemPrompt}\n\n${skillText}`,
            },
            ...state.history.map((m) => ({
              role: m.role === "tool" ? "user" : m.role,
              content: historyContent(m),
            })),
            {
              role: "user",
              content: toOpenAIContent(input.message, input.parts),
            },
          ],
        }),
      },
    );
    if (!response.ok || !response.body)
      throw new Error(`Model endpoint returned ${response.status}`);
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let pending = "";
    let text = "";
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      pending += decoder.decode(part.value, { stream: true });
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data: ") || line === "data: [DONE]") continue;
        const data = JSON.parse(line.slice(6));
        const delta = data.choices?.[0]?.delta?.content;
        if (typeof delta === "string") {
          text += delta;
          yield { type: "assistant.delta", runId: input.runId, delta };
        }
      }
    }
    yield { type: "assistant.completed", runId: input.runId, text };
    yield { type: "run.completed", runId: input.runId };
  }
  async abort(_s: RuntimeSession, id: string) {
    this.controllers.get(id)?.abort();
  }
  async dispose() {}
}
