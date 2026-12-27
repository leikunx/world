import { BufferGeometry, Float32BufferAttribute, type InstancedMesh } from "three";
import type { Campus } from "./campus";
import { gateFinish } from "./gate-stone";
import { terrainHeight } from "./relief";

export const qunxianGate = { x: -1160.8, z: -308.2, yaw: -2.026 } as const;
const cos = Math.cos(qunxianGate.yaw);
const sin = Math.sin(qunxianGate.yaw);
const halfSpan = 13.93;
const soffit = 5.84;
const wallDepth = 3.4;
const granite = "#dbc6ab";

export function qunxianLintelGeometry() {
  const divisions = 64;
  const section = Array.from({ length: divisions + 1 }, (_, i) => {
    const t = (2 * i) / divisions - 1;
    const x = t * halfSpan;
    const top = 8.52 + 1.21 * t ** 2;
    const splay = 0.15 * Math.max(0, Math.abs(x) - 7.07);
    const front = splay + wallDepth / 2;
    const back = splay - wallDepth / 2;
    return [
      [x, soffit, front],
      [x, top, front],
      [x, top, back],
      [x, soffit, back],
    ];
  });
  const positions: number[] = [];
  const indices: number[] = [];
  // Each side shares vertices along the curve and keeps a sharp stone arris.
  for (let side = 0; side < 4; side++) {
    const first = positions.length / 3;
    for (const ring of section) positions.push(...ring[side]!, ...ring[(side + 1) % 4]!);
    for (let i = 0; i < divisions; i++) {
      const a = first + 2 * i;
      indices.push(a, a + 2, a + 3, a, a + 3, a + 1);
    }
  }
  for (const end of [0, divisions]) {
    const first = positions.length / 3;
    const ring = section[end]!;
    const order = end === 0 ? ring : [...ring].reverse();
    positions.push(...order.flat());
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

let lintel: BufferGeometry | undefined;
export function drawQunxianLintel(c: Campus) {
  if (!lintel) {
    lintel = qunxianLintelGeometry();
    lintel.userData.finish = gateFinish(1);
  }
  const { base, lot, rooftop } = c;
  c.base = terrainHeight(c.ox, c.oz);
  c.lot = "";
  c.rooftop = true;
  c.add(lintel, 0, 0, 0, 1, 1, 1, granite);
  c.rooftop = rooftop;
  c.lot = lot;
  c.base = base;
}

// The source GLB carries the old top stones in two shared gate batches.
// Match their local footprint and dimensions. Pillars, relief and lights
// remain in the same batches, with their instance colours in order.
export function replaceQunxianLintel(mesh: InstancedMesh) {
  const { finish, kind } = mesh.userData;
  if (finish !== "gate1" || (kind !== "block" && kind !== "wall")) return 0;
  return removeInstances(mesh, (matrices, offset) => {
    const x = matrices[offset + 12]! - qunxianGate.x;
    const z = matrices[offset + 14]! - qunxianGate.z;
    const u = Math.abs(x * cos - z * sin);
    const v = x * sin + z * cos;
    const width = Math.hypot(matrices[offset]!, matrices[offset + 1]!, matrices[offset + 2]!);
    const depth = Math.hypot(matrices[offset + 8]!, matrices[offset + 9]!, matrices[offset + 10]!);
    const centre = u < 0.01 && Math.abs(v) < 0.01;
    const row = Math.round((u - 7.6) / 1.14);
    const wing =
      row >= 0 &&
      row < 6 &&
      Math.abs(u - (7.6 + row * 1.14)) < 0.01 &&
      Math.abs(v - row * 0.17) < 0.01;
    const wall = kind === "wall";
    const expectedDepth = wall ? 3.4 : 3.5;
    const expectedWidth = centre ? (wall ? 14.14 : 14.22) : wall ? 1.17 : 1.22;
    return (
      (centre || wing) &&
      Math.abs(width - expectedWidth) < 0.01 &&
      Math.abs(depth - expectedDepth) < 0.01
    );
  });
}

export function replaceQunxianPlanters(mesh: InstancedMesh) {
  if (mesh.userData.kind !== "post" || mesh.userData.finish) return 0;
  return removeInstances(mesh, (matrices, offset) => {
    const x = matrices[offset + 12]! - qunxianGate.x;
    const z = matrices[offset + 14]! - qunxianGate.z;
    if (Math.abs(x) > 24 || Math.abs(z) > 24) return false;
    const u = Math.abs(x * cos - z * sin);
    const v = x * sin + z * cos;
    const row = Math.round((v - 12.4) / 0.38);
    if (row < 0 || row >= 12) return false;
    const width = Math.hypot(matrices[offset]!, matrices[offset + 1]!, matrices[offset + 2]!);
    const height = Math.hypot(matrices[offset + 4]!, matrices[offset + 5]!, matrices[offset + 6]!);
    const depth = Math.hypot(matrices[offset + 8]!, matrices[offset + 9]!, matrices[offset + 10]!);
    return (
      Math.abs(u - (9.14 + 0.38 * Math.sin(row * 1.7))) < 0.01 &&
      Math.abs(v - (12.4 + 0.38 * row)) < 0.01 &&
      Math.abs(width - 0.32) < 0.01 &&
      Math.abs(height - 0.51) < 0.01 &&
      Math.abs(depth - 0.32) < 0.01
    );
  });
}

function removeInstances(
  mesh: InstancedMesh,
  obsolete: (matrices: ArrayLike<number>, offset: number) => boolean,
) {
  const matrices = mesh.instanceMatrix.array;
  const colors = mesh.instanceColor?.array;
  let write = 0;
  for (let read = 0; read < mesh.count; read++) {
    const offset = read * 16;
    if (obsolete(matrices, offset)) continue;
    if (write !== read) {
      matrices.copyWithin(write * 16, offset, offset + 16);
      colors?.copyWithin(write * 3, read * 3, read * 3 + 3);
    }
    write++;
  }
  const removed = mesh.count - write;
  if (removed) {
    mesh.count = write;
    mesh.boundingBox = mesh.boundingSphere = null;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  return removed;
}
