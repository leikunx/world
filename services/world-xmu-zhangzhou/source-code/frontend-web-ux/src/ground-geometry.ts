import * as T from "three";
import {
  type Land,
  across,
  bank,
  forkBank,
  xMin,
  zMin,
  resolution,
  width,
  height,
  terrainIndices,
} from "./land";

// Reuse the exact same positions, indices and diagonals for ray picks on
// the campus model and the walking surface. The atlas has a paper offset.
export function groundGeometry(land: Land, map = false) {
  const count = land.heights.length + land.terrace.length + land.lawn.length;
  const pos = new Float32Array(3 * count),
    uv = new Float32Array(2 * count);
  const dx = width * resolution,
    dz = height * resolution;
  function vertex(k: number, x: number, y: number, z: number) {
    pos[3 * k] = x;
    pos[3 * k + 1] = y - (map ? 0.08 : 0);
    pos[3 * k + 2] = z;
    uv[2 * k] = (x - xMin) / dx;
    uv[2 * k + 1] = map ? (z - zMin) / dz : 1 - (z - zMin) / dz;
  }
  const n = across + 1,
    s = dx / across;
  for (let k = 0; k < land.heights.length; k++)
    vertex(k, xMin + (k % n) * s, land.heights[k]!, zMin + Math.floor(k / n) * s);
  let offset = land.heights.length;
  for (const [region, ground] of [
    [bank, land.terrace],
    [forkBank, land.lawn],
  ] as const) {
    const row = region.columns + 1;
    for (let k = 0; k < ground.length; k++)
      vertex(
        offset + k,
        region.x + (k % row) * region.step,
        ground[k]!,
        region.z + Math.floor(k / row) * region.step,
      );
    offset += ground.length;
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute("position", new T.BufferAttribute(pos, 3));
  mesh.setAttribute("uv", new T.BufferAttribute(uv, 2));
  mesh.setIndex(terrainIndices(land.heights, true));
  mesh.computeVertexNormals();
  return mesh;
}
