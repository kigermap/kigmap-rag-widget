import { useEffect, useRef, useState } from "react";
import type { KigmapRAGConfig } from "../sdk";
import { renderMarkdown } from "../lib/markdown";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  question?: string; // The user question this answer responds to
  citations?: { document_title: string; heading?: string | null; score: number; snippet: string }[];
  isStreaming?: boolean;
  feedback?: -1 | 0 | 1; // -1 negative, 0 neutral, 1 positive
}

async function sha256Hex(data: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hmacSha256Hex(key: string, data: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(data));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

interface Props {
  config: KigmapRAGConfig;
  onClose: () => void;
}

export function WidgetChat({ config, onClose }: Props) {
  const color = config.primaryColor || "#6366f1";
  const greeting = config.greeting || "你好！我是 Kigurumi 知识助手 🎭\n有什么想了解的？";
  const quickQs = config.quickQuestions || ["什么是 Kigurumi？", "如何选择头壳工坊？", "出行需要准备什么？"];

  const [messages, setMessages] = useState<Message[]>([
    { id: "welcome", role: "assistant", content: greeting },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight);
  }, [messages]);

  async function handleFeedback(msg: Message, score: -1 | 1) {
    // Optimistic UI update
    setMessages((p) => p.map((m) => m.id === msg.id ? { ...m, feedback: score } : m));

    try {
      const body = JSON.stringify({
        question: msg.question || "",
        answer: msg.content,
        feedback_score: score,
        feedback_note: null,
      });
      const path = "/open/v1/feedback";
      const ts = Math.floor(Date.now() / 1000).toString();
      const nonce = crypto.randomUUID();
      const bodySha = await sha256Hex(body);
      const payload = ["POST", path, ts, nonce, bodySha].join("\n");
      const signature = await hmacSha256Hex(config.secretKey, payload);
      const base = config.baseUrl || "";

      await fetch(`${base}${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Public-Key": config.publicKey,
          "X-Timestamp": ts,
          "X-Nonce": nonce,
          "X-Body-SHA256": bodySha,
          "X-Signature": signature,
        },
        body,
      });
    } catch {
      // Silently fail — feedback is best-effort
    }
  }

  const onStateChange = (config as any)._onStateChange as ((state: string) => void) | undefined;

  async function send(question: string) {
    if (!question.trim() || loading) return;
    const userMsg: Message = { id: Date.now().toString(), role: "user", content: question };
    const aId = (Date.now() + 1).toString();
    setMessages((p) => [...p, userMsg]);
    setInput("");
    setLoading(true);
    onStateChange?.("thinking");

    try {
      const body = JSON.stringify({ question, top_k: 6 });
      const path = "/open/v1/query";
      const ts = Math.floor(Date.now() / 1000).toString();
      const nonce = crypto.randomUUID();
      const bodySha = await sha256Hex(body);
      const payload = ["POST", path, ts, nonce, bodySha].join("\n");
      const signature = await hmacSha256Hex(config.secretKey, payload);
      const base = config.baseUrl || "";

      const res = await fetch(`${base}${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Public-Key": config.publicKey,
          "X-Timestamp": ts,
          "X-Nonce": nonce,
          "X-Body-SHA256": bodySha,
          "X-Signature": signature,
        },
        body,
      });

      if (!res.ok) {
        const err = await res.text();
        let detail = "请求失败";
        try { detail = JSON.parse(err).detail || detail; } catch {}
        setMessages((p) => [...p, { id: aId, role: "assistant", content: `⚠️ ${detail}` }]);
        return;
      }

      const data = await res.json();
      const answer: string = data.answer || "暂时无法回答。";
      const citations = data.citations || [];

      // Add empty message then type
      setMessages((p) => [...p, { id: aId, role: "assistant", content: "", question, citations, isStreaming: true }]);
      onStateChange?.("talking");

      const chars = [...answer];
      let displayed = "";
      for (const ch of chars) {
        displayed += ch;
        const t = displayed;
        setMessages((p) => p.map((m) => m.id === aId ? { ...m, content: t } : m));
        await new Promise((r) => setTimeout(r, /[\s，。！？\n]/.test(ch) ? 10 : 18));
      }
      setMessages((p) => p.map((m) => m.id === aId ? { ...m, isStreaming: false } : m));
    } catch {
      setMessages((p) => [...p, { id: aId, role: "assistant", content: "⚠️ 网络错误，请稍后重试。" }]);
    } finally {
      setLoading(false);
      onStateChange?.("idle");
    }
  }

  return (
    <div className="krw-chat">
      {/* Header */}
      <div className="krw-chat-header" style={{ backgroundColor: color }}>
        <div className="krw-chat-header-info">
          <img src="https://kighub.cn/favicon.ico" alt="" className="krw-chat-logo" />
          <div>
            <div className="krw-chat-title">小K助手</div>
            <div className="krw-chat-subtitle">KigerMap 智能问答</div>
          </div>
        </div>
        <button className="krw-chat-close" onClick={onClose}>
          <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
        </button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="krw-chat-body">
        {messages.map((msg) => (
          <div key={msg.id} className={`krw-msg ${msg.role === "user" ? "krw-msg-user" : "krw-msg-bot"}`}>
            <div className={`krw-msg-bubble ${msg.role === "user" ? "krw-msg-bubble-user" : "krw-msg-bubble-bot"}`} style={msg.role === "user" ? { backgroundColor: color } : undefined}>
              <div className="krw-msg-text">{msg.role === "user" ? msg.content : <span dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }} />}{msg.isStreaming && <span className="krw-cursor">▊</span>}</div>
            </div>
            {msg.role === "assistant" && msg.citations && msg.citations.length > 0 && !msg.isStreaming && (
              <div className="krw-citations">
                {msg.citations.map((c, i) => (
                  <span key={i} className="krw-citation-tag">📄 {c.document_title}</span>
                ))}
              </div>
            )}
            {msg.role === "assistant" && msg.content && !msg.isStreaming && msg.id !== "welcome" && (
              <div className="krw-feedback">
                <button
                  className={`krw-feedback-btn ${msg.feedback === 1 ? "krw-feedback-active-up" : ""}`}
                  onClick={() => handleFeedback(msg, 1)}
                  disabled={msg.feedback !== undefined}
                  title="回答有帮助"
                >👍</button>
                <button
                  className={`krw-feedback-btn ${msg.feedback === -1 ? "krw-feedback-active-down" : ""}`}
                  onClick={() => handleFeedback(msg, -1)}
                  disabled={msg.feedback !== undefined}
                  title="回答需改进"
                >👎</button>
                {msg.feedback !== undefined && (
                  <span className="krw-feedback-thanks">
                    {msg.feedback > 0 ? "感谢反馈！" : "已记录，我们会改进"}
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
        {loading && messages[messages.length - 1]?.role === "user" && (
          <div className="krw-msg krw-msg-bot">
            <div className="krw-msg-bubble krw-msg-bubble-bot">
              <div className="krw-typing">
                <span /><span /><span />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Quick Questions */}
      {messages.length <= 1 && (
        <div className="krw-quick">
          {quickQs.map((q) => (
            <button key={q} className="krw-quick-btn" onClick={() => send(q)} style={{ borderColor: color + "40", color }}>{q}</button>
          ))}
        </div>
      )}

      {/* Input */}
      <form className="krw-input-bar" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="输入你的问题..."
          className="krw-input"
          disabled={loading}
        />
        <button type="submit" className="krw-send-btn" style={{ backgroundColor: color }} disabled={loading || !input.trim()}>
          <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" /></svg>
        </button>
      </form>
      <div className="krw-powered">
        <a href="https://kighub.cn" target="_blank" rel="noopener noreferrer">
          <img src="https://kighub.cn/favicon.ico" alt="" className="krw-powered-logo" />
          KigerMap
        </a>
      </div>
    </div>
  );
}
