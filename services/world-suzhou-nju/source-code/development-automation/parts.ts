import { gzipAsset, type CompressionHandler } from "@libraries/development-automation";
import { gunzipSync } from "node:zlib";
import { heightFile, meshFile, packMeshes, packHeights } from "./mesh-pack";
import { arrangeActor } from "../frontend-web-ux/actor-layout";
import { digest, indexedParts, partSize } from "@libraries/development-automation/asset-parts";
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";

export { digest, partSize };

export async function resources(dir: string, cache?: CompressionHandler) {
  const entries: { name: string; preview: boolean; hash: string; urls: string[] }[] = [];
  const files = new Map<string, Buffer>();
  for (const name of (await readdir(dir)).sort()) {
    if (!/^[\w-]+\.(bin|glb|webp)$/.test(name)) continue;
    const source = await readFile(resolve(dir, name));
    // Keep the source exports intact. Ship each mesh, height field or actor as a
    // single lossless gzip stream split into content-addressed pieces.
    const plain = meshFile(name)
      ? packMeshes(gunzipSync(source))
      : heightFile(name)
        ? packHeights(name, gunzipSync(source))
        : name.endsWith(".glb")
          ? arrangeActor(source, false)
          : undefined;
    const data = plain ? Buffer.from(gzipAsset(plain, cache)) : source;
    if (name.endsWith(".webp") && data.length > partSize) throw Error("Split image " + name);
    const { urls } = indexedParts(name, data, files);
    entries.push({ name, preview: false, hash: digest(data), urls });
  }
  return { entries, files };
}
