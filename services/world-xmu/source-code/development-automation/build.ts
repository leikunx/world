import { readdirSync } from "node:fs";
import { openingAvatars, prepareModels } from "./models";
import { needsDecoder } from "../frontend-web-ux/src/shared/parts";
import { catalogModule } from "./stamp-catalog";
import { tabIcon } from "./tab-icon";
import { startingGround } from "./starting-ground";
import { mapFile, mapFiles } from "../frontend-web-ux/maps";
import { compressAssets, CompressionCache, gzipAsset } from "@libraries/development-automation";
import { robotsText, sitemapXml } from "@libraries/development-automation/site-files";
import { build } from "vite";
import { resolve, sep } from "node:path";
import { siteOrigin } from "../frontend-web-ux/src/shared/site";
import { prepareImages } from "./images";
import { configFile, output, root } from "./config";

const client = resolve(output, "client");
const passport = catalogModule();
await Bun.write(resolve(output, "social-table.ts"), passport);
const web = resolve(root, "source-code/frontend-web-ux");
// Honor both opt-outs used by older Siming build commands.
const cache = new CompressionCache(
  process.env.WORLD_XMU_COMPRESSION_CACHE !== "0" && process.env.WORLD_XMU_MODEL_CACHE !== "0",
);
const models = await prepareModels(web, cache.model);
const images = await prepareImages(web);
// Keep the tunnel inventory out of the district texture manifest.
const muralPaths = Object.entries(images.parts).filter(([path]) =>
  path.startsWith("/assets/materials/mural-"),
);
const ordinary = { ...images.parts };
for (const [path] of muralPaths) delete ordinary[path];
await build({
  configFile,
  define: {
    __IMAGE_PARTS__: JSON.stringify(ordinary),
    __MURAL_PARTS__: JSON.stringify(Object.fromEntries(muralPaths)),
    __MODEL_PATHS__: JSON.stringify(models.paths),
    __SITE_PARTS__: JSON.stringify(models.site),
  },
  plugins: [
    {
      name: "opening-terrain",
      enforce: "pre",
      load(id) {
        if (id.endsWith("/backend-service/social-table.ts")) return passport;
        if (id.endsWith("/pages/home/initial-survey.ts"))
          return "export default " + JSON.stringify(startingGround());
      },
    },
  ],
  build: {
    outDir: client,
    copyPublicDir: false,
    rollupOptions: {
      input: {
        main: resolve(web, "index.html"),
        campus: resolve(web, "campus.html"),
        issues: resolve(web, "issues.html"),
        missing: resolve(web, "404.html"),
      },
    },
  },
});
const { origin, protocol } = new URL(process.env.WORLD_XMU_ORIGIN || siteOrigin);
if (protocol !== "https:" && protocol !== "http:") throw new Error("Invalid WORLD_XMU_ORIGIN");
if (origin !== siteOrigin) {
  // Keep social previews, structured data and discovery files on the same host.
  for (const page of ["index.html", "404.html"]) {
    const file = Bun.file(resolve(client, page));
    await Bun.write(
      file,
      (await file.text()).replaceAll(siteOrigin, () => origin),
    );
  }
}
await Bun.write(resolve(client, "robots.txt"), robotsText(origin));
await Bun.write(resolve(client, "sitemap.xml"), sitemapXml(origin, ["/"]));

const assets = resolve(client, "assets");
// Keep source models and full-size reference images in the workspace.
// The release only needs the smaller, lossless representations.
const source = resolve(web, "public");
for (const file of new Bun.Glob("**/*").scanSync({ cwd: source, onlyFiles: true })) {
  if (file.endsWith(".glb") || images.parts["/" + file.split(sep).join("/")]) continue;
  await Bun.write(resolve(client, file), Bun.file(resolve(source, file)));
}

const icon = tabIcon(Buffer.from(await Bun.file(resolve(source, "favicon.ico")).bytes()));
// Only the viewer has a fixed opening model. The game starts its requests
// in the inline welcome script after selecting the active character and area.
for (const page of ["index.html", "campus.html"]) {
  const file = Bun.file(resolve(client, page));
  let html = (await file.text()).replace(
    /<link [^>]*href="\/assets\/campus-overview\.glb"[^>]*>/,
    "",
  );
  if (page === "index.html") {
    // A manifest entry is inert. Only the selected opening consumes it.
    // The worker is shared by large models, including a dock tour.
    const workers = readdirSync(assets).filter((name) => /^model-worker-[\w-]+\.js$/.test(name));
    if (workers.length !== 1) throw new Error("Expected one model decoder");
    const hints = [...openingAvatars, "siming-gate", "siming-detail", "watersports"].map((name) => {
      const parts = models.paths["/assets/" + name + ".bin"]!;
      const urls = [...parts.files];
      if (needsDecoder(parts.raw)) urls.push("/assets/" + workers[0]);
      return '<meta name="xmu-model-' + name + '" content="' + urls.join(" ") + '">';
    });
    html = html.replace("</head>", hints.join("\n    ") + "\n  </head>");
    html = html.replace(
      "</head>",
      '<meta name="xmu-areas" content=\'' + JSON.stringify(models.areas) + "'>\n  </head>",
    );
  } else {
    const links = models.paths["/assets/campus-overview.bin"]!.files.map(
      (href) => '<link rel="preload" as="fetch" href="' + href + '" crossorigin />',
    );
    html = html.replace("<head>", "<head>\n    " + links.join("\n    "));
  }
  if (icon) html = html.replace(/<link rel="icon"[^>]*>/, icon);
  await Bun.write(file, html);
}
await compressAssets(client, cache.asset);
await compressAssets(assets, cache.asset);
await models.write(client);
await images.write(client);

// Keep the complete ODbL extract directly downloadable. Nginx can expand
// the small gzip file for clients that require an identity representation.
for (const name of mapFiles) {
  const data = mapFile(name);
  if (name === "osm-siming.json") {
    const gzip = gzipAsset(Buffer.from(data), cache.asset);
    await Bun.write(resolve(assets, name + ".gz"), gzip);
  } else await Bun.write(resolve(assets, name), data);
}
cache.finish();
