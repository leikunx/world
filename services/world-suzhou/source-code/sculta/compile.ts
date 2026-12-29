import { loadSculta } from "sculta-3d";
import { NodeIO } from "@gltf-transform/core";
import { compileSculta, writeScultaModel } from "@libraries/development-automation/sculta";
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "../..");
export const kit = resolve(root, "models/riverside.sculta");
export const ceramics = resolve(root, "models/teaware.sculta");
export const out = resolve(root, "dist/models/riverside.glb");

// Keep the engine offline. No WASM, CLI or MCP endpoint is shipped to a player.
export async function compile(path = kit) {
  return compileSculta(() => Bun.file(path).text(), loadSculta, NodeIO);
}

if (import.meta.main)
  for (const path of [kit, ceramics]) {
    const { bytes, count } = await compile(path);
    const target = path === kit ? out : resolve(root, "dist/models/teaware.glb");
    await writeScultaModel(target, bytes);
    console.log("Sculta", target, count, "checked solids", bytes.length, "bytes");
  }
