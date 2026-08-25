"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AppShell, SettingsHeader } from "../../../components/app-shell";
import { api } from "../../../lib/api";

type Model = { id: string; name: string; base_url: string; model_name: string; enabled?: boolean };

export default function Models() {
  const [models, setModels] = useState<Model[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { void api<Model[]>("/models").then(setModels); }, []);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true); setError(""); setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      await api("/admin/models", { method: "POST", body: JSON.stringify({ name: form.get("name"), baseUrl: form.get("baseUrl"), modelName: form.get("modelName"), enabled: true }) });
      setModels(await api("/models"));
      event.currentTarget.reset();
      setMessage("模型已添加，可以开始连通性测试。 ");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "添加失败"); }
    finally { setSaving(false); }
  }

  async function test(id: string) {
    setError(""); setMessage("正在连接模型…");
    try {
      const result = await api<{ latencyMs: number }>(`/admin/models/${id}/test`, { method: "POST" });
      setMessage(`连接成功：${result.latencyMs}ms`);
    } catch (reason) { setMessage(""); setError(reason instanceof Error ? reason.message : "连接失败"); }
  }

  return (
    <AppShell><main className="settings-page">
      <SettingsHeader eyebrow="INFRASTRUCTURE" title="模型管理" description="连接并管理企业内部的 OpenAI-compatible 推理服务。" />
      {(message || error) && <div className={`toast ${error ? "error" : "success"}`}>{error || message}</div>}
      <div className="settings-grid">
        <section className="panel">
          <div className="panel-heading"><div><h2>已连接模型</h2><p>当前工作空间可用的推理端点</p></div><span className="count-badge">{models.length}</span></div>
          <div className="resource-list">
            {models.map((model) => (
              <article className="resource-card" key={model.id}>
                <div className="resource-icon model-icon">⬡</div>
                <div className="resource-info"><h3>{model.name}</h3><p>{model.model_name}</p><code>{model.base_url}</code></div>
                <div className="resource-actions"><span className="state-tag production"><i /> 已启用</span><button className="secondary-button" onClick={() => test(model.id)}>Test Connection</button></div>
              </article>
            ))}
            {!models.length && <div className="empty-resource"><span>⬡</span><h3>还没有模型</h3><p>在右侧添加第一个本地推理端点。</p></div>}
          </div>
        </section>
        <section className="panel form-panel">
          <div className="panel-heading"><div><h2>添加模型</h2><p>端点需兼容 OpenAI API 协议</p></div></div>
          <form className="stack-form" onSubmit={add}>
            <label>显示名称<input name="name" placeholder="Name" required /></label>
            <label>服务地址<input name="baseUrl" type="url" placeholder="http://localhost:8000/v1" required /><small>需要包含 API 版本路径，例如 /v1</small></label>
            <label>模型标识<input name="modelName" placeholder="Model name" required /></label>
            <button className="primary-button" disabled={saving}>{saving ? "正在添加…" : "添加模型"}</button>
          </form>
        </section>
      </div>
    </main></AppShell>
  );
}
