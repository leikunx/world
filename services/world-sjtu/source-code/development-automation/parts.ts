import { zstdModel, type CompressionHandler } from "@libraries/development-automation";
import { packGeometry } from "@libraries/xmu-traveler/geometry-transfer";
import { decodeRig } from "../frontend-web-ux/rig-transfer";
import {
  digest,
  indexedParts,
  partSize as limit,
} from "@libraries/development-automation/asset-parts";
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";

export { digest, limit };

export function partition(name: string, data: Buffer) {
  if (!/^[\w-]+\.(?:webp|bin|glb)$/.test(name) || !data.length)
    throw Error("Invalid source " + name);
  return indexedParts(name, data);
}
export async function resources(dir: string, cache?: CompressionHandler) {
  const entries: { name: string; preview: boolean; hash: string; urls: string[] }[] = [];
  const files = new Map<string, Buffer>();
  for (const name of (await readdir(dir)).sort()) {
    if (!/\.(bin|glb|webp)$/.test(name)) continue;
    // .bin is one deterministic gzip stream. Only the original animation
    // rigs need encoding. Model chunks never receive HTTP compression.
    const source = await readFile(resolve(dir, name));
    let data = source;
    if (name.endsWith(".glb")) {
      const delta = packGeometry(new Uint8Array(source).buffer);
      data = Buffer.from(zstdModel(new Uint8Array(delta), 19, cache));
      if (!restoreRig(data).equals(source)) throw Error("Rig conversion failed");
    }
    const { urls, parts } = partition(name, data);
    for (const [url, part] of parts) files.set(url, part);
    entries.push({ name, preview: false, hash: digest(data), urls });
  }
  return { entries, files };
}

// Use the same inverse as the browser and compare every source byte at build time.
export function restoreRig(data: Buffer) {
  return Buffer.from(decodeRig(data));
}
