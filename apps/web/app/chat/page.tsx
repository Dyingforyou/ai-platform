"use client";
import { useEffect, useState, type FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import { api } from "../../lib/api";
type Agent = { id: string; name: string; model_name: string };
type Conversation = { id: string; title: string; agent_name: string };
type Message = {
  id: string;
  role: string;
  content: { type?: string; text?: string; skillId?: string };
};
export default function Chat() {
  const [agents, setAgents] = useState<Agent[]>([]),
    [conversations, setConversations] = useState<Conversation[]>([]),
    [current, setCurrent] = useState<string>(),
    [messages, setMessages] = useState<Message[]>([]),
    [text, setText] = useState(""),
    [stream, setStream] = useState(""),
    [run, setRun] = useState<string>(),
    [error, setError] = useState("");
  useEffect(() => {
    void Promise.all([
      api<Agent[]>("/agents"),
      api<Conversation[]>("/conversations"),
    ])
      .then(([a, c]) => {
        setAgents(a);
        setConversations(c);
        if (c[0]) void open(c[0].id);
      })
      .catch(
        (e) =>
          (location.href = e.message.includes("Authentication")
            ? "/login"
            : location.href),
      );
  }, []);
  async function open(id: string) {
    setCurrent(id);
    setMessages(await api(`/conversations/${id}/messages`));
  }
  async function create() {
    if (!agents[0]) return;
    const c = await api<Conversation>("/conversations", {
      method: "POST",
      body: JSON.stringify({ agentId: agents[0].id }),
    });
    setConversations((v) => [c, ...v]);
    await open(c.id);
  }
  async function send(e: FormEvent) {
    e.preventDefault();
    if (!current || !text.trim()) return;
    const value = text;
    setText("");
    setMessages((v) => [
      ...v,
      { id: crypto.randomUUID(), role: "user", content: { text: value } },
    ]);
    const started = await api<{ runId: string; eventsUrl: string }>(
      `/conversations/${current}/runs`,
      { method: "POST", body: JSON.stringify({ message: value }) },
    );
    setRun(started.runId);
    setStream("");
    const events = new EventSource(started.eventsUrl);
    events.addEventListener("assistant.delta", (event) =>
      setStream((v) => v + JSON.parse((event as MessageEvent).data).delta),
    );
    events.addEventListener("run.completed", () => {
      events.close();
      setRun(undefined);
      void open(current);
      void api<Conversation[]>("/conversations").then(setConversations);
    });
    events.addEventListener("run.failed", () => {
      events.close();
      setRun(undefined);
      setError("生成失败，请检查模型连接。");
    });
  }
  async function stop() {
    if (run) await api(`/runs/${run}/cancel`, { method: "POST" });
    setRun(undefined);
  }
  return (
    <div className="shell">
      <aside>
        <h2>Enterprise AI</h2>
        <button onClick={create}>＋ New Chat</button>
        {conversations.map((c) => (
          <button
            className={c.id === current ? "selected" : ""}
            key={c.id}
            onClick={() => open(c.id)}
          >
            <strong>{c.title}</strong>
            <small>{c.agent_name}</small>
          </button>
        ))}
      </aside>
      <section className="chat">
        <header>
          <div>
            <strong>{agents[0]?.name ?? "General Assistant"}</strong>
            <small>{agents[0]?.model_name}</small>
          </div>
          <a href="/settings/models">Settings</a>
        </header>
        <div className="messages">
          {messages.map((m) => (
            <article className={m.role} key={m.id}>
              <b>{m.role === "user" ? "你" : "AI"}</b>
              {m.content.type === "skill" ? (
                <span className="skill-badge">Skill · {m.content.skillId}</span>
              ) : (
                <ReactMarkdown>{m.content.text ?? ""}</ReactMarkdown>
              )}
            </article>
          ))}
          {stream && (
            <article className="assistant">
              <b>AI</b>
              <ReactMarkdown>{stream}</ReactMarkdown>
              <i className="cursor" />
            </article>
          )}
          {error && <p className="error">{error}</p>}
        </div>
        <form className="composer" onSubmit={send}>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="输入消息…"
          />
          {run ? (
            <button type="button" onClick={stop}>
              Stop
            </button>
          ) : (
            <button>Send</button>
          )}
        </form>
      </section>
    </div>
  );
}
