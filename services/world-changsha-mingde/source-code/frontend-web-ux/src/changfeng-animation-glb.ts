import type { GLTF } from "@gltf-transform/core";

type Model = GLTF.IGLTF &
  Required<Pick<GLTF.IGLTF, "accessors" | "animations" | "buffers" | "bufferViews" | "nodes">>;

const magic = 0x46546c67;
const jsonChunk = 0x4e4f534a;
const binChunk = 0x004e4942;

export function readChangfengGlb(bytes: ArrayBuffer) {
  const header = new DataView(bytes);
  if (
    bytes.byteLength < 28 ||
    header.getUint32(0, true) !== magic ||
    header.getUint32(4, true) !== 2 ||
    header.getUint32(8, true) !== bytes.byteLength ||
    header.getUint32(16, true) !== jsonChunk
  )
    throw Error("长风动作模型格式不匹配");
  const jsonLength = header.getUint32(12, true);
  const bin = 20 + jsonLength;
  if (
    jsonLength % 4 !== 0 ||
    bin + 8 > bytes.byteLength ||
    header.getUint32(bin, true) !== bytes.byteLength - bin - 8 ||
    header.getUint32(bin + 4, true) !== binChunk
  )
    throw Error("长风动作模型分块不匹配");
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, jsonLength))) as Model;
  const binary = new Uint8Array(bytes, bin + 8);
  if (json.buffers?.length !== 1 || json.buffers[0]?.byteLength !== binary.byteLength)
    throw Error("长风动作模型缓冲区不匹配");
  return { json, binary };
}

export function writeChangfengGlb(json: Model, binary: Uint8Array, samples: Uint8Array) {
  const binaryLength = binary.byteLength + samples.byteLength;
  json.buffers[0]!.byteLength = binaryLength;
  const text = new TextEncoder().encode(JSON.stringify(json));
  const jsonLength = Math.ceil(text.byteLength / 4) * 4;
  const bin = 20 + jsonLength;
  const copy = new Uint8Array(bin + 8 + binaryLength);
  const header = new DataView(copy.buffer);
  header.setUint32(0, magic, true);
  header.setUint32(4, 2, true);
  header.setUint32(8, copy.byteLength, true);
  header.setUint32(12, jsonLength, true);
  header.setUint32(16, jsonChunk, true);
  copy.set(text, 20);
  copy.fill(0x20, 20 + text.byteLength, bin);
  header.setUint32(bin, binaryLength, true);
  header.setUint32(bin + 4, binChunk, true);
  copy.set(binary, bin + 8);
  copy.set(samples, bin + 8 + binary.byteLength);
  return copy.buffer;
}

export function sampleSize(accessor: GLTF.IAccessor) {
  const dimensions = { SCALAR: 1, VEC3: 3, VEC4: 4 };
  const length = dimensions[accessor.type as keyof typeof dimensions];
  if (!length || accessor.componentType !== 5126 || accessor.sparse || accessor.normalized)
    throw Error("长风动作采样格式不匹配");
  return 4 * length;
}

export type HoverSamples = {
  node: string;
  path: GLTF.AnimationChannelTargetPath;
  interpolation: GLTF.AnimationSamplerInterpolation;
  inputCount?: number;
  outputCount: number;
};
