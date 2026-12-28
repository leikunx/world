import type { GLTF } from "@gltf-transform/core";
import { readChangfengGlb, sampleSize, writeChangfengGlb } from "./changfeng-animation-glb";
import { hoverSamples, hoverTracks } from "./generated/changfeng-hover";

export function withChangfengHover(bytes: ArrayBuffer) {
  const { json, binary } = readChangfengGlb(bytes);
  const hover = json.animations.find(({ name }) => name === "Hover");
  if (!hover) throw Error("长风模型缺少悬停动作");

  const samples = Uint8Array.from(atob(hoverSamples), (value) => value.charCodeAt(0));
  let offset = 0;
  function append(accessor: GLTF.IAccessor, count: number) {
    const byteLength = sampleSize(accessor) * count;
    const bufferView = json.bufferViews.length;
    json.bufferViews.push({ buffer: 0, byteOffset: binary.byteLength + offset, byteLength });
    offset += byteLength;
    return json.accessors.push({ ...accessor, bufferView, byteOffset: 0, count }) - 1;
  }

  // The export shares accessors across clips. Give only the revised Hover
  // channels their own samples and leave the downloaded buffer reusable.
  for (const { node, path, interpolation, inputCount, outputCount } of hoverTracks) {
    const channel = hover.channels.find(
      ({ target }) => target.path === path && json.nodes[target.node!]?.name === node,
    );
    const sampler = hover.samplers[channel?.sampler ?? -1];
    if (!channel || !sampler) throw Error("长风悬停动作通道不匹配");
    const input = inputCount ? append(json.accessors[sampler.input]!, inputCount) : sampler.input;
    const output = append(json.accessors[sampler.output]!, outputCount);
    channel.sampler = hover.samplers.push({ ...sampler, input, output, interpolation }) - 1;
  }
  if (offset !== samples.byteLength) throw Error("长风悬停动作采样不完整");
  return writeChangfengGlb(json, binary, samples);
}
