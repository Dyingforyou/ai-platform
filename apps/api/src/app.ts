import cookie from "@fastify/cookie";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import Fastify, {
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
} from "fastify";
import matter from "gray-matter";
import JSZip from "jszip";
import { hash, verify } from "argon2";
import { z } from "zod";
import { FakeRuntimeAdapter } from "@enterprise-ai/testkit";
import type {
  RuntimeAdapter,
  RuntimeEvent,
  RuntimeMessage,
  RuntimeSession,
} from "@enterprise-ai/runtime-api";
import type { PlatformRepository } from "./repository.js";

type User = {
  id: string;
  username: string;
  display_name: string;
  role: string;
};
declare module "fastify" {
  interface FastifyRequest {
    currentUser: User | undefined;
  }
}
const errors: Record<string, number> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION_ERROR: 400,
  CONVERSATION_BUSY: 409,
  RUN_NOT_FOUND: 404,
  MODEL_UNAVAILABLE: 503,
  SKILL_INVALID: 400,
  INTERNAL_ERROR: 500,
};
class RunEvents {
  private streams = new Map<
    string,
    {
      events: RuntimeEvent[];
      listeners: Set<(e: RuntimeEvent) => void>;
      closers: Set<() => void>;
      done: boolean;
    }
  >();
  state(id: string) {
    let s = this.streams.get(id);
    if (!s) {
      s = { events: [], listeners: new Set(), closers: new Set(), done: false };
      this.streams.set(id, s);
    }
    return s;
  }
  emit(id: string, e: RuntimeEvent) {
    const s = this.state(id);
    s.events.push(e);
    if (e.type === "run.completed" || e.type === "runtime.error") s.done = true;
    for (const l of s.listeners) l(e);
    if (s.done) {
      for (const close of s.closers) close();
      s.listeners.clear();
      s.closers.clear();
    }
  }
}
const eventName = (e: RuntimeEvent) =>
  e.type === "runtime.error" ? "run.failed" : e.type;

function credentialBox(secret: string) {
  const key = createHash("sha256").update(secret).digest();
  return {
    encrypt(value: string) {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", key, iv);
      const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
      return `${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${encrypted.toString("base64url")}`;
    },
    decrypt(value?: unknown) {
      if (typeof value !== "string" || !value) return undefined;
      const [iv, tag, encrypted] = value.split(".");
      if (!iv || !tag || !encrypted) throw new Error("MODEL_CREDENTIAL_INVALID");
      const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
      decipher.setAuthTag(Buffer.from(tag, "base64url"));
      return Buffer.concat([decipher.update(Buffer.from(encrypted, "base64url")), decipher.final()]).toString("utf8");
    },
  };
}

function publicModel(model: Record<string, unknown> | undefined) {
  if (!model) return model;
  const hasApiKey = Boolean(model.api_key_encrypted || model.apiKeyEncrypted || model.api_key_ref);
  const safe = { ...model };
  delete safe.api_key_encrypted;
  delete safe.apiKeyEncrypted;
  delete safe.apiKey;
  return { ...safe, has_api_key: hasApiKey };
}

export interface AppOptions {
  repository?: PlatformRepository;
  runtime?: RuntimeAdapter;
  cookieSecret?: string;
}
export function buildApp(options: AppOptions = {}): FastifyInstance {
  const app = Fastify({ logger: true, bodyLimit: 2 * 1024 * 1024 });
  const repo = options.repository;
  const runtime = options.runtime ?? new FakeRuntimeAdapter();
  const credentials = credentialBox(process.env.MODEL_CREDENTIAL_KEY ?? options.cookieSecret ?? process.env.COOKIE_SECRET ?? "development-model-credential-key-change-me");
  const bus = new RunEvents();
  const active = new Map<string, { session: RuntimeSession; runId: string }>();
  app.register(cookie, {
    secret:
      options.cookieSecret ??
      process.env.COOKIE_SECRET ??
      "development-cookie-secret-change-me-32",
  });
  app.register(multipart, { limits: { fileSize: 1024 * 1024, files: 1 } });
  app.register(rateLimit, { global: false });
  app.setErrorHandler((error, request, reply) => {
    const caught = error instanceof Error ? error : new Error("Unknown error");
    const code =
      caught.message in errors
        ? caught.message
        : caught instanceof z.ZodError
          ? "VALIDATION_ERROR"
          : "INTERNAL_ERROR";
    request.log.error({ err: code, detail: caught.message }, "request failed");
    reply
      .status(errors[code] ?? 500)
      .send({
        error: {
          code,
          message:
            code === "INTERNAL_ERROR"
              ? "Internal server error"
              : caught.message,
          requestId: request.id,
        },
      });
  });
  app.get("/health", async () => ({ service: "api", status: "ok" as const }));
  app.get("/api/v1/health", async () => ({
    service: "api",
    status: "ok" as const,
  }));
  if (!repo) return app;
  const repository = repo;
  app.addHook("preHandler", async (req, reply) => {
    if (
      !req.url.startsWith("/api/v1") ||
      req.url.endsWith("/health") ||
      req.url.endsWith("/auth/login")
    )
      return;
    const uid = req.unsignCookie(req.cookies.eai_session ?? "").value;
    if (uid) req.currentUser = (await repo.userById(uid)) as User | undefined;
    if (!req.currentUser)
      return sendError(reply, req, "UNAUTHORIZED", "Authentication required");
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
      const csrf = req.headers["x-csrf-token"];
      if (!csrf || csrf !== req.cookies.eai_csrf)
        return sendError(reply, req, "FORBIDDEN", "CSRF token invalid");
    }
  });
  const admin = async (req: FastifyRequest, reply: FastifyReply) => {
    if (req.currentUser?.role !== "admin")
      return sendError(reply, req, "FORBIDDEN", "Admin role required");
  };
  app.post(
    "/api/v1/auth/login",
    { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } },
    async (req, reply) => {
      const body = z
        .object({ username: z.string().min(1), password: z.string().min(1) })
        .parse(req.body);
      const u = await repo.userByUsername(body.username);
      if (!u || !(await verify(String(u.password_hash), body.password)))
        return sendError(reply, req, "UNAUTHORIZED", "Invalid credentials");
      const csrf = randomBytes(24).toString("base64url");
      reply.setCookie("eai_session", String(u.id), {
        httpOnly: true,
        sameSite: "strict",
        path: "/",
        signed: true,
        secure: process.env.NODE_ENV === "production",
      });
      reply.setCookie("eai_csrf", csrf, {
        httpOnly: false,
        sameSite: "strict",
        path: "/",
        secure: process.env.NODE_ENV === "production",
      });
      return { user: publicUser(u), csrfToken: csrf };
    },
  );
  app.post("/api/v1/auth/logout", async (_req, reply) => {
    reply
      .clearCookie("eai_session", { path: "/" })
      .clearCookie("eai_csrf", { path: "/" });
    return { ok: true };
  });
  app.get("/api/v1/me", async (req) => publicUser(req.currentUser!));
  app.get("/api/v1/admin/users", { preHandler: admin }, async () => repo.listUsers());
  app.post("/api/v1/admin/users", { preHandler: admin }, async (req) => {
    const body = z.object({ username: z.string().min(2).max(80), displayName: z.string().min(1).max(160), role: z.enum(["admin", "user"]), password: z.string().min(8) }).parse(req.body);
    return repo.createUser({ ...body, passwordHash: await hash(body.password, { type: 2 }) });
  });
  app.patch("/api/v1/admin/users/:id", { preHandler: admin }, async (req) => {
    const body = z.object({ displayName: z.string().min(1).optional(), role: z.enum(["admin", "user"]).optional(), status: z.enum(["active", "disabled"]).optional(), password: z.string().min(8).optional() }).parse(req.body);
    return repo.updateUser((req.params as { id: string }).id, { ...body, passwordHash: body.password ? await hash(body.password, { type: 2 }) : undefined });
  });
  app.get("/api/v1/admin/users/:id/agents", { preHandler: admin }, async (req) => repo.userAgentAccess((req.params as { id: string }).id));
  app.put("/api/v1/admin/users/:id/agents", { preHandler: admin }, async (req) => {
    const { agentIds } = z.object({ agentIds: z.array(z.string().uuid()) }).parse(req.body);
    return repo.setUserAgentAccess((req.params as { id: string }).id, agentIds, req.currentUser!.id);
  });
  app.get("/api/v1/models", async () => repo.listModels());
  app.post("/api/v1/admin/models", { preHandler: admin }, async (req) => {
    const body = z
        .object({
          name: z.string().min(1),
          provider: z.enum(["local", "deepseek", "dashscope", "siliconflow", "custom"]).default("custom"),
          baseUrl: z.string().url(),
          modelName: z.string().min(1),
          apiKey: z.string().min(1).optional(),
          apiKeyRef: z.string().optional(),
          contextWindow: z.number().int().positive().optional(),
          enabled: z.boolean().default(true),
        })
        .parse(req.body);
    const { apiKey, ...configuration } = body;
    return publicModel(await repo.createModel({ ...configuration, apiKeyEncrypted: apiKey ? credentials.encrypt(apiKey) : undefined }));
  });
  app.patch("/api/v1/admin/models/:id", { preHandler: admin }, async (req) => {
    const body = z.record(z.string(), z.unknown()).parse(req.body);
    if (typeof body.apiKey === "string" && body.apiKey) body.apiKeyEncrypted = credentials.encrypt(body.apiKey);
    delete body.apiKey;
    return publicModel(await repo.updateModel(
      (req.params as { id: string }).id,
      body,
    ));
  });
  app.post(
    "/api/v1/admin/models/:id/test",
    { preHandler: admin },
    async (req) => {
      const m = await repo.model((req.params as { id: string }).id);
      if (!m) throw new Error("NOT_FOUND");
      const started = Date.now();
      const key = credentials.decrypt(m.api_key_encrypted) ?? (m.api_key_ref
        ? process.env[String(m.api_key_ref)]
        : undefined);
      const response = await fetch(
        `${String(m.base_url).replace(/\/$/, "")}/chat/completions`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            ...(key ? { authorization: `Bearer ${key}` } : {}),
          },
          body: JSON.stringify({
            model: m.model_name,
            messages: [{ role: "user", content: "Reply with OK" }],
            max_tokens: 8,
          }),
        },
      ).catch(() => undefined);
      if (!response?.ok) throw new Error("MODEL_UNAVAILABLE");
      return { ok: true, latencyMs: Date.now() - started };
    },
  );
  app.get("/api/v1/agents", async (req) => repo.listAgents(req.currentUser!.id, req.currentUser!.role === "admin"));
  app.get("/api/v1/admin/agents", { preHandler: admin }, async () => repo.listAgents(undefined, true));
  app.get("/api/v1/agents/:id", async (req) => {
    const id = (req.params as { id: string }).id;
    const allowed = await repo.listAgents(req.currentUser!.id, req.currentUser!.role === "admin");
    const agent = Array.from(allowed as unknown as Array<{ id: string }>).find((item) => item.id === id);
    if (!agent) throw new Error("NOT_FOUND");
    return agent;
  });
  app.post("/api/v1/admin/agents", { preHandler: admin }, async (req) =>
    repo.createAgent(
      z
        .object({ name: z.string().min(1), description: z.string() })
        .parse(req.body),
    ),
  );
  app.post(
    "/api/v1/admin/agents/:id/versions",
    { preHandler: admin },
    async (req) =>
      repo.createAgentVersion(
        (req.params as { id: string }).id,
        z
          .object({
            modelId: z.string().uuid(),
            systemPrompt: z.string().min(1),
            skillVersionIds: z.array(z.string().uuid()).default([]),
          })
          .parse(req.body),
      ),
  );
  app.post(
    "/api/v1/admin/agents/:id/versions/:versionId/publish",
    { preHandler: admin },
    async (req) => {
      const p = req.params as { id: string; versionId: string };
      return repo.publishAgentVersion(p.id, p.versionId);
    },
  );
  app.get("/api/v1/skills", async () => repo.listSkills());
  app.get("/api/v1/skills/:id", async (req) =>
    repo.skill((req.params as { id: string }).id),
  );
  app.post(
    "/api/v1/admin/skills/import",
    { preHandler: admin },
    async (req) => {
      const file = await req.file();
      if (!file) throw new Error("SKILL_INVALID");
      const buffer = await file.toBuffer();
      const zip = await JSZip.loadAsync(buffer);
      for (const path of Object.keys(zip.files))
        if (path.startsWith("/") || path.startsWith("\\") || path.split(/[\\/]/).includes(".."))
          throw new Error("SKILL_INVALID");
      const entry = Object.values(zip.files).find(
        (f) => !f.dir && f.name.endsWith("SKILL.md"),
      );
      if (!entry) throw new Error("SKILL_INVALID");
      const md = await entry.async("string");
      if (md.length > 512_000) throw new Error("SKILL_INVALID");
      const parsed = matter(md);
      const meta = z
        .object({
          name: z.string().regex(/^[a-z0-9][a-z0-9-]{1,79}$/),
          description: z.string().min(1),
        })
        .parse(parsed.data);
      const manifestEntry = Object.values(zip.files).find((f) =>
        f.name.endsWith("enterprise.yaml"),
      );
      const version = String(
        req.query && typeof req.query === "object" && "version" in req.query
          ? (req.query as { version: string }).version
          : "1.0.0",
      );
      const digest = createHash("sha256").update(buffer).digest("hex");
      const packagePath = resolve(process.env.SKILL_STORE_DIR ?? "/tmp/enterprise-ai-skills", digest);
      for (const item of Object.values(zip.files)) {
        if (item.dir) continue;
        const target = resolve(packagePath, item.name);
        if (!target.startsWith(`${packagePath}${sep}`)) throw new Error("SKILL_INVALID");
        await mkdir(dirname(target), { recursive: true });
        await writeFile(target, await item.async("nodebuffer"), { mode: 0o444 });
      }
      return repo.importSkill({
        key: meta.name,
        name: meta.name,
        description: meta.description,
        version,
        skillMd: md,
        manifest: { ...(manifestEntry ? { raw: await manifestEntry.async("string") } : {}), packagePath },
        digest,
        userId: req.currentUser!.id,
      });
    },
  );
  app.post(
    "/api/v1/admin/skills/:id/versions/:versionId/publish",
    { preHandler: admin },
    async (req) => {
      const p = req.params as { id: string; versionId: string };
      return repo.publishSkill(p.id, p.versionId);
    },
  );
  app.post("/api/v1/conversations", async (req) => {
    const body = z.union([
      z.object({ type: z.literal("general"), modelId: z.string().uuid(), skillVersionIds: z.array(z.string().uuid()).default([]) }),
      z.object({ type: z.literal("agent").optional(), agentId: z.string().uuid() }),
    ]).parse(req.body);
    const c = "agentId" in body
      ? await repo.createAgentConversation(req.currentUser!.id, body.agentId, req.currentUser!.role === "admin")
      : await repo.createGeneralConversation(req.currentUser!.id, body);
    if (!c) throw new Error("NOT_FOUND");
    return c;
  });
  app.get("/api/v1/conversations", async (req) =>
    repo.conversations(req.currentUser!.id),
  );
  app.get("/api/v1/conversations/:id", async (req) => {
    const c = await repo.conversation(
      (req.params as { id: string }).id,
      req.currentUser!.id,
    );
    if (!c) throw new Error("NOT_FOUND");
    return c;
  });
  app.delete("/api/v1/conversations/:id", async (req) => {
    if (
      !(await repo.deleteConversation(
        (req.params as { id: string }).id,
        req.currentUser!.id,
      ))
    )
      throw new Error("NOT_FOUND");
    return { ok: true };
  });
  app.get("/api/v1/conversations/:id/messages", async (req) => {
    const m = await repo.messages(
      (req.params as { id: string }).id,
      req.currentUser!.id,
    );
    if (!m) throw new Error("NOT_FOUND");
    return m;
  });
  app.post("/api/v1/conversations/:conversationId/runs", async (req, reply) => {
    const p = req.params as { conversationId: string };
    const { message } = z
      .object({ message: z.string().min(1).max(32000) })
      .parse(req.body);
    const run = await repo.startRun(
      p.conversationId,
      req.currentUser!.id,
      message,
    );
    void execute(run, req.currentUser!.id, message);
    return reply
      .status(202)
      .send({ runId: run.id, eventsUrl: `/api/v1/runs/${run.id}/events` });
  });
  async function execute(run: any, userId: string, message: string) {
    let session: RuntimeSession | undefined;
    try {
      await repository.setRun(run.id, "running");
      const c: any = await repository.conversation(run.conversation_id, userId);
      const history: any[] =
        (await repository.messages(run.conversation_id, userId)) ?? [];
      const skills: any[] = c.type === "general"
        ? await repository.skillsForConversation(c.id)
        : await repository.skillsForAgentVersion(c.agent_version_id);
      session = await runtime.createSession({
        conversationId: c.id,
        agentVersion: { id: c.agent_version_id ?? `general:${c.id}`, systemPrompt: c.system_prompt },
        model: {
          id: c.model_id,
          modelName: c.model_endpoint_name,
          baseUrl: c.base_url,
          apiKey: credentials.decrypt(c.api_key_encrypted) ?? (c.api_key_ref ? process.env[c.api_key_ref] : undefined),
        },
        skills: skills.map((s) => ({
          id: s.id,
          versionId: s.version_id,
          name: s.name,
          description: s.description,
          skillMd: s.skill_md,
          sourceDir: s.manifest_json?.packagePath,
        })),
        history: history
          .slice(0, -1)
          .filter((m) => typeof m.content?.text === "string")
          .map(
            (m) => ({ role: m.role, text: m.content.text }) as RuntimeMessage,
          ),
      });
      active.set(run.id, { session, runId: run.id });
      let text = "";
      for await (const event of runtime.run(session, {
        runId: run.id,
        message,
      })) {
        if (event.type === "run.completed") continue;
        bus.emit(run.id, event);
        if (event.type === "assistant.delta") text += event.delta;
        if (event.type === "assistant.completed") text = event.text;
        if (event.type === "skill.used")
          await repository.saveSkillUse(run.id, event.skillId, event.skillVersionId);
      }
      const latest = await repository.run(run.id, userId);
      if (latest?.status === "cancelled") return;
      await repository.saveAssistant(run.id, text);
      await repository.setRun(run.id, "completed");
      bus.emit(run.id, { type: "run.completed", runId: run.id });
    } catch (error) {
      await repository.setRun(
        run.id,
        "failed",
        "RUNTIME_ERROR",
        error instanceof Error ? error.message : "Runtime failed",
      );
      bus.emit(run.id, {
        type: "runtime.error",
        runId: run.id,
        code: "RUNTIME_ERROR",
        message: "Runtime failed",
      });
    } finally {
      if (session) await runtime.dispose(session);
      active.delete(run.id);
    }
  }
  app.get("/api/v1/runs/:runId", async (req) => {
    const r = await repo.run(
      (req.params as { runId: string }).runId,
      req.currentUser!.id,
    );
    if (!r) throw new Error("RUN_NOT_FOUND");
    return r;
  });
  app.post("/api/v1/runs/:runId/cancel", async (req) => {
    const id = (req.params as { runId: string }).runId;
    const r = await repo.run(id, req.currentUser!.id);
    if (!r) throw new Error("RUN_NOT_FOUND");
    const a = active.get(id);
    if (a) await runtime.abort(a.session, id);
    await repo.setRun(id, "cancelled");
    return { ok: true };
  });
  app.get("/api/v1/runs/:runId/events", async (req, reply) => {
    const id = (req.params as { runId: string }).runId;
    if (!(await repo.run(id, req.currentUser!.id)))
      throw new Error("RUN_NOT_FOUND");
    reply.hijack();
    reply.raw.writeHead(200, {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    });
    reply.raw.write(":\n\n");
    const state = bus.state(id);
    const write = (e: RuntimeEvent) =>
      reply.raw.write(`event: ${eventName(e)}\ndata: ${JSON.stringify(e)}\n\n`);
    state.events.forEach(write);
    if (state.done) {
      reply.raw.end();
      return;
    }
    const close = () => {
      state.listeners.delete(write);
      state.closers.delete(close);
      if (!reply.raw.writableEnded) reply.raw.end();
    };
    state.listeners.add(write);
    state.closers.add(close);
    req.raw.on("close", close);
  });
  return app;
}
function publicUser(u: any) {
  return {
    id: u.id,
    username: u.username,
    displayName: u.display_name,
    role: u.role,
    status: u.status,
    createdAt: u.created_at,
  };
}
function sendError(
  reply: FastifyReply,
  req: FastifyRequest,
  code: string,
  message: string,
) {
  return reply
    .status(errors[code] ?? 500)
    .send({ error: { code, message, requestId: req.id } });
}
