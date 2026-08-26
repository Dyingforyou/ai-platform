"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AppShell, SettingsHeader } from "../../../components/app-shell";
import { api } from "../../../lib/api";

type Agent = {
  id: string;
  name: string;
  description: string;
  version: number;
  model_name: string;
  skill_count: number;
  skill_names?: string;
};
type Model = { id: string; name: string };
type Skill = { version_id: string; name: string; version: string; status: string; description?: string };

export default function Agents() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [models, setModels] = useState<Model[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const productionSkills = skills.filter((skill) => skill.status === "production");

  const load = async () => {
    const [agentList, modelList, skillList] = await Promise.all([
      api<Agent[]>("/agents"),
      api<Model[]>("/models"),
      api<Skill[]>("/skills"),
    ]);
    setAgents(agentList);
    setModels(modelList);
    setSkills(skillList);
  };
  useEffect(() => {
    void load();
  }, []);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const agent = await api<Agent>("/admin/agents", {
        method: "POST",
        body: JSON.stringify({ name: form.get("name"), description: form.get("description") }),
      });
      const version = await api<{ id: string }>(`/admin/agents/${agent.id}/versions`, {
        method: "POST",
        body: JSON.stringify({
          modelId: form.get("modelId"),
          systemPrompt: form.get("systemPrompt"),
          skillVersionIds: selectedSkills,
        }),
      });
      await api(`/admin/agents/${agent.id}/versions/${version.id}/publish`, { method: "POST" });
      await load();
      event.currentTarget.reset();
      setSelectedSkills([]);
      setMessage("智能体版本已创建并发布。");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "创建失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <main className="settings-page">
        <SettingsHeader
          eyebrow="ORCHESTRATION"
          title="智能体"
          description="智能体是锁定的业务人设：系统指令、默认模型与管理员勾选的 Skill。用户对话时不可改这些配置。"
        />
        {(message || error) && (
          <div className={`toast ${error ? "error" : "success"}`}>{error || message}</div>
        )}
        <div className="settings-grid agents-layout">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>已发布智能体</h2>
                <p>可供授权用户发起对话的生产版本</p>
              </div>
              <span className="count-badge">{agents.length}</span>
            </div>
            <div className="agent-list">
              {agents.map((agent, index) => (
                <article className="agent-card" key={agent.id}>
                  <div className={`agent-avatar large tone-${index % 3}`}>✦</div>
                  <div className="resource-info">
                    <div className="title-line">
                      <h3>{agent.name}</h3>
                      <span className="state-tag production">
                        <i /> Production
                      </span>
                    </div>
                    <p>{agent.description}</p>
                    <div className="agent-meta">
                      <span>v{agent.version}</span>
                      <span>⬡ {agent.model_name}</span>
                      <span>⌁ {agent.skill_count} Skill</span>
                    </div>
                    {agent.skill_names ? (
                      <p className="agent-skill-names">{agent.skill_names}</p>
                    ) : (
                      <p className="agent-skill-names muted">未绑定 Skill（仅人设与模型）</p>
                    )}
                  </div>
                </article>
              ))}
              {!agents.length && (
                <div className="empty-resource">
                  <span>◇</span>
                  <h3>还没有智能体</h3>
                  <p>使用右侧表单创建并发布第一个版本。</p>
                </div>
              )}
            </div>
          </section>
          <section className="panel form-panel">
            <div className="panel-heading">
              <div>
                <h2>创建智能体</h2>
                <p>发布后用户只能按锁定配置使用，不可自行改 Skill</p>
              </div>
            </div>
            <form className="stack-form" onSubmit={create}>
              <label>
                名称
                <input name="name" placeholder="例如：经营分析助手" required />
              </label>
              <label>
                描述
                <input name="description" placeholder="说明它擅长解决什么问题" required />
              </label>
              <label>
                基础模型
                <select name="modelId" required defaultValue="">
                  <option value="" disabled>
                    选择已连接的模型
                  </option>
                  {models.map((model) => (
                    <option value={model.id} key={model.id}>
                      {model.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                系统指令
                <textarea
                  name="systemPrompt"
                  placeholder="定义智能体的角色、边界和输出要求…"
                  rows={6}
                  required
                />
              </label>
              <div className="skill-picker">
                <span>锁定挂载的 Skill（可选）</span>
                {productionSkills.map((skill) => (
                  <label
                    key={skill.version_id}
                    className={selectedSkills.includes(skill.version_id) ? "checked" : ""}
                  >
                    <input
                      type="checkbox"
                      checked={selectedSkills.includes(skill.version_id)}
                      onChange={() =>
                        setSelectedSkills((items) =>
                          items.includes(skill.version_id)
                            ? items.filter((id) => id !== skill.version_id)
                            : [...items, skill.version_id],
                        )
                      }
                    />
                    <span>
                      ⌁ {skill.name}
                      <small>{skill.version}</small>
                    </span>
                  </label>
                ))}
                {!productionSkills.length && <small>暂无已发布的生产 Skill</small>}
              </div>
              <button className="primary-button" disabled={saving || !models.length}>
                {saving ? "正在发布…" : "创建并发布"}
              </button>
            </form>
          </section>
        </div>
      </main>
    </AppShell>
  );
}
