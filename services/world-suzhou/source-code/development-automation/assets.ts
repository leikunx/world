import { modelAssets } from "@libraries/development-automation/model-assets";
import { NodeIO } from "@gltf-transform/core";
import sharp from "sharp";
import { hexDigest as digest, modelParts } from "@libraries/development-automation/asset-parts";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { compile, kit, ceramics } from "../sculta/compile";

export { digest };
export function split(key: string, data: Uint8Array) {
  if (!/^[a-z][a-z_]+$/.test(key) || !data.length) throw Error("Invalid model " + key);
  return modelParts(key, data);
}

// Keep the original glTF, its textures and all normals in models/. Retain real UVs
// and silhouettes while using just one small embedded image for indirect light.
export async function prepare(root: string) {
  const io = new NodeIO();
  const models = new Map<string, Uint8Array>();
  models.set("riverside", (await compile()).bytes);
  models.set("teaware", (await compile(ceramics)).bytes);
  for (const name of ["chinese_screen_panels", "chinese_tea_table", "chinese_stool"]) {
    const scene = await io.read(resolve(root, "models/polyhaven/" + name + ".gltf"));
    for (const mat of scene.getRoot().listMaterials()) {
      mat
        .setNormalTexture(null)
        .setOcclusionTexture(null)
        .setMetallicRoughnessTexture(null)
        .setMetallicFactor(0)
        .setRoughnessFactor(0.8);
    }
    for (const mesh of scene.getRoot().listMeshes())
      for (const primitive of mesh.listPrimitives()) {
        primitive.getAttribute("TANGENT")?.dispose();
      }
    for (const texture of scene.getRoot().listTextures()) {
      if (
        !scene
          .getRoot()
          .listMaterials()
          .some((m) => m.getBaseColorTexture() === texture)
      ) {
        texture.dispose();
        continue;
      }
      const image = await sharp(texture.getImage()!).resize(384).jpeg({ quality: 79 }).toBuffer();
      texture.setImage(image).setMimeType("image/jpeg").setURI("");
    }
    models.set(name, await io.writeBinary(scene));
  }
  return models;
}

export function cityAssets(root: string): Plugin {
  return modelAssets("suzhou-architecture", "virtual:suzhou-models", split, (watch) => {
    watch(kit);
    watch(ceramics);
    return prepare(root);
  });
}
