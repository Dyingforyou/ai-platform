import { hash } from "argon2";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
import type { PlatformRepository } from "./repository.js";

const apps: ReturnType<typeof buildApp>[] = [];
afterEach(async () => Promise.all(apps.splice(0).map((app) => app.close())));

describe("external model credentials", () => {
  it("encrypts an API key before persistence and never returns it", async () => {
    const password_hash = await hash("secret");
    let stored: Record<string, unknown> = {};
    const admin = { id: "admin-1", username: "admin", display_name: "Admin", role: "admin", status: "active", created_at: new Date(), password_hash };
    const repository = {
      userByUsername: async () => admin,
      userById: async () => admin,
      createModel: async (value: Record<string, unknown>) => { stored = value; return { id: "model-1", ...value, api_key_encrypted: value.apiKeyEncrypted }; },
    } as unknown as PlatformRepository;
    const app = buildApp({ repository, cookieSecret: "model-credential-test-secret-32-chars" });
    apps.push(app);
    const login = await app.inject({ method: "POST", url: "/api/v1/auth/login", payload: { username: "admin", password: "secret" } });
    const cookie = login.cookies.map((item) => `${item.name}=${item.value}`).join("; ");
    const response = await app.inject({ method: "POST", url: "/api/v1/admin/models", headers: { cookie, "x-csrf-token": login.json().csrfToken }, payload: { name: "DeepSeek", provider: "deepseek", baseUrl: "https://api.deepseek.com/v1", modelName: "deepseek-chat", apiKey: "sk-sensitive-value", enabled: true } });
    expect(response.statusCode).toBe(200);
    expect(stored.apiKeyEncrypted).toEqual(expect.any(String));
    expect(stored.apiKeyEncrypted).not.toContain("sk-sensitive-value");
    expect(JSON.stringify(response.json())).not.toContain("api_key_encrypted");
    expect(JSON.stringify(response.json())).not.toContain("sk-sensitive-value");
    expect(response.json()).toMatchObject({ has_api_key: true });
  });
});
