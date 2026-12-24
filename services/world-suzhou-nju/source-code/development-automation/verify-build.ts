import { heightFile, meshFile, verifyMeshes, verifyHeights } from "./mesh-pack";
import { arrangeActor } from "../frontend-web-ux/actor-layout";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { digest, resources } from "./parts";
const root = resolve(import.meta.dir, "../.."),
  client = resolve(root, "dist/client");
const { files, entries } = await resources(resolve(root, "models"));
assert.deepEqual(entries, await Bun.file(resolve(client, "../resources.json")).json());
const listed = await readdir(client, { recursive: true, withFileTypes: true });
let largest = 0;
for (const e of listed) {
  if (e.isDirectory()) continue;
  const data = await readFile(resolve(e.parentPath, e.name));
  assert(data.length > 0 && data.length < 100000, e.name + " " + data.length);
  largest = Math.max(largest, data.length);
  assert(!/\.(glb|bin|webp)\.(gz|br)$/.test(e.name), "Redundant compression: " + e.name);
  if (/\.(css|js)$/.test(e.name)) {
    assert(gunzipSync(await readFile(resolve(e.parentPath, e.name + ".gz"))).equals(data));
    assert(
      brotliDecompressSync(await readFile(resolve(e.parentPath, e.name + ".br"))).equals(data),
    );
  }
}
for (const { name, urls, hash } of entries) {
  const chunks = await Promise.all(
    urls.map(async (url) => {
      const part = await readFile(resolve(client, url));
      assert(files.get(url)?.equals(part) && url.includes("-" + digest(part).slice(0, 8) + "."));
      return part;
    }),
  );
  const data = Buffer.concat(chunks);
  assert.equal(digest(data), hash);
  const original = await readFile(resolve(root, "models", name));
  if (meshFile(name)) verifyMeshes(gunzipSync(original), gunzipSync(data));
  else if (heightFile(name)) verifyHeights(name, gunzipSync(original), gunzipSync(data));
  else if (name.endsWith(".glb"))
    assert(arrangeActor(gunzipSync(data), true).equals(original), name);
  else assert(data.equals(original), name);
}
console.log(
  "Verified",
  entries.length,
  "model resources,",
  listed.filter((e) => e.isFile()).length,
  "files, maximum",
  largest,
  "bytes",
);
