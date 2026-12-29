import { engineChunks } from "./engine";
import { verifyImportOrder } from "./static-imports";
import { partsPlugin } from "./parts";
import { resolve } from "node:path";
import type { InlineConfig } from "vite";
import { clientBuildOptions, threePages } from "@libraries/development-automation/vite";

export const root = resolve(import.meta.dir, "../..");
const pageOptions = threePages(root, { preserveSymlinks: true });
export const web = pageOptions.root;
export const client = resolve(root, "dist/client");
export const site =
  process.env.WORLD_XMU_ZHANGZHOU_ORIGIN ?? "https://world-xmu-zhangzhou.leikunx.com";
export const options: InlineConfig = {
  ...pageOptions,
  plugins: [
    partsPlugin(root),
    verifyImportOrder(),
    {
      name: "zhangzhou-entry",
      transformIndexHtml: (html) => html.replaceAll("%ORIGIN%", site),
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url)
            req.url = req.url.replace(/^\/(?:sky-view|campus(?:\.html)?)(?=\?|$)/, "/index.html");
          next();
        });
      },
    },
  ],
  build: {
    ...clientBuildOptions(client),
    rollupOptions: { output: { manualChunks: engineChunks(), onlyExplicitManualChunks: true } },
  },
  server: {
    host: "127.0.0.1",
    port: Number(process.env.VITE_PORT ?? 5300),
    strictPort: true,
    fs: { allow: [root] },
    proxy: { "/api/": { target: "http://127.0.0.1:" + (process.env.PORT ?? 3024), ws: true } },
  },
};
