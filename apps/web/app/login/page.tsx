"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { api } from "../../lib/api";
import { Brand } from "../../components/app-shell";

export default function Login() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api("/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      router.push("/chat");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "登录失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-layout">
      <section className="login-story">
        <Brand />
        <div className="story-copy">
          <span className="hero-kicker">PRIVATE · SECURE · EXTENSIBLE</span>
          <h1>
            让企业知识，成为
            <span>每个人的智能助力。</span>
          </h1>
          <p>统一接入私有模型、企业技能与智能体，让 AI 真正融入业务现场。</p>
          <div className="feature-row">
            <span>◈ 本地模型</span>
            <span>✦ 可控智能体</span>
            <span>⌁ 企业技能</span>
          </div>
        </div>
        <small className="copyright">© 2026 Enterprise AI Platform</small>
      </section>
      <section className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <div className="mobile-brand"><Brand /></div>
          <p className="page-eyebrow">WELCOME BACK</p>
          <h2>登录工作空间</h2>
          <p className="muted">使用企业账号继续访问 AI 能力平台</p>
          <label>
            用户名
            <input
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="请输入用户名"
              required
            />
          </label>
          <label>
            密码
            <input
              autoComplete="current-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="请输入密码"
              required
            />
          </label>
          {error && <p className="error notice">{error}</p>}
          <button className="primary-button login-button" disabled={loading}>
            {loading ? "正在登录…" : "登录"}
            {!loading && <span>→</span>}
          </button>
          <p className="security-note">安全连接 · 凭据全程加密</p>
        </form>
      </section>
    </div>
  );
}
