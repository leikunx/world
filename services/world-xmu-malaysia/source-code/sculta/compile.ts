import { loadSculta } from "sculta-3d";
import { NodeIO } from "@gltf-transform/core";
import { compileSculta } from "@libraries/development-automation/sculta";
import { resolve } from "node:path";
import { mkdir, rename, rm } from "node:fs/promises";

const root = resolve(import.meta.dir, "../..");
export const kit = resolve(root, "models/campus.sculta");
export const out = resolve(root, "source-code/frontend-web-ux/src/assets/architecture.glb");

// Keep the engine offline. No WASM, CLI or MCP endpoint is shipped to a player.
export async function compile() {
  return compileSculta(() => Bun.file(kit).text(), loadSculta, NodeIO);
}

if (import.meta.main) {
  const { bytes, count } = await compile();
  await mkdir(resolve(out, ".."), { recursive: true });
  const tmp = out + "." + process.pid + ".tmp";
  try {
    await Bun.write(tmp, bytes);
    await rename(tmp, out);
  } finally {
    await rm(tmp, { force: true });
  }
  console.log("Sculta", count, "checked solids", bytes.length, "bytes");
}
