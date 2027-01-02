import { recordings } from "../development-automation/recordings";
import { catalogModule } from "../development-automation/stamp-catalog";
import { wallGround } from "../development-automation/wall-ground";
import { browserChunks, moduleGroup } from "../development-automation/browser-chunks";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { mapFile, mapFiles } from "./maps";
import { defineConfig } from "vite";
import { campusOverview } from "../development-automation/campus-overview";
import { avatarLod, liteAvatars } from "../development-automation/avatar-lod";
import { lanyuGameModel } from "./src/pages/home/opening-route";
import { gates } from "./src/pages/home/gates";

// The Blender sandbox and the walking game use different ground elevations.
// Extract just the gate bases used by the exported model, once on the workstation.
function gateBases() {
  const plan = JSON.parse(
    readFileSync(new URL("../../artifacts/rebuild/plan.json", import.meta.url), "utf8"),
  ) as {
    gates: { id: string; base: number }[];
  };
  const gateHeights = Object.fromEntries(plan.gates.map(({ id, base }) => [id, base]));
  for (const gate of gates) {
    if (!Number.isFinite(gateHeights[gate.id])) throw Error("Missing sandbox base for " + gate.id);
  }
  return gateHeights;
}

const port = Number(process.env.VITE_PORT ?? process.env.WORLD_XMU_VITE_PORT ?? 5298);
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  clearScreen: false,
  resolve: { preserveSymlinks: true },
  define: {
    __WALL_GROUND__: JSON.stringify(wallGround()),
    __CAMPUS_GATE_HEIGHTS__: JSON.stringify(gateBases()),
  },
  // Bun copies this local package. Its lockfile entry does not change when we
  // edit chat or actors, so Vite's prebundle can serve stale code after restart.
  optimizeDeps: {
    include: ["three/addons/utils/SkeletonUtils.js"],
    exclude: ["@libraries/xmu-multiplayer"],
  },
  plugins: [
    browserChunks(),
    recordings(),
    {
      name: "siming-passport",
      apply: "serve",
      enforce: "pre",
      load(id) {
        if (id.endsWith("/backend-service/social-table.ts")) return catalogModule();
      },
    },
    {
      // Inline the welcome screen so the field, validation, and recovery work
      // even when the browser is still waiting for the first game module.
      name: "siming-welcome",
      async transformIndexHtml(html, { filename, bundle }) {
        if (!filename.endsWith("/index.html")) return;
        const asset = (name: string) => new URL("./src/startup/" + name, import.meta.url);
        const script = await Bun.build({
          entrypoints: [fileURLToPath(asset("welcome.ts"))],
          target: "browser",
          format: "iife",
          define: { "import.meta.env.PROD": String(!!bundle) },
          minify: true,
        });
        if (!script.success) throw new AggregateError(script.logs, "Cannot build welcome screen");
        return {
          html: html.replace("<!-- siming panorama -->", () =>
            readFileSync(asset("bay.svg"), "utf8"),
          ),
          tags: [
            {
              tag: "style",
              injectTo: "head",
              children: readFileSync(asset("welcome.css"), "utf8"),
            },
            { tag: "script", injectTo: "body", children: await script.outputs[0]!.text() },
          ],
        };
      },
    },
    {
      name: "entry-failure",
      apply: "build",
      transformIndexHtml(_html, { chunk }) {
        if (chunk?.name !== "campus") return;
        const fallback = new URL("./src/shared/entry-failure.js", import.meta.url);
        return [{ tag: "script", injectTo: "body", children: readFileSync(fallback, "utf8") }];
      },
    },
    {
      name: "game-entry-preloads",
      apply: "build",
      transformIndexHtml(_html, { chunk, bundle }) {
        if (chunk?.name !== "main" || !bundle) return;
        const files = new Set<string>();
        const styles = new Set<string>();
        function visit(file: string) {
          if (
            !bundle ||
            !chunk ||
            files.has(file) ||
            chunk.imports.includes(file) ||
            file === chunk.fileName
          )
            return;
          const source = bundle[file];
          if (source?.type !== "chunk") return;
          files.add(file);
          source.viteMetadata?.importedCss.forEach((css) => styles.add(css));
          source.imports.forEach(visit);
        }
        for (const name of chunk.dynamicImports) {
          const item = bundle[name];
          if (item?.type === "chunk" && item.name === "App") visit(name);
        }
        // Store later module URLs as inert metadata. The runtime requests a
        // group only when the player is entering the corresponding area.
        const districtFiles = new Set([...files, ...chunk.imports, chunk.fileName]);
        function later(name: string, roots: string[], known = new Set(districtFiles)) {
          const urls: string[] = [];
          function add(key: string) {
            if (!bundle || known.has(key)) return;
            const item = bundle[key];
            if (item?.type !== "chunk") return;
            known.add(key);
            urls.push("/" + key);
            item.viteMetadata?.importedCss.forEach((css) => {
              if (!known.has(css) && !styles.has(css)) {
                known.add(css);
                urls.push("/" + css);
              }
            });
            item.imports.forEach(add);
          }
          for (const item of Object.values(bundle!)) {
            if (item.type === "chunk" && roots.includes(item.name)) add(item.fileName);
          }
          return {
            tag: "meta",
            injectTo: "head" as const,
            attrs: { name: "xmu-" + name, content: urls.join(" ") },
          };
        }
        // A bus-map visit can skip the guide. Each destination needs its
        // own shared imports, even when a different menu lists them too.
        // Only the aerial view always goes through the guide.
        // Collect these before districtFiles expands. The full district needs
        // coastal footprints, whereas a gate visit can draw without them.
        const vicinity = later("vicinity", ["vicinity"]);
        const extras = later("extras", ["pedestrians", "switcher", "haibin-rows"]);
        const wardrobe = later("wardrobe", ["wardrobe-preview"]);
        const district = later("district", ["ground", "scenery"], districtFiles);
        const guideFiles = new Set(districtFiles);
        // Leave the tiny launcher and its transfer code at the front of
        // the HTTP/1.1 queue. Also start the game CSS before App executes.
        return [
          extras,
          vicinity,
          wardrobe,
          district,
          later("guide", ["viewpoints", "scene-guide"], guideFiles),
          later("slopes", ["slope-map"]),
          later("transit", ["transit", "transit-map"]),
          later("monuments", ["monuments"]),
          later("bird", ["bird-view", "aerial-forest"], guideFiles),
          later("desktop", ["desktop"]),
          later("changfeng", ["changfeng"]),
          later("gt3", ["gt3"]),
          later("electric", ["electric-coupe"]),
          later("garage-car", ["garage-car"]),
          later("moto", ["moto"]),
          later("flight", ["flight-kit"]),
          later("surf", ["surf"]),
          later("images", ["images"]),
          // Keep the game-only hint set inert for the standalone studio.
          // The inline welcome script activates it before recording the
          // game request plan, still ahead of the external module launcher.
          {
            tag: "template",
            attrs: { id: "game-entry-hints" },
            injectTo: "head" as const,
            children: [
              ...[...styles].map((file) => ({
                tag: "link",
                attrs: { rel: "preload", as: "style", crossorigin: "", href: "/" + file },
              })),
              ...[...files].map((file) => ({
                tag: "link",
                attrs: { rel: "modulepreload", crossorigin: "", href: "/" + file },
              })),
            ],
          },
        ];
      },
    },
    {
      name: "campus-map-downloads",
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          // Serve the viewer in place. Its pathname distinguishes legacy bookmarks.
          if (req.url) req.url = req.url.replace(/^\/(?:sky-view|campus)(?=\?|$)/, "/campus.html");
          next();
        });
        server.middlewares.use("/assets/campus-overview.glb", async (_req, res, next) => {
          try {
            res.setHeader("Content-Type", "model/gltf-binary");
            res.end(await campusOverview());
          } catch (error) {
            next(error);
          }
        });
        // Exercise the same preview rigs on Vite without generating files
        // under public/ or converting the whole cast at server startup.
        for (const name of liteAvatars) {
          const path = server.config.publicDir + "/assets/" + name.slice(0, -5) + ".glb";
          server.middlewares.use("/assets/" + name + ".glb", async (_req, res, next) => {
            try {
              const data = await Bun.file(path).arrayBuffer();
              const model = await avatarLod(data, name === lanyuGameModel ? "game" : "preview");
              res.setHeader("Content-Type", "model/gltf-binary");
              res.end(new Uint8Array(model));
            } catch (error) {
              next(error);
            }
          });
        }
        for (const file of mapFiles) {
          server.middlewares.use("/assets/" + file, (_req, res) => {
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            res.end(mapFile(file));
          });
        }
      },
    },
  ],
  server: {
    host: "127.0.0.1",
    port,
    strictPort: true,
    hmr: { port },
    proxy: {
      "/api/campus/": {
        target:
          "http://127.0.0.1:" +
          Number(process.env.WORLD_XMU_LIVE_PORT ?? Number(process.env.PORT ?? 3022) + 10000),
        ws: true,
        changeOrigin: false,
      },
      "/api": { target: "http://127.0.0.1:" + (process.env.PORT ?? 3022) },
    },
  },
  build: {
    outDir: fileURLToPath(new URL("../../dist/client", import.meta.url)),
    emptyOutDir: true,
    rollupOptions: {
      onwarn(warning, warn) {
        // Different graphics tiers can enter this graph through different
        // chunks. A chunk cycle can read a binding before it is initialized.
        if (warning.code === "CIRCULAR_CHUNK") throw Error(warning.message);
        warn(warning);
      },
      output: {
        onlyExplicitManualChunks: true,
        manualChunks: moduleGroup,
      },
    },
  },
});
