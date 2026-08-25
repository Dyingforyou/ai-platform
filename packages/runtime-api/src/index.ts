export interface RuntimeModelSpec { id: string; modelName: string; baseUrl: string; apiKey?: string }
export interface RuntimeSkillSpec { id: string; versionId: string; name: string; description: string; skillMd: string; sourceDir?: string }
export interface RuntimeMessage { role: "user" | "assistant" | "system" | "tool"; text: string }
export interface RuntimeSessionInput {
  conversationId: string;
  agentVersion: { id: string; systemPrompt: string };
  model: RuntimeModelSpec;
  skills: RuntimeSkillSpec[];
  history: RuntimeMessage[];
}
export interface RuntimeRunInput { runId: string; message: string }
export interface RuntimeSession { runtime: string; runtimeSessionId: string; state: unknown }
export type RuntimeEvent =
  | { type: "run.started"; runId: string }
  | { type: "assistant.delta"; runId: string; delta: string }
  | { type: "assistant.completed"; runId: string; text: string }
  | { type: "skill.used"; runId: string; skillId: string; skillVersionId: string }
  | { type: "runtime.error"; runId: string; code: string; message: string }
  | { type: "run.completed"; runId: string };
export interface RuntimeAdapter {
  createSession(input: RuntimeSessionInput): Promise<RuntimeSession>;
  run(session: RuntimeSession, input: RuntimeRunInput): AsyncIterable<RuntimeEvent>;
  abort(session: RuntimeSession, runId: string): Promise<void>;
  dispose(session: RuntimeSession): Promise<void>;
}
