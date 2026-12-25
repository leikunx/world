import { BufferAttribute, BufferGeometry } from "three";

// The Sculta kit contains only independent, untransformed triangle meshes.
// Read their three packed arrays in place. The full glTF reader is loaded
// with the animated character, which needs skins, joints and keyframes.
type KitFile = {
  asset: { version: string };
  buffers: { byteLength: number; uri?: string }[];
  scenes: { nodes: number[] }[];
  scene: number;
  nodes: { name: string; mesh: number }[];
  meshes: {
    name: string;
    primitives: {
      mode: number;
      indices: number;
      attributes: { POSITION: number; NORMAL: number };
    }[];
  }[];
  accessors: { bufferView: number; type: string; componentType: number; count: number }[];
  bufferViews: { buffer: number; byteOffset: number; byteLength: number }[];
};

function check(value: unknown): asserts value {
  if (!value) throw new Error("静态建筑构件格式不符");
}

export function kitMeshes(bytes: ArrayBuffer) {
  const header = new DataView(bytes);
  const word = (offset: number) => header.getUint32(offset, true);
  check(bytes.byteLength >= 28 && word(0) === 0x46546c67 && word(4) === 2);
  check(word(8) === bytes.byteLength && word(16) === 0x4e4f534a);
  const start = 28 + word(12);
  check(start % 4 === 0 && start <= bytes.byteLength && word(start - 4) === 0x004e4942);
  const size = word(start - 8);
  check(size + start === bytes.byteLength);
  const kit: KitFile = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, word(12))));
  check(kit.asset.version === "2.0" && !("extensionsRequired" in kit));
  check(kit.buffers.length === 1 && !kit.buffers[0]!.uri && kit.buffers[0]!.byteLength === size);
  function attribute(id: number, index = false) {
    const a = kit.accessors[id];
    check(a && !("sparse" in a || "byteOffset" in a || "normalized" in a));
    check(a.type === (index ? "SCALAR" : "VEC3") && a.componentType === (index ? 5123 : 5126));
    const v = kit.bufferViews[a.bufferView];
    const lanes = index ? 1 : 3;
    const array = index ? Uint16Array : Float32Array;
    check(v && v.buffer === 0 && !("byteStride" in v));
    check(
      Number.isInteger(a.count) &&
        a.count > 0 &&
        a.count * lanes * array.BYTES_PER_ELEMENT === v.byteLength,
    );
    check(
      Number.isInteger(v.byteOffset) && v.byteOffset >= 0 && v.byteOffset + v.byteLength <= size,
    );
    return new BufferAttribute(new array(bytes, start + v.byteOffset, a.count * lanes), lanes);
  }
  const nodes = kit.scenes[kit.scene]?.nodes;
  check(nodes?.length && nodes.length === kit.nodes.length && nodes.length === kit.meshes.length);
  const parts = new Map<string, BufferGeometry>();
  for (const i of nodes) {
    const node = kit.nodes[i];
    check(
      node &&
        Object.keys(node).every((key) => key === "name" || key === "mesh" || key === "extras"),
    );
    const mesh = kit.meshes[node.mesh];
    check(mesh && mesh.name === node.name && !parts.has(node.name) && mesh.primitives.length === 1);
    const p = mesh.primitives[0]!;
    check(p.mode === 4 && !("targets" in p) && Object.keys(p.attributes).length === 2);
    const positions = attribute(p.attributes.POSITION);
    const normals = attribute(p.attributes.NORMAL);
    const indices = attribute(p.indices, true);
    check(positions.count === normals.count && indices.count % 3 === 0);
    for (const i of indices.array) check(i < positions.count);
    parts.set(
      node.name,
      new BufferGeometry()
        .setAttribute("position", positions)
        .setAttribute("normal", normals)
        .setIndex(indices),
    );
  }
  return parts;
}
