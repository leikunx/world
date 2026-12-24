// Generate the first level of detail from each original World rig. Animation,
// bind matrices and materials stay identical. No optimizer runs in the client.
import { NodeIO, type Primitive } from "@gltf-transform/core";
import { KHRMeshQuantization } from "@gltf-transform/extensions";
import { MeshoptSimplifier } from "meshoptimizer/simplifier";
import { resolve } from "node:path";
import { readFile, writeFile } from "node:fs/promises";
import { partSize } from "./parts";

const io = new NodeIO().registerExtensions([KHRMeshQuantization]);
const assets = resolve(import.meta.dir, "../frontend-web-ux/src/assets");
export const suits = ["egret", "lanyu"] as const;
type Suit = (typeof suits)[number];
export const lodPath = (suit: Suit) => resolve(assets, suit + "-lite.glb");

function simplify(primitive: Primitive, fraction: number) {
  const indices = primitive.getIndices()!;
  const source = new Uint32Array(indices.getArray()!);
  const position = primitive.getAttribute("POSITION")!.getArray()!;
  const normal = primitive.getAttribute("NORMAL")!.getArray()!;
  const color = primitive.getAttribute("COLOR_0")!.getArray()!;
  const joints = primitive.getAttribute("JOINTS_0")!.getArray()!;
  if (!(position instanceof Float32Array) || !(color instanceof Uint8Array))
    throw new Error("Unexpected suit vertex format");
  // Keep the seams between moving parts, small signal panels and contrasting
  // suit colours during collapse. Retain the source weights at every vertex.
  const attributes = new Float32Array((position.length / 3) * 7);
  for (let i = 0; i < position.length / 3; i++) {
    for (let j = 0; j < 3; j++) {
      attributes[i * 7 + j] = normal[i * 3 + j]!;
      attributes[i * 7 + 3 + j] = color[i * 4 + j]! / 255;
    }
    attributes[i * 7 + 6] = joints[i * 4]!;
  }
  const [reduced] = MeshoptSimplifier.simplifyWithAttributes(
    source,
    position,
    3,
    attributes,
    7,
    [0.018, 0.018, 0.018, 0.1, 0.1, 0.1, 1],
    null,
    Math.max(40, Math.floor((source.length * fraction) / 3)) * 3,
    0.04,
    ["Permissive"],
  );
  const [remap, count] = MeshoptSimplifier.compactMesh(reduced);
  if (!count || count > 65535) throw new Error("Unexpected suit primitive size");
  indices.setArray(new Uint16Array(reduced));
  for (const attr of primitive.listAttributes()) {
    const input = attr.getArray()!;
    const size = attr.getElementSize();
    const output = input.slice(0, count * size);
    for (let i = 0; i < remap.length; i++) {
      const dest = remap[i]!;
      if (dest < count) output.set(input.subarray(i * size, i * size + size), dest * size);
    }
    // Signed normalized normals fit in four bytes per vertex with padding.
    // Leave the positions, the rig transforms and animation curves untouched.
    if (attr === primitive.getAttribute("NORMAL"))
      attr.setArray(Int8Array.from(output, (v) => Math.round(v * 127))).setNormalized(true);
    else attr.setArray(output);
  }
}

export async function suitLod(suit: Suit) {
  await MeshoptSimplifier.ready;
  const bytes = await readFile(resolve(assets, suit + ".glb"));
  const doc = await io.readBinary(new Uint8Array(bytes));
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  for (const mesh of doc.getRoot().listMeshes())
    for (const primitive of mesh.listPrimitives())
      simplify(primitive, suit === "egret" ? 0.2 : 0.172);
  const result = await io.writeBinary(doc);
  if (result.length <= partSize || result.length > partSize * 2)
    throw new Error("The initial suit should fit in two parts");
  return result;
}

if (import.meta.main) {
  for (const suit of suits) {
    const bytes = await suitLod(suit);
    await writeFile(lodPath(suit), bytes);
    console.log(suit, bytes.length);
  }
}
