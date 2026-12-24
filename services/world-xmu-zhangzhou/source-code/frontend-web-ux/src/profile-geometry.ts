import { BufferGeometry, Float32BufferAttribute } from "three";

// The four counterclockwise Blender profiles have their baseline at
// y=-0.5. Every edge is visible from the point just inside its midpoint.
// This lets us index the two flat caps without loading the general path,
// curve and bevel machinery on the opening walk.
export function profileGeometry(outline: number[][]) {
  const positions: number[] = [];
  const indices: number[] = [];
  const n = outline.length;
  const centre = -0.49;
  for (const side of [-1, 1]) {
    const start = positions.length / 3;
    for (const [x, y] of outline) positions.push(x!, y!, side / 2);
    positions.push(0, centre, side / 2);
    for (let i = 0; i < n; i++) {
      const a = start + i,
        b = start + ((i + 1) % n);
      indices.push(start + n, side > 0 ? a : b, side > 0 ? b : a);
    }
  }
  // Duplicate the return edges to keep the normals sharp at each step.
  for (let i = 0; i < n; i++) {
    const [x, y] = outline[i]!,
      [u, v] = outline[(i + 1) % n]!;
    const k = positions.length / 3;
    positions.push(x!, y!, -0.5, u!, v!, -0.5, u!, v!, 0.5, x!, y!, 0.5);
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const result = new BufferGeometry();
  result.setAttribute("position", new Float32BufferAttribute(positions, 3));
  result.setIndex(indices);
  result.computeVertexNormals();
  return result;
}
