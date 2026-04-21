import { useState } from "react";
import { Live2DModel, type ModelEmotion } from "./components/Live2DModel";
import { ChatPanel } from "./components/ChatPanel";
import { FloatingParticles, GlowRing, EmotionEmoji } from "./components/Effects";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  isStreaming?: boolean;
}

export interface Citation {
  document_title: string;
  heading?: string | null;
  score: number;
  snippet: string;
}

const STATUS_CONFIG: Record<ModelEmotion, { color: string; text: string }> = {
  idle: { color: "bg-emerald-400", text: "等待提问..." },
  greeting: { color: "bg-blue-400 animate-pulse", text: "打招呼中~" },
  thinking: { color: "bg-amber-400 animate-pulse", text: "正在检索知识库..." },
  talking: { color: "bg-indigo-400 animate-pulse", text: "正在回答..." },
  done: { color: "bg-emerald-400", text: "回答完成" },
  error: { color: "bg-red-400", text: "出现错误" },
};

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "你好！我是 Kigurumi 知识助手 🎭\n\n有什么关于偶装文化的问题都可以问我，比如：\n- 什么是 Kigurumi？\n- 如何选择头壳工坊？\n- 出行需要准备什么？",
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [modelEmotion, setModelEmotion] = useState<ModelEmotion>("idle");
  const [speechBubble, setSpeechBubble] = useState("");
  const status = STATUS_CONFIG[modelEmotion];

  function showBubble(text: string, duration = 3000) {
    setSpeechBubble(text);
    if (duration > 0) setTimeout(() => setSpeechBubble(""), duration);
  }

  async function handleSend(question: string) {
    const userMsg: ChatMessage = { id: Date.now().toString(), role: "user", content: question };
    const assistantId = (Date.now() + 1).toString();

    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);
    setModelEmotion("thinking");
    const thinkPhrases = ["让我查查知识库...", "正在检索相关文档...", "搜索中，请稍等~", "正在翻阅资料..."];
    showBubble(thinkPhrases[Math.floor(Math.random() * thinkPhrases.length)], 0);

    try {
      const body = JSON.stringify({ question, top_k: 6 });
      const { signedFetch } = await import("./lib/sign");
      const res = await signedFetch("/open/v1/query", body);

      if (!res.ok) {
        const err = await res.text();
        let detail = "请求失败，请稍后重试";
        try { detail = JSON.parse(err).detail || detail; } catch {}
        setMessages((prev) => [...prev, { id: assistantId, role: "assistant", content: `⚠️ ${detail}`, isStreaming: false }]);
        setModelEmotion("error");
        showBubble("呜...出了点问题", 3000);
        setIsLoading(false);
        setTimeout(() => setModelEmotion("idle"), 3000);
        return;
      }

      const data = await res.json();
      const answer: string = data.answer || "暂时无法回答这个问题。";
      const citations: Citation[] = (data.citations || []).map((c: any) => ({
        document_title: c.document_title,
        heading: c.heading,
        score: c.score,
        snippet: c.snippet,
      }));

      // Transition to talking
      setModelEmotion("talking");
      setSpeechBubble("");
      setMessages((prev) => [...prev, { id: assistantId, role: "assistant", content: "", citations, isStreaming: true }]);

      // Simulate typing effect
      setModelEmotion("talking");
      const chars = [...answer];
      let displayed = "";
      for (let i = 0; i < chars.length; i++) {
        displayed += chars[i];
        const text = displayed;
        setMessages((prev) =>
          prev.map((m) => m.id === assistantId ? { ...m, content: text } : m)
        );
        // Vary speed: faster for spaces/punctuation, slower for content
        const ch = chars[i];
        const delay = /[\s，。！？、；：]/.test(ch) ? 15 : 25;
        await new Promise((r) => setTimeout(r, delay));
      }

      // Done
      setMessages((prev) =>
        prev.map((m) => m.id === assistantId ? { ...m, isStreaming: false } : m)
      );
      setModelEmotion("done");
      const donePhrases = ["回答完毕！还有其他问题吗？", "希望对你有帮助~", "还想了解什么？", "有问题随时问我哦！"];
      showBubble(donePhrases[Math.floor(Math.random() * donePhrases.length)], 3000);
      setTimeout(() => setModelEmotion("idle"), 4000);

    } catch (err) {
      setMessages((prev) => [...prev, { id: (Date.now() + 2).toString(), role: "assistant" as const, content: "⚠️ 网络错误，请检查连接后重试。", isStreaming: false }]);
      setModelEmotion("error");
      showBubble("网络好像有问题...", 3000);
      setTimeout(() => setModelEmotion("idle"), 3000);
    } finally {
      setIsLoading(false);
      setModelEmotion("idle");
    }
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden">
      {/* Left: Live2D Model */}
      <div className="hidden lg:flex w-[420px] flex-shrink-0 items-end justify-center relative overflow-hidden h-screen bg-gradient-to-b from-indigo-50/30 to-purple-50/30">
        <GlowRing emotion={modelEmotion} />
        <FloatingParticles emotion={modelEmotion} />
        <EmotionEmoji emotion={modelEmotion} />
        <Live2DModel emotion={modelEmotion} />

        {/* Speech Bubble — positioned near model's head */}
        {speechBubble && (
          <div className="absolute top-[28%] right-4 z-10 max-w-[200px]">
            <div className="relative bg-white rounded-2xl px-3 py-2 shadow-lg border border-indigo-100 text-xs text-gray-600 leading-relaxed">
              {speechBubble}
              <div className="absolute -bottom-1.5 left-6 w-3 h-3 bg-white border-b border-r border-indigo-100 rotate-45" />
            </div>
          </div>
        )}

        {/* Status Bar */}
        <div className="absolute bottom-6 left-6 right-6 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/80 backdrop-blur-sm shadow-sm text-xs text-gray-500">
            <span className={`h-2 w-2 rounded-full ${status.color}`} />
            {status.text}
          </div>
        </div>
      </div>

      {/* Right: Chat Panel */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex items-center gap-3 px-6 py-4 border-b border-gray-100 bg-white/70 backdrop-blur-sm">
          <div className="h-9 w-9 rounded-xl bg-indigo-500 flex items-center justify-center text-white text-sm font-bold">R</div>
          <div>
            <h1 className="text-sm font-bold text-gray-900">Kigmap RAG 知识助手</h1>
            <p className="text-xs text-gray-400">基于 Kigurumi 知识库的智能问答</p>
          </div>
        </header>
        <ChatPanel messages={messages} isLoading={isLoading} onSend={handleSend} />
      </div>
    </div>
  );
}
