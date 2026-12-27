import type { InstancedMesh } from "three";

// The published Blender export batches modules by tile, not by owner. These
// runs match the 156412908 source lot after the terrain pass compacts the batches.
type Run = readonly [
  start: number,
  count: number,
  total: number,
  firstX: number,
  firstZ: number,
  lastX: number,
  lastZ: number,
];
const runs = new Map<string, Run>([
  ["OSM_156412908_-5_-2_", [0, 1, 1, -1078.281, -372.01, -1078.281, -372.01]],
  ["block_-6_-2_", [408, 46, 839, -1110.726, -367.773, -1100.438, -362.491]],
  ["block_-5_-2_", [4519, 302, 5184, -1099.417, -362.284, -1081.199, -368.147]],
  ["post_-6_-2_", [10, 1, 51, -1111.214, -367.636, -1111.214, -367.636]],
  ["post_-5_-2_", [146, 5, 155, -1067.58, -346.459, -1082.527, -394.832]],
  ["window_-6_-2_", [158, 24, 321, -1109.853, -367.259, -1110.525, -370.48]],
  ["window_-5_-2_", [1027, 119, 1292, -1097.196, -361.116, -1087.335, -355.767]],
]);

/** Remove the old lot before registering flight and roof support. */
export function replaceChemistryHallLot(mesh: InstancedMesh) {
  const run = runs.get(mesh.name);
  if (!run) return 0;
  const [start, count, expected, x, z, endX, endZ] = run;
  const matrix = mesh.instanceMatrix.array;
  const end = start + count;
  const at = (index: number, x: number, z: number) => {
    const offset = index * 16 + 12;
    return Math.hypot(matrix[offset]! - x, matrix[offset + 2]! - z) < 0.003;
  };
  if (mesh.count !== expected || !at(start, x, z) || !at(end - 1, endX, endZ))
    throw new Error("化学报告厅旧模型与分组记录不匹配");
  matrix.copyWithin(start * 16, end * 16, mesh.count * 16);
  const colors = mesh.instanceColor;
  if (colors) colors.array.copyWithin(start * 3, end * 3, mesh.count * 3);
  mesh.count -= count;
  mesh.instanceMatrix.needsUpdate = true;
  if (colors) colors.needsUpdate = true;
  mesh.boundingBox = mesh.boundingSphere = null;
  return count;
}
