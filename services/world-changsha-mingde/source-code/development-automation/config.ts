import { resolve } from "node:path";
import type { InlineConfig } from "vite";
import type { CompressionHandler } from "@libraries/development-automation";
import { clientBuildOptions, threePages } from "@libraries/development-automation/vite";
import { mapData, notices } from "./notices";
import { engineChunks } from "./engine";
import { partsPlugin } from "./parts";

export const root = resolve(import.meta.dir, "../..");
const pageOptions = threePages(root, {
  preserveSymlinks: true,
  dedupe: ["three"],
  alias: [{ find: "three/addons", replacement: resolve(root, "node_modules/three/examples/jsm") }],
});
export const web = pageOptions.root;
export const client = resolve(root, "dist/client");
export const site = new URL(
  process.env.WORLD_CHANGSHA_MINGDE_ORIGIN ?? "https://world-changsha-mingde.leikunx.com",
).origin;
export const createOptions = (cache?: CompressionHandler): InlineConfig => ({
  ...pageOptions,
  plugins: [
    partsPlugin(web, cache),
    {
      name: "mingde-tours",
      transformIndexHtml: (html) =>
        html.replaceAll("%ORIGIN%", site).replace("</body>", notices + "\n  </body>"),
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url?.split("?")[0] === "/map-data.json") {
            _res.setHeader("Content-Type", "application/json; charset=utf-8");
            _res.setHeader("Cache-Control", "no-cache");
            _res.end(mapData());
            return;
          }
          if (req.url)
            req.url = req.url.replace(
              /^\/(?:sky[-_]view|campus(?:\.html)?)(?=\?|$)/,
              "/index.html",
            );
          next();
        });
      },
    },
  ],
  build: {
    ...clientBuildOptions(client),
    rollupOptions: {
      input: { walk: resolve(web, "index.html"), white: resolve(web, "white.html") },
      output: { manualChunks: engineChunks(), onlyExplicitManualChunks: true },
    },
  },
  server: {
    host: "127.0.0.1",
    port: Number(process.env.VITE_PORT ?? 5304),
    strictPort: true,
    fs: { allow: [root, resolve(root, "../../services-libraries/xmu-traveler/src")] },
    proxy: { "/api/": "http://127.0.0.1:" + (process.env.PORT ?? 3028) },
  },
});

export const options = createOptions();
