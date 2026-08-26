"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AppShell, SettingsHeader } from "../../../components/app-shell";
import { api, csrf } from "../../../lib/api";

type Skill = {
  id: string;
  version_id: string;
  name: string;
  version: string;
  description: string;
  status: string;
  content_digest: string;
  skill_md?: string;
};

type EditForm = {
  skillId: string;
  versionId: string;
  status: string;
  name: string;
  description: string;
  version: string;
  skillMd: string;
  createDraft: boolean;
};

function nextVersion(version: string) {
  const match = version.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (match) return `${match[1]}.${match[2]}.${Number(match[3]) + 1}`;
  return `${version}-next`;
}

export default function Skills() {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [edit, setEdit] = useState<EditForm | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const load = () => api<Skill[]>("/skills").then(setSkills);
  useEffect(() => {
    void load();
  }, []);

  async function upload(file: File) {
    setUploading(true);
    setError("");
    setMessage("");
    const form = new FormData();
    form.append("file", file);
    try {
      const response = await fetch("/api/v1/admin/skills/import", {
        method: "POST",
        credentials: "include",
        headers: { "x-csrf-token": decodeURIComponent(csrf()) },
        body: form,
      });
      if (!response.ok) throw new Error("Skill 导入失败，请检查 ZIP 包结构");
      await load();
      setMessage("Skill 已安全导入为草稿版本。");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "导入失败");
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  }

  async function publish(skill: Skill) {
    setError("");
    try {
      await api(`/admin/skills/${skill.id}/versions/${skill.version_id}/publish`, {
        method: "POST",
      });
      await load();
      setMessage(`${skill.name} ${skill.version} 已发布。`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "发布失败");
    }
  }

  function openEdit(skill: Skill) {
    const createDraft = skill.status !== "draft";
    setEdit({
      skillId: skill.id,
      versionId: skill.version_id,
      status: skill.status,
      name: skill.name,
      description: skill.description,
      version: createDraft ? nextVersion(skill.version) : skill.version,
      skillMd: skill.skill_md ?? "",
      createDraft,
    });
    setError("");
    setMessage("");
  }

  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!edit) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      if (edit.createDraft) {
        await api(`/admin/skills/${edit.skillId}/versions`, {
          method: "POST",
          body: JSON.stringify({
            version: edit.version,
            skillMd: edit.skillMd,
            name: edit.name,
            description: edit.description,
          }),
        });
        setMessage(`已基于生产版本创建草稿 ${edit.version}。`);
      } else {
        await api(`/admin/skills/${edit.skillId}/versions/${edit.versionId}`, {
          method: "PATCH",
          body: JSON.stringify({
            version: edit.version,
            skillMd: edit.skillMd,
            name: edit.name,
            description: edit.description,
          }),
        });
        setMessage(`草稿 ${edit.version} 已保存。`);
      }
      setEdit(null);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <main className="settings-page">
        <SettingsHeader
          eyebrow="CAPABILITIES"
          title="技能中心"
          description="通过版本化 Skill，为智能体安全扩展企业专属能力。"
        />
        {(message || error) && (
          <div className={`toast ${error ? "error" : "success"}`}>{error || message}</div>
        )}
        <section className="upload-zone" onClick={() => input.current?.click()}>
          <input
            ref={input}
            type="file"
            accept=".zip"
            onChange={(event) => event.target.files?.[0] && upload(event.target.files[0])}
          />
          <div className="upload-icon">⇧</div>
          <div>
            <h3>{uploading ? "正在安全解析…" : "导入新的 Skill"}</h3>
            <p>点击选择 ZIP 包，需包含有效的 SKILL.md；系统会校验路径和内容摘要。</p>
          </div>
          <button className="secondary-button" type="button">
            选择文件
          </button>
        </section>
        <section className="panel full-panel">
          <div className="panel-heading">
            <div>
              <h2>技能版本</h2>
              <p>草稿可直接编辑；生产版本不可改，变更时会创建新草稿</p>
            </div>
            <span className="count-badge">{skills.length}</span>
          </div>
          <div className="resource-grid">
            {skills.map((skill) => (
              <article className="skill-card" key={`${skill.id}-${skill.version_id}`}>
                <div className="skill-card-top">
                  <div className="resource-icon skill-icon">⌁</div>
                  <span className={`state-tag ${skill.status}`}>
                    <i /> {skill.status}
                  </span>
                </div>
                <h3>
                  {skill.name} <small>{skill.version}</small>
                </h3>
                <p>{skill.description}</p>
                <div className="digest">
                  <span>内容摘要</span>
                  <code>{skill.content_digest.slice(0, 16)}…</code>
                </div>
                <div className="skill-card-actions">
                  <button className="secondary-button" type="button" onClick={() => openEdit(skill)}>
                    {skill.status === "draft" ? "编辑" : "基于此版本修改"}
                  </button>
                  {skill.status === "draft" ? (
                    <button className="primary-button" type="button" onClick={() => publish(skill)}>
                      Publish
                    </button>
                  ) : (
                    <span className="published-note">✓ 已锁定并发布</span>
                  )}
                </div>
              </article>
            ))}
            {!skills.length && (
              <div className="empty-resource">
                <span>⌁</span>
                <h3>还没有 Skill</h3>
                <p>导入一个 ZIP 包开始扩展能力。</p>
              </div>
            )}
          </div>
        </section>
      </main>

      {edit && (
        <div className="modal-backdrop" onMouseDown={() => !saving && setEdit(null)}>
          <section
            className="create-dialog skill-edit-dialog"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <p className="page-eyebrow">SKILL EDITOR</p>
            <h2>{edit.createDraft ? "创建新草稿" : "编辑草稿"}</h2>
            <p>
              {edit.createDraft
                ? "生产版本不可直接修改，保存后将生成新的草稿版本。"
                : "修改名称、描述与 SKILL.md 内容后保存。"}
            </p>
            <form className="stack-form" onSubmit={saveEdit}>
              <label>
                名称
                <input
                  value={edit.name}
                  onChange={(event) => setEdit({ ...edit, name: event.target.value })}
                  required
                />
              </label>
              <label>
                描述
                <input
                  value={edit.description}
                  onChange={(event) => setEdit({ ...edit, description: event.target.value })}
                  required
                />
              </label>
              <label>
                版本号
                <input
                  value={edit.version}
                  onChange={(event) => setEdit({ ...edit, version: event.target.value })}
                  required
                />
              </label>
              <label>
                SKILL.md
                <textarea
                  className="skill-md-editor"
                  value={edit.skillMd}
                  onChange={(event) => setEdit({ ...edit, skillMd: event.target.value })}
                  required
                  spellCheck={false}
                />
              </label>
              <div className="dialog-actions">
                <button
                  className="secondary-button"
                  type="button"
                  disabled={saving}
                  onClick={() => setEdit(null)}
                >
                  取消
                </button>
                <button className="primary-button" disabled={saving}>
                  {saving ? "保存中…" : edit.createDraft ? "创建草稿" : "保存"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </AppShell>
  );
}
