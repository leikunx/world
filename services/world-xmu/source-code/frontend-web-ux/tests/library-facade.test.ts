import { expect, test } from "bun:test";
import { InstancedMesh, type Group } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { alignHousing } from "../src/campus/housing";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { alignLibrary } from "../src/pages/home/library-facade";

// Independently enumerated from the Blender export before grade/colour
// compaction. The four leading treads are stored in the next tile.
const pieces: Record<string, [number, number][]> = {
  "block_-4_-3_": [
    [162, 274],
    [311, 399],
    [436, 450],
    [810, 833],
  ],
  "block_-4_-2_": [[3462, 3465]],
  "profile-19_-4_-3_": [[0, 5]],
  "profile-8_-4_-3_": [[0, 8]],
  "profile-9_-4_-3_": [[0, 8]],
  "roof_-4_-3_": [[0, 1]],
  "wall_-4_-3_": [[1, 10]],
  "window_-4_-3_": [
    [0, 9],
    [16, 18],
    [79, 82],
  ],
};

async function archive() {
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  return (await new GLTFLoader().parseAsync(await file.arrayBuffer(), "")).scene;
}

test("only the 298 parts of the old entrance move, including both eaves and all upper steps", async () => {
  const model = await archive();
  let total = 0;
  model.traverse((mesh) => {
    if (!(mesh instanceof InstancedMesh)) return;
    const before = mesh.instanceMatrix.array.slice();
    total += alignLibrary(mesh);
    const after = mesh.instanceMatrix.array;
    const ranges = pieces[mesh.name];
    for (let i = 0; i < mesh.count; i++) {
      const k = i * 16;
      const moved = ranges?.some(([start, end]) => i >= start && i <= end);
      if (!moved) {
        for (let j = k; j < k + 16; j++)
          if (before[j] !== after[j]) throw Error(mesh.name + " #" + i + " changed");
        continue;
      }
      // The outward normal is perpendicular to the surveyed east edge.
      const dx = before[k + 12]! + 834;
      const dz = before[k + 14]! + 448;
      expect(after[k + 12]).toBeCloseTo(-786.261773 + dx * 0.7 * 0.364062 + dz * 0.931375, 3);
      expect(after[k + 14]).toBeCloseTo(-465.879062 - dx * 0.7 * 0.931375 + dz * 0.364062, 3);
      expect(after[k + 13]).toBe(before[k + 13]);
    }
    expect(alignLibrary(mesh)).toBe(0);
  });
  expect(total).toBe(298);
});

function twinRoofs(model: Group) {
  const points: number[][] = [];
  model.traverse((mesh) => {
    if (!(mesh instanceof InstancedMesh) || mesh.name !== "roof_-4_-3_") return;
    for (let i = 0; i < mesh.count; i++) {
      const m = mesh.instanceMatrix.array;
      const x = m[i * 16 + 12]!,
        z = m[i * 16 + 14]!;
      // The same tile also contains roofs outside the library grounds.
      if (Math.hypot(x + 810, z + 471) < 60) points.push([x, z]);
    }
  });
  return points;
}

test("the map and the walking view put the right tower towards Danan Gate", async () => {
  const walking = await archive();
  const map = walking.clone();
  gradeBuildings(walking);
  alignHousing(map);
  const roofs = twinRoofs(walking);
  expect(roofs).toEqual(twinRoofs(map));
  expect(roofs).toHaveLength(2);
  expect(roofs[0]![0]).toBeCloseTo(-796.475, 2);
  expect(roofs[0]![1]).toBeCloseTo(-452.112, 2);
  expect(roofs[1]![0]).toBeCloseTo(-784.431, 2);
  expect(roofs[1]![1]).toBeCloseTo(-482.923, 2);
});
