import { arrivalHints } from "./arrival";
import { compressAssets } from "@libraries/development-automation";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build as vite } from "vite";
import { chunks } from "./chunks";
import { resources } from "./parts";
const root = resolve(import.meta.dir, "../..");
const client = resolve(root, "dist/client");
const site = new URL(process.env.WORLD_SUZHOU_NJU_ORIGIN ?? "https://world-suzhou-nju.leikunx.com")
  .origin;

export async function build() {
  const { entries, files } = await resources(resolve(root, "models"));
  const urls = Object.fromEntries(
    entries.map((e) => [(e.preview ? "preview/" : "") + e.name, e.urls.map((url) => "/" + url)]),
  );
  const favicon = await readFile(resolve(root, "source-code/frontend-web-ux/public/favicon.svg"));
  const preload = [...urls["silhouette.bin"], ...urls["land.bin"]]
    .map((url) => '<link rel="preload" as="fetch" href="' + url + '" crossorigin>')
    .join("\n");
  await vite({
    root: resolve(root, "source-code/frontend-web-ux"),
    configFile: false,
    envFile: false,
    appType: "mpa",
    resolve: {
      dedupe: ["three"],
      alias: [{ find: /^three$/, replacement: resolve(root, "node_modules/three/src/Three.js") }],
    },
    define: {
      NJU_ASSETS: JSON.stringify(urls),
    },
    plugins: [
      {
        name: "nju-site",
        transformIndexHtml: (html, { bundle }) => {
          if (!bundle) throw Error("Missing output bundle");
          const entry = '<script type="module"';
          if (!html.includes(entry)) throw Error("Missing HTML module entry");
          return html
            .replace(entry, arrivalHints(html, bundle, urls) + entry)
            .replaceAll("%SITE%", site)
            .replace(
              'href="/favicon.svg"',
              `href="data:image/svg+xml;base64,${favicon.toString("base64")}"`,
            )
            .replace("</head>", preload + "</head>");
        },
      },
    ],
    build: {
      outDir: client,
      emptyOutDir: true,
      assetsInlineLimit: 0,
      target: "es2022",
      chunkSizeWarningLimit: 99,
      rollupOptions: {
        input: {
          index: resolve(root, "source-code/frontend-web-ux/index.html"),
          directory: resolve(root, "source-code/frontend-web-ux/arrival.ts"),
        },
        preserveEntrySignatures: "allow-extension",
        output: { manualChunks: chunks(), onlyExplicitManualChunks: true },
        onwarn(warning, forward) {
          if (warning.code === "CIRCULAR_CHUNK") throw Error(warning.message);
          forward(warning);
        },
      },
    },
  });
  await mkdir(resolve(client, "assets"), { recursive: true });
  // Only the JS and CSS benefit from HTTP compression. Each model is
  // already one gzip or WebP stream, cut into immutable transport parts.
  await compressAssets(resolve(client, "assets"));
  for (const [name, data] of files) await writeFile(resolve(client, name), data);
  await writeFile(resolve(client, "../resources.json"), JSON.stringify(entries, null, 2) + "\n");
  await writeFile(
    resolve(client, "robots.txt"),
    "User-agent: *\nAllow: /\nSitemap: " + site + "/sitemap.xml\n",
  );
  await writeFile(
    resolve(client, "sitemap.xml"),
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      ["/", "/sky_view", "/sky_view?mode=sandbox"]
        .map((path) => "<url><loc>" + site + path + "</loc></url>")
        .join("") +
      "</urlset>\n",
  );
}
if (import.meta.main) await build();
