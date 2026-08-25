"use client";
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../../lib/api";
type Agent = {
  id: string;
  name: string;
  description: string;
  version: number;
  model_name: string;
};
type Model = { id: string; name: string };
type Skill = { version_id: string; name: string; status: string };
export default function Agents() {
  const [agents, setAgents] = useState<Agent[]>([]),
    [models, setModels] = useState<Model[]>([]),
    [skills, setSkills] = useState<Skill[]>([]);
  const load = async () => {
    const [a, m, s] = await Promise.all([
      api<Agent[]>("/agents"),
      api<Model[]>("/models"),
      api<Skill[]>("/skills"),
    ]);
    setAgents(a);
    setModels(m);
    setSkills(s);
  };
  useEffect(() => {
    void load();
  }, []);
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const agent = await api<Agent>("/admin/agents", {
      method: "POST",
      body: JSON.stringify({
        name: f.get("name"),
        description: f.get("description"),
      }),
    });
    const version = await api<{ id: string }>(
      `/admin/agents/${agent.id}/versions`,
      {
        method: "POST",
        body: JSON.stringify({
          modelId: f.get("modelId"),
          systemPrompt: f.get("systemPrompt"),
          skillVersionIds: skills
            .filter((s) => s.status === "production")
            .map((s) => s.version_id),
        }),
      },
    );
    await api(`/admin/agents/${agent.id}/versions/${version.id}/publish`, {
      method: "POST",
    });
    await load();
  }
  return (
    <main>
      <a href="/chat">← Chat</a>
      <h1>Agents</h1>
      {agents.map((a) => (
        <div className="card" key={a.id}>
          <b>
            {a.name} v{a.version}
          </b>
          <span>{a.description}</span>
          <code>{a.model_name}</code>
        </div>
      ))}
      <form onSubmit={create}>
        <h2>Create Agent Version</h2>
        <input name="name" placeholder="Agent name" required />
        <input name="description" placeholder="Description" required />
        <select name="modelId" required>
          {models.map((m) => (
            <option value={m.id} key={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <textarea name="systemPrompt" placeholder="System prompt" required />
        <button>Create and Publish</button>
      </form>
    </main>
  );
}
