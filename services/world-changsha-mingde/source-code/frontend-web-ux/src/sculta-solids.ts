import type { GLTF } from "@gltf-transform/core";
import { BufferAttribute, BufferGeometry } from "three";

// Static exports contain named solids in one GLB buffer. Keep the general
// glTF loader, skeletons and animation code on the playable character route.
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("校园静态模型格式不匹配");
}

export function scultaSolids(bytes: ArrayBuffer) {
  const header = new DataView(bytes);
  const word = (offset: number) => header.getUint32(offset, true);
  check(
    bytes.byteLength >= 28 &&
      word(0) === 0x46546c67 &&
      word(4) === 2 &&
      word(8) === bytes.byteLength,
  );
  const length = word(12);
  const start = 28 + length;
  check(start <= bytes.byteLength && !(length % 4) && word(16) === 0x4e4f534a);
  const size = word(start - 8);
  check(word(start - 4) === 0x004e4942 && start + size === bytes.byteLength);
  const data: GLTF.IGLTF = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, length)));
  const roots = data.scenes?.[data.scene ?? 0]?.nodes;
  check(data.asset.version === "2.0" && data.buffers?.length === 1 && !data.buffers[0]?.uri);
  check(roots?.length && data.nodes?.length === roots.length && !data.extensionsRequired?.length);
  const geometry = new Map<string, BufferGeometry>();
  function attribute(id: number | undefined, kind: "vector" | "indices" | "color" = "vector") {
    const a = id === undefined ? undefined : data.accessors?.[id];
    const color = kind === "color",
      index = kind === "indices";
    check(a && a.bufferView !== undefined && !a.sparse && !!a.normalized === color);
    check(
      color
        ? a.componentType === 5123 && a.type === "VEC4"
        : index
          ? a.componentType === 5123 && a.type === "SCALAR"
          : a.componentType === 5126 && a.type === "VEC3",
    );
    const view = data.bufferViews?.[a.bufferView];
    check(view && !view.byteStride && view.buffer === 0);
    const base = view.byteOffset ?? 0,
      offset = a.byteOffset ?? 0;
    const width = index ? 1 : color ? 4 : 3;
    const ArrayType = index || color ? Uint16Array : Float32Array;
    const end = offset + a.count * width * ArrayType.BYTES_PER_ELEMENT;
    check(
      Number.isInteger(a.count) &&
        a.count > 0 &&
        Number.isInteger(base) &&
        base >= 0 &&
        Number.isInteger(offset) &&
        offset >= 0 &&
        end <= view.byteLength &&
        base + view.byteLength <= size,
    );
    return new BufferAttribute(
      new ArrayType(bytes, start + base + offset, a.count * width),
      width,
      color,
    );
  }
  for (const id of roots) {
    const node = data.nodes[id];
    check(
      node?.name &&
        !geometry.has(node.name) &&
        node.mesh !== undefined &&
        !node.children &&
        !node.matrix &&
        !node.translation &&
        !node.rotation &&
        !node.scale,
    );
    const mesh = data.meshes?.[node.mesh];
    check(mesh?.primitives.length === 1);
    const p = mesh.primitives[0]!;
    check((p.mode ?? 4) === 4 && !p.targets && !p.extensions && p.material === undefined);
    const position = attribute(p.attributes.POSITION);
    const normal = attribute(p.attributes.NORMAL);
    const indices = attribute(p.indices, "indices");
    check(position.count === normal.count && indices.count % 3 === 0);
    const geo = new BufferGeometry();
    geo.setAttribute("position", position);
    geo.setAttribute("normal", normal);
    // The static gallery casting includes baked occlusion in linear colours.
    if (p.attributes.COLOR_0 !== undefined) {
      const color = attribute(p.attributes.COLOR_0, "color");
      check(color.count === position.count);
      geo.setAttribute("color", color);
    }
    geo.setIndex(indices);
    geometry.set(node.name, geo);
  }
  return geometry;
}
