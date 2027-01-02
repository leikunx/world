import { mapData } from "./notices";
import { build } from "vite";
import { compressAssets, CompressionCache } from "@libraries/development-automation";
import { robotsText, sitemapXml } from "@libraries/development-automation/site-files";
import { resolve } from "node:path";
import { client, createOptions, site } from "./config";

const cache = new CompressionCache();
await build(createOptions(cache.model));
await Bun.write(resolve(client, "map-data.json"), mapData());
await Bun.write(resolve(client, "robots.txt"), robotsText(site));
await Bun.write(resolve(client, "sitemap.xml"), sitemapXml(site, ["/", "/sky-view"]));
await compressAssets(resolve(client, "assets"), cache.asset);
cache.finish();
