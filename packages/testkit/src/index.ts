export function unreachable(value: never): never { throw new Error(`Unexpected value: ${String(value)}`); }
import type { RuntimeAdapter, RuntimeEvent, RuntimeRunInput, RuntimeSession, RuntimeSessionInput } from "@enterprise-ai/runtime-api";
export class FakeRuntimeAdapter implements RuntimeAdapter {
  private readonly cancelled = new Set<string>();
  constructor(private readonly response = "这是 Fake Runtime 的流式回复。") {}
  async createSession(input: RuntimeSessionInput): Promise<RuntimeSession> { return { runtime: "fake", runtimeSessionId: crypto.randomUUID(), state: input }; }
  async *run(_session: RuntimeSession, input: RuntimeRunInput): AsyncIterable<RuntimeEvent> {
    yield { type: "run.started", runId: input.runId };
    for (const delta of this.response.match(/.{1,4}/gu) ?? []) { if (this.cancelled.has(input.runId)) return; yield { type: "assistant.delta", runId: input.runId, delta }; await new Promise((resolve) => setTimeout(resolve, 15)); }
    yield { type: "assistant.completed", runId: input.runId, text: this.response };
    yield { type: "run.completed", runId: input.runId };
  }
  async abort(_session: RuntimeSession, runId: string) { this.cancelled.add(runId); }
  async dispose() {}
}
