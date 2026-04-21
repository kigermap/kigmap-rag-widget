import { useState, useCallback, useEffect } from "react";
import type { KigmapRAGConfig } from "../sdk";
import { WidgetChat } from "./WidgetChat";
import "./widget.css";

interface Props {
  config: KigmapRAGConfig;
}

export function WidgetApp({ config }: Props) {
  const [open, setOpen] = useState(false);
  const [showBadge, setShowBadge] = useState(false);
  const pos = config.position || "right";
  const color = config.primaryColor || "#6366f1";

  const toggle = useCallback(() => {
    setOpen((v) => !v);
    setShowBadge(false);
  }, []);

  // Show badge after 2s delay
  useEffect(() => {
    const t = setTimeout(() => setShowBadge(true), 2000);
    return () => clearTimeout(t);
  }, []);

  return (
    <>
      {/* Chat Panel */}
      {open && (
        <div className="krw-panel" style={{ [pos]: 24, bottom: 96 }}>
          <WidgetChat config={config} onClose={toggle} />
        </div>
      )}

      {/* Floating Button */}
      <button
        className={`krw-fab ${open ? "krw-fab-active" : ""}`}
        style={{ [pos]: 24, bottom: 24, backgroundColor: color }}
        onClick={toggle}
        aria-label={open ? "关闭助手" : "打开助手"}
      >
        <span className="krw-fab-icon krw-fab-icon-chat" style={{ opacity: open ? 0 : 1 }}>
          <svg width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        </span>
        <span className="krw-fab-icon krw-fab-icon-close" style={{ opacity: open ? 1 : 0 }}>
          <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </span>
        {!open && <span className="krw-fab-ring" style={{ borderColor: color }} />}
      </button>

      {/* Badge tooltip */}
      {!open && showBadge && (
        <div className="krw-badge" style={{ [pos]: 24, bottom: 96 }}>
          <span className="krw-badge-text">💬 有问题？问我吧~</span>
          <button className="krw-badge-close" onClick={() => setShowBadge(false)}>×</button>
        </div>
      )}
    </>
  );
}
