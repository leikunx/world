import * as T from "three";
import buildingFaces from "../../data/building-faces.json";

// Ranges are half-open triangle numbers within a single stream. Most tiles
// contain only a few runs. Only the closest visible surface needs a lookup.
const buildings: Record<string, { first: number; end: number; code: string }[]> = buildingFaces;
export function buildingAt(mesh: string, faceIndex: number) {
  return buildings[mesh]?.find(({ first, end }) => faceIndex >= first && faceIndex < end)?.code;
}

// The original mesh order mostly groups surfaces from the same facade.
// Index only districts reached by a tap, without changing their draw order.
const stride = 3 * 64;
const groups = new WeakMap<T.BufferGeometry, Float32Array>();
function bounds(g: T.BufferGeometry) {
  const cached = groups.get(g);
  if (cached) return cached;
  const indices = g.index!.array;
  const pos = g.attributes.position.array;
  const boxes = new Float32Array(6 * Math.ceil(indices.length / stride));
  const box = new T.Box3(),
    vertex = new T.Vector3();
  for (let start = 0, i = 0; start < indices.length; start += stride, i += 6) {
    box.makeEmpty();
    const end = Math.min(indices.length, start + stride);
    for (let j = start; j < end; ++j) box.expandByPoint(vertex.fromArray(pos, indices[j] * 3));
    box.min.toArray(boxes, i);
    box.max.toArray(boxes, i + 3);
  }
  groups.set(g, boxes);
  return boxes;
}

// Streamed campus meshes have static, double-sided triangles in world space.
// Trees are visual only. As in Three's mesh raycast, keep the first closest hit.
export function pickCampus(input: T.Ray, model: T.Group) {
  // Match Mesh.raycast's normalized local direction and distance rounding
  // for overlapping triangles, including faces from different collections.
  const ray = input.clone();
  ray.direction.normalize();
  const box = new T.Box3();
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  const hit = new T.Vector3(),
    result = new T.Vector3();
  let distance = Infinity,
    mesh = "",
    faceIndex = -1;
  for (const child of model.children) {
    if (!child.visible || child.userData.visualProxy) continue;
    const g = (child as T.Mesh).geometry;
    if (!ray.intersectsBox(g.boundingBox!)) continue;
    const boxes = bounds(g);
    const indices = g.index!.array;
    const pos = g.attributes.position.array;
    for (let i = 0, start = 0; i < boxes.length; i += 6, start += stride) {
      box.min.fromArray(boxes, i);
      box.max.fromArray(boxes, i + 3);
      if (!ray.intersectsBox(box)) continue;
      const end = Math.min(indices.length, start + stride);
      for (let j = start; j < end; j += 3) {
        a.fromArray(pos, indices[j] * 3);
        b.fromArray(pos, indices[j + 1] * 3);
        c.fromArray(pos, indices[j + 2] * 3);
        if (!ray.intersectTriangle(a, b, c, false, hit)) continue;
        const d = hit.distanceTo(ray.origin);
        if (d < distance) {
          distance = d;
          result.copy(hit);
          mesh = child.name;
          faceIndex = j / 3;
        }
      }
    }
  }
  return faceIndex < 0 ? undefined : { point: result, mesh, faceIndex };
}
