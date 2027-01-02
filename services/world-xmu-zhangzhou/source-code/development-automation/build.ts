import { build } from "vite";
import { compressAssets, CompressionCache } from "@libraries/development-automation";
import { robotsText, sitemapXml } from "@libraries/development-automation/site-files";
import { resolve } from "node:path";
import { client, options, site } from "./config";

await build(options);
await Bun.write(resolve(client, "robots.txt"), robotsText(site));
await Bun.write(
  resolve(client, "sitemap.xml"),
  sitemapXml(site, ["/", "/sky-view", "/sky-view?mode=sandbox"]),
);
const cache = new CompressionCache();
await compressAssets(resolve(client, "assets"), cache.asset);
cache.finish();
