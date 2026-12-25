import assert from "node:assert/strict";

// The Sculta detail export also contains the entire collision shell. Emit
// only its repeated children, preserving original mesh buffers and PBR data.
export function packDewang(input: Buffer) {
  const end = 20 + input.readUInt32LE(12);
  const src = JSON.parse(input.toString("utf8", 20, end));
  const root = src.nodes[src.scenes[src.scene ?? 0].nodes[0]];
  const group = root.children
    .map((i: number) => src.nodes[i])
    .find((n: any) => n.name === "Details");
  for (const parent of [root, group])
    assert(
      Object.keys(parent).every((k) => k === "name" || k === "children"),
      "Unexpected parent transform",
    );
  const byMesh = new Map<number, any[]>();
  for (const i of group.children) {
    const n = src.nodes[i];
    assert(n.name.startsWith("detail_") && !n.matrix && !n.children);
    const rows = byMesh.get(n.mesh) ?? [];
    rows.push(n);
    byMesh.set(n.mesh, rows);
  }
  const chunks: Buffer[] = [];
  const accessors: object[] = [],
    bufferViews: object[] = [];
  let length = 0;
  function append(data: Buffer, spec: object, view = {}) {
    const bufferView = bufferViews.length;
    bufferViews.push({ ...view, buffer: 0, byteOffset: length, byteLength: data.length });
    const pad = (4 - (data.length % 4)) % 4;
    chunks.push(data, Buffer.alloc(pad));
    length += data.length + pad;
    return accessors.push({ ...spec, bufferView }) - 1;
  }
  function copy(index: number) {
    const a = src.accessors[index],
      v = src.bufferViews[a.bufferView];
    assert(!a.sparse && v.buffer === 0);
    const offset = end + 8 + (v.byteOffset ?? 0);
    return append(input.subarray(offset, offset + v.byteLength), a, v);
  }
  const nodes = [],
    meshes = [],
    materials = [];
  const ext = "EXT_mesh_gpu_instancing";
  for (const [index, rows] of byMesh) {
    const original = src.meshes[index];
    assert.equal(original.primitives.length, 1);
    const p = original.primitives[0];
    const attributes = Object.fromEntries(
      Object.entries<number>(p.attributes).map(([k, v]) => [k, copy(v)]),
    );
    const material = materials.push(src.materials[p.material]) - 1;
    const mesh =
      meshes.push({ primitives: [{ ...p, attributes, indices: copy(p.indices), material }] }) - 1;
    function transforms(key: string, fallback: number[]) {
      const data = Float32Array.from(rows.flatMap((n) => n[key] ?? fallback));
      return append(Buffer.from(data.buffer), {
        count: rows.length,
        componentType: 5126,
        type: "VEC" + fallback.length,
      });
    }
    nodes.push({
      mesh,
      name: original.name.replace(/_\d+$/, ""),
      extensions: {
        [ext]: {
          attributes: {
            TRANSLATION: transforms("translation", [0, 0, 0]),
            ROTATION: transforms("rotation", [0, 0, 0, 1]),
            SCALE: transforms("scale", [1, 1, 1]),
          },
        },
      },
    });
  }
  const json = Buffer.from(
    JSON.stringify({
      asset: { version: "2.0" },
      scene: 0,
      scenes: [{ nodes: nodes.map((_, i) => i) }],
      nodes,
      meshes,
      materials,
      accessors,
      bufferViews,
      buffers: [{ byteLength: length }],
      extensionsUsed: [ext],
      extensionsRequired: [ext],
    }),
  );
  const padding = Buffer.alloc((4 - (json.length % 4)) % 4, 32);
  const size = json.length + padding.length;
  const words = (...values: number[]) => Buffer.from(new Uint32Array(values).buffer);
  return Buffer.concat([
    words(0x46546c67, 2, 28 + size + length, size, 0x4e4f534a),
    json,
    padding,
    words(length, 0x004e4942),
    ...chunks,
  ]);
}
