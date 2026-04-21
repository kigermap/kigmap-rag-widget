import { useState, useEffect, useRef, useCallback } from "react";
import type { KigmapRAGConfig } from "../sdk";
import { renderMarkdown } from "../lib/markdown";
import "./widget.css";

interface Props { config: KigmapRAGConfig; }

async function sha256Hex(d: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(d));
  return Array.from(new Uint8Array(b)).map(v => v.toString(16).padStart(2, "0")).join("");
}
async function hmacSha256Hex(k: string, d: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(k), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(d));
  return Array.from(new Uint8Array(s)).map(v => v.toString(16).padStart(2, "0")).join("");
}

/**
 * HK416 motion map:
 * idle[0] = daiji_idle_01 (breathing)
 * ""[0]  = login      → greeting/entrance
 * ""[1]  = shake      → surprised/angry
 * ""[2]  = touch_1    → happy
 * ""[3]  = touch_2    → shy
 * ""[4]  = touch_3    → pleased
 * ""[5]  = touch_4    → talking
 * ""[6]  = touch_5    → excited
 * ""[7]  = wait_1     → thinking
 * ""[8]  = wait_2     → bored
 * ""[9]  = wedding    → special happy
 * ""[10] = wedding_touch → special shy
 */

const REACTIONS = [
  { emoji: "😊", label: "开心", group: "", index: 2, bubble: "嘿嘿~ 谢谢你！" },
  { emoji: "😳", label: "害羞", group: "", index: 3, bubble: "哎呀...别这样啦..." },
  { emoji: "😤", label: "生气", group: "", index: 1, bubble: "哼！不理你了！" },
  { emoji: "🥰", label: "喜欢", group: "", index: 9, bubble: "最喜欢你了~" },
  { emoji: "😴", label: "无聊", group: "", index: 8, bubble: "好无聊啊...问我点什么吧" },
  { emoji: "✨", label: "兴奋", group: "", index: 6, bubble: "太棒了！！" },
];

const IDLE_BUBBLES = [
  "有什么想问的吗？🎭",
  "点击我可以互动哦~",
  "试试问我关于 Kigurumi 的问题吧！",
  "无聊了...来聊聊天？",
  "我知道很多偶装文化的知识哦~",
];

export function Live2DApp({ config }: Props) {
  const pos = config.position || "right";
  const color = config.primaryColor || "#6366f1";
  const modelUrl = config.modelUrl || "/models/HK416-1-normal/model.json";

  const [chatOpen, setChatOpen] = useState(false);
  const [answer, setAnswer] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [bubble, setBubble] = useState(config.greeting || "你好~ 有什么想问的？🎭");
  const [showReactions, setShowReactions] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef<any>(null);
  const l2dReady = useRef(false);
  const idleTimer = useRef<ReturnType<typeof setInterval>>();

  // Show bubble temporarily
  const flash = useCallback((text: string, ms = 3000) => {
    setBubble(text);
    setTimeout(() => setBubble(""), ms);
  }, []);

  // Random idle bubble
  useEffect(() => {
    idleTimer.current = setInterval(() => {
      if (!loading && !isStreaming && !chatOpen) {
        const msg = IDLE_BUBBLES[Math.floor(Math.random() * IDLE_BUBBLES.length)];
        flash(msg, 4000);
        // Random idle motion
        const m = modelRef.current;
        if (m) {
          try {
            const idleMotions = [7, 8, 4]; // wait_1, wait_2, touch_3
            m.motion("", idleMotions[Math.floor(Math.random() * idleMotions.length)]);
          } catch {}
        }
      }
    }, 12000);
    return () => clearInterval(idleTimer.current);
  }, [loading, isStreaming, chatOpen, flash]);

  // Hide greeting after 4s
  useEffect(() => {
    const t = setTimeout(() => { if (!chatOpen) setBubble(""); }, 4000);
    return () => clearTimeout(t);
  }, [chatOpen]);

  // Load Live2D
  useEffect(() => {
    if (l2dReady.current || !canvasRef.current) return;
    l2dReady.current = true;
    (async () => {
      try {
        const { Live2DModel } = await import("pixi-live2d-display/cubism2");
        const PIXI = await import("pixi.js");
        if (!(Live2DModel as any)._tr) {
          (Live2DModel as any).registerTicker(PIXI.Ticker);
          (Live2DModel as any)._tr = true;
        }
        const W = 300, H = 500;
        const app = new PIXI.Application({ width: W, height: H, backgroundAlpha: 0 });
        const cv = app.view as unknown as HTMLCanvasElement;
        cv.style.width = "100%"; cv.style.height = "100%"; cv.style.objectFit = "contain";
        canvasRef.current!.appendChild(cv);

        const model = await Live2DModel.from(modelUrl);
        modelRef.current = model;
        model.anchor.set(0.5, 0.5);
        const s = (H * 0.82) / model.height;
        model.scale.set(s);
        model.x = W / 2; model.y = H / 2 + 80;
        model.interactive = true;
        (model as any).autoInteract = true;

        // Click on model → random reaction
        model.on("hit", (hitAreas: string[]) => {
          if (hitAreas.includes("head")) {
            playReaction(REACTIONS[1]); // shy
          } else if (hitAreas.includes("body")) {
            playReaction(REACTIONS[0]); // happy
          } else {
            playReaction(REACTIONS[Math.floor(Math.random() * 3)]); // random
          }
        });

        app.stage.addChild(model);
        model.motion("", 0); // entrance
      } catch (err) {
        console.warn("Live2D model load failed:", err);
      }
    })();
  }, [modelUrl]);

  function playReaction(r: typeof REACTIONS[0]) {
    const m = modelRef.current;
    if (!m) return;
    try { m.motion(r.group, r.index); } catch {}
    flash(r.bubble, 3000);
  }

  async function send(question: string) {
    if (!question.trim() || loading) return;
    setInput(""); setLoading(true); setAnswer(""); setIsStreaming(true); setBubble("");
    const m = modelRef.current;
    if (m) try { m.motion("", 7); } catch {} // thinking

    try {
      const body = JSON.stringify({ question, top_k: 6 });
      const path = "/open/v1/query";
      const ts = Math.floor(Date.now() / 1000).toString();
      const nonce = crypto.randomUUID();
      const bodySha = await sha256Hex(body);
      const sig = await hmacSha256Hex(config.secretKey, ["POST", path, ts, nonce, bodySha].join("\n"));
      const base = config.baseUrl || "";

      const res = await fetch(`${base}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Public-Key": config.publicKey, "X-Timestamp": ts, "X-Nonce": nonce, "X-Body-SHA256": bodySha, "X-Signature": sig },
        body,
      });

      if (!res.ok) {
        let detail = "请求失败"; try { detail = (await res.json()).detail || detail; } catch {}
        setAnswer(`⚠️ ${detail}`); setIsStreaming(false);
        if (m) try { m.motion("", 1); } catch {} // shake = error
        return;
      }

      const data = await res.json();
      const text: string = data.answer || "暂时无法回答。";
      if (m) try { m.motion("", 5); } catch {} // talking

      let displayed = "";
      for (const ch of [...text]) {
        displayed += ch;
        setAnswer(displayed);
        await new Promise(r => setTimeout(r, /[\s，。！？\n]/.test(ch) ? 8 : 15));
      }
      setIsStreaming(false);
      if (m) try { m.motion("", 4); } catch {} // pleased
    } catch {
      setAnswer("⚠️ 网络错误"); setIsStreaming(false);
    } finally {
      setLoading(false);
    }
  }

  const showBubble = bubble || answer || loading;

  return (
    <div className="krw-l2d-wrap" style={{ [pos]: 8, bottom: 8 }}>
      {/* Speech bubble */}
      {showBubble && (
        <div className="krw-l2d-speech">
          <div className="krw-l2d-speech-inner">
            <button className="krw-l2d-speech-close" onClick={() => { setBubble(""); setAnswer(""); setIsStreaming(false); }}>×</button>
            {answer ? (
              <><div className="krw-msg-text krw-l2d-speech-text" dangerouslySetInnerHTML={{ __html: renderMarkdown(answer) }} />{isStreaming && <span className="krw-cursor">▊</span>}</>
            ) : loading ? (
              <div className="krw-typing"><span /><span /><span /></div>
            ) : bubble ? (
              <div className="krw-l2d-speech-text">{bubble}</div>
            ) : null}
          </div>
          <div className="krw-l2d-speech-arrow" />
        </div>
      )}

      {/* Live2D Canvas */}
      <div ref={canvasRef} className="krw-l2d-canvas" />

      {/* Reaction buttons — floating beside model */}
      {showReactions && (
        <div className="krw-l2d-reactions">
          {REACTIONS.map(r => (
            <button key={r.label} className="krw-l2d-react-btn" onClick={() => { playReaction(r); setShowReactions(false); }} title={r.label}>
              {r.emoji}
            </button>
          ))}
        </div>
      )}

      {/* Bottom controls */}
      <div className="krw-l2d-controls">
        {chatOpen ? (
          <form className="krw-l2d-input" onSubmit={e => { e.preventDefault(); send(input); }}>
            <input value={input} onChange={e => setInput(e.target.value)} placeholder="输入你的问题..." className="krw-l2d-input-field" disabled={loading} />
            <button type="submit" className="krw-l2d-send" style={{ backgroundColor: color }} disabled={loading || !input.trim()}>
              <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" /></svg>
            </button>
          </form>
        ) : null}

        <div className="krw-l2d-toolbar">
          <button className="krw-l2d-tool-btn" style={{ backgroundColor: chatOpen ? color : "#e5e7eb", color: chatOpen ? "white" : "#6b7280" }} onClick={() => setChatOpen(v => !v)}>
            {chatOpen ? "✕ 关闭对话" : "💬 开启对话"}
          </button>
          <button className="krw-l2d-tool-btn" style={{ backgroundColor: showReactions ? "#fef3c7" : "#e5e7eb", color: "#6b7280" }} onClick={() => setShowReactions(v => !v)}>
            🎭 互动
          </button>
        </div>
      </div>
    </div>
  );
}
