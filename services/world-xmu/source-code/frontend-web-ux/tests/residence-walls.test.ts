import { expect, test } from "bun:test";
import { InstancedMesh, Matrix4, MeshLambertMaterial, Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { campusPlaces } from "../src/pages/home/campus-index";
import { roofMap } from "../src/pages/home/blender-buildings";
import { Game } from "../src/pages/home/game";
import {
  apartmentGate,
  apartmentHall,
  blockOutline,
  apartmentWings,
  staffPlan,
} from "../src/pages/home/east-plan";
import { terrainHeight } from "../src/pages/home/relief";
import { gates, gatePoint } from "../src/pages/home/gates";
import { distanceToSegment, inside } from "../src/pages/home/geography";
import { perimeter, wallRuns } from "../src/pages/home/perimeter";
import { districtRing, perimeterAccess, perimeterLines } from "../src/pages/home/perimeter-lines";
import { arcadeRails, residenceLines } from "../src/pages/home/residence-lines";
import { sandboxHeight, sandboxWalls } from "../src/campus/walls";
import { wallGround } from "../../development-automation/wall-ground";
import { terrainHeight as master } from "../../blender/master-relief";

const district = (high = false) => {
  const c = new Campus(new Scene(), new Game(), high);
  c.place(104, -333, 1.46);
  c.base = 17;
  c.lot = "邻楼";
  c.rooftop = true;
  perimeter(c);
  return c;
};

test("residential frontages are open chains with different treatments on opposite sides of Guoguang", () => {
  expect(perimeterLines).toHaveLength(14);
  const style = (name: string) => [
    ...new Set(residenceLines.filter(([n]) => n === name).map(([, kind]) => kind)),
  ];
  expect(style("国光路北")).toEqual(["brick"]);
  expect(style("大南路南")).toEqual(["pierced"]);
  expect(style("石井北院")).toEqual(["iron"]);
  expect(style("石井路堑")).toEqual(["bank"]);
  expect(residenceLines.filter(([, kind]) => kind === "gate")).toHaveLength(2);
  const garden = arcadeRails();
  expect(garden).toHaveLength(24);
  const { game } = district();
  expect(game.walls).toHaveLength(wallRuns().length + residenceLines.length + garden.length);
  expect(game.walls.slice(wallRuns().length)).toEqual(
    [...residenceLines, ...garden].map(([, , line]) => line),
  );
  for (const [, , line] of residenceLines) {
    expect(line[0]).not.toEqual(line.at(-1)!);
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1]!,
        [u, v] = line[i]!;
      const steps = Math.ceil(Math.hypot(u - x, v - z) / 0.4);
      for (let j = 0; j <= steps; j++) {
        const a = x + ((u - x) * j) / steps,
          b = z + ((v - z) * j) / steps;
        expect(game.solid(a, b, 0.08)).toBe(true);
        expect(game.solid(a, b, 0.08, 12)).toBe(false);
      }
    }
  }
});

test("the radar and collision preserve every mapped gateway and residential approach in both detail modes", () => {
  const homes = campusPlaces.filter((p) => p.kind === "居住");
  expect(homes.filter((p) => p.key.startsWith("b"))).toHaveLength(196);
  for (const high of [false, true]) {
    const c = district(high);
    expect([c.ox, c.oz, c.axis, c.base, c.lot, c.rooftop]).toEqual([
      104,
      -333,
      1.46,
      17,
      "邻楼",
      true,
    ]);
    expect(
      homes.filter((p) => c.game.solid(p.walk[0]!, p.walk[1]!, 0.34)).map((p) => p.name),
    ).toEqual([]);
    for (const { x, z } of [...gates, ...perimeterAccess]) {
      expect(c.game.solid(x, z, 0.34)).toBe(false);
      expect(
        c.game.walls.some((path) =>
          path.slice(1).some((end, i) => distanceToSegment(x, z, path[i]!, end) < 0.5),
        ),
      ).toBe(false);
    }
  }
});

test("legacy wall saves relocate only the blocked player or car and retain progress", () => {
  const { game: g } = district();
  const [, , path] = residenceLines.find(([, kind]) => kind === "gate")!;
  const [a, b] = path[0]!,
    [u, v] = path[1]!;
  const yaw = Math.atan2(v - b, u - a);
  const at = (d: number) => ({
    x: (a + u) / 2 + Math.sin(yaw) * d,
    z: (b + v) / 2 - Math.cos(yaw) * d,
    yaw,
  });
  const saved = { ...g.snapshot(), visited: [2, 4], driving: false, player: at(0) };
  g.restore(saved);
  expect(g.snapshot().visited).toEqual(saved.visited);
  expect(g.solid(g.player.x, g.player.z, 0.34)).toBe(false);
  expect(Math.hypot(g.player.x - saved.player.x, g.player.z - saved.player.z)).toBeLessThan(5);
  expect(g.car).toEqual(saved.car);
  const clear = { ...saved, player: at(6) };
  g.restore(clear);
  expect(g.snapshot()).toEqual(clear);
  const rear = at(1.85);
  expect(g.solid(rear.x, rear.z, 1.05)).toBe(false);
  expect(g.solid(at(0.67).x, at(0.67).z, 1.05)).toBe(true);
  g.restore({ ...clear, car: rear });
  expect(g.snapshot().visited).toEqual(saved.visited);
  expect(g.player).toEqual(clear.player);
  expect(g.car).not.toEqual(rear);
  const parked = g.snapshot();
  g.restore(parked);
  expect(g.snapshot()).toEqual(parked);
});

test("a save on the extended north terrace wall moves off the new panel once", () => {
  // Midpoint of the new wooded return, entirely outside the building pads.
  const { game } = district();
  const player = { x: 1027.5, z: -617, yaw: 0.3 };
  const save = { ...game.snapshot(), player, driving: false, visited: [1, 3] };
  expect(game.solid(player.x, player.z, 0.34)).toBe(true);
  game.restore(save);
  const recovered = game.snapshot();
  expect(recovered.visited).toEqual(save.visited);
  expect(recovered.car).toEqual(save.car);
  const { x, z } = recovered.player;
  expect(game.solid(x, z, 0.34)).toBe(false);
  expect(Math.hypot(x - player.x, z - player.z)).toBeLessThan(5);
  game.restore(recovered);
  expect(game.snapshot()).toEqual(recovered);
});

test("all 38 Haiyun residential pads meet the central doorway and grade away from it", () => {
  // Sample the actual runtime ground independently from the offline terrain fitter.
  for (const [x, z, yaw, width, depth] of [...apartmentWings, ...staffPlan]) {
    const base = terrainHeight(x, z);
    const at = (u: number, v: number) => {
      const a = x + u * Math.cos(yaw) + v * Math.sin(yaw);
      const b = z - u * Math.sin(yaw) + v * Math.cos(yaw);
      return Math.abs(terrainHeight(a, b) - base);
    };
    let floor = 0,
      door = 0,
      approach = 0;
    for (let u = -width / 2; u <= width / 2; u += 0.5) {
      for (let v = -depth / 2; v <= depth / 2; v += 0.5) floor = Math.max(floor, at(u, v));
    }
    // A four metre wide entrance should land on the pad, not on a hillside.
    for (let u = -2; u <= 2; u += 0.25) {
      door = Math.max(door, at(u, depth / 2));
      for (let v = 0; v <= 4; v += 0.25) approach = Math.max(approach, at(u, depth / 2 + v));
    }
    expect(floor).toBeLessThan(0.3);
    expect(door).toBeLessThan(0.03);
    expect(approach).toBeLessThan(0.4);
  }
});

test("the color sandbox samples the same master triangles under the new walls without loading the full grid", () => {
  const data = wallGround(),
    height = sandboxHeight(data);
  expect(JSON.stringify(data).length).toBeLessThan(26000);
  const { walls } = district().game;
  let maxError = 0;
  for (const path of walls)
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1]!,
        [u, v] = path[i]!;
      const steps = Math.ceil(Math.hypot(u - x, v - z) / 0.8);
      for (let j = 0; j <= steps; j++) {
        const a = x + ((u - x) * j) / steps,
          b = z + ((v - z) * j) / steps;
        maxError = Math.max(maxError, Math.abs(master(a, b) - height(a, b)));
      }
    }
  expect(maxError).toBeLessThan(0.006);
  const batches = sandboxWalls(new MeshLambertMaterial(), data);
  expect(batches.walls.length).toBeGreaterThan(0);
  expect(batches.homes.length).toBeGreaterThan(0);
  const matrix = new Matrix4();
  for (const wall of batches.walls) wall.visible = false;
  for (const mesh of [...batches.walls, ...batches.homes]) {
    expect(mesh.userData.finish).toBe(mesh.visible ? "residences" : "perimeter");
    expect(mesh.instanceColor).toBeDefined();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      expect(matrix.determinant()).toBeGreaterThan(0);
    }
  }
});

test("every Haiyun roof fits its own courtyard and the east gate faces the road at the university marker", () => {
  const north = districtRing("教工区一期"),
    south = districtRing("教工区二期"),
    students = districtRing("学生公寓");
  expect(north[0]).toEqual(north.at(-1)!);
  expect(south[0]).toEqual(south.at(-1)!);
  expect(students[0]).toEqual(students.at(-1)!);
  const { game } = district();
  for (const [lots, ring] of [
    [apartmentWings, students],
    [staffPlan.slice(0, 5), north],
    [staffPlan.slice(5), south],
  ] as const) {
    for (const b of lots) {
      for (const [x, z] of blockOutline(b)) {
        expect(inside(ring, x, z)).toBe(true);
        expect(game.solid(x, z, 1.5)).toBe(false);
      }
    }
  }
  const gate = gates.find((g) => g.id === "apartments")!;
  const place = campusPlaces.find((p) => p.key === "b392915")!;
  // Independent centre from the university's tilted plan, registered to the roadway.
  expect(Math.hypot(gate.x - 1185, gate.z + 366)).toBeLessThan(9);
  expect(inside(students, apartmentHall.x, apartmentHall.z)).toBe(true);
  expect([place.x, place.z]).toEqual([apartmentGate.x, apartmentGate.z]);
  const approach = gatePoint(gate, 0, 4);
  expect(place.walk).toEqual([approach.x, approach.z]);
  for (const u of [-9.5, -4.65, 4.65, 9.5]) {
    const p = gatePoint(gate, u, 0);
    expect(game.solid(p.x, p.z, 0.1)).toBe(true);
  }
  for (let i = -25; i <= 30; i++) {
    const p = gatePoint(gate, 0, i);
    expect(game.solid(p.x, p.z, 1.05)).toBe(false);
  }
});

test("the street gatehouse has a solid roof but its open lane and fences never catch a landing", () => {
  for (const high of [false, true]) {
    const { bins } = district(high);
    const index = roofMap();
    let count = 0;
    for (const [shape, items] of bins) {
      const pieces = items.filter((item) => item.rooftop);
      if (!pieces.length) continue;
      const mesh = new InstancedMesh(shape, new MeshLambertMaterial(), pieces.length);
      pieces.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
      index.index(mesh);
      count += pieces.length;
    }
    expect(count).toBe(1);
    const gate = gates.find((g) => g.id === "apartments")!;
    for (const u of [-8.5, -7.075, -5.7, -4.65]) {
      const { x, z } = gatePoint(gate, u, -1.47);
      expect(index.surfaces.height(x, z, true)! - terrainHeight(x, z)).toBeGreaterThan(2.5);
    }
    for (const u of [-4.45, -3.74, 0, 3.74, 4.65, 7.075]) {
      const { x, z } = gatePoint(gate, u, 0);
      expect(index.surfaces.height(x, z)).toBeUndefined();
    }
  }
});
