import { compressAssets } from "@libraries/development-automation";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { build as vite } from "vite";
import { chunks } from "./chunks";
import { resources } from "./parts";
export const root = resolve(import.meta.dir, "../..");
const client = resolve(root, "dist/client");
const site = new URL(process.env.WORLD_SJTU_ORIGIN ?? "https://world-sjtu.leikunx.com").origin;

// Initiate only the current entry's required data. Avoid reading walking
// progress on the atlas page. The normal loader adopts these live responses.
function opening(urls: Record<string, string[]>) {
  const parts = (...keys: string[]) => JSON.stringify(keys.flatMap((k) => urls[k]));
  return `<script>(()=>{let parts=${parts("places.bin")};
 if(location.pathname!=='/')parts.push(...${parts("overview.bin")});
 else if(!/[?&](place|view|gate|camera|angle|x|library|third|west|lake)=?/.test(location.search)){
   try{if(!localStorage.getItem('world-sjtu:walk:v1'))parts.push(...${parts("gate.bin", "floor-33.bin", "area-33.bin")})}catch{}
 }
 const pending=window.sjtuOpening=new Map();
 for(const url of parts){const controller=new AbortController();
 pending.set(url,{controller,response:fetch(url,{priority:"high",signal:controller.signal}).catch(()=>null)})}
 })()</script>`;
}
export async function build() {
  const { entries, files } = await resources(resolve(root, "models"));
  const urls = Object.fromEntries(entries.map((e) => [e.name, e.urls.map((u) => "/" + u)]));
  const favicon = await readFile(resolve(root, "source-code/frontend-web-ux/public/favicon.svg"));
  const notice = async (path: string) =>
    (await readFile(resolve(root, "node_modules", path), "utf8")).trim();
  const licenses = [
    await notice("three/LICENSE"),
    (await notice("vite/LICENSE.md")).split("# Licenses of bundled dependencies")[0].trim(),
    await notice("fzstd/LICENSE"),
  ];
  for (const [index, credit] of [
    "three.js authors",
    "Vite contributors",
    "Arjun Barrett",
  ].entries())
    if (!licenses[index].includes(credit)) throw Error("Review the bundled license for " + credit);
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
      SJTU_ASSETS: JSON.stringify(urls),
      SJTU_LICENSES: JSON.stringify(licenses.join("\n\n")),
    },
    plugins: [
      {
        name: "minhang-entry",
        transformIndexHtml(html) {
          return html
            .replace('<script type="module"', opening(urls) + '<script type="module"')
            .replaceAll("%SITE%", site)
            .replace(
              'href="/favicon.svg"',
              `href="data:image/svg+xml;base64,${favicon.toString("base64")}"`,
            );
        },
      },
    ],
    build: {
      outDir: client,
      emptyOutDir: true,
      // Rollup can merge adjacent dynamic imports into a single ternary.
      // Each entry already has every shared engine chunk in the HTML preload
      // list. Let its selected route fetch itself, never preload its sibling.
      modulePreload: {
        resolveDependencies(file, deps, ctx) {
          return ctx.hostType === "js" && /^(?:assets\/)?(?:walk|atlas)-/.test(file) ? [] : deps;
        },
      },
      assetsInlineLimit: 0,
      target: "es2022",
      chunkSizeWarningLimit: 99,
      rollupOptions: {
        input: { index: resolve(root, "source-code/frontend-web-ux/index.html") },
        output: { manualChunks: chunks(), onlyExplicitManualChunks: true },
        onwarn(warn, forward) {
          if (warn.code === "CIRCULAR_CHUNK") throw Error(warn.message);
          forward(warn);
        },
      },
    },
  });
  await mkdir(resolve(client, "assets"), { recursive: true });
  await compressAssets(resolve(client, "assets"));
  for (const [url, part] of files) await writeFile(resolve(client, url), part);
  await writeFile(resolve(client, "../resources.json"), JSON.stringify(entries, null, 2) + "\n");
  await writeFile(
    resolve(client, "robots.txt"),
    "User-agent: *\nAllow: /\nSitemap: " + site + "/sitemap.xml\n",
  );
  await writeFile(
    resolve(client, "sitemap.xml"),
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      ["/", "/sky-view", "/sky-view?mode=sandbox"]
        .map((path) => "<url><loc>" + site + path + "</loc></url>")
        .join("") +
      "</urlset>\n",
  );
}
if (import.meta.main) await build();
