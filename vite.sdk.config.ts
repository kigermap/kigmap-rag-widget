import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// Inline CSS into JS by replacing the CSS file with a JS injector
function cssInjectedByJsPlugin(): Plugin {
  let cssCode = "";
  return {
    name: "css-injected-by-js",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      for (const [key, chunk] of Object.entries(bundle)) {
        if (key.endsWith(".css") && chunk.type === "asset") {
          cssCode += (chunk as any).source;
          delete bundle[key];
        }
      }
      for (const chunk of Object.values(bundle)) {
        if (chunk.type === "chunk" && chunk.isEntry && cssCode) {
          const injection = `(function(){try{var d=document,s=d.createElement("style");s.textContent=${JSON.stringify(cssCode)};d.head.appendChild(s)}catch(e){}})();`;
          chunk.code = injection + chunk.code;
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), cssInjectedByJsPlugin()],
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
  build: {
    outDir: "dist-sdk",
    emptyOutDir: true,
    lib: {
      entry: "src/sdk.tsx",
      name: "KigmapRAG",
      fileName: () => "kigmap-rag-widget.js",
      formats: ["umd"],
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
    cssCodeSplit: false,
  },
});
