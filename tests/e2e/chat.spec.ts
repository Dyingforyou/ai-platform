import { expect, test } from "@playwright/test";

test("login, stream chat, and restore messages after refresh", async ({ page, context }) => {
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
    if (url.endsWith("/models")) return route.fulfill({ json: [{ id: "m1", name: "Mock Local Model", model_name: "mock-local" }] });
    if (url.endsWith("/skills")) return route.fulfill({ json: [] });
    if (url.endsWith("/conversations") && method === "GET") return route.fulfill({ json: conversations });
    if (url.endsWith("/conversations") && method === "POST") {
      const conversation = { id: "c1", title: "New Conversation", agent_name: "普通对话", type: "general", model_id: "m1", model_name: "Mock Local Model" };
      conversations = [conversation];
      return route.fulfill({ json: conversation });
    }
    if (url.includes("/conversations/c1/skills")) return route.fulfill({ json: [] });
    if (url.match(/\/conversations\/c1$/) && method === "GET") return route.fulfill({ json: conversations[0] ?? { id: "c1", title: "New Conversation", agent_name: "普通对话", type: "general", model_id: "m1", model_name: "Mock Local Model" } });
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
  await page.getByPlaceholder(/输入消息/).fill("hello");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Fake AI response")).toBeVisible();
  for (let index = 0; index < 35; index += 1) messages.push({ id: `history-${index}`, role: "assistant", content: { text: `历史消息 ${index}：这是一段用于验证独立滚动容器的较长内容。` } });
  await page.reload();
  await expect(page.getByText("Fake AI response")).toBeVisible();
  await expect.poll(() => page.locator(".message-feed").evaluate((element) => element.scrollHeight > element.clientHeight && element.scrollTop > 0)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
});

test("admin configures and tests a DeepSeek-compatible external model", async ({ page, context }) => {
  await context.addCookies([{ name: "eai_csrf", value: "x", domain: "127.0.0.1", path: "/" }]);
  let models: Array<Record<string, unknown>> = [];
  let submitted: Record<string, unknown> = {};
  await page.route("**/api/v1/**", async (route) => {
    const url = route.request().url(); const method = route.request().method();
    if (url.endsWith("/models") && method === "GET") return route.fulfill({ json: models });
    if (url.endsWith("/admin/models") && method === "POST") { submitted = route.request().postDataJSON(); models = [{ id: "m1", name: "DeepSeek", provider: "deepseek", base_url: submitted.baseUrl, model_name: submitted.modelName, has_api_key: true }]; return route.fulfill({ json: models[0] }); }
    if (url.endsWith("/test")) return route.fulfill({ json: { ok: true, latencyMs: 12 } });
    return route.fulfill({ json: {} });
  });
  await page.goto("/settings/models");
  await page.getByLabel("服务提供商").selectOption("deepseek");
  await expect(page.getByPlaceholder("http://localhost:8000/v1")).toHaveValue("https://api.deepseek.com/v1");
  await page.getByPlaceholder("Name", { exact: true }).fill("DeepSeek");
  await expect(page.getByPlaceholder("Model name")).toHaveValue("deepseek-chat");
  await page.getByPlaceholder("输入供应商 API Key").fill("sk-browser-secret");
  await page.getByRole("button", { name: "添加模型" }).click();
  expect(submitted).toMatchObject({ provider: "deepseek", baseUrl: "https://api.deepseek.com/v1", modelName: "deepseek-chat", apiKey: "sk-browser-secret" });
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

test("user selects an authorized agent from the marketplace", async ({ page, context }) => {
  await context.addCookies([{ name: "eai_csrf", value: "x", domain: "127.0.0.1", path: "/" }]);
  const permitted = { id: "a1", name: "合同审查助手", description: "面向法务工作的合同风险分析", version: 2, model_name: "Qwen3", skill_count: 3 };
  let startedWith = "";
  await page.route("**/api/v1/**", async (route) => {
    const url = route.request().url(); const method = route.request().method();
    if (url.endsWith("/me")) return route.fulfill({ json: { role: "user" } });
    if (url.endsWith("/agents")) return route.fulfill({ json: [permitted] });
    if (url.endsWith("/conversations") && method === "POST") { startedWith = String(route.request().postDataJSON().agentId); return route.fulfill({ json: { id: "c-agent" } }); }
    if (url.endsWith("/models") || url.endsWith("/skills") || url.endsWith("/conversations")) return route.fulfill({ json: [] });
    return route.fulfill({ json: {} });
  });
  await page.goto("/agents");
  await expect(page.getByRole("heading", { name: "智能体广场" })).toBeVisible();
  await expect(page.getByText("合同审查助手")).toBeVisible();
  await page.getByRole("button", { name: /开始使用/ }).click();
  await expect.poll(() => startedWith).toBe("a1");
});

test("admin manages users and grants agent access", async ({ page, context }) => {
  await context.addCookies([{ name: "eai_csrf", value: "x", domain: "127.0.0.1", path: "/" }]);
  const user = { id: "u1", username: "alice", display_name: "Alice", role: "user", status: "active", agent_count: 0 };
  const agent = { id: "a1", name: "经营分析助手", description: "分析经营指标" };
  let saved: string[] = [];
  await page.route("**/api/v1/**", async (route) => {
    const url = route.request().url();
    if (url.endsWith("/me")) return route.fulfill({ json: { role: "admin" } });
    if (url.endsWith("/admin/users")) return route.fulfill({ json: [user] });
    if (url.endsWith("/admin/agents")) return route.fulfill({ json: [agent] });
    if (url.endsWith("/admin/users/u1/agents") && route.request().method() === "GET") return route.fulfill({ json: [] });
    if (url.endsWith("/admin/users/u1/agents") && route.request().method() === "PUT") { saved = route.request().postDataJSON().agentIds; return route.fulfill({ json: { agentIds: saved } }); }
    return route.fulfill({ json: {} });
  });
  await page.goto("/admin/users");
  await page.getByRole("button", { name: /Alice/ }).click();
  await page.getByText("经营分析助手").click();
  await page.getByRole("button", { name: "保存权限" }).click();
  await expect.poll(() => saved).toEqual(["a1"]);
  await expect(page.getByText("智能体权限已更新。")).toBeVisible();
});
