import type { Obstacle } from "./game";

// Collision shapes are appended as streets and trees are built.
// Include the largest common query radius in the index so a probe needs
// only one cell, even when it straddles a cell boundary. The exact shape
// and island tests still run on the candidates in their original order.
const margin = 8;
const cell = (coordinate: number) => Math.floor(coordinate / 32);
const key = (x: number, z: number) => x * 8192 + z;
const empty: readonly Obstacle[] = [];

export function obstacleGrid(world: { obstacles: readonly Obstacle[] }) {
  let obstacles = world.obstacles;
  let indexed = 0;
  const cells = new Map<number, Obstacle[]>();
  return (x: number, z: number, radius: number): readonly Obstacle[] => {
    // A district swap or fallback replaces the gate list wholesale.
    // Even equal-sized lists can describe entirely different obstacles.
    if (world.obstacles !== obstacles || indexed > obstacles.length) {
      obstacles = world.obstacles;
      cells.clear();
      indexed = 0;
    }
    if (radius > margin) return obstacles;
    for (; indexed < obstacles.length; indexed++) {
      const item = obstacles[indexed]!;
      const endX = cell(item.x + item.w / 2 + margin);
      const endZ = cell(item.z + item.d / 2 + margin);
      for (let i = cell(item.x - item.w / 2 - margin); i <= endX; i++)
        for (let j = cell(item.z - item.d / 2 - margin); j <= endZ; j++) {
          const id = key(i, j);
          const list = cells.get(id);
          if (list) list.push(item);
          else cells.set(id, [item]);
        }
    }
    return cells.get(key(cell(x), cell(z))) ?? empty;
  };
}
