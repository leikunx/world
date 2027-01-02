import { pilotGrid } from "../frontend-web-ux/src/shared/pilot-transfer";
import { NodeIO, VertexLayout, type Primitive } from "@gltf-transform/core";
import { ALL_EXTENSIONS, KHRMeshQuantization } from "@gltf-transform/extensions";
import { MeshoptEncoder } from "meshoptimizer/encoder";
import { MeshoptSimplifier } from "meshoptimizer/simplifier";
import { characters, hasLightRig } from "../backend-service/characters";

// Lanyu also uses the light mesh in the game. The other ten light
// meshes are requested only for the selected fitting-room preview.
export const liteAvatars = Object.keys(characters)
  .filter(hasLightRig)
  .map((name) => name + "-lite");

// Retain material boundaries and use a tighter error for the face, hair,
// and cockpit hands. Closely spaced features need a smaller error in metres.
const surfaces = new Map<string, [ratio: number, error: number]>([
  ["Skin", [0.2, 0.001]],
  ["Lips", [0.5, 0.0008]],
  ["Lash", [0.5, 0.0008]],
  ["Brow", [0.5, 0.0008]],
  ["Sclera", [0.5, 0.0008]],
  ["Iris", [0.5, 0.0008]],
  ["Hair", [0.2, 0.0018]],
  ["Grip", [0.4, 0.0025]],
]);

function normalizedWeights(data: Float32Array) {
  const weights = new Uint8Array(data.length);
  const remainder = new Float32Array(4);
  for (let offset = 0; offset < weights.length; offset += 4) {
    const total = data[offset]! + data[offset + 1]! + data[offset + 2]! + data[offset + 3]!;
    if (total <= 0) throw Error("Avatar vertex has no skin weights");
    let remaining = 255;
    for (let index = 0; index < 4; index++) {
      const fraction = (data[offset + index]! * 255) / total;
      const rounded = Math.floor(fraction);
      weights[offset + index] = rounded;
      remainder[index] = fraction - rounded;
      remaining -= rounded;
    }
    while (remaining-- > 0) {
      const index = remainder.indexOf(Math.max(...remainder));
      weights[offset + index] = weights[offset + index]! + 1;
      remainder[index] = -1;
    }
  }
  return weights;
}

function shrink(primitive: Primitive) {
  const positions = primitive.getAttribute("POSITION")?.getArray();
  const index = primitive.getIndices();
  if (
    !(positions instanceof Float32Array) ||
    !index ||
    primitive.getMode() !== 4 ||
    primitive.listTargets().length
  )
    throw Error("Expected an indexed avatar mesh without morph targets");
  const [ratio, error] = surfaces.get(primitive.getMaterial()?.getName() ?? "") ?? [0.08, 0.006];
  const [indices] = MeshoptSimplifier.simplify(
    Uint32Array.from(index.getArray()!),
    positions,
    3,
    Math.max(3, Math.floor((index.getCount() * ratio) / 3) * 3),
    error,
    ["ErrorAbsolute"],
  );
  const [remap, count] = MeshoptEncoder.reorderMesh(indices, true, true);
  index.setArray(count > 65_535 ? Uint32Array.from(indices) : Uint16Array.from(indices));
  for (const semantic of primitive.listSemantics()) {
    const attribute = primitive.getAttribute(semantic)!;
    const source = attribute.getArray()!;
    const stride = attribute.getElementSize();
    const data = source.slice(0, count * stride);
    remap.forEach((next, old) => {
      if (next !== 0xffffffff)
        data.set(source.subarray(old * stride, (old + 1) * stride), next * stride);
    });
    attribute.setArray(data);
    if (!(data instanceof Float32Array)) continue;
    switch (semantic) {
      case "POSITION":
        // Keep metre-scale coordinates with at most 0.25 mm rounding per axis.
        attribute.setArray(
          Float32Array.from(data, (value) => Math.round(value * pilotGrid) / pilotGrid),
        );
        break;
      case "NORMAL":
        attribute
          .setArray(Int8Array.from(data, (value) => Math.round(value * 127)))
          .setNormalized(true);
        break;
      case "COLOR_0":
        attribute
          .setArray(Uint8Array.from(data, (value) => Math.round(value * 255)))
          .setNormalized(true);
        break;
      case "WEIGHTS_0":
        attribute.setArray(normalizedWeights(data)).setNormalized(true);
        break;
    }
  }
}

export async function avatarLod(source: ArrayBuffer, purpose: "game" | "preview" = "game") {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).setVertexLayout(VertexLayout.SEPARATE);
  await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
  const avatar = await io.readBinary(new Uint8Array(source));
  const root = avatar.getRoot();
  // The 256 × 64 hair weave is only visible up close. Its pigments have
  // already been normalized by the tile's mean linear reflectance in
  // fibre.py. Fold that mean back into the material at game distance, so
  // the welcome frame needs neither an image decode nor tangent-space UVs.
  if (root.listTextures().length) {
    const hair = root.listMaterials().find((material) => material.getName() === "Hair");
    const tile = hair?.getBaseColorTexture();
    if (!hair || !tile || tile.getName() !== "hair-fibre" || root.listTextures().length !== 1)
      throw Error("Unexpected avatar textures");
    const mean = 0.7633;
    hair.setBaseColorFactor([mean, mean, mean, 1]).setBaseColorTexture(null);
    tile.dispose();
    for (const extension of root.listExtensionsUsed())
      if (extension.extensionName === "KHR_materials_anisotropy") extension.dispose();
    const uvs = new Set(
      root
        .listMeshes()
        .flatMap((mesh) =>
          mesh.listPrimitives().map((primitive) => primitive.getAttribute("TEXCOORD_0")),
        ),
    );
    for (const uv of uvs) uv?.dispose();
  }
  // The studio mixes only these two poses. Dispose the unused samplers
  // and their orphaned keyframes, retaining shared time accessors.
  if (purpose === "preview") {
    for (const clip of root.listAnimations()) {
      if (clip.getName() === "Idle" || clip.getName() === "Hover") continue;
      for (const channel of clip.listChannels()) channel.dispose();
      for (const sampler of clip.listSamplers()) sampler.dispose();
      clip.dispose();
    }
    for (const accessor of root.listAccessors())
      if (accessor.listParents().length === 1) accessor.dispose();
  }
  // Rotation keys are unit quaternions. glTF supports normalized signed
  // shorts here, so Three.js restores them without a new runtime decoder.
  // Cubic spline tangents are not unit vectors and must stay in floats.
  for (const clip of root.listAnimations())
    for (const channel of clip.listChannels()) {
      const sampler = channel.getSampler()!;
      if (channel.getTargetPath() !== "rotation" || sampler.getInterpolation() === "CUBICSPLINE")
        continue;
      const output = sampler.getOutput()!;
      const keys = output.getArray();
      if (keys instanceof Float32Array)
        output.setArray(Int16Array.from(keys, (v) => Math.round(v * 32767))).setNormalized(true);
    }
  const used = new Set(
    root.listAccessors().filter((accessor) => accessor.listParents().length > 2),
  );
  avatar.createExtension(KHRMeshQuantization).setRequired(true);
  for (const mesh of root.listMeshes())
    for (const primitive of mesh.listPrimitives()) {
      if (
        primitive.listAttributes().some((attribute) => used.has(attribute)) ||
        used.has(primitive.getIndices()!)
      )
        throw Error("Shared vertex accessors in avatar");
      shrink(primitive);
    }
  return (await io.writeBinary(avatar)).slice().buffer;
}
