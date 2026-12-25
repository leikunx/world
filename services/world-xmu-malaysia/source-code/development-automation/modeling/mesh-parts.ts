// Carry the exact instance transforms and flat day colours to Blender.
// Only the project-owned kit is decoded. Nothing is fetched from the web.
import { InstancedMesh, Matrix4, Mesh, MeshBasicMaterial } from "three";
import { Model, readComponents } from "../../frontend-web-ux/src/kit";
import assert from "node:assert/strict";
const base = new URL("../../frontend-web-ux/src/assets/architecture.glb", import.meta.url);
const parts = await readComponents(await Bun.file(base).arrayBuffer());

export function editableParts(model: Model, space: Matrix4) {
  const material = new MeshBasicMaterial();
  const { root, solids, triangles } = model.build(parts, material);
  const meshes = root.children.map((item) => {
    assert(item instanceof Mesh);
    const g = item.geometry,
      p = g.getAttribute("position"),
      c = g.getAttribute("day");
    const points = Array.from(p.array);
    const indices = g.index
      ? Array.from(g.index.array)
      : Array.from({ length: p.count }, (_, i) => i);
    const instanced = item instanceof InstancedMesh;
    const transforms = Array.from({ length: instanced ? item.count : 1 }, (_, i) => {
      const t = new Matrix4();
      if (instanced) item.getMatrixAt(i, t);
      t.premultiply(space);
      assert(t.determinant() > 0);
      return t.transpose().toArray();
    });
    const colors = Array.from({ length: instanced ? item.count : indices.length / 3 }, (_, i) => {
      const k = instanced ? i : indices[3 * i]!;
      return [c.getX(k), c.getY(k), c.getZ(k)].map((x) => Math.round(255 * x));
    });
    return { name: item.name, instanced, points, indices, colors, transforms };
  });

  material.dispose();
  return { solids, triangles, meshes };
}
