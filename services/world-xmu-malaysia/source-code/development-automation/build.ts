import { build } from "vite";
import { compressAssets, CompressionCache } from "@libraries/development-automation";
import { robotsText, sitemapXml } from "@libraries/development-automation/site-files";
import { resolve } from "node:path";
import { client, options, pageHTML, site } from "./config";
import { pages } from "../frontend-web-ux/src/pages";

await build(options);
// Reuse Vite's exact hashed entry and module graph for all three heads.
const template = await Bun.file(resolve(client, "index.html")).text();
for (const name of ["walk", "whitebox", "sandbox"] as const) {
  const filename = name === "walk" ? "index" : name;
  await Bun.write(resolve(client, filename + ".html"), pageHTML(template, name));
}
await Bun.write(resolve(client, "robots.txt"), robotsText(site));
await Bun.write(
  resolve(client, "sitemap.xml"),
  sitemapXml(
    site,
    Object.values(pages).map(({ path }) => path),
  ),
);
const cache = new CompressionCache();
await compressAssets(resolve(client, "assets"), cache.asset);
cache.finish();

await import("./verify-build");
