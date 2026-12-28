import * as T from "three";

type TriangleSection = { bounds: T.Box3; start: number; count: number };
export type Occluder = { mesh: T.Mesh; bounds?: T.Box3; sections?: TriangleSection[] };

function occluder(mesh: T.Mesh, bounds: T.Box3): Occluder {
  // These scene meshes are static. Leave custom raycast implementations to Three.
  if (mesh.raycast !== T.Mesh.prototype.raycast) return { mesh };
  const part: Occluder = { mesh, bounds: bounds.clone() };
  const { index, attributes, drawRange } = mesh.geometry;
  const count = index?.count ?? attributes.position!.count;
  if (
    count < 6144 ||
    count % 3 !== 0 ||
    drawRange.start !== 0 ||
    drawRange.count < count ||
    Array.isArray(mesh.material)
  )
    return part;

  // A terrain tile can have a tall overall box even when the patch under
  // the ray is below both endpoints. Bound groups of entire triangles so
  // a group that misses the segment can contain no hit.
  const sections: TriangleSection[] = [];
  const vertex = new T.Vector3();
  const sectionSize = 3 * 32;
  for (let start = 0; start < count; start += sectionSize) {
    const end = Math.min(start + sectionSize, count);
    const bounds = new T.Box3();
    for (let i = start; i < end; i++) {
      mesh.getVertexPosition(index ? index.getX(i) : i, vertex).applyMatrix4(mesh.matrixWorld);
      bounds.expandByPoint(vertex);
    }
    sections.push({ bounds, start, count: end - start });
  }
  part.sections = sections;
  return part;
}

export function nearby(roots: T.Object3D[], area: T.Box3) {
  const bounds = new T.Box3();
  const matrix = new T.Matrix4();
  const parts: Occluder[] = [];
  for (const root of roots)
    root.traverse((child) => {
      if (!(child instanceof T.Mesh) || !child.visible) return;
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
      const box = child.geometry.boundingBox!;
      if (!(child instanceof T.InstancedMesh)) {
        if (bounds.copy(box).applyMatrix4(child.matrixWorld).intersectsBox(area))
          parts.push(occluder(child, bounds));
        return;
      }
      for (let i = 0; i < child.count; i++) {
        child.getMatrixAt(i, matrix).premultiply(child.matrixWorld);
        if (!bounds.copy(box).applyMatrix4(matrix).intersectsBox(area)) continue;
        const part = new T.Mesh(child.geometry, child.material);
        part.matrixWorld.copy(matrix);
        part.name = child.name + "#" + i;
        parts.push(occluder(part, bounds));
      }
    });
  return parts;
}

export function firstHit(ray: T.Raycaster, segment: T.Box3, occluders: Occluder[]) {
  const hits: T.Intersection[] = [];
  for (const { mesh, bounds, sections } of occluders) {
    if (bounds && !bounds.intersectsBox(segment)) continue;
    if (!sections) {
      ray.intersectObject(mesh, false, hits);
      continue;
    }
    // Keep Three's triangle intersection and material checks. Temporarily
    // restrict the same mesh to the ranges that can intersect this segment.
    const geometry = mesh.geometry;
    const { start, count } = geometry.drawRange;
    try {
      for (const section of sections) {
        if (!section.bounds.intersectsBox(segment)) continue;
        geometry.setDrawRange(section.start, section.count);
        ray.intersectObject(mesh, false, hits);
      }
    } finally {
      geometry.setDrawRange(start, count);
    }
  }
  return hits[0];
}
