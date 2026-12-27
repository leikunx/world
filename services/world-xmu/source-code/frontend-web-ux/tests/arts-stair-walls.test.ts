import { expect, test } from "bun:test";
import { Box3, Mesh, MeshBasicMaterial, Raycaster, Scene, Vector3, type Intersection } from "three";
import { artsBuildings } from "../src/pages/home/arts";
import { frame, north, west, type Frame } from "../src/pages/home/arts/frame";
import { Campus } from "../src/pages/home/campus";
import { distance, Game, type Point } from "../src/pages/home/game";
import type { Floor } from "../src/pages/home/walk-surfaces";

const game = new Game();
const campus = new Campus(new Scene(), game, true);
campus.sign = () => {};
artsBuildings(campus);
const walks = game.walks!;

// SIM cases 413-补3/补5–8. Fixed metre coordinates from the floor plan and
// partition dimensions, independent of the builders' enclosure calculations.
const northWing = frame(north, 0, -36);
const front = -3.16;
const pitch = 3.84;
const altitude = (i: number) => 22.28 + i * pitch;
const stairs = [
  {
    id: "A",
    at: frame(north, 0, -6),
    bay: [8, 14],
    rear: -11.5,
    floors: 4,
    roof: false,
    inside: [8.089, 13.911],
    outside: [7.911, 14.089],
  },
  {
    id: "C",
    at: northWing,
    bay: [30.4, 36.5],
    rear: -14.2,
    floors: 4,
    roof: false,
    inside: [30.489, 36.411],
    outside: [30.311, 36.589],
  },
  {
    id: "D",
    at: frame(north, 51.5, -47, -Math.PI / 2),
    bay: [16.2, 22.8],
    rear: -9.5,
    floors: 4,
    roof: true,
    inside: [16.289, 22.711],
    outside: [16.111, 22.889],
  },
  {
    id: "E",
    at: northWing,
    bay: [13.8, 20],
    rear: -11.5,
    floors: 6,
    roof: true,
    inside: [13.889, 19.81],
    outside: [13.711, 20],
  },
  {
    id: "F west",
    at: northWing,
    bay: [-48, -42],
    rear: -11.5,
    floors: 6,
    roof: false,
    inside: [-47.81, -42.089],
    outside: [-48, -41.911],
  },
  {
    id: "F east",
    at: northWing,
    bay: [-20, -14],
    rear: -11.5,
    floors: 6,
    roof: false,
    inside: [-19.911, -14.166],
    outside: [-20.089, -13.911],
  },
] as const;

const meshes = Array.from(campus.bins).flatMap(([geometry, rows]) => {
  geometry.computeBoundingBox();
  return rows.map(({ matrix }) => ({
    geometry,
    matrix,
    bounds: geometry.boundingBox!.clone().applyMatrix4(matrix),
  }));
});
// The runtime walls are front sided. Test the actual triangles from both
// sides so an invisible back face cannot pass as a solid wall.
const mesh = new Mesh(undefined, new MeshBasicMaterial());
const ray = new Raycaster();
const segment = new Box3();
const intersections: Intersection[] = [];

function meshHits(a: Frame, y: number, x: number, z: number, endX: number, endZ: number, endY = y) {
  const start = frame(a, x, z);
  const end = frame(a, endX, endZ);
  const from = new Vector3(start.x, y, start.z);
  const to = new Vector3(end.x, endY, end.z);
  const direction = to.clone().sub(from);
  ray.set(from, direction.clone().normalize());
  ray.far = direction.length();
  segment.setFromPoints([from, to]).expandByScalar(1e-8);
  const distances: number[] = [];
  for (const { geometry, matrix, bounds } of meshes) {
    if (!segment.intersectsBox(bounds)) continue;
    mesh.geometry = geometry;
    mesh.matrixWorld.copy(matrix);
    intersections.length = 0;
    mesh.raycast(ray, intersections);
    if (intersections.length) distances.push(Math.min(...intersections.map((hit) => hit.distance)));
  }
  return distances.sort((a, b) => a - b);
}

function collision(a: Frame, y: number, x: number, z: number, radius = 0.012) {
  const p = frame(a, x, z);
  return walks.blocked(p.x, p.z, y - 0.01, y + 0.01, radius);
}

function face(a: Frame, y: number, x: number, z: number, step: number, label: string) {
  const hits = meshHits(a, y, x + step, z, x - step, z);
  expect(hits[0], label).toBeCloseTo(Math.abs(step), 2);
  expect(
    hits.filter((hit) => Math.abs(hit - Math.abs(step)) < 0.004),
    label,
  ).toHaveLength(1);
}

for (const stair of stairs) {
  const { id, at, bay, rear, floors, roof, inside, outside } = stair;
  const mid = (inside[0] + inside[1]) / 2;
  const last = roof ? floors : floors - 1;

  test(`Arts ${id} stair walls remain solid on both sides of every storey`, () => {
    for (let i = 0; i <= last; i++) {
      const upper = i === floors;
      const base = altitude(i);
      const outsideRight = id === "E" && i < 4 ? 20.089 : outside[1];
      const heights = upper
        ? [0.52, 1.86, 2.85]
        : [0.44, 1.12, 2.31, 3.42, i === last ? 3.6 : 3.75];
      for (const z of [rear + 0.42, (rear + front) / 2, front - 0.43]) {
        for (const h of heights) {
          const y = base + h;
          const label = `${id} floor ${i + 1} at z=${z}, y=${y}`;
          face(at, y, inside[0], z, 0.075, `${label} left shaft face`);
          face(at, y, inside[1], z, -0.075, `${label} right shaft face`);
          expect(collision(at, y, inside[0] - 0.033, z), `${label} left wall collision`).toBe(true);
          expect(collision(at, y, inside[1] + 0.033, z), `${label} right wall collision`).toBe(
            true,
          );
          expect(collision(at, y, inside[0] + 0.047, z), `${label} left shaft clearance`).toBe(
            false,
          );
          expect(collision(at, y, inside[1] - 0.047, z), `${label} right shaft clearance`).toBe(
            false,
          );
        }
        // Room-side slabs and furnishings have their own surfaces. Sample
        // the common wall above them, including immediately under the roof.
        const y = base + (upper ? 2.85 : 3.23);
        face(at, y, outside[0], z, -0.062, `${id} floor ${i + 1} left room face`);
        face(at, y, outsideRight, z, 0.062, `${id} floor ${i + 1} right room face`);
      }
    }
  });

  test(`Arts ${id} has a flush core and a real top exit`, () => {
    for (let i = 0; i < last; i++) {
      const turnY = altitude(i) + pitch / 2;
      for (const x of [inside[0] + 0.008, mid, inside[1] - 0.008]) {
        const z = rear + 0.113;
        expect(
          meshHits(at, turnY + 0.12, x, z, x, z, turnY - 0.12)[0],
          `${id} floor ${i + 1} platform contact`,
        ).toBeCloseTo(0.12, 2);
      }
      for (const h of [0.904, 1.65, 3.75]) {
        const y = altitude(i) + h;
        face(at, y, mid - 0.0525, -4.17, -0.025, `${id} left core on floor ${i + 1}`);
        face(at, y, mid + 0.0525, -4.17, 0.025, `${id} right core on floor ${i + 1}`);
        expect(collision(at, y, mid, -4.17)).toBe(true);
        expect(collision(at, y, mid, rear + 0.65)).toBe(false);
      }
    }
    const y = altitude(last);
    expect(meshHits(at, y + 0.904, mid - 0.08, -4.17, mid + 0.08, -4.17)).toHaveLength(0);
    const exit = bay[0] + ((bay[1] - bay[0]) * 3) / 4;
    expect(meshHits(at, y + 1.23, exit, front + 0.37, exit, front - 0.41)).toHaveLength(0);
    expect(meshHits(at, y + 2.76, exit, front + 0.37, exit, front - 0.41)).not.toHaveLength(0);
    expect(collision(at, y + 1.23, exit, front - 0.05, 0.34)).toBe(false);
    expect(collision(at, y + 2.76, exit, front - 0.05)).toBe(true);
  });

  test(`Arts ${id} can walk every switchback up and back down`, () => {
    const left = (3 * bay[0] + bay[1]) / 4;
    const right = (bay[0] + 3 * bay[1]) / 4;
    const path = [
      frame(at, left, -1.55),
      frame(at, left, rear + 1.35),
      frame(at, right, rear + 1.35),
      frame(at, right, -1.55),
    ];
    expect(game.teleport(path[0]!, 0, undefined, 2)).toBe(true);
    for (let i = 1; i <= last; i++) {
      for (const p of path) walk(p, `${id} ascent to ${i + 1}`);
      checkFloor(i);
    }
    path.reverse();
    for (let i = last - 1; i >= 0; i--) {
      for (const p of path) walk(p, `${id} descent to ${i + 1}`);
      checkFloor(i);
    }
  });
}

function checkFloor(i: number) {
  expect(game.footSupport?.floor).toBe((i + 2) as Floor);
  expect(game.height).toBeCloseTo(altitude(i), 2);
}

function walk(p: Point, label: string) {
  const budget = Math.ceil(distance(game.player, p) * 80) + 120;
  for (let i = 0; i < budget && distance(game.player, p) > 0.09; i++) {
    const height = game.height;
    game.view = Math.atan2(p.x - game.player.x, game.player.z - p.z);
    game.tick(1 / 60, 0, Math.min(1, distance(game.player, p) * 3), false, false);
    if (Math.abs(game.height - height) > 0.245 + 1e-8)
      throw Error(`${label} left its walk surface`);
  }
  expect(distance(game.player, p), label).toBeLessThanOrEqual(0.09);
}

test("419 • 内院折返梯右侧挡墙从首级至高台齐平，碰撞止于墙面", () => {
  // Horizontal sight lines clear the top of the lower handrail. There used
  // to be a slot between the divider and the east landing, then a second lip.
  for (const x of [13.62, 14.01, 14.83, 15.08, 15.12, 15.4, 16.3, 18.55]) {
    for (const y of [29.96, 30.46, 30.81]) {
      const hits = meshHits(north, y, x, -28.3, x, -29.05);
      expect(hits[0], `x=${x}, y=${y}`).toBeCloseTo(0.2, 3);
      expect(collision(north, y, x, -28.54)).toBe(true);
    }
  }
  for (const z of [-32.1, -31.5, -30.33, -29.15, -28.77, -28.54, -28.45, -27.07, -26.55]) {
    for (const y of [23.55, 25.08, 27.63]) {
      face(north, y, 18.97, z, 0.22, `z=${z}, y=${y}`);
      expect(collision(north, y, 19.025, z)).toBe(false);
      expect(collision(north, y, 18.922, z)).toBe(true);
    }
  }
});

test("420 • 桥侧四层外梯的白色侧墙和压顶垂直接平台，首层东缘留出口", () => {
  for (let i = 1; i < 5; i++) {
    const y = altitude(i) + 1.92;
    for (const side of [-1, 1]) {
      const x = side < 0 ? -15.47 : -11.73;
      for (const t of [0.001, 0.125, 0.5, 0.75, 0.9999]) {
        const z = -36 + 3.24 * t,
          here = y + side * 1.92 * (1 - t);
        const label = "F" + (i + 1) + " " + side + " at " + t;
        face(north, here + 0.55, x, z, side * 0.06, label);
        face(north, here + 1.078, x, z, side * 0.06, label + " cap");
        expect(collision(north, here + 0.55, x - side * 0.07, z), label).toBe(true);
        const centre = x - side * 0.086;
        expect(
          meshHits(north, here + 1.27, centre, z, centre, z, here + 0.91)[0],
          label,
        ).toBeCloseTo(0.165, 3);
      }
      for (const z of [-32.759, -32.08, -31.48]) {
        if (i === 1 && side > 0) {
          expect(meshHits(north, y + 0.64, x - 0.23, z, x + 0.23, z)).toHaveLength(0);
          // The transverse guard covers the last 14 cm at either end.
          if (z > -32.61) expect(collision(north, y + 0.64, x, z, 0.08)).toBe(false);
          if (z === -32.08) expect(collision(north, y + 0.64, x, z, 0.34)).toBe(false);
        } else {
          face(north, y + 0.55, x, z, side * 0.06, "landing");
          face(north, y + 1.078, x, z, side * 0.06, "coping");
        }
      }
    }
  }
});

test("420-核02 • 每一踏的侧边都止于外墙内，斜面没有重合面", () => {
  for (let i = 1; i <= 4; i++)
    for (const side of [-1, 1]) {
      const x = side < 0 ? -15.47 : -11.73;
      for (let j = 0; j < 10; j++) {
        const z = -36 + 0.324 * (j + 0.53);
        const tread = altitude(i) + 0.192 * (side === -1 ? j + 1 : 20 - j);
        face(
          north,
          tread - 0.047,
          x,
          z,
          side * 0.027,
          "sloped fascia at " + i + "/" + side + "/" + j,
        );
      }
    }
});

test("420-核03 • 从下方照向踏步，每一跑都有连续斜底", () => {
  for (let i = 1; i <= 4; i++)
    for (const side of [-1, 1]) {
      const x = side < 0 ? -14.5 : -12.71;
      for (let j = 0; j < 10; j++)
        for (const v of [0.04, 0.49, 0.96]) {
          const z = -36 + 0.324 * (j + v);
          const plane = altitude(i) + 0.192 * (side === -1 ? j + v : 20 - j - v);
          const from = plane - 0.45;
          const hits = meshHits(north, from, x, z, x, z, plane + 0.06);
          expect(hits[0], "soffit " + i + "/" + side + "/" + j + "/" + v).toBeCloseTo(0.2255, 3);
        }
    }
});

// 426-步04. There is no floor slab over the stair void. The back wall
// itself must cover the 21–23 cm band below each storey, including
// the landing between the driveway and the gallery.
test("426 • east return stair enclosure has a single continuous inner face", () => {
  for (const x of [28.3, 29.8, 33.2, 34.7]) {
    for (const y of [
      18.2, 21.99, 22.18, 22.36, 24.5, 26.01, 26.22, 29.83, 30.15, 33.71, 34.08, 36.3,
    ]) {
      const label = "east stair x=" + x + ", y=" + y;
      // Stop at the centre of the wall. Slabs embedded in the outer
      // half have their own faces behind the continuous finish.
      const hits = meshHits(west, y, x, 7.23, x, 6.88);
      expect(hits, label).toHaveLength(1);
      expect(hits[0], label).toBeCloseTo(0.25, 3);
      expect(collision(west, y, x, 6.93), label).toBe(true);
      expect(collision(west, y, x, 7.02), label).toBe(false);
    }
  }
});
