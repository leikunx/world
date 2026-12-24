import { packGeometry, unpackGeometry } from "@libraries/xmu-traveler/geometry-transfer";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";

export const digest = (data: Uint8Array) => createHash("sha256").update(data).digest("base64url");
export const limit = 96_000;

export function partition(name: string, data: Buffer) {
  const urls: string[] = [];
  const parts = new Map<string, Buffer>();
  if (!/^[\w-]+\.(?:webp|bin|glb)$/.test(name) || !data.length)
    throw Error("Invalid source " + name);
  const [key, ext] = name.split(".");
  for (let start = 0; start < data.length; start += limit) {
    const piece = data.subarray(start, start + limit);
    const url = `assets/${key}-${urls.length}-${digest(piece).slice(0, 8)}.${ext}`;
    urls.push(url);
    parts.set(url, piece);
  }
  return { urls, parts };
}
export async function resources(dir: string) {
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
      data = Buffer.from(Bun.gzipSync(new Uint8Array(delta), { level: 9 }));
      data[9] = 3;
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
  return Buffer.from(unpackGeometry(new Uint8Array(gunzipSync(data)).buffer));
}
