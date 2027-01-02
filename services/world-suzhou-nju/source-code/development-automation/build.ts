import { arrivalHints } from "./arrival";
import { compressAssets, CompressionCache } from "@libraries/development-automation";
import { robotsText, sitemapXml } from "@libraries/development-automation/site-files";
import { clientBuildOptions, threePages } from "@libraries/development-automation/vite";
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
  const cache = new CompressionCache();
  const { entries, files } = await resources(resolve(root, "models"), cache.model);
  const urls = Object.fromEntries(
    entries.map((e) => [(e.preview ? "preview/" : "") + e.name, e.urls.map((url) => "/" + url)]),
  );
  const favicon = await readFile(resolve(root, "source-code/frontend-web-ux/public/favicon.svg"));
  await vite({
    ...threePages(root, { dedupe: ["three"] }),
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
            );
        },
      },
    ],
    build: {
      ...clientBuildOptions(client),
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
  await compressAssets(resolve(client, "assets"), cache.asset);
  for (const [name, data] of files) await writeFile(resolve(client, name), data);
  await writeFile(resolve(client, "../resources.json"), JSON.stringify(entries, null, 2) + "\n");
  await writeFile(resolve(client, "robots.txt"), robotsText(site));
  await writeFile(
    resolve(client, "sitemap.xml"),
    sitemapXml(site, ["/", "/sky_view", "/sky_view?mode=sandbox"]) + "\n",
  );
  cache.finish();
}
if (import.meta.main) await build();
