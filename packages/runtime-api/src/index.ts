export interface RuntimeModelSpec { id: string; modelName: string; baseUrl: string; apiKey?: string }
export interface RuntimeSkillSpec { id: string; versionId: string; name: string; description: string; skillMd: string; sourceDir?: string }
export type RuntimeContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };
export interface RuntimeMessage {
  role: "user" | "assistant" | "system" | "tool";
  text: string;
  parts?: RuntimeContentPart[];
}
export interface RuntimeSessionInput {
  conversationId: string;
  agentVersion: { id: string; systemPrompt: string };
  model: RuntimeModelSpec;
  skills: RuntimeSkillSpec[];
  history: RuntimeMessage[];
  /** Absolute paths already materialized under the conversation workspace. */
  workspaceFiles?: Array<{ filename: string; relativePath: string }>;
}
export interface RuntimeRunInput {
  runId: string;
  message: string;
  parts?: RuntimeContentPart[];
}
export interface RuntimeSession { runtime: string; runtimeSessionId: string; state: unknown }
export type RuntimeEvent =
  | { type: "run.started"; runId: string }
  | { type: "assistant.delta"; runId: string; delta: string }
  | { type: "assistant.completed"; runId: string; text: string }
  | { type: "tool.started"; runId: string; toolCallId: string; toolName: string; args?: unknown }
  | { type: "tool.completed"; runId: string; toolCallId: string; toolName: string; isError: boolean; resultPreview?: string }
  | { type: "artifacts.ready"; runId: string; artifacts: Array<{ path: string; filename: string; size: number; url: string }> }
  | { type: "skill.used"; runId: string; skillId: string; skillVersionId: string }
  | { type: "runtime.error"; runId: string; code: string; message: string }
  | { type: "run.completed"; runId: string };
export interface RuntimeAdapter {
  createSession(input: RuntimeSessionInput): Promise<RuntimeSession>;
  run(session: RuntimeSession, input: RuntimeRunInput): AsyncIterable<RuntimeEvent>;
  abort(session: RuntimeSession, runId: string): Promise<void>;
  dispose(session: RuntimeSession): Promise<void>;
}
