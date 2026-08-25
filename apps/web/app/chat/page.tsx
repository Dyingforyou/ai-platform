"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { AppShell } from "../../components/app-shell";
import { api } from "../../lib/api";

type Agent = { id: string; name: string; model_name: string };
type Conversation = { id: string; title: string; agent_name: string };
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
  const [agents, setAgents] = useState<Agent[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [current, setCurrent] = useState<string>();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [stream, setStream] = useState("");
  const [run, setRun] = useState<string>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void Promise.all([
      api<Agent[]>("/agents"),
      api<Conversation[]>("/conversations"),
    ])
      .then(([agentList, conversationList]) => {
        setAgents(agentList);
        setConversations(conversationList);
        if (conversationList[0]) void open(conversationList[0].id);
      })
      .catch(() => (location.href = "/login"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, stream]);

  async function open(id: string) {
    setCurrent(id);
    setStream("");
    setMessages(await api(`/conversations/${id}/messages`));
  }

  async function create() {
    if (!agents[0]) return;
    const conversation = await api<Conversation>("/conversations", {
      method: "POST",
      body: JSON.stringify({ agentId: agents[0].id }),
    });
    setConversations((value) => [conversation, ...value]);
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
          <button className="primary-button new-chat" onClick={create} disabled={!agents.length}>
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
              <strong>{agents[0]?.name ?? "General Assistant"}</strong>
              <small><span className="status-dot" /> {agents[0]?.model_name ?? "等待模型配置"}</small>
            </div>
            <Link className="icon-button" href="/settings/agents" aria-label="智能体设置">•••</Link>
          </header>

          <div className={`message-feed ${!messages.length && !stream ? "empty" : ""}`}>
            {!messages.length && !stream && !loading && (
              <div className="welcome-state">
                <div className="welcome-orb">✦</div>
                <p className="page-eyebrow">ENTERPRISE INTELLIGENCE</p>
                <h1>{activeConversation ? "开始新的探索" : "今天想解决什么问题？"}</h1>
                <p>与企业智能体对话，调用已发布的技能和私有模型，安全地完成复杂工作。</p>
                {!current && <button className="primary-button" onClick={create}>创建第一个对话</button>}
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
                  <b>{message.role === "user" ? "你" : agents[0]?.name ?? "AI"}</b>
                  <ReactMarkdown>{message.content.text ?? ""}</ReactMarkdown>
                </div>
              </article>
            ))}
            {stream && (
              <article className="message assistant">
                <div className="message-avatar">✦</div>
                <div className="message-body"><b>{agents[0]?.name ?? "AI"}</b><ReactMarkdown>{stream}</ReactMarkdown><i className="cursor" /></div>
              </article>
            )}
            {error && <p className="error notice">{error}</p>}
            <div ref={endRef} />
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
    </AppShell>
  );
}
