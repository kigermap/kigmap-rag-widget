import React from "react";
import ReactDOM from "react-dom/client";
import { WidgetApp } from "./widget/WidgetApp";
import { Live2DApp } from "./widget/Live2DApp";

export interface KigmapRAGConfig {
  publicKey: string;
  secretKey: string;
  baseUrl?: string;
  /** Display mode: "chat" for floating widget, "live2d" for full Live2D panel. Default: "chat" */
  mode?: "chat" | "live2d";
  /** Live2D model JSON URL (only for live2d mode). Default: bundled HK416 */
  modelUrl?: string;
  /** Widget position. Default: "right" */
  position?: "left" | "right";
  /** Primary color hex. Default: "#6366f1" */
  primaryColor?: string;
  /** Initial greeting message */
  greeting?: string;
  /** Quick question suggestions */
  quickQuestions?: string[];
}

let _root: ReactDOM.Root | null = null;
let _container: HTMLDivElement | null = null;

function init(config: KigmapRAGConfig) {
  if (_root) {
    console.warn("[KigmapRAG] Already initialized.");
    return;
  }

  // Create container
  _container = document.createElement("div");
  _container.id = "kigmap-rag-widget-root";
  _container.style.cssText = "position:fixed;z-index:2147483647;bottom:0;right:0;left:0;top:0;pointer-events:none;";
  document.body.appendChild(_container);

  _root = ReactDOM.createRoot(_container);

  const mode = config.mode || "chat";
  const AppComponent = mode === "live2d" ? Live2DApp : WidgetApp;

  _root.render(
    <React.StrictMode>
      <AppComponent config={config} />
    </React.StrictMode>,
  );
}

function destroy() {
  if (_root) {
    _root.unmount();
    _root = null;
  }
  if (_container) {
    _container.remove();
    _container = null;
  }
}

// Expose globally
const KigmapRAG = { init, destroy };
(window as any).KigmapRAG = KigmapRAG;
export default KigmapRAG;
