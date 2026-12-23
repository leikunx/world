import * as T from "three";
import { meshStream } from "./mesh-stream";

// Write each stream straight into its final attribute. Avoid copying the
// districts and allocating three axis arrays and a temporary index buffer.
function readMesh(bytes: Uint8Array, offset: number) {
  const { count, length, delta, finish } = meshStream(bytes, offset);
  const xyz = new Float32Array(count * 3);
  const bounds = new T.Box3();
  for (let axis = 0; axis < 3; axis++) {
    const step = axis === 1 ? 0.002 : 0.004;
    let coordinate = 0,
      low = Infinity,
      high = -Infinity;
    for (let i = axis; i < xyz.length; i += 3) {
      coordinate = (coordinate + delta()) | 0;
      xyz[i] = coordinate * step;
      low = Math.min(low, xyz[i]);
      high = Math.max(high, xyz[i]);
    }
    bounds.min.setComponent(axis, low);
    bounds.max.setComponent(axis, high);
  }
  const swatch = new Uint32Array(count);
  let color = 0;
  for (let i = 0; i < count; i++) swatch[i] = color = (color + delta()) | 0;
  const faces = count < 65536 ? new Uint16Array(length) : new Uint32Array(length);
  let index = 0;
  for (let i = 0; i < length; i++) {
    index = (index + delta()) >>> 0;
    if (index >= count) throw Error("Broken NJU index");
    faces[i] = index;
  }
  const end = finish();
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(xyz, 3));
  g.setAttribute("swatch", new T.BufferAttribute(new Uint8Array(swatch.buffer), 4, true));
  g.setIndex(new T.BufferAttribute(faces, 1));
  // Reuse the bounds gathered during decoding. Three would otherwise
  // scan the same positions twice before computing the sphere radius.
  g.boundingBox = bounds;
  const center = bounds.getCenter(new T.Vector3());
  const vertex = new T.Vector3();
  let r2 = 0;
  for (let i = 0; i < xyz.length; i += 3)
    r2 = Math.max(r2, center.distanceToSquared(vertex.fromArray(xyz, i)));
  g.boundingSphere = new T.Sphere(center, Math.sqrt(r2));
  return { g, end };
}
export function geometry(data: ArrayBuffer) {
  const { g, end } = readMesh(new Uint8Array(data), 0);
  if (end !== data.byteLength) throw Error("Unexpected NJU mesh count");
  return g;
}

// One compressed request group carries all 16 coarse ground tiles and
// peripheral water. Keep district seams intact when swapping in fine terrain.
export function districtMeshes(data: ArrayBuffer) {
  const result: T.BufferGeometry[] = [];
  const bytes = new Uint8Array(data);
  let offset = 0;
  while (offset < bytes.length) {
    const { g, end } = readMesh(bytes, offset);
    result.push(g);
    offset = end;
  }
  if (result.length !== 17) throw Error("Invalid terrain districts");
  return result;
}
