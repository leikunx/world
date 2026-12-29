import { loadSculta } from "sculta-3d";
import { NodeIO } from "@gltf-transform/core";
import { compileSculta, writeScultaModel } from "@libraries/development-automation/sculta";
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "../..");
export const kit = resolve(root, "models/riverside.sculta");
export const out = resolve(root, "dist/models/riverside.glb");

// Keep the engine offline. No WASM, CLI or MCP endpoint is shipped to a player.
export async function compile() {
  return compileSculta(() => Bun.file(kit).text(), loadSculta, NodeIO);
}

if (import.meta.main) {
  const { bytes, count } = await compile();
  await writeScultaModel(out, bytes);
  console.log("Sculta", count, "checked solids", bytes.length, "bytes");
}
