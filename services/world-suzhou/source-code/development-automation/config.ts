import { regionAssets } from "./region-assets";
import { engineChunks } from "./engine";
import { cityAssets } from "./assets";
import { resolve } from "node:path";
import type { InlineConfig } from "vite";
import { clientBuildOptions, threePages } from "@libraries/development-automation/vite";

export const root = resolve(import.meta.dir, "../..");
const pageOptions = threePages(root);
export const web = pageOptions.root;
export const client = resolve(root, "dist/client");
export const site = process.env.WORLD_SUZHOU_ORIGIN ?? "https://world-suzhou.leikunx.com";
export const options: InlineConfig = {
  ...pageOptions,
  plugins: [
    cityAssets(root),
    regionAssets(root),
    {
      name: "suzhou-entry",
      transformIndexHtml: (html) => html.replaceAll("%ORIGIN%", site),
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url && /^\/map(?:\.html)?(?:\?|$)/.test(req.url))
            req.url = req.url.replace(/^\/map(?:\.html)?/, "/index.html");
          if (req.url && /^\/sky-view\/?(?:\?|$)/.test(req.url))
            req.url = req.url.replace(/^\/sky-view\/?/, "/white.html");
          next();
        });
      },
    },
  ],
  build: {
    ...clientBuildOptions(client),
    rollupOptions: {
      input: { index: resolve(web, "index.html"), white: resolve(web, "white.html") },
      output: { manualChunks: engineChunks(), onlyExplicitManualChunks: true },
    },
  },
  server: {
    host: "127.0.0.1",
    port: Number(process.env.WORLD_SUZHOU_WEB_PORT ?? 5308),
    strictPort: true,
    fs: { allow: [root] },
    proxy: { "/api/": "http://127.0.0.1:" + (process.env.PORT ?? 3032) },
  },
};
