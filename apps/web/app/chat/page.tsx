"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { AppShell } from "../../components/app-shell";
import { api } from "../../lib/api";

type Model = { id: string; name: string; model_name: string };
type Skill = { version_id: string; name: string; version: string; status: string };
type Conversation = { id: string; title: string; agent_name: string; type?: "general" | "agent"; model_name?: string };
type Message = {
  id: string;
  role: string;
  content: { type?: string; text?: string; skillId?: string };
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
  const [text, setText] = useState("");
  const [stream, setStream] = useState("");
  const [run, setRun] = useState<string>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState("");
  const feedRef = useRef<HTMLDivElement>(null);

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
  }, [messages, stream]);

  async function open(id: string) {
    setCurrent(id);
    setStream("");
    setMessages(await api(`/conversations/${id}/messages`));
  }

  async function create() {
    const modelId = selectedModel || models[0]?.id;
    if (!modelId) return;
    const conversation = await api<Conversation>("/conversations", {
      method: "POST",
      body: JSON.stringify({ type: "general", modelId, skillVersionIds: selectedSkills }),
    });
    setConversations((value) => [conversation, ...value]);
    setShowCreate(false);
    setSelectedSkills([]);
    await open(conversation.id);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!current || !text.trim() || run) return;
    const value = text.trim();
    setText("");
    setError("");
    setMessages((items) => [
      ...items,
      { id: localId(), role: "user", content: { text: value } },
    ]);
    try {
      const started = await api<{ runId: string; eventsUrl: string }>(
        `/conversations/${current}/runs`,
        { method: "POST", body: JSON.stringify({ message: value }) },
      );
      setRun(started.runId);
      setStream("");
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
      events.addEventListener("run.completed", () => {
        finish();
        void open(current);
        void api<Conversation[]>("/conversations").then(setConversations);
      });
      events.addEventListener("run.failed", () => {
        finish();
        setError("生成失败，请检查模型连接后重试。");
      });
      events.onerror = () => {
        if (finished) events.close();
      };
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "发送失败");
    }
  }

  async function stop() {
    if (run) await api(`/runs/${run}/cancel`, { method: "POST" });
    setRun(undefined);
  }

  const activeConversation = conversations.find((item) => item.id === current);
  return (
    <AppShell>
      <div className="chat-workspace">
        <aside className="conversation-panel">
          <button className="primary-button new-chat" onClick={() => setShowCreate(true)} disabled={!models.length}>
            <span>＋</span> 新建对话
          </button>
          <div className="conversation-heading">
            <span>最近对话</span>
            <small>{conversations.length}</small>
          </div>
          <div className="conversation-list">
            {conversations.map((conversation) => (
              <button
                className={conversation.id === current ? "active" : ""}
                key={conversation.id}
                onClick={() => open(conversation.id)}
              >
                <span className="conversation-icon">◌</span>
                <span>
                  <strong>{conversation.title}</strong>
                  <small>{conversation.agent_name}</small>
                </span>
              </button>
            ))}
            {!loading && !conversations.length && (
              <div className="empty-list">还没有对话<br /><small>点击上方按钮开始</small></div>
            )}
          </div>
        </aside>

        <section className="chat-main">
          <header className="chat-header">
            <div className="agent-avatar">✦</div>
            <div>
              <strong>{activeConversation?.agent_name ?? "普通对话"}</strong>
              <small><span className="status-dot" /> {activeConversation?.type === "agent" ? "智能体专属配置" : activeConversation?.model_name ?? models[0]?.name ?? "等待模型配置"}</small>
            </div>
            <Link className="icon-button" href="/agents" aria-label="智能体广场">•••</Link>
          </header>

          <div ref={feedRef} className={`message-feed ${!messages.length && !stream ? "empty" : ""}`}>
            {!messages.length && !stream && !loading && (
              <div className="welcome-state">
                <div className="welcome-orb">✦</div>
                <p className="page-eyebrow">ENTERPRISE INTELLIGENCE</p>
                <h1>{activeConversation ? "开始新的探索" : "今天想解决什么问题？"}</h1>
                <p>自由选择模型和通用 Skill 进行探索；垂直业务工作请前往智能体广场。</p>
                {!current && <button className="primary-button" onClick={() => setShowCreate(true)}>创建第一个普通对话</button>}
                {current && (
                  <div className="prompt-grid">
                    {["总结一份业务报告", "帮我拆解这个复杂问题", "使用企业知识生成方案"].map((prompt) => (
                      <button key={prompt} onClick={() => setText(prompt)}>{prompt}<span>↗</span></button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {messages
              .filter((message) => message.content.type !== "skill")
              .map((message) => (
              <article className={`message ${message.role}`} key={message.id}>
                <div className="message-avatar">{message.role === "user" ? "你" : "✦"}</div>
                <div className="message-body">
                  <b>{message.role === "user" ? "你" : activeConversation?.agent_name ?? "AI"}</b>
                  <ReactMarkdown>{message.content.text ?? ""}</ReactMarkdown>
                </div>
              </article>
            ))}
            {stream && (
              <article className="message assistant">
                <div className="message-avatar">✦</div>
                <div className="message-body"><b>{activeConversation?.agent_name ?? "AI"}</b><ReactMarkdown>{stream}</ReactMarkdown><i className="cursor" /></div>
              </article>
            )}
            {error && <p className="error notice">{error}</p>}
          </div>

          <form className="composer" onSubmit={send}>
            <div className="composer-box">
              <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder={current ? "输入消息…" : "请先创建一个对话"}
                disabled={!current}
                rows={2}
              />
              {run ? (
                <button className="send-button stop" type="button" onClick={stop} aria-label="Stop">■</button>
              ) : (
                <button className="send-button" disabled={!current || !text.trim()} aria-label="Send">↑</button>
              )}
            </div>
            <small>Enter 发送 · Shift + Enter 换行 · AI 生成内容可能存在误差</small>
          </form>
        </section>
      </div>
      {showCreate && <div className="modal-backdrop" onMouseDown={() => setShowCreate(false)}><section className="create-dialog" onMouseDown={(event) => event.stopPropagation()}><p className="page-eyebrow">GENERAL CHAT</p><h2>新建普通对话</h2><p>普通对话不绑定智能体，你可以自由选择模型并搭配已发布的通用 Skill。</p><label>使用模型<select value={selectedModel || models[0]?.id || ""} onChange={(event) => setSelectedModel(event.target.value)}>{models.map((model) => <option value={model.id} key={model.id}>{model.name} · {model.model_name}</option>)}</select></label><div className="skill-picker"><span>选择 Skill（可选）</span>{skills.map((skill) => <label key={skill.version_id} className={selectedSkills.includes(skill.version_id) ? "checked" : ""}><input type="checkbox" checked={selectedSkills.includes(skill.version_id)} onChange={() => setSelectedSkills((items) => items.includes(skill.version_id) ? items.filter((id) => id !== skill.version_id) : [...items, skill.version_id])} /><span>⌁ {skill.name}<small>{skill.version}</small></span></label>)}</div><div className="dialog-actions"><button className="secondary-button" onClick={() => setShowCreate(false)}>取消</button><button className="primary-button" onClick={create}>创建对话</button></div></section></div>}
    </AppShell>
  );
}
