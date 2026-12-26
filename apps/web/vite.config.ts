import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { offlinePlugin } from "./offline-plugin.ts";
import { cspPlugin } from "./csp-plugin.ts";
import { lateLinePlugin } from "./late-line-plugin.ts";
import { ruleIndexPlugin } from "./rule-index-plugin.ts";

const repoRoot = fileURLToPath(new URL("../..", import.meta.url));

// Content JSON and the generated design tokens are read from their single physical
// owners in the repository (learning/, app/tokens.css) — never copied into apps/web.
// docs/RELEASE.md: source maps must not be published with a release. A release build (VITE_HOSPODAR_CHANNEL=release)
// therefore emits none; the beta build keeps them for debugging. Checked by scripts/release_readiness.py and release.spec.ts.
export default defineConfig(({ mode }) => ({
  plugins: [react(), ruleIndexPlugin(), lateLinePlugin(), offlinePlugin(), cspPlugin()],
  base: "./",
  server: { fs: { allow: [repoRoot] } },
  // Captions stay files of their own: a small one inlined as a data: URL is refused by the app's own CSP (media-src 'self').
  // No <link rel="modulepreload">: Safari keeps a preload that failed (WebKit bug 270357) and answers every later import of that
  // file with the old failure, after a reload too, so «Спробувати ще раз» could not help (e2e/opening.spec.ts). The files of a
  // screen are asked for one round trip later; after the first visit they come from the offline copy.
  build: { modulePreload: false, assetsInlineLimit: file => file.endsWith(".vtt") ? false : undefined, outDir: "dist", sourcemap: loadEnv(mode, process.cwd(), "VITE_").VITE_HOSPODAR_CHANNEL !== "release" },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
}));
