import { useEffect, useRef, useState } from "react";
import type { ChatMessage, Citation } from "../App";
import { renderMarkdown } from "../lib/markdown";

interface Props {
  messages: ChatMessage[];
  isLoading: boolean;
  onSend: (question: string) => void;
}

export function ChatPanel({ messages, isLoading, onSend }: Props) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = input.trim();
    if (!q || isLoading) return;
    setInput("");
    onSend(q);
    inputRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto chat-scroll px-4 md:px-6 py-4 space-y-4">
        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}
        {isLoading && messages[messages.length - 1]?.role === "user" && (
          <div className="flex gap-3">
            <div className="h-8 w-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 text-xs font-bold flex-shrink-0">R</div>
            <div className="rounded-2xl rounded-tl-md bg-white border border-gray-100 px-5 py-4 shadow-sm space-y-2">
              <div className="flex items-center gap-2 text-xs text-indigo-500 font-medium">
                <svg className="h-3.5 w-3.5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                正在检索知识库并生成回答...
              </div>
              <div className="flex gap-1.5">
                <span className="h-1.5 w-8 rounded-full bg-indigo-100 animate-pulse" />
                <span className="h-1.5 w-12 rounded-full bg-indigo-100 animate-pulse" style={{ animationDelay: "200ms" }} />
                <span className="h-1.5 w-6 rounded-full bg-indigo-100 animate-pulse" style={{ animationDelay: "400ms" }} />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Quick Questions */}
      {messages.length <= 1 && (
        <div className="px-4 md:px-6 pb-2 flex flex-wrap gap-2">
          {["什么是 Kigurumi？", "如何选择头壳工坊？", "出行需要准备什么？", "Kig 圈有哪些活动？"].map((q) => (
            <button
              key={q}
              onClick={() => { if (!isLoading) onSend(q); }}
              className="px-3 py-1.5 rounded-full border border-indigo-200 bg-indigo-50 text-xs text-indigo-700 hover:bg-indigo-100 transition"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <form onSubmit={handleSubmit} className="px-4 md:px-6 py-4 border-t border-gray-100 bg-white/70 backdrop-blur-sm">
        <div className="flex gap-3 items-end">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入你的问题..."
            rows={1}
            className="flex-1 resize-none rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-transparent transition"
            style={{ minHeight: 44, maxHeight: 120 }}
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="h-11 px-5 rounded-xl bg-indigo-500 text-white text-sm font-medium hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center gap-2"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" /></svg>
            发送
          </button>
        </div>
        <p className="mt-2 text-[10px] text-gray-400 text-center">
          基于 Kigmap RAG 知识库 · 回答仅供参考
        </p>
      </form>
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";

  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}>
      {/* Avatar */}
      <div className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
        isUser ? "bg-gray-200 text-gray-600" : "bg-indigo-100 text-indigo-600"
      }`}>
        {isUser ? "你" : "R"}
      </div>

      {/* Content */}
      <div className={`max-w-[80%] space-y-2 ${isUser ? "items-end" : ""}`}>
        <div className={`rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
          isUser
            ? "rounded-tr-md bg-indigo-500 text-white"
            : "rounded-tl-md bg-white border border-gray-100 text-gray-700"
        } ${message.isStreaming ? "typing-cursor" : ""}`}>
          <div className="whitespace-pre-wrap break-words prose-widget" dangerouslySetInnerHTML={{ __html: renderMarkdown(message.content) }} />
        </div>

        {/* Citations */}
        {!isUser && message.citations && message.citations.length > 0 && !message.isStreaming && (
          <div className="flex flex-wrap gap-1.5 px-1">
            {message.citations.map((c, i) => (
              <CitationTag key={i} citation={c} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CitationTag({ citation }: { citation: Citation }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setExpanded(!expanded)}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-100 text-[11px] text-indigo-700 font-medium hover:bg-indigo-100 transition"
      >
        <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
        {citation.document_title}
      </button>
      {expanded && (
        <div className="absolute bottom-full left-0 mb-2 w-72 rounded-xl bg-white border border-gray-200 shadow-lg p-4 z-10">
          <div className="text-xs font-semibold text-gray-900 mb-1">{citation.document_title}</div>
          {citation.heading && <div className="text-[10px] text-indigo-600 mb-2">{citation.heading}</div>}
          <div className="text-xs text-gray-500 leading-relaxed line-clamp-4">{citation.snippet}</div>
          <div className="mt-2 text-[10px] text-gray-400">相关度: {(citation.score * 100).toFixed(0)}%</div>
        </div>
      )}
    </div>
  );
}
