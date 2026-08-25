"use client";
import { useEffect, useState } from "react";
import { api, csrf } from "../../../lib/api";
type Skill = {
  id: string;
  version_id: string;
  name: string;
  version: string;
  description: string;
  status: string;
  content_digest: string;
};
export default function Skills() {
  const [skills, setSkills] = useState<Skill[]>([]);
  const load = () => api<Skill[]>("/skills").then(setSkills);
  useEffect(() => {
    void load();
  }, []);
  async function upload(file: File) {
    const form = new FormData();
    form.append("file", file);
    const response = await fetch("/api/v1/admin/skills/import", {
      method: "POST",
      credentials: "include",
      headers: { "x-csrf-token": decodeURIComponent(csrf()) },
      body: form,
    });
    if (!response.ok) throw new Error("Import failed");
    await load();
  }
  async function publish(skill: Skill) {
    await api(
      `/admin/skills/${skill.id}/versions/${skill.version_id}/publish`,
      { method: "POST" },
    );
    await load();
  }
  return (
    <main>
      <a href="/chat">← Chat</a>
      <h1>Skills</h1>
      <input
        type="file"
        accept=".zip"
        onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
      />
      {skills.map((s) => (
        <div className="card" key={`${s.id}-${s.version_id}`}>
          <b>
            {s.name} {s.version}
          </b>
          <span>{s.description}</span>
          <code>
            {s.status} · {s.content_digest}
          </code>
          {s.status === "draft" && (
            <button onClick={() => publish(s)}>Publish</button>
          )}
        </div>
      ))}
    </main>
  );
}
