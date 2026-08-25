"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AppShell, SettingsHeader } from "../../../components/app-shell";
import { api } from "../../../lib/api";

type User = { id: string; username: string; display_name: string; role: string; status: string; agent_count: number };
type Agent = { id: string; name: string; description: string };

export default function UserAdministration() {
  const [users, setUsers] = useState<User[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selected, setSelected] = useState<User>();
  const [grants, setGrants] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const load = async () => { const [u, a] = await Promise.all([api<User[]>("/admin/users"), api<Agent[]>("/admin/agents")]); setUsers(u); setAgents(a); };
  useEffect(() => { void load(); }, []);
  async function selectUser(user: User) { setSelected(user); const access = await api<Agent[]>(`/admin/users/${user.id}/agents`); setGrants(access.map((agent) => agent.id)); }
  async function create(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const form = new FormData(event.currentTarget); await api("/admin/users", { method: "POST", body: JSON.stringify({ username: form.get("username"), displayName: form.get("displayName"), role: form.get("role"), password: form.get("password") }) }); event.currentTarget.reset(); await load(); setMessage("用户已创建。 "); }
  async function saveAccess() { if (!selected) return; await api(`/admin/users/${selected.id}/agents`, { method: "PUT", body: JSON.stringify({ agentIds: grants }) }); await load(); setMessage("智能体权限已更新。 "); }
  async function toggleStatus(user: User) { await api(`/admin/users/${user.id}`, { method: "PATCH", body: JSON.stringify({ status: user.status === "active" ? "disabled" : "active" }) }); await load(); }
  return <AppShell><main className="settings-page">
    <SettingsHeader eyebrow="IDENTITY & ACCESS" title="用户与权限" description="管理平台账号、角色状态以及每位用户可使用的智能体。" />
    {message && <div className="toast success">{message}</div>}
    <div className="settings-grid users-layout">
      <section className="panel"><div className="panel-heading"><div><h2>平台用户</h2><p>管理员拥有管理权限，普通用户按授权使用智能体</p></div><span className="count-badge">{users.length}</span></div>
        <div className="user-table"><div className="table-head"><span>用户</span><span>角色</span><span>智能体</span><span>状态</span><span /></div>
        {users.map((user) => <button className={selected?.id === user.id ? "user-row selected" : "user-row"} key={user.id} onClick={() => selectUser(user)}>
          <span className="user-cell"><i>{user.display_name.slice(0, 1).toUpperCase()}</i><span><strong>{user.display_name}</strong><small>@{user.username}</small></span></span><span>{user.role === "admin" ? "管理员" : "普通用户"}</span><span>{user.agent_count} 个</span><span className={`state-tag ${user.status === "active" ? "production" : "draft"}`}><i />{user.status}</span><span onClick={(event) => { event.stopPropagation(); void toggleStatus(user); }}>•••</span>
        </button>)}</div>
      </section>
      <section className="panel form-panel"><div className="panel-heading"><div><h2>创建用户</h2><p>初始密码至少 8 位</p></div></div><form className="stack-form" onSubmit={create}><label>用户名<input name="username" required /></label><label>显示名称<input name="displayName" required /></label><label>角色<select name="role"><option value="user">普通用户</option><option value="admin">管理员</option></select></label><label>初始密码<input name="password" type="password" minLength={8} required /></label><button className="primary-button">创建用户</button></form></section>
    </div>
    {selected && <section className="panel permission-panel"><div className="panel-heading"><div><h2>智能体使用权限 · {selected.display_name}</h2><p>选中的智能体会出现在该用户的智能体广场</p></div><button className="primary-button" onClick={saveAccess}>保存权限</button></div><div className="permission-grid">{agents.map((agent) => <label className={grants.includes(agent.id) ? "permission-card checked" : "permission-card"} key={agent.id}><input type="checkbox" checked={grants.includes(agent.id)} onChange={() => setGrants((items) => items.includes(agent.id) ? items.filter((id) => id !== agent.id) : [...items, agent.id])} /><span className="agent-avatar">✦</span><span><strong>{agent.name}</strong><small>{agent.description}</small></span><b>{grants.includes(agent.id) ? "✓" : "+"}</b></label>)}</div></section>}
  </main></AppShell>;
}
