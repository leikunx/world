import { gzipModel, type CompressionHandler } from "@libraries/development-automation";
import { packedModels } from "../frontend-web-ux/landmark-models";
import {
  digest as hash,
  namedParts,
  partSize as block,
} from "@libraries/development-automation/asset-parts";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";

export { block, hash };
export type Resource = { name: string; hash: string; preview: boolean; urls: string[] };

// The core GLB has many repeated mesh buffers. Compress it as a whole so
// each HTTP request carries a useful amount of data, then cut ordered parts.
export function split(name: string, bytes: Buffer, preview = false) {
  if (!bytes.length) throw Error("Empty resource " + name);
  const suffix = name.endsWith(".webp") ? ".webp" : name === "bench.glb" ? ".glb" : ".bin";
  const stem = name.split(".")[0] + (preview ? "-preview" : "");
  const parts = new Map(namedParts(stem, suffix, bytes));
  const entry: Resource = { name, preview, hash: hash(bytes), urls: [...parts.keys()] };
  return { entry, parts };
}

export async function resources(models: string, cache?: CompressionHandler) {
  const entries: Resource[] = [];
  const files = new Map<string, Buffer>();
  function add(name: string, bytes: Buffer, preview = false) {
    const { entry, parts } = split(name, bytes, preview);
    entries.push(entry);
    for (const [path, data] of parts) files.set(path, data);
  }
  for (const source of packedModels) {
    const bytes = Buffer.from(gzipModel(await readFile(resolve(models, source)), cache));
    bytes[9] = 3;
    add(source, bytes);
  }
  add("bench.glb", await readFile(resolve(models, "bench.glb")));
  const dir = resolve(models, "materials");
  for (const source of (await readdir(dir)).filter((s) => s.endsWith("_1k.jpg")).sort()) {
    const name = source.replace("_1k.jpg", ".webp");
    const encode = (side: number) =>
      sharp(resolve(dir, source)).resize(side, side).webp({ quality: 80 }).toBuffer();
    if (name.endsWith("_diff.webp") && !name.startsWith("wood_table_"))
      add(name, await encode(128), true);
    // Keep the most detailed WebP that fits in one response. The editable
    // source textures remain untouched in models/materials.
    for (const side of [1024, 768, 512, 448, 384]) {
      const data = await encode(side);
      if (data.length > block) continue;
      add(name, data);
      break;
    }
    if (!entries.some((e) => e.name === name && !e.preview)) throw Error("Cannot fit " + name);
  }
  return { entries, files };
}
