import { compressAssets } from "@libraries/development-automation";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chunks } from "./chunks";
import type { Resource } from "./parts";
const root = resolve(import.meta.dir, "../..");
const site = new URL(
  process.env.WORLD_XMU_XIANGAN_ORIGIN ?? "https://world-xmu-xiangan.leikunx.com",
).origin;

export async function build() {
  // Release libvips and encoder buffers before Rollup builds the Three.js graph.
  await mkdir(resolve(root, "dist"), { recursive: true });
  const stage = await mkdtemp(resolve(root, "dist/.resources-"));
  let preserve = false;
  try {
    const encoder = Bun.spawn(
      [process.execPath, "--smol", resolve(import.meta.dir, "stage-assets.ts"), stage],
      { cwd: root, stdout: "inherit", stderr: "inherit" },
    );
    if ((await encoder.exited) !== 0) throw Error("Campus asset staging failed");
    await bundle(stage, await Bun.file(resolve(stage, "resources.json")).json());
    const client = resolve(root, "dist/client");
    const previous = resolve(stage, "previous");
    await mkdir(client, {recursive:true});
    await rename(client, previous);
    try {
      await rename(resolve(stage, "client"), client);
    } catch (error) {
      preserve = true;
      await rename(previous, client);
      preserve = false;
      throw error;
    }
    await writeFile(resolve(root,"dist/resources.json"), await readFile(resolve(stage,"resources.json")));
  } finally {
    if (!preserve) await rm(stage, { recursive: true, force: true });
  }
}

async function bundle(stage: string, entries: Resource[]) {
  const client = resolve(stage, "client");
  const { build: vite } = await import("vite");
  const urls = Object.fromEntries(
    entries.map((e) => [(e.preview ? "preview/" : "") + e.name, e.urls.map((url) => "/" + url)]),
  );
  const favicon = await readFile(resolve(root, "source-code/frontend-web-ux/public/favicon.svg"));
  // Every route needs the campus. Let the browser start its five parts while
  // the engine modules load. All other resources depend on the route or save.
  const preload = urls["campus.glb"]
    .map((url) => `<link rel="preload" as="fetch" href="${url}" crossorigin>`)
    .join("\n");
  let parsedModules = 0;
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
      SCULTA_BAY: JSON.stringify(
        (await readFile(resolve(root, "models/library-bay.glb"))).toString("base64"),
      ),
      XA_ASSETS: JSON.stringify(urls),
    },
    plugins: [
      {
        name: "release-transform-buffers",
        moduleParsed() {
          if (++parsedModules % 96 === 0) Bun.gc(false);
        },
        buildEnd() { Bun.gc(true); },
        renderStart() { Bun.gc(true); },
      },
      {
        name: "xiangan-site",
        transformIndexHtml: (html) =>
          html
            .replaceAll("%SITE%", site)
            .replace(
              'href="/favicon.svg"',
              `href="data:image/svg+xml;base64,${favicon.toString("base64")}"`,
            )
            .replace("</head>", preload + "</head>"),
      },
    ],
    build: {
      outDir: client,
      emptyOutDir: true,
      reportCompressedSize: false,
      assetsInlineLimit: 0,
      target: "es2022",
      chunkSizeWarningLimit: 99,
      rollupOptions: {
        maxParallelFileOps: 32,
        output: { manualChunks: chunks(), onlyExplicitManualChunks: true },
        onwarn(warning, forward) {
          if (warning.code === "CIRCULAR_CHUNK") throw Error(warning.message);
          forward(warning);
        },
      },
    },
  });
  for (const entry of entries)
    for (const url of entry.urls) await rename(resolve(stage,url),resolve(client,url));
  await writeFile(resolve(client, "../resources.json"), JSON.stringify(entries, null, 2) + "\n");
  await writeFile(
    resolve(client, "robots.txt"),
    "User-agent: *\nAllow: /\nSitemap: " + site + "/sitemap.xml\n",
  );
  await writeFile(
    resolve(client, "sitemap.xml"),
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      ["/", "/sky_view", "/sky_view?mode=sandsandbox"]
        .map((path) => "<url><loc>" + site + path + "</loc></url>")
        .join("") +
      "</urlset>\n",
  );
  // Drop the Rollup graph before allocating the Brotli work buffers.
  Bun.gc(true);
  await compressAssets(resolve(client, "assets"));
}
if (import.meta.main) await build();
