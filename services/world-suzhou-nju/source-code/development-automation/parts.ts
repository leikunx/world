import { gunzipSync } from "node:zlib";
import { heightFile, meshFile, packMeshes, packHeights } from "./mesh-pack";
import { arrangeActor } from "../frontend-web-ux/actor-layout";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
export const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("base64url");
export const partSize = 96000;

export async function resources(dir: string) {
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
    const data = plain ? Buffer.from(Bun.gzipSync(plain, { level: 9 })) : source;
    if (plain) data[9] = 3;
    if (name.endsWith(".webp") && data.length > partSize) throw Error("Split image " + name);
    const urls: string[] = [];
    const [stem, ext] = name.split(".");
    for (let i = 0; i < data.length; i += partSize) {
      const part = data.subarray(i, i + partSize);
      const path =
        "assets/" + stem + "-" + urls.length + "-" + digest(part).slice(0, 8) + "." + ext;
      files.set(path, part);
      urls.push(path);
    }
    entries.push({ name, preview: false, hash: digest(data), urls });
  }
  return { entries, files };
}
