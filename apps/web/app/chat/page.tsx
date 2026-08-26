"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { AppShell } from "../../components/app-shell";
import { api, csrf } from "../../lib/api";

type Model = { id: string; name: string; model_name: string };
type Skill = { version_id: string; name: string; version: string; status?: string };
type Conversation = {
  id: string;
  title: string;
  agent_name: string;
  type?: "general" | "agent";
  model_id?: string;
  model_name?: string;
};
type AttachmentMeta = {
  id: string;
  filename: string;
  mime: string;
  kind: string;
  url?: string;
  size?: number;
};
type ArtifactMeta = {
  path: string;
  filename: string;
  size: number;
  url: string;
};
type Message = {
  id: string;
  role: string;
  content: {
    type?: string;
    text?: string;
    skillId?: string;
    attachments?: AttachmentMeta[];
    artifacts?: ArtifactMeta[];
  };
};

function localId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `local-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function Chat() {
  const [models, setModels] = useState<Model[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [current, setCurrent] = useState<string>();
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeSkills, setActiveSkills] = useState<Skill[]>([]);
  const [activeModelId, setActiveModelId] = useState("");
  const [text, setText] = useState("");
  const [stream, setStream] = useState("");
  const [toolLogs, setToolLogs] = useState<string[]>([]);
  const [run, setRun] = useState<string>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showSkills, setShowSkills] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<AttachmentMeta[]>([]);
  const [uploading, setUploading] = useState(false);
  const [workspaceFiles, setWorkspaceFiles] = useState<ArtifactMeta[]>([]);
  const [streamArtifacts, setStreamArtifacts] = useState<ArtifactMeta[]>([]);
  const feedRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void Promise.all([
      api<Model[]>("/models"),
      api<Skill[]>("/skills"),
      api<Conversation[]>("/conversations"),
    ])
      .then(([modelList, skillList, conversationList]) => {
        setModels(modelList);
        setSkills(skillList.filter((skill) => skill.status === "production"));
        setConversations(conversationList);
        if (conversationList[0]) void open(conversationList[0].id);
      })
      .catch(() => (location.href = "/login"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const feed = feedRef.current;
    if (feed) feed.scrollTo({ top: feed.scrollHeight, behavior: "smooth" });
  }, [messages, stream, pendingFiles, streamArtifacts, toolLogs]);

  const activeConversation = conversations.find((item) => item.id === current);
  const locked = activeConversation?.type === "agent";

  async function loadWorkspace(id: string) {
    try {
      setWorkspaceFiles(await api<ArtifactMeta[]>(`/conversations/${id}/workspace`));
    } catch {
      setWorkspaceFiles([]);
    }
  }

  async function open(id: string) {
    setCurrent(id);
    setStream("");
    setToolLogs([]);
    setStreamArtifacts([]);
    setShowSkills(false);
    setPendingFiles([]);
    setError("");
    const [messageList, skillList, detail] = await Promise.all([
      api<Message[]>(`/conversations/${id}/messages`),
      api<Skill[]>(`/conversations/${id}/skills`),
      api<Conversation>(`/conversations/${id}`),
    ]);
    setMessages(messageList);
    setActiveSkills(skillList);
    setActiveModelId(detail.model_id ?? "");
    setConversations((items) =>
      items.map((item) => (item.id === id ? { ...item, ...detail } : item)),
    );
    void loadWorkspace(id);
  }

  async function create() {
    const modelId = models[0]?.id;
    if (!modelId || creating) return;
    setCreating(true);
    setError("");
    try {
      const conversation = await api<Conversation>("/conversations", {
        method: "POST",
        body: JSON.stringify({ type: "general", modelId, skillVersionIds: [] }),
      });
      setConversations((value) => [conversation, ...value]);
      await open(conversation.id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "创建失败");
    } finally {
      setCreating(false);
    }
  }

  async function changeModel(modelId: string) {
    if (!current || locked || modelId === activeModelId) return;
    setActiveModelId(modelId);
    try {
      await api(`/conversations/${current}`, {
        method: "PATCH",
        body: JSON.stringify({ modelId }),
      });
      const model = models.find((item) => item.id === modelId);
      setConversations((items) =>
        items.map((item) =>
          item.id === current
            ? { ...item, model_id: modelId, model_name: model?.name }
            : item,
        ),
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "切换模型失败");
    }
  }

  async function toggleSkill(versionId: string) {
    if (!current || locked) return;
    const next = activeSkills.some((skill) => skill.version_id === versionId)
      ? activeSkills.filter((skill) => skill.version_id !== versionId)
      : [
          ...activeSkills,
          skills.find((skill) => skill.version_id === versionId)!,
        ].filter(Boolean);
    setActiveSkills(next);
    try {
      const saved = await api<Skill[]>(`/conversations/${current}/skills`, {
        method: "PUT",
        body: JSON.stringify({
          skillVersionIds: next.map((skill) => skill.version_id),
        }),
      });
      setActiveSkills(saved);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "更新 Skill 失败");
      void open(current);
    }
  }

  async function uploadFiles(fileList: FileList | null) {
    if (!current || !fileList?.length) return;
    setUploading(true);
    setError("");
    try {
      for (const file of Array.from(fileList)) {
        const form = new FormData();
        form.append("file", file);
        const response = await fetch(`/api/v1/conversations/${current}/attachments`, {
          method: "POST",
          credentials: "include",
          headers: { "x-csrf-token": decodeURIComponent(csrf()) },
          body: form,
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error?.message ?? "上传失败");
        setPendingFiles((items) => [...items, data as AttachmentMeta]);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "上传失败");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!current || run) return;
    const value = text.trim();
    if (!value && !pendingFiles.length) return;
    const attachments = pendingFiles;
    setText("");
    setPendingFiles([]);
    setError("");
    setShowSkills(false);
    setMessages((items) => [
      ...items,
      {
        id: localId(),
        role: "user",
        content: {
          type: attachments.length ? "multipart" : "text",
          text: value,
          attachments,
        },
      },
    ]);
    try {
      const started = await api<{ runId: string; eventsUrl: string }>(
        `/conversations/${current}/runs`,
        {
          method: "POST",
          body: JSON.stringify({
            message: value,
            attachmentIds: attachments.map((item) => item.id),
          }),
        },
      );
      setRun(started.runId);
      setStream("");
      setToolLogs([]);
      setStreamArtifacts([]);
      let finished = false;
      const events = new EventSource(started.eventsUrl);
      const finish = () => {
        if (finished) return;
        finished = true;
        events.close();
        setRun(undefined);
      };
      events.addEventListener("assistant.delta", (event) => {
        try {
          const delta = JSON.parse((event as MessageEvent).data).delta;
          if (typeof delta === "string") setStream((previous) => previous + delta);
        } catch {
          /* ignore malformed proxy chunks */
        }
      });
      events.addEventListener("tool.started", (event) => {
        try {
          const data = JSON.parse((event as MessageEvent).data) as {
            toolName?: string;
            args?: unknown;
          };
          const detail =
            data.args && typeof data.args === "object"
              ? JSON.stringify(data.args).slice(0, 120)
              : "";
          setToolLogs((items) => [
            ...items,
            `⚙ ${data.toolName ?? "tool"}${detail ? ` ${detail}` : ""}`,
          ]);
        } catch {
          setToolLogs((items) => [...items, "⚙ tool"]);
        }
      });
      events.addEventListener("tool.completed", (event) => {
        try {
          const data = JSON.parse((event as MessageEvent).data) as {
            toolName?: string;
            isError?: boolean;
          };
          setToolLogs((items) => [
            ...items,
            `${data.isError ? "✗" : "✓"} ${data.toolName ?? "tool"}`,
          ]);
        } catch {
          /* ignore */
        }
      });
      events.addEventListener("artifacts.ready", (event) => {
        try {
          const data = JSON.parse((event as MessageEvent).data) as {
            artifacts?: ArtifactMeta[];
          };
          if (data.artifacts?.length) setStreamArtifacts(data.artifacts);
        } catch {
          /* ignore */
        }
      });
      events.addEventListener("run.completed", () => {
        finish();
        void open(current);
        void api<Conversation[]>("/conversations").then(setConversations);
      });
      events.addEventListener("run.failed", () => {
        finish();
        setError("生成失败，请检查模型连接后重试。");
      });
      events.addEventListener("runtime.error", () => {
        finish();
        setError("生成失败，请检查模型连接后重试。");
      });
      events.onerror = () => {
        if (finished) events.close();
      };
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "发送失败");
      setRun(undefined);
    }
  }

  async function stop() {
    if (run) await api(`/runs/${run}/cancel`, { method: "POST" });
    setRun(undefined);
  }

  async function removeConversation(id: string) {
    if (run && current === id) return;
    if (!window.confirm("确定删除该对话？")) return;
    setError("");
    try {
      await api(`/conversations/${id}`, { method: "DELETE" });
      const next = conversations.filter((item) => item.id !== id);
      setConversations(next);
      if (current === id) {
        setCurrent(undefined);
        setMessages([]);
        setWorkspaceFiles([]);
        setStream("");
        setToolLogs([]);
        setStreamArtifacts([]);
        if (next[0]) await open(next[0].id);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "删除失败");
    }
  }

  return (
    <AppShell>
      <div className="chat-workspace">
        <aside className="conversation-panel">
          <button
            className="primary-button new-chat"
            onClick={() => void create()}
            disabled={!models.length || creating}
          >
            <span>＋</span> {creating ? "创建中…" : "新建对话"}
          </button>
          <div className="conversation-heading">
            <span>最近对话</span>
            <small>{conversations.length}</small>
          </div>
          <div className="conversation-list">
            {conversations.map((conversation) => (
              <div
                className={`conversation-item${conversation.id === current ? " active" : ""}`}
                key={conversation.id}
              >
                <button
                  className="conversation-open"
                  type="button"
                  onClick={() => void open(conversation.id)}
                >
                  <span className="conversation-icon">◌</span>
                  <span>
                    <strong>{conversation.title}</strong>
                    <small>{conversation.agent_name}</small>
                  </span>
                </button>
                <button
                  className="conversation-delete"
                  type="button"
                  title="删除对话"
                  disabled={Boolean(run && current === conversation.id)}
                  onClick={(event) => {
                    event.stopPropagation();
                    void removeConversation(conversation.id);
                  }}
                >
                  ×
                </button>
              </div>
            ))}
            {!loading && !conversations.length && (
              <div className="empty-list">
                还没有对话
                <br />
                <small>点击上方按钮开始</small>
              </div>
            )}
          </div>
        </aside>

        <section className="chat-main">
          <header className="chat-header">
            <div className="agent-avatar">✦</div>
            <div>
              <strong>{activeConversation?.agent_name ?? "普通对话"}</strong>
              <small>
                <span className="status-dot" />{" "}
                {locked
                  ? "智能体锁定配置"
                  : activeConversation?.model_name ?? models[0]?.name ?? "等待模型配置"}
              </small>
            </div>
            <Link className="icon-button" href="/agents" aria-label="智能体广场">
              •••
            </Link>
          </header>

          <div
            ref={feedRef}
            className={`message-feed ${!messages.length && !stream ? "empty" : ""}`}
          >
            {!messages.length && !stream && !loading && (
              <div className="welcome-state">
                <div className="welcome-orb">✦</div>
                <p className="page-eyebrow">ENTERPRISE INTELLIGENCE</p>
                <h1>{activeConversation ? "开始新的探索" : "今天想解决什么问题？"}</h1>
                <p>
                  普通对话可随时切换模型与 Skill、上传文件；智能体对话使用管理员锁定的人设与技能。
                </p>
                {!current && (
                  <button className="primary-button" onClick={() => void create()}>
                    创建第一个普通对话
                  </button>
                )}
                {current && (
                  <div className="prompt-grid">
                    {["总结一份业务报告", "帮我拆解这个复杂问题", "使用企业知识生成方案"].map(
                      (prompt) => (
                        <button key={prompt} onClick={() => setText(prompt)}>
                          {prompt}
                          <span>↗</span>
                        </button>
                      ),
                    )}
                  </div>
                )}
              </div>
            )}
            {messages
              .filter((message) => message.content.type !== "skill")
              .map((message) => (
                <article className={`message ${message.role}`} key={message.id}>
                  <div className="message-avatar">
                    {message.role === "user" ? "你" : "✦"}
                  </div>
                  <div className="message-body">
                    <b>
                      {message.role === "user"
                        ? "你"
                        : activeConversation?.agent_name ?? "AI"}
                    </b>
                    {!!message.content.attachments?.length && (
                      <div className="message-attachments">
                        {message.content.attachments.map((file) =>
                          file.kind === "image" ? (
                            <a
                              key={file.id}
                              className="message-image"
                              href={
                                file.url ??
                                `/api/v1/conversations/${current}/attachments/${file.id}`
                              }
                              target="_blank"
                              rel="noreferrer"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={
                                  file.url ??
                                  `/api/v1/conversations/${current}/attachments/${file.id}`
                                }
                                alt={file.filename}
                              />
                            </a>
                          ) : (
                            <span className="file-chip" key={file.id}>
                              📄 {file.filename}
                            </span>
                          ),
                        )}
                      </div>
                    )}
                    {!!message.content.artifacts?.length && (
                      <div className="message-artifacts">
                        {message.content.artifacts.map((file) => (
                          <a
                            key={file.path}
                            className="file-chip download"
                            href={file.url}
                            download={file.filename}
                          >
                            ⬇ {file.filename}
                            <small>{Math.max(1, Math.round(file.size / 1024))} KB</small>
                          </a>
                        ))}
                      </div>
                    )}
                    {message.content.text ? (
                      <ReactMarkdown>{message.content.text}</ReactMarkdown>
                    ) : null}
                  </div>
                </article>
              ))}
            {!!toolLogs.length && (
              <article className="message system tool-trace">
                <div className="message-avatar">⚙</div>
                <div className="message-body">
                  <b>工具调用</b>
                  <ul>
                    {toolLogs.map((line, index) => (
                      <li key={`${line}-${index}`}>{line}</li>
                    ))}
                  </ul>
                </div>
              </article>
            )}
            {stream && (
              <article className="message assistant">
                <div className="message-avatar">✦</div>
                <div className="message-body">
                  <b>{activeConversation?.agent_name ?? "AI"}</b>
                  {!!streamArtifacts.length && (
                    <div className="message-artifacts">
                      {streamArtifacts.map((file) => (
                        <a
                          key={file.path}
                          className="file-chip download"
                          href={file.url}
                          download={file.filename}
                        >
                          ⬇ {file.filename}
                          <small>{Math.max(1, Math.round(file.size / 1024))} KB</small>
                        </a>
                      ))}
                    </div>
                  )}
                  <ReactMarkdown>{stream}</ReactMarkdown>
                  <i className="cursor" />
                </div>
              </article>
            )}
            {error && <p className="error notice">{error}</p>}
          </div>

          {!!workspaceFiles.length && (
            <div className="workspace-bar">
              <span>本对话文件</span>
              <div className="workspace-files">
                {workspaceFiles.map((file) => (
                  <a
                    key={file.path}
                    className="file-chip download"
                    href={file.url}
                    download={file.filename}
                    title={file.path}
                  >
                    ⬇ {file.filename}
                  </a>
                ))}
              </div>
            </div>
          )}

          <form className="composer" onSubmit={send}>
            {!!pendingFiles.length && (
              <div className="attachment-strip">
                {pendingFiles.map((file) => (
                  <div className="pending-file" key={file.id}>
                    {file.kind === "image" ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={file.url} alt={file.filename} />
                    ) : (
                      <span>📄</span>
                    )}
                    <small>{file.filename}</small>
                    <button
                      type="button"
                      aria-label="移除附件"
                      onClick={() =>
                        setPendingFiles((items) => items.filter((item) => item.id !== file.id))
                      }
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="composer-box">
              <div className="composer-toolbar">
                <label className="composer-model">
                  <span>模型</span>
                  <select
                    value={activeModelId || models[0]?.id || ""}
                    disabled={!current || locked || !!run}
                    onChange={(event) => void changeModel(event.target.value)}
                  >
                    {models.map((model) => (
                      <option value={model.id} key={model.id}>
                        {model.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="composer-skills">
                  <button
                    type="button"
                    className="secondary-button skill-toggle"
                    disabled={!current}
                    onClick={() => setShowSkills((value) => !value)}
                  >
                    ⌁ Skill {activeSkills.length ? `(${activeSkills.length})` : ""}
                    {locked ? " · 锁定" : ""}
                  </button>
                  {showSkills && (
                    <div className="skill-popover">
                      {locked ? (
                        <>
                          <p>智能体已锁定以下 Skill，对话中不可修改。</p>
                          {activeSkills.map((skill) => (
                            <span className="skill-badge" key={skill.version_id}>
                              {skill.name}
                            </span>
                          ))}
                          {!activeSkills.length && <small>未绑定 Skill</small>}
                        </>
                      ) : (
                        <>
                          <p>为本对话启用生产 Skill</p>
                          {skills.map((skill) => {
                            const checked = activeSkills.some(
                              (item) => item.version_id === skill.version_id,
                            );
                            return (
                              <label key={skill.version_id} className={checked ? "checked" : ""}>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => void toggleSkill(skill.version_id)}
                                />
                                <span>
                                  {skill.name}
                                  <small>{skill.version}</small>
                                </span>
                              </label>
                            );
                          })}
                          {!skills.length && <small>暂无生产 Skill</small>}
                        </>
                      )}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="secondary-button attach-button"
                  disabled={!current || !!run || uploading}
                  onClick={() => fileRef.current?.click()}
                >
                  {uploading ? "上传中…" : "附件"}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  accept=".txt,.md,.csv,.json,.xml,.html,.log,.pdf,image/png,image/jpeg,image/webp,image/gif,text/plain,text/markdown,text/csv,application/json,application/pdf"
                  hidden
                  onChange={(event) => void uploadFiles(event.target.files)}
                />
              </div>
              {!!activeSkills.length && (
                <div className="active-skill-chips">
                  {activeSkills.map((skill) => (
                    <span className="skill-badge" key={skill.version_id}>
                      {skill.name}
                    </span>
                  ))}
                </div>
              )}
              <div className="composer-input-row">
                <textarea
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder={current ? "输入消息，或上传文本/图片…" : "请先创建一个对话"}
                  disabled={!current}
                  rows={2}
                />
                {run ? (
                  <button
                    className="send-button stop"
                    type="button"
                    onClick={() => void stop()}
                    aria-label="Stop"
                  >
                    ■
                  </button>
                ) : (
                  <button
                    className="send-button"
                    disabled={!current || (!text.trim() && !pendingFiles.length)}
                    aria-label="Send"
                  >
                    ↑
                  </button>
                )}
              </div>
            </div>
            <small>
              Enter 发送 · Shift + Enter 换行 · 支持文本/PDF/图片附件 · AI 生成内容可能存在误差
            </small>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
