"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "../../components/app-shell";
import { api } from "../../lib/api";

type Agent = { id: string; name: string; description: string; version: number; model_name: string; skill_count: number };

export default function AgentPlaza() {
  const router = useRouter();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [starting, setStarting] = useState<string>();
  useEffect(() => { void api<Agent[]>("/agents").then(setAgents); }, []);
  async function start(agentId: string) {
    setStarting(agentId);
    await api("/conversations", { method: "POST", body: JSON.stringify({ type: "agent", agentId }) });
    router.push("/chat");
  }
  return <AppShell><main className="settings-page plaza-page">
    <header className="plaza-hero"><p className="page-eyebrow">AGENT MARKETPLACE</p><h1>智能体广场</h1><p>选择你有权使用的业务智能体，开始一段专注于垂直工作的对话。</p></header>
    <div className="agent-plaza-grid">
      {agents.map((agent, index) => <article className="plaza-card" key={agent.id}>
        <div className={`agent-avatar large tone-${index % 3}`}>✦</div><span className="state-tag production"><i /> 可用</span>
        <h2>{agent.name}</h2><p>{agent.description}</p>
        <div className="plaza-meta"><span>⬡ {agent.model_name}</span><span>⌁ {agent.skill_count ? `${agent.skill_count} 项锁定技能` : "无人设外 Skill"}</span><span>v{agent.version}</span></div>
        <button className="primary-button" disabled={starting === agent.id} onClick={() => start(agent.id)}>{starting === agent.id ? "正在进入…" : "开始使用 →"}</button>
      </article>)}
      {!agents.length && <div className="empty-resource"><span>◇</span><h3>暂无可用智能体</h3><p>请联系管理员为你分配智能体使用权限。</p></div>}
    </div>
  </main></AppShell>;
}
