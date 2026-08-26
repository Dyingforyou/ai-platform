import { createReadStream } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import { basename, isAbsolute, relative, resolve, sep } from "node:path";

const SKIP_DIRS = new Set(["skills", ".pi-agent", "node_modules", ".git"]);

export function conversationWorkspaceRoot(conversationId: string) {
  const root = resolve(process.env.RUNTIME_DATA_DIR ?? "/tmp/enterprise-ai-runtime");
  const cwd = resolve(root, conversationId);
  const rel = relative(root, cwd);
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) {
    throw new Error("NOT_FOUND");
  }
  return cwd;
}

/** Resolve a relative path inside the conversation workspace safely. */
export function resolveWorkspacePath(conversationId: string, relativePath: string) {
  const cwd = conversationWorkspaceRoot(conversationId);
  const normalized = relativePath.replace(/^\/+/, "").replace(/\\/g, "/");
  if (!normalized || normalized.includes("\0")) throw new Error("NOT_FOUND");
  const absolute = resolve(cwd, normalized);
  const rel = relative(cwd, absolute);
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error("NOT_FOUND");
  return { cwd, absolute, relativePath: rel.split(sep).join("/") };
}

export type WorkspaceArtifact = {
  path: string;
  filename: string;
  size: number;
  mtimeMs: number;
  url: string;
};

async function walk(
  conversationId: string,
  dir: string,
  base: string,
  out: WorkspaceArtifact[],
) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const absolute = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      await walk(conversationId, absolute, base, out);
      continue;
    }
    if (!entry.isFile()) continue;
    const info = await stat(absolute);
    const rel = relative(base, absolute).split(sep).join("/");
    out.push({
      path: rel,
      filename: basename(absolute),
      size: info.size,
      mtimeMs: info.mtimeMs,
      url: `/api/v1/conversations/${conversationId}/workspace/${rel
        .split("/")
        .map(encodeURIComponent)
        .join("/")}`,
    });
  }
}

export async function listWorkspaceArtifacts(conversationId: string) {
  const cwd = conversationWorkspaceRoot(conversationId);
  const artifacts: WorkspaceArtifact[] = [];
  await walk(conversationId, cwd, cwd, artifacts);
  artifacts.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return artifacts;
}

/** Files created/updated during this run (mtime after startedAt). */
export async function listNewWorkspaceArtifacts(
  conversationId: string,
  sinceMs: number,
) {
  const all = await listWorkspaceArtifacts(conversationId);
  // Include files touched in this run; keep a small skew for FS timestamp precision.
  return all.filter((file) => file.mtimeMs >= sinceMs - 2000);
}

export function openWorkspaceFile(conversationId: string, relativePath: string) {
  const { absolute, relativePath: safe } = resolveWorkspacePath(
    conversationId,
    relativePath,
  );
  return {
    stream: createReadStream(absolute),
    filename: basename(absolute),
    relativePath: safe,
  };
}
