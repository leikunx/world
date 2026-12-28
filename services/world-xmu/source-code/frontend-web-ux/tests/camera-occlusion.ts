import * as T from "three";

type TriangleSection = { bounds: T.Box3; start: number; count: number };
export type Occluder = { mesh: T.Mesh; bounds?: T.Box3; sections?: TriangleSection[] };
type RayTarget = Occluder | { mesh: T.Object3D; bounds?: never; sections?: never };

function occluder(mesh: T.Mesh, bounds: T.Box3): Occluder {
  // These scene meshes are static. Leave custom raycast implementations to Three.
  if (mesh.raycast !== T.Mesh.prototype.raycast) return { mesh };
  const part: Occluder = { mesh, bounds: bounds.clone().expandByScalar(1e-6) };
  const { index, attributes, drawRange } = mesh.geometry;
  const count = index?.count ?? attributes.position!.count;
  if (
    count < 384 ||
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
  const sectionSize = 3 * 16;
  for (let start = 0; start < count; start += sectionSize) {
    const end = Math.min(start + sectionSize, count);
    const bounds = new T.Box3();
    for (let i = start; i < end; i++) {
      mesh.getVertexPosition(index ? index.getX(i) : i, vertex).applyMatrix4(mesh.matrixWorld);
      bounds.expandByPoint(vertex);
    }
    sections.push({ bounds: bounds.expandByScalar(1e-6), start, count: end - start });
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

// Bound a static list once. Preserve Three's traversal for nested objects
// and let it handle custom raycasts, morph targets and individual triangles.
export function staticRays<TObject extends T.Object3D>(objects: TObject[], recursive = false) {
  if (recursive && objects.some((object) => object.children.length))
    return (ray: T.Raycaster) => ray.intersectObjects<TObject>(objects, true);

  const parts: RayTarget[] = objects.map((object) => {
    if (
      !(object instanceof T.Mesh) ||
      object.raycast !== T.Mesh.prototype.raycast ||
      object.morphTargetInfluences
    )
      return { mesh: object };
    if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
    return occluder(object, object.geometry.boundingBox!.clone().applyMatrix4(object.matrixWorld));
  });
  return (ray: T.Raycaster) => intersections(ray, parts) as T.Intersection<TObject>[];
}

export function firstHit(ray: T.Raycaster, segment: T.Box3, occluders: Occluder[]) {
  return intersections(ray, occluders, segment)[0];
}

function intersections(ray: T.Raycaster, occluders: RayTarget[], segment?: T.Box3) {
  const misses = (box: T.Box3) =>
    segment ? !box.intersectsBox(segment) : !ray.ray.intersectsBox(box);
  const hits: T.Intersection[] = [];
  for (const { mesh, bounds, sections } of occluders) {
    if (bounds && misses(bounds)) continue;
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
        if (misses(section.bounds)) continue;
        geometry.setDrawRange(section.start, section.count);
        ray.intersectObject(mesh, false, hits);
      }
    } finally {
      geometry.setDrawRange(start, count);
    }
  }
  return hits;
}
