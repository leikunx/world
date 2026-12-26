import { expect, test } from "bun:test";
import { Scene } from "three";
import { isSaveData, type InteriorLevel, type SaveData } from "../../backend-service/save";
import { artsBuildings } from "../src/pages/home/arts";
import { frame, north, type Frame } from "../src/pages/home/arts/frame";
import { Campus } from "../src/pages/home/campus";
import { distance, Game, type Point } from "../src/pages/home/game";

const game = new Game();
const spawn = game.snapshot();
const campus = new Campus(new Scene(), game, true);
const roomSigns = new Set<string>();
campus.sign = (title) => {
  const code = title.match(/^[A-F]\d{3}(?=\s)/)?.[0];
  if (code) roomSigns.add(code);
};
artsBuildings(campus);

// Fixed metre coordinates from the playable floor plan. Each axis follows
// the room front, with the corridor at +Z and the room at -Z.
const point = (x: number, z: number) => frame(north, x, z);
const schoolFloors = [2, 3, 4, 5] as const;
const tallFloors = [2, 3, 4, 5, 6, 7] as const;
const wings = [
  {
    letter: "A",
    front: point(0, -9.16),
    ends: [-6.15, 42.2],
    doors: [4, 18, 26, 34],
    floors: schoolFloors,
  },
  {
    letter: "C",
    front: point(0, -39.16),
    ends: [20.75, 50.75],
    doors: [22.65, 27.85, 39.05, 44.15, 49.1],
    floors: schoolFloors,
  },
  {
    letter: "D",
    front: frame(north, 54.66, -47, -Math.PI / 2),
    ends: [0.8, 43.2],
    doors: [2.7, 8.1, 13.5, 25.5, 30.9, 36.3, 41.5],
    floors: schoolFloors,
  },
  {
    letter: "E",
    front: point(0, -39.16),
    ends: [-13.25, 19.25],
    doors: [-9.5, -0.25, 9.15],
    floors: tallFloors,
  },
  {
    letter: "F",
    front: point(0, -39.16),
    ends: [-47.2, -14.75],
    doors: [-38.4, -31.15, -23.75],
    floors: tallFloors,
  },
] as const;
const bFront = frame(north, 39.87, -25.25, Math.PI / 2);
const corridor = (front: Frame, x: number) => frame(front, x, 1.55);
const altitude = (floor: InteriorLevel) => 22.28 + (floor - 2) * 3.84;
const hint = () => game.walks?.roomAt(game.player.x, game.player.z, game.height);
const position = () =>
  `(${game.player.x.toFixed(3)}, ${game.player.z.toFixed(3)}) at ${game.height.toFixed(3)} m`;

function checkFloor(floor: InteriorLevel, label: string) {
  expect(game.footSupport?.floor, label).toBe(floor);
  expect(game.height, label).toBeCloseTo(altitude(floor), 2);
}

function restore(state: SaveData) {
  const saved: unknown = JSON.parse(JSON.stringify(state));
  if (!isSaveData(saved)) throw Error("Invalid Arts walk save: " + JSON.stringify(saved));
  game.restore(saved);
}

function loadFloor(p: Point, floor: InteriorLevel) {
  restore({ ...spawn, player: { x: p.x, z: p.z, yaw: 0 }, walkLevel: floor });
  expect(distance(game.player, p)).toBeLessThan(0.001);
  checkFloor(floor, "load floor");
}

function saveFloor(floor: InteriorLevel, title: string) {
  const saved = game.snapshot();
  expect(hint()?.hint, title).toContain(title);
  expect(saved.walkLevel, title).toBe(floor);
  restore(saved);
  expect(game.player, title).toEqual(saved.player);
  checkFloor(floor, title);
  expect(hint()?.hint, title).toContain(title);
}

function advance(p: Point, forward: number) {
  game.view = Math.atan2(p.x - game.player.x, game.player.z - p.z);
  game.tick(1 / 60, 0, forward, false, false);
}

function walk(p: Point, label: string, floor?: InteriorLevel) {
  const budget = Math.ceil(distance(game.player, p) * 80) + 120;
  for (let i = 0; i < budget && distance(game.player, p) > 0.09; i++) {
    const lastHeight = game.height;
    advance(p, Math.min(1, distance(game.player, p) * 3));
    if (
      Math.abs(game.height - lastHeight) > 0.245 + 1e-8 ||
      (floor !== undefined &&
        (game.footSupport?.floor !== floor || Math.abs(game.height - altitude(floor)) > 0.01))
    )
      throw Error(`${label} left its walk surface at ${position()}`);
  }
  expect(distance(game.player, p), `${label} stopped at ${position()}`).toBeLessThanOrEqual(0.09);
}

function wall(front: Frame, x: number, floor: InteriorLevel, label: string) {
  walk(corridor(front, x), `${label} approach`, floor);
  const edge = frame(front, x, 0);
  const outside = frame(front, x, 1);
  const across = frame(front, x, -0.75);
  for (let i = 0; i < 75; i++) advance(across, 1);
  const gap =
    (game.player.x - edge.x) * (outside.x - edge.x) +
    (game.player.z - edge.z) * (outside.z - edge.z);
  // A 0.34 m walker stops at the wall face without crossing the plane.
  expect(gap, `${label} at ${position()}`).toBeGreaterThanOrEqual(0.34);
  expect(gap, `${label} at ${position()}`).toBeLessThan(0.55);
  checkFloor(floor, label);
}

function enterRoom(front: Frame, x: number, floor: InteriorLevel, title: string) {
  const approach = corridor(front, x);
  walk(approach, `${title} corridor`, floor);
  walk(frame(front, x, -2.05), `${title} entry`, floor);
  saveFloor(floor, title);
  walk(approach, `${title} exit`, floor);
  expect(hint()?.openAir, title).toBe(true);
}

function roomCode(letter: string, floor: InteriorLevel, door: number) {
  return letter === "A" && floor === 5 && door === 3 ? "A411" : letter + ((floor - 1) * 100 + door);
}

test("Arts classroom and studio signs match the fixed walking inventory", () => {
  const codes = wings.flatMap(({ letter, floors, doors }) =>
    floors.flatMap((floor) => doors.map((_, i) => roomCode(letter, floor, i + 1))),
  );
  expect([...roomSigns].sort()).toEqual(codes.sort());
});

for (const { letter, front, ends, doors, floors } of wings) {
  for (const floor of floors) {
    test(`Arts ${letter} ${floor - 1}F corridor and every room doorway`, () => {
      const start = corridor(front, ends[0]);
      loadFloor(start, floor);
      for (const [i, x] of doors.entries()) {
        const code = roomCode(letter, floor, i + 1);
        enterRoom(front, x, floor, code);
        wall(front, x + 1.55, floor, `${code} wall beside doorway`);
      }
      walk(corridor(front, ends[1]), `${letter} corridor end`, floor);
      walk(start, `${letter} full corridor return`, floor);
    });
  }
}

for (const floor of schoolFloors) {
  test(`Arts B ${floor - 1}F return gallery and hall entrance`, () => {
    const start = corridor(bFront, -7.1);
    loadFloor(start, floor);
    if (floor === 3) wall(bFront, -4.81, floor, "closed upper face of the small hall");
    else {
      const x = floor === 2 ? -4.81 : 0;
      const title = floor === 2 ? "小音乐厅" : "合奏教室";
      enterRoom(bFront, x, floor, title);
      wall(bFront, x + 1.55, floor, `${title} wall beside doorway`);
    }
    walk(corridor(bFront, 7.1), "B gallery end", floor);
    walk(start, "B full gallery return", floor);
    expect(hint()?.hint).toContain("B 楼转廊");
  });
}

const northStair = (x: number) => [
  point(x - 1.47, -37.53),
  point(x - 1.47, -45.25),
  point(x + 1.47, -45.25),
  point(x + 1.47, -37.53),
];

function stair(path: readonly Point[], floor: InteriorLevel, label: string) {
  for (const p of path) walk(p, label);
  checkFloor(floor, label);
}

test("Arts F both end stairs connect all six floors in both directions", () => {
  const west = northStair(-45);
  const east = northStair(-17);
  loadFloor(west[0]!, 2);
  for (const [up, down] of [
    [west, east],
    [east, west],
  ] as const) {
    for (const floor of [3, 4, 5, 6, 7] as const) stair(up, floor, "F stair ascent");
    const reverse = down.slice().reverse();
    for (const floor of [6, 5, 4, 3, 2] as const) stair(reverse, floor, "F stair descent");
  }
});

test("Arts E lower terrace and independent upper roof thresholds", () => {
  const start = point(-0.25, -37.61);
  loadFloor(start, 7);
  walk(point(-0.25, -33.08), "E lower terrace threshold", 7);
  saveFloor(7, "油画画室外平台");
  wall(frame(north, -0.25, -30.78, Math.PI), 0, 7, "E lower terrace parapet");
  walk(start, "E lower terrace return", 7);
  const steps = northStair(16.9);
  stair(steps, 8, "E upper roof stair");
  walk(point(12, -36.75), "E upper roof threshold", 8);
  saveFloor(8, "小天台");
  stair(steps.slice().reverse(), 7, "E upper roof return");
});

test("Arts D high-walled roof threshold and return", () => {
  const start = point(53.14, -29.16);
  const steps = [start, point(59.04, -29.16), point(59.04, -25.93), point(53.14, -25.93)];
  loadFloor(start, 5);
  stair(steps, 6, "D roof ascent");
  walk(point(53.14, -10.32), "D roof threshold", 6);
  saveFloor(6, "高墙天台");
  wall(frame(north, 51.604, -25.93, Math.PI / 2), 0, 6, "D high parapet");
  stair(steps.slice().reverse(), 5, "D roof descent");
});

test("Arts saves reject overlapping walls and a missing floor", () => {
  const wall = point(5.55, -8.95);
  expect(game.walks?.sample(wall.x, wall.z, 4)?.floor).toBe(4);
  restore({ ...spawn, walkLevel: 4, player: { ...wall, yaw: 0 } });
  expect(game.player).toEqual(spawn.player);
  const aCorridor = point(4, -7.61);
  restore({ ...spawn, walkLevel: 8, player: { ...aCorridor, yaw: 0 } });
  expect(game.player).toEqual(spawn.player);
  expect(game.snapshot().walkLevel).toBeUndefined();
});
