// Only the offline handoff contains full-resolution drawings and editable CAD.
// Never add this archive to the web root or to the browser's prefetch list.
import { zipSync, unzipSync } from "three/addons/libs/fflate.module.js";
import { resolve } from "node:path";
import { rename, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { deepStrictEqual, ok } from "node:assert";
import { loadSculta } from "sculta-3d";
import { NodeIO } from "@gltf-transform/core";
import { verifyRooms } from "./rooms";
import { createHash } from "node:crypto";
import refs from "../../data/survey/seedream/index.json";

const root = fileURLToPath(new URL("../../", import.meta.url));
export const ids = ["gate", "clock", "library", "gym"] as const;
const folder = "world-changsha-mingde";
const destination = resolve(root, "dist/" + folder + "-sculta.zip");
const sum = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
export async function packModels() {
  const files: Record<string, Uint8Array> = {};
  async function add(key: string, path: string) {
    const bytes = await Bun.file(resolve(root, path)).bytes();
    ok(bytes.byteLength && !(key in files), "Empty or duplicate model asset: " + key);
    files[key] = bytes;
    return bytes;
  }
  await add("README.md", "not-code/sculta.md");
  const engine = await loadSculta();
  const manifest = await add("interiors/layers.json", "dist/sculta/interiors/layers.json");
  for (const name of ["campus", "detailed", ...ids, "interiors/interiors"]) {
    const code = await add(name + ".sculta", "dist/sculta/" + name + ".sculta");
    const bytes = await add(name + ".glb", "dist/sculta/" + name + ".glb");
    if (name === "interiors/interiors") {
      const doc = await new NodeIO().readBinary(bytes);
      const nodes = doc
        .getRoot()
        .listNodes()
        .filter((node) => node.getMesh());
      verifyRooms(
        JSON.parse(new TextDecoder().decode(manifest)),
        nodes.map((node) => node.getName()),
      );
    }
    const open = engine.createSession();
    try {
      const review = open.eval(new TextDecoder().decode(code), { strict: true, unit: "m" });
      ok(review.ok && !review.boolean_approximate, "Invalid assembly: " + name);
      ok(
        Buffer.from(open.exportSceneBytes("glb")).equals(bytes),
        "GLB differs from the editable model: " + name,
      );
    } finally {
      open.free();
    }
  }
  for (const name of ["campus.png", "detailed.png"]) await add(name, "dist/sculta/" + name);
  for (const { id, sha256 } of refs.images) {
    const png = await add("seedream/" + id + ".png", "data/survey/seedream/" + id + ".png");
    ok(sum(png) === sha256, "Reference changed: " + id);
    await add(
      "projections/" + id + ".webp",
      "source-code/frontend-web-ux/src/assets/ortho-" + id + ".webp",
    );
  }
  await add("seedream/index.json", "data/survey/seedream/index.json");
  for (const name of ["grounds", "osm-ways"])
    await add("survey/" + name + ".json", "data/survey/" + name + ".json");
  const entries = Object.entries(files).sort(([a], [b]) => a.localeCompare(b, "en"));
  const sums = entries.map(([name, bytes]) => sum(bytes) + "  " + name + "\n").join("");
  const archive = zipSync(
    { [folder]: { ...files, SHA256SUMS: new TextEncoder().encode(sums) } },
    { level: 6, mtime: new Date(2026, 11, 22) },
  );
  const extracted = unzipSync(archive);
  deepStrictEqual(
    Object.keys(extracted).sort(),
    ["", ...Object.keys(files), "SHA256SUMS"].map((name) => folder + "/" + name).sort(),
  );
  for (const [name, bytes] of entries)
    ok(
      Buffer.from(extracted[folder + "/" + name]!).equals(bytes),
      "Damaged archive entry: " + name,
    );
  ok(new TextDecoder().decode(extracted[folder + "/SHA256SUMS"]) === sums);
  const temp = destination + "." + process.pid + ".tmp";
  try {
    await Bun.write(temp, archive);
    await rename(temp, destination);
  } finally {
    await rm(temp, { force: true });
  }
  console.log(
    "Verified",
    entries.length,
    "files in",
    destination,
    archive.length,
    "bytes",
    sum(archive),
  );
}
if (import.meta.main) await packModels();
