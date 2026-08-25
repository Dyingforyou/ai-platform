import { expect, test } from "@playwright/test";

test("login, stream chat, and restore messages after refresh", async ({ page, context }) => {
  const agent = { id: "00000000-0000-4000-8000-000000000001", name: "General Assistant", model_name: "Mock Local Model" };
  let conversations: Array<Record<string, string>> = [];
  const messages: Array<Record<string, unknown>> = [];
  await context.addCookies([{ name: "eai_csrf", value: "x", domain: "127.0.0.1", path: "/" }]);
  await page.addInitScript(() => {
    class MockEvents {
      listeners = new Map<string, Array<(event: { data: string }) => void>>();
      constructor() { setTimeout(() => this.fire("assistant.delta", { delta: "Fake AI response" }), 20); setTimeout(() => this.fire("run.completed", {}), 40); }
      addEventListener(name: string, listener: (event: { data: string }) => void) { this.listeners.set(name, [...(this.listeners.get(name) ?? []), listener]); }
      fire(name: string, data: unknown) { for (const listener of this.listeners.get(name) ?? []) listener({ data: JSON.stringify(data) }); }
      close() {}
    }
    Object.defineProperty(window, "EventSource", { value: MockEvents });
  });
  await page.route("**/api/v1/**", async (route) => {
    const url = route.request().url(); const method = route.request().method();
    if (url.endsWith("/auth/login")) return route.fulfill({ json: { user: { id: "u", username: "alice" }, csrfToken: "x" } });
    if (url.endsWith("/agents")) return route.fulfill({ json: [agent] });
    if (url.endsWith("/conversations") && method === "GET") return route.fulfill({ json: conversations });
    if (url.endsWith("/conversations") && method === "POST") { const conversation = { id: "c1", title: "New Conversation", agent_name: agent.name }; conversations = [conversation]; return route.fulfill({ json: conversation }); }
    if (url.endsWith("/messages")) return route.fulfill({ json: messages });
    if (url.endsWith("/runs") && method === "POST") { messages.push({ id: "m1", role: "user", content: { text: "hello" } }, { id: "m2", role: "assistant", content: { text: "Fake AI response" } }); return route.fulfill({ status: 202, json: { runId: "r1", eventsUrl: "/api/v1/runs/r1/events" } }); }
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto("/login");
  await page.getByPlaceholder("请输入用户名").fill("alice");
  await page.getByPlaceholder("请输入密码").fill("ChangeMe123!");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page).toHaveURL(/chat/, { timeout: 30_000 });
  await page.getByRole("button", { name: /新建对话/ }).click();
  await page.getByPlaceholder("输入消息…").fill("hello");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Fake AI response")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Fake AI response")).toBeVisible();
});

test("admin configures and tests a local model", async ({ page, context }) => {
  await context.addCookies([{ name: "eai_csrf", value: "x", domain: "127.0.0.1", path: "/" }]);
  let models: Array<Record<string, unknown>> = [];
  await page.route("**/api/v1/**", async (route) => {
    const url = route.request().url(); const method = route.request().method();
    if (url.endsWith("/models") && method === "GET") return route.fulfill({ json: models });
    if (url.endsWith("/admin/models") && method === "POST") { models = [{ id: "m1", name: "Qwen Local", base_url: "http://vllm:8000/v1", model_name: "Qwen3" }]; return route.fulfill({ json: models[0] }); }
    if (url.endsWith("/test")) return route.fulfill({ json: { ok: true, latencyMs: 12 } });
    return route.fulfill({ json: {} });
  });
  await page.goto("/settings/models");
  await page.getByPlaceholder("Name", { exact: true }).fill("Qwen Local");
  await page.getByPlaceholder("http://localhost:8000/v1").fill("http://vllm:8000/v1");
  await page.getByPlaceholder("Model name").fill("Qwen3");
  await page.getByRole("button", { name: "添加模型" }).click();
  await page.getByRole("button", { name: "Test Connection" }).click();
  await expect(page.getByText("连接成功：12ms")).toBeVisible();
});

test("admin imports and publishes a Skill", async ({ page, context }) => {
  await context.addCookies([{ name: "eai_csrf", value: "x", domain: "127.0.0.1", path: "/" }]);
  let skills: Array<Record<string, unknown>> = [];
  await page.route("**/api/v1/**", async (route) => {
    const url = route.request().url(); const method = route.request().method();
    if (url.endsWith("/skills") && method === "GET") return route.fulfill({ json: skills });
    if (url.includes("/skills/import")) { skills = [{ id: "s1", version_id: "sv1", name: "sql-analysis", version: "1.0.0", description: "Analyze SQL", status: "draft", content_digest: "abc" }]; return route.fulfill({ json: skills[0] }); }
    if (url.endsWith("/publish")) { skills[0] = { ...skills[0], status: "production" }; return route.fulfill({ json: skills[0] }); }
    return route.fulfill({ json: {} });
  });
  await page.goto("/settings/skills");
  await page.locator('input[type="file"]').setInputFiles({ name: "skill.zip", mimeType: "application/zip", buffer: Buffer.from("fixture") });
  await expect(page.getByText(/sql-analysis 1.0.0/)).toBeVisible();
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText(/production/)).toBeVisible();
});
