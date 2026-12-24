import { xiliPoint, xiliSteps, northSteps, cornerStair } from "../src/pages/home/xili-plan";
import { xiliStreet } from "../src/pages/home/xili-street";
import { expect, test } from "bun:test";
import { InstancedMesh, Matrix4, MeshLambertMaterial, Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { campusPlaces } from "../src/pages/home/campus-index";
import { roofMap } from "../src/pages/home/blender-buildings";
import { shoreDepth } from "../src/pages/home/haibin-street";
import { apronPoint } from "../src/pages/home/lingyun-apron";
import { lingyunCourt } from "../src/pages/home/lingyun-court";
import { Game } from "../src/pages/home/game";
import {
  apartmentGate,
  apartmentHall,
  diningCourts,
  blockOutline,
  apartmentWings,
  staffPlan,
} from "../src/pages/home/east-plan";
import { terrainHeight } from "../src/pages/home/relief";
import { surfaceRoads } from "../src/pages/home/paving";
import { gates, gatePoint } from "../src/pages/home/gates";
import { guoguangArcades } from "../src/pages/home/guoguang";
import { guoguangFronts, lingyunTen } from "../src/pages/home/hillside-lots";
import { bayWidth, frontagePlan } from "../src/pages/home/porch-plan";
import { distanceToSegment, inside, map, span } from "../src/pages/home/geography";
import { perimeterFinish } from "../src/pages/home/perimeter-plan";
import { perimeter, wallRuns } from "../src/pages/home/perimeter";
import { districtRing, perimeterAccess, perimeterLines } from "../src/pages/home/perimeter-lines";
import {
  arcadeRails,
  dananHinges,
  fengtingPoint as ft,
  terraceFlights,
  furongGate,
  residenceLines,
} from "../src/pages/home/residence-lines";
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
  expect(style("国光三号院前")).toEqual(["brick"]);
  expect(style("凌云北路东院")).toEqual(["iron", "gate"]);
  expect(style("凌云一舍竹坡")).toEqual(["ledge"]);
  expect(style("凌云六舍西门")).toEqual(["gate"]);
  expect(style("凌云六舍西坡")).toEqual(["bank"]);
  expect(style("凌云北路上坡挡墙")).toEqual(["rock"]);
  expect(style("凌云北路上坡西栏")).toEqual(["rail"]);
  expect(style("凌云北路西栏")).toEqual(["rail"]);
  expect(style("凌云四舍东侧")).toEqual(["iron", "gate"]);
  expect(style("凌云四舍弯道")).toEqual(["rock"]);
  expect(style("芙蓉六舍后坡")).toEqual(["rock"]);
  expect(style("凌云十舍场边")).toEqual(["hoop"]);
  expect(style("凌云十舍楼前")).toEqual(["hoop"]);
  expect(style("凌云十舍路侧")).toEqual(["iron"]);
  expect(style("凌云七舍东坡")).toEqual(["rail"]);
  expect(style("海滨新区东栏")).toEqual(["iron"]);
  expect(style("海滨新区石座")).toEqual(["bank"]);
  expect(style("海滨五十二号边坡")).toEqual(["bank"]);
  expect(style("大南北巷门楼")).toEqual(["gate"]);
  expect(style("大南五号院门")).toEqual(["gate"]);
  expect(style("笃行楼后坡脚")).toEqual(["rock"]);
  expect(style("丰庭北院小门")).toEqual(["gate"]);
  expect(style("丰庭东院伸缩门")).toEqual(["gate"]);
  expect(style("丰庭三号东栏")).toEqual(["iron"]);
  expect(residenceLines.filter(([, kind]) => kind === "gate")).toHaveLength(16);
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

test("Fengting has separate northern arches, a recessed east lattice and two short rails at the arcade", () => {
  const doors = residenceLines.filter(([n, k]) => n.startsWith("丰庭") && k === "gate");
  expect(doors).toHaveLength(6);
  const width = (name: string) => {
    const [a, b] = doors.find(([n]) => n === name)![2];
    return Math.hypot(a![0] - b![0], a![1] - b![1]);
  };
  expect(width("丰庭北院")).toBeGreaterThan(width("丰庭北院小门") + 1);
  for (const high of [false, true]) {
    const { game } = district(high);
    for (const [u, v] of [
      [-5.7, -0.85],
      [17.46, -0.81],
      [42.88, 35],
      [40.56, 44],
      [44.11, 11.6],
      [-36.95, 28],
      [19, 79.1],
      [34, 79.22],
    ] as const)
      expect(game.solid(...ft(u, v), 0.13)).toBe(true);
    // A fence along the chord would block the landing in front of the
    // folding gate or cross the foot of the arcade stairs.
    for (const [u, v] of [
      [42.8, 44],
      [44, 44],
      [26, 79.21],
      [27.4, 79.2],
      [28.7, 79.21],
    ] as const)
      expect(game.solid(...ft(u, v), 0.48)).toBe(false);
  }
});

test("the eastern boundary follows the photographed bend without cutting into the Haiyun drives", () => {
  // Approximate control points from the December 2026 school photograph.
  // The north return is hidden. Never close this chain for the distance test.
  const { points } = perimeterLines.find((p) => p.name === "海韵教学园北段")!;
  for (const [x, z] of [
    [976, 302],
    [980, 280],
    [984, 246],
    [979, 229],
    [964, 204],
  ] as const) {
    const offset = Math.min(
      ...points.slice(1).map((b, i) => distanceToSegment(x, z, points[i]!, b)),
    );
    expect(offset).toBeLessThan(5.5);
  }
  // Include the end of the teaching drive. It is a game path and does
  // not appear in the OSM extract. Check the entire width at the end too.
  expect(clearRoads(925, 170, 1025, 405)).toEqual(
    expect.arrayContaining([-206, 106281025, 127162296, 479151595]),
  );
});

function clearRoads(west: number, north: number, eastEdge: number, southEdge: number) {
  const { game } = district();
  const tested = new Set<number>();
  for (const [id, width, elevated, path] of surfaceRoads) {
    if (elevated) continue;
    for (const [i, [x, z]] of path.slice(1).entries()) {
      const [a, b] = path[i]!;
      if (
        Math.max(x, a) < west ||
        Math.min(x, a) > eastEdge ||
        Math.max(z, b) < north ||
        Math.min(z, b) > southEdge
      )
        continue;
      const n = Math.ceil(Math.hypot(x - a, z - b) / 0.5);
      for (let j = 0; j <= n && n > 0; j++) {
        const east = a + ((x - a) * j) / n,
          south = b + ((z - b) * j) / n;
        if (east < west || east > eastEdge || south < north || south > southEdge) continue;
        tested.add(id);
        expect(game.solid(east, south, width / 2 + 0.28, 0.01), "road " + id).toBe(false);
      }
    }
  }
  return [...tested];
}

test("the Haibin iron gates follow the west curb and the masonry turns on the opposite side", () => {
  const find = (title: string) => residenceLines.find(([name]) => name === title)![2];
  const curb = (z: number) => 223.6 - ((z - 142.7) * 19) / 69.4;
  for (const name of ["海滨新区二号院门", "海滨新区一号院门"]) {
    const gate = find(name);
    expect(gate).toHaveLength(2);
    for (const [x, z] of gate) {
      expect(curb(z) - x).toBeGreaterThan(4.5);
      // Each jamb must meet a fence. No speculative closure at the top.
      expect(
        residenceLines.some(
          ([, kind, p]) => kind === "iron" && p.some(([u, v]) => u === x && v === z),
        ),
      ).toBe(true);
    }
  }
  for (const name of ["海滨五十五号边坡", "海滨五十四号边坡", "海滨五十二号边坡"])
    for (const [x, z] of find(name)) expect(x - curb(z)).toBeGreaterThan(4.5);
  expect(clearRoads(189, 137, 242, 225)).toEqual(
    expect.arrayContaining([127162244, 127162282, 127162412, 129281220]),
  );
});

test("the two Guoguang leaves turn back from the path and the raised Furong gate rests on walkable steps", () => {
  const { game } = district();
  // The leaf joints turn into the lane instead of sealing it across the road.
  for (const d of [-1.6, -0.6, 0, 0.8, 1.6, 2.1])
    expect(game.solid(-640.23 + 0.385 * d, -699.875 - 0.923 * d, 0.48)).toBe(false);
  const { x, z, lip, width, run, rise, count, yaw } = furongGate;
  const course = (d: number, offset = 0) =>
    [
      x + Math.sin(yaw) * d + Math.cos(yaw) * offset,
      z + Math.cos(yaw) * d - Math.sin(yaw) * offset,
    ] as const;
  expect(game.solid(x, z, 0.34)).toBe(true);
  for (const off of [0, -width / 3, width / 3]) {
    for (let i = 0; i < count; i++) {
      const at = course(lip + (i + 0.5) * run, off);
      expect(game.solid(...at, 0.34)).toBe(false);
      expect(game.walks?.sample(...at)?.y).toBeCloseTo(terrainHeight(x, z) + (count - i) * rise, 5);
    }
    expect(game.walks?.sample(...course(lip + count * run + 0.08, off))).toBeUndefined();
  }
});

test("East 24 and 25 retain separate walls on either side of the parking lane", () => {
  const { game } = district();
  const edge = (block: string) => residenceLines.find(([name]) => name === "海滨东区" + block)![2];
  expect(Math.min(...edge("二十四号").map(([, z]) => z))).toBeGreaterThan(207);
  expect(Math.max(...edge("二十五号").map(([, z]) => z))).toBeLessThan(198);
  expect(game.solid(642, 195.68, 0.34)).toBe(true);
  expect(game.solid(642, 220.3, 0.34)).toBe(true);
  expect(game.solid(642, 202, 0.72)).toBe(false);
  expect(game.solid(642, 226, 0.72)).toBe(false);
});

test("the steps beside East 25 and between East 03 and 09 are continuous across the full usable width", () => {
  const { game } = district();
  expect(terraceFlights).toHaveLength(2);
  for (const flight of terraceFlights) {
    const { x, z, width, landing, run, count, rise } = flight;
    const toe = z + landing + count * run;
    const low = terrainHeight(x, toe);
    for (const u of [-width / 2 + 0.34, 0, width / 2 - 0.34]) {
      let y = terrainHeight(x + u, toe + 0.25);
      for (let v = toe + 0.25; v > z - 0.25; v -= 0.04) {
        expect(game.solid(x + u, v, 0.34)).toBe(false);
        const next = game.walks?.sample(x + u, v)?.y ?? terrainHeight(x + u, v);
        expect(Math.abs(next - y)).toBeLessThan(0.245);
        y = next;
      }
      for (let i = 0; i < count; i++)
        expect(game.walks?.sample(x + u, toe - (i + 0.5) * run)?.y).toBeCloseTo(
          low + (i + 1) * rise,
          5,
        );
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

test("porch landings leave room for a walker and the second dining hall apron stays level", () => {
  // Centrelines of the three projecting staircases in the master model.
  // Sample from the bottom step through the same 1.1 m approach as the
  // full round-trip browser test, including half a metre on either side.
  for (const high of [false, true]) {
    const { game } = district(high);
    for (const [x, z, dx, dz] of [
      [-594.28, -547.85, 0.407, -0.913],
      [-328.14, -24.96, 0.18, 0.984],
      [-132.13, -65.67, 0.988, -0.152],
    ] as const) {
      for (const side of [-0.5, 0, 0.5])
        for (const outward of [0.625, 1.175, 1.725]) {
          expect(game.solid(x + outward * dx - side * dz, z + outward * dz + side * dx, 0.34)).toBe(
            false,
          );
        }
    }
  }
  const hall = diningCourts[1];
  const floor = terrainHeight(hall.x, hall.z);
  for (const dx of [-2, 0, 2])
    for (const dz of [14.9, 15.525, 16.625])
      expect(terrainHeight(hall.x + dx, hall.z + dz)).toBeCloseTo(floor, 2);
});

test("the planted edge of the eastern row is shared and drawn only once", () => {
  const { game } = district();
  const homes = districtRing("海滨");
  const teaching = districtRing("海韵");
  // Cross the divider at three latitudes between the apartments and campus.
  for (const z of [250, 280, 293]) {
    const hits = game.walls.flatMap((path) =>
      path.slice(1).flatMap(([u, v], i) => {
        const [a, b] = path[i]!;
        if (z < Math.min(b, v) || z >= Math.max(b, v)) return [];
        const x = a + ((u - a) * (z - b)) / (v - b);
        return x >= 704 && x <= 716 ? [x] : [];
      }),
    );
    expect(hits).toHaveLength(1);
    const x = hits[0]!;
    expect(game.solid(x, z, 0.1)).toBe(true);
    for (const dx of [-0.5, 0.5]) {
      expect(inside(homes, x + dx, z)).toBe(dx < 0);
      expect(inside(teaching, x + dx, z)).toBe(dx > 0);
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
  // The exposed height on a bank also uses points four metres either
  // side of the centreline. A missing uphill triangle lowers the cap.
  for (const run of wallRuns()) {
    const finish = perimeterFinish(run);
    if (finish === "ochre" || finish === "foot") {
      const { x, z, yaw, length } = run;
      for (const v of finish === "ochre" ? [-shoreDepth, 1.035] : [0]) {
        for (let i = 0; i <= 64; i++) {
          const u = (i / 64 - 0.5) * length;
          const east = x + u * Math.cos(yaw) + v * Math.sin(yaw);
          const south = z - u * Math.sin(yaw) + v * Math.cos(yaw) + (finish === "foot" ? 0.83 : 0);
          maxError = Math.max(maxError, Math.abs(master(east, south) - height(east, south)));
        }
      }
    }
    if (finish !== "woodland" && finish !== "bank" && finish !== "arts" && finish !== "podium")
      continue;
    const { x, z, length, yaw } = run,
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    for (const side of [-4, 4]) {
      for (let u = -length / 2; u <= length / 2; u += 0.25) {
        const east = x + u * c + side * s,
          south = z - u * s + side * c;
        maxError = Math.max(maxError, Math.abs(master(east, south) - height(east, south)));
      }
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

test("landing surfaces cover the street gatehouse, both Haibin levels and the two Xili wings", () => {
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
    expect(count).toBe(5);
    for (const [u, v] of [
      [40, -10],
      [-10, -30],
    ] as const) {
      const [x, z] = xiliPoint(u, v);
      expect(index.surfaces.height(x, z, true)! - terrainHeight(x, z)).toBeGreaterThan(12);
    }
    for (const [u, v] of [
      [40, 0],
      [61.12, -2.8],
      [-20.6, -12],
      [-20.6, -3.6],
    ] as const)
      expect(index.surfaces.height(...xiliPoint(u, v))).toBeUndefined();
    const house = wallRuns().find((r) => r.frontage?.finish === "ochre")!;
    const roof = (u: number, v: number) => {
      const { x, z } = shorePoint(house, u, v);
      return index.surfaces.height(x, z, true);
    };
    const terrace = roof(-6, -3)!;
    expect(terrace - terrainHeight(house.x, house.z)).toBeGreaterThan(6.6);
    expect(roof(1, -3)! - terrace).toBeCloseTo(3.07, 1);
    expect(roof(0, 0.9)).toBeUndefined();
    for (const run of wallRuns().filter(
      (r) => r.name === "海滨与东区南段" && r.frontage && r.frontage.finish !== "ochre",
    )) {
      expect(index.surfaces.height(run.x, run.z)).toBeUndefined();
    }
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
test("pressing into an angled residential rail stops at its face, diagonal input still slides in both directions", () => {
  const { game } = district();
  const [a, b] = residenceLines.find(([name]) => name === "凌云十舍场边")![2];
  const length = Math.hypot(b![0] - a![0], b![1] - a![1]);
  const tx = (b![0] - a![0]) / length,
    tz = (b![1] - a![1]) / length;
  const x = (a![0] + b![0]) / 2,
    z = (a![1] + b![1]) / 2;
  for (const side of [1, -1]) {
    for (const direction of [1, -1]) {
      const yaw = Math.atan2(-tz * side, -tx * side);
      game.reset();
      game.restore({
        ...game.snapshot(),
        player: { x: x + tz * side * 1.64, z: z - tx * side * 1.64, yaw },
        view: yaw,
      });
      const along = () => (game.player.x - x) * tx + (game.player.z - z) * tz;
      const normal = () => ((game.player.x - x) * tz - (game.player.z - z) * tx) * side;
      for (let frame = 0; frame < 200; frame++) game.tick(1 / 60, 0, 1, true, false);
      expect(Math.abs(along())).toBeLessThan(0.001);
      expect(normal()).toBeGreaterThan(0.54);
      expect(normal()).toBeLessThan(0.73);
      expect(game.speed).toBe(0);
      // Advancing diagonally beside the fence must cross panel seams.
      for (let frame = 0; frame < 55; frame++) game.tick(1 / 60, direction, 1, true, false);
      expect(-along() * side * direction).toBeGreaterThan(3.4);
      expect(normal()).toBeGreaterThan(0.54);
      expect(normal()).toBeLessThan(0.73);
      expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
    }
  }
});

test("Guoguang end walls return to their own arcades and keep the third porch clear", () => {
  const c = district();
  const height = sandboxHeight(wallGround());
  c.lot = "";
  guoguangArcades(c, terrainHeight);
  for (const { id, center, front, dx, dz, bays } of guoguangFronts) {
    const [, h, ring] = map.buildings.find(([key]) => key === id)!;
    const { x, z } = span(ring);
    expect(x).toBeCloseTo(center[0], 5);
    expect(z).toBeCloseTo(center[1], 5);
    expect(height(x, z)).toBeCloseTo(master(x, z), 2);
    const face = frontagePlan(ring, bayWidth(id), id)[0]!;
    expect([face.bays, h]).toEqual([bays, 7]);
    expect(face.x).toBeCloseTo(front[0], 5);
    expect(face.z).toBeCloseTo(front[1], 5);
    expect(face.width).toBeCloseTo(Math.hypot(dx, dz), 5);
    expect(face.yaw).toBeCloseTo(Math.atan2(-dz, dx), 5);
    if (face.entry) {
      c.place(face.x, face.z, face.yaw);
      for (let v = 0; v < 6; v += 0.2) {
        const p = c.project(face.door, v);
        expect(c.game.solid(p.x, p.z, 0.5)).toBe(false);
      }
      continue;
    }
    const name = id === 459839527 ? "国光路北" : "国光北巷";
    const panels = residenceLines
      .filter(([n]) => n === name)
      .map(([, , p]) => p)
      .sort((a, b) => a[0]![0] - b[0]![0]);
    expect(panels).toHaveLength(9);
    for (let j = 1; j < panels.length; j++) {
      const [a, b] = panels[j - 1]![1]!,
        [u, v] = panels[j]![0]!;
      expect(c.game.solid((a + u) / 2, (b + v) / 2, 0.62)).toBe(false);
    }
    const end = panels.at(-1)!;
    expect(end).toHaveLength(3);
    const [a, b] = end[0]!,
      [u, v] = end[1]!,
      [p, q] = end[2]!;
    const distance = Math.hypot(p - u, q - v);
    expect(distance).toBeGreaterThan(1.3);
    expect(Math.abs(((p - u) * dx + (q - v) * dz) / face.width / distance)).toBeLessThan(0.03);
    expect(c.game.solid((u + p) / 2, (v + q) / 2, 0.12)).toBe(true);
    expect(c.game.solid((a + u) / 2, (b + v) / 2, 0.12)).toBe(true);
  }
});

test("the Lingyun 10 balcony screen follows the original window axes and the two ground grids", () => {
  const [id, h, outline] = map.buildings.find(([key]) => key === 560035888)!;
  const { x, z } = span(outline);
  expect([x, z]).toEqual([...lingyunTen.center]);
  const front = frontagePlan(outline, bayWidth(id), id).find((face) => face.entry)!;
  expect(front.x).toBeCloseTo(lingyunTen.front[0], 5);
  expect(front.z).toBeCloseTo(lingyunTen.front[1], 5);
  expect(front.width).toBeCloseTo(lingyunTen.width, 5);
  expect(front.yaw).toBeCloseTo(lingyunTen.yaw, 5);
  expect([front.bays, h]).toEqual([11, 13]);
  expect(sandboxHeight(wallGround())(x, z)).toBeCloseTo(master(x, z), 2);
  expect(terrainHeight(x, z) - master(x, z)).toBeCloseTo(5.329, 2);
});

test("Danan courtyard leaves meet the stonework, leave an aisle and turn away from Lane One", () => {
  const leaves = residenceLines.filter(([name]) => name === "大南五号院门");
  const panels = residenceLines.filter(([name]) => name === "大南路南");
  expect(leaves).toHaveLength(2);
  expect(panels).toHaveLength(4);
  const [[x, z], [u, v]] = dananHinges;
  const span = Math.hypot(u - x, v - z);
  const dx = (z - v) / span,
    dz = (u - x) / span;
  expect(panels[0]![2].at(-1)).toEqual(panels[1]![2][0]);
  expect(panels[2]![2].at(-1)).toEqual(panels[3]![2][0]);
  expect(panels[1]![2].at(-1)).toEqual(dananHinges[0]);
  expect(panels[2]![2][0]).toEqual(dananHinges[1]);
  for (const high of [false, true]) {
    const { game } = district(high);
    for (const [i, [, , line]] of leaves.entries()) {
      const [a, b] = line[0]!,
        [p, q] = line[1]!;
      expect([a, b]).toEqual(dananHinges[i]!);
      expect((p - a) * dx + (q - b) * dz).toBeGreaterThan(1.2);
      expect(game.solid((a + p) / 2, (b + q) / 2, 0.11)).toBe(true);
    }
    for (let j = -5; j < 5; j += 0.125)
      expect(game.solid((x + u) / 2 + j * dx, (z + v) / 2 + j * dz, 0.75)).toBe(false);
  }
  expect(clearRoads(-690, -600, -619, -566)).toContain(425103819);
});

test("Danan 16 turns at the gable without joining the lower Duxing bank", () => {
  const upper = residenceLines.find(([name]) => name === "大南十六号草坡")![2];
  const lower = residenceLines.find(([name]) => name === "笃行楼后坡脚")![2];
  const [x, z] = upper.at(-3)!,
    [u, v] = upper.at(-2)!,
    [a, b] = upper.at(-1)!;
  const [p, q] = lower.at(-1)!;
  expect(
    Math.abs((u - x) * (a - u) + (v - z) * (b - v)) /
      Math.hypot(u - x, v - z) /
      Math.hypot(a - u, b - v),
  ).toBeLessThan(0.05);
  expect(Math.hypot(p - a, q - b)).toBeGreaterThan(7);
  const { game } = district();
  for (let j = 0.12; j < 0.9; j += 0.05)
    expect(game.solid(a + (p - a) * j, b + (q - b) * j, 0.6)).toBe(false);
});

test("Lingyun's two iron gates face distinct aprons and the upper fork clears both walls", () => {
  const branch = map.roads.find(([id]) => id === -501)!;
  const road = map.roads.find(([id]) => id === 1240889779)![3];
  const lane = branch[3];
  expect(road).toContainEqual(lane[0]!);
  expect(road).toContainEqual(lane.at(-1)!);
  expect(terrainHeight(...lane.at(-1)!) - terrainHeight(...lane[0]!)).toBeGreaterThan(5);
  for (const high of [false, true]) {
    const c = district(high);
    c.sign = () => {};
    const { game } = c;
    const first = game.obstacles.length;
    lingyunCourt(c);
    expect([c.base, c.ox, c.oz, c.axis, c.lot, c.rooftop]).toEqual([
      17,
      104,
      -333,
      1.46,
      "邻楼",
      true,
    ]);
    expect(
      game.obstacles
        .slice(first)
        .filter((o) => o.z < -310 && o.z > -434 && o.x < -323 && o.newFootprint),
    ).toHaveLength(11);
    for (const name of ["凌云北路东院", "凌云六舍西门"]) {
      const [a, b] = residenceLines.find(([n, k]) => n === name && k === "gate")![2];
      const x = (a![0] + b![0]) / 2,
        z = (a![1] + b![1]) / 2;
      expect(game.solid(x, z, 0.34)).toBe(true);
      expect(game.solid(x - 2, z, 0.51)).toBe(false);
    }
    for (let j = 1; j < lane.length; j++) {
      const [x, z] = lane[j - 1]!,
        [u, v] = lane[j]!;
      const length = Math.hypot(u - x, v - z);
      for (const shift of [0, -2, 2])
        for (let d = 0; d <= length; d += 0.35) {
          const px = x + ((u - x) * d + (v - z) * shift) / length;
          const pz = z + ((v - z) * d - (u - x) * shift) / length;
          expect(game.solid(px, pz, 0.51)).toBe(false);
        }
    }
    const flight = game.walks!.sample(-336.21, -350.19)!.deck;
    const { x, z, s, c: cos, depth, count, run, rise, top } = flight;
    expect(count).toBe(28);
    for (const u of [-1, -0.67, 0, 0.67, 1]) {
      const point = (v: number) => [x + u * cos + v * s, z - u * s + v * cos] as const;
      let prev = terrainHeight(...point(depth + 0.29));
      for (let v = depth + 0.29; v >= -depth - 0.29; v -= 0.04) {
        const p = point(v);
        expect(game.solid(...p, 0.34)).toBe(false);
        const h = game.walks!.sample(...p)?.y ?? terrainHeight(...p);
        expect(Math.abs(h - prev)).toBeLessThan(0.245);
        prev = h;
      }
      for (let j = 0; j < count; j++)
        expect(game.walks!.sample(...point((j + 0.5) * run - depth))?.y).toBeCloseTo(
          top - rise * j,
          5,
        );
    }
  }
});

function shorePoint({ x, z, yaw }: { x: number; z: number; yaw: number }, u: number, v: number) {
  return {
    x: x + u * Math.cos(yaw) + v * Math.sin(yaw),
    z: z - u * Math.sin(yaw) + v * Math.cos(yaw),
  };
}

test("the Haibin shore stays on the lower shoulder and does not close the main gate", () => {
  const runs = wallRuns();
  const shore = runs.filter((r) => r.frontage && r.name === "海滨与东区南段");
  expect(shore).toHaveLength(12);
  expect(shore.every((r) => r.revised && r.name === "海滨与东区南段")).toBe(true);
  const after = runs.indexOf(shore.at(-1)!) + 1;
  expect(runs.slice(after, after + 2).map((r) => r.revised)).toEqual([false, false]);
  expect(clearRoads(-136, 233, 88, 338)).toContain(1329802045);
  const { game: g } = district();
  const first = shore[0]!;
  const seam = shorePoint(first, -first.length / 2, 0);
  expect(terrainHeight(seam.x, seam.z) - terrainHeight(seam.x, seam.z + 0.83)).toBeGreaterThan(9);
  for (let i = 0; i < 100; i++) {
    const point = shorePoint(first, (i / 100 - 0.5) * first.length, 0);
    const shoulder = terrainHeight(point.x, point.z + 0.83);
    expect(shoulder).toBeLessThan(7.3);
    // The one-metre terrain triangles must not pierce the stone
    // plinth between the posts on the street side of the return.
    for (const offset of [0.19, 0.35, 0.6]) {
      const face = shorePoint(first, (i / 100 - 0.5) * first.length, offset);
      expect(Math.abs(terrainHeight(face.x, face.z) - shoulder)).toBeLessThan(0.1);
    }
  }
  for (const run of shore) {
    const { x, z, yaw } = run;
    expect(g.solid(x, z, 0.3), run.frontage!.name).toBe(true);
    const curb = shorePoint(run, 0, 1.45);
    expect(g.solid(curb.x, curb.z, 0.38), run.frontage!.name).toBe(false);
    const blocked = shorePoint(run, 0, run.frontage!.finish === "ochre" ? -shoreDepth / 2 : 0);
    const save = { ...g.snapshot(), player: { ...blocked, yaw }, visited: [1, 4] };
    g.restore(save);
    expect(g.solid(g.player.x, g.player.z, 0.34)).toBe(false);
    expect(g.snapshot().visited).toEqual(save.visited);
    const moved = g.snapshot();
    g.restore(moved);
    expect(g.snapshot()).toEqual(moved);
  }
  const gate = gates.find((v) => v.id === "haibin")!;
  for (let v = -5; v <= 5; v += 0.5) {
    const p = gatePoint(gate, 0, v);
    expect(g.solid(p.x, p.z, 1.25)).toBe(false);
  }
});

test("Lingyun 1 has a level paved strip inside the stone seats and a separate return below the bamboo", () => {
  const edges = residenceLines.filter(([name]) => name.startsWith("凌云一舍"));
  expect(edges.map(([name]) => name)).toEqual(["凌云一舍场边", "凌云一舍竹坡", "凌云一舍折栏"]);
  expect(edges[0]![2].at(-1)).toEqual(edges[1]![2][0]);
  expect(edges[1]![2].at(-1)).toEqual(edges[2]![2][0]);
  for (const high of [false, true]) {
    const c = district(high);
    const first = c.game.obstacles.length;
    lingyunCourt(c);
    const furniture = c.game.obstacles
      .slice(first)
      .filter((o) => o.x > -323 && o.z > -342 && o.z < -307);
    expect(furniture.filter((o) => o.newFootprint && o.height === 0.5)).toHaveLength(7);
    expect(furniture.filter((o) => o.newFootprint && o.height === 1.91)).toHaveLength(4);
    for (let u = 23; u <= 52; u += 0.25) {
      for (const v of [5.1, 6, 7, 8.5]) {
        const p = apronPoint(u, v);
        expect(c.game.solid(...p, 0.48)).toBe(false);
        expect(Math.abs(terrainHeight(...p) - (27.31 + (u - 26) * 0.012 - v * 0.011))).toBeLessThan(
          0.07,
        );
      }
    }
    for (const [, , points] of edges)
      for (let i = 1; i < points.length; i++) {
        const [x, z] = points[i - 1]!,
          [a, b] = points[i]!;
        for (let j = 0; j <= 40; j++)
          expect(c.game.solid(x + ((a - x) * j) / 40, z + ((b - z) * j) / 40, 0.12)).toBe(true);
      }
    expect(c.game.solid(...apronPoint(18, 11.4), 0.48)).toBe(false);
  }
});

test("Xili porch follows its lip without lifting the road, with three walkable flights and a clear tree-lined path", () => {
  const corner = cornerStair(terrainHeight);
  expect(corner.rise).toBeGreaterThan(0.05);
  expect(corner.rise).toBeLessThan(0.2);
  const roads = clearRoads(1058, -268, 1137, -134);
  expect(roads).toEqual(expect.arrayContaining([127162237, 479151628]));
  for (const high of [false, true]) {
    const c = district(high);
    const g = c.game;
    const first = g.obstacles.length;
    xiliStreet(c);
    expect(g.obstacles.slice(first).every((o) => o.newFootprint)).toBe(true);
    expect(g.obstacles.length - first).toBeGreaterThanOrEqual(20);
    for (const stairs of [xiliSteps, northSteps, corner]) {
      const { x, z, width, yaw, run, count, rise } = stairs;
      for (const u of [-0.29 * width, 0, 0.29 * width]) {
        for (let i = 0; i < count; i++) {
          const { x: e, z: s } = shorePoint(stairs, u, -run * (i + 0.5));
          expect(g.solid(e, s, 0.31)).toBe(false);
          expect(g.walks?.sample(e, s)?.y).toBeCloseTo(terrainHeight(x, z) + rise * (i + 1), 4);
        }
      }
      expect(g.walks?.sample(x + Math.sin(yaw), z + Math.cos(yaw))).toBeUndefined();
    }
    const top = terrainHeight(xiliSteps.x, xiliSteps.z) + xiliSteps.count * xiliSteps.rise;
    for (let i = 0; i < 80; i++) {
      const t = i / 80,
        v = -17.1 - 24.31 * t;
      const u = -22.16 + 4.06 * t;
      const street = xiliPoint(u - 0.82, v);
      expect(g.walks?.sample(...street)).toBeUndefined();
      expect(g.solid(...street, 0.32)).toBe(false);
      expect(g.solid(...xiliPoint(u, v), 0.17)).toBe(true);
      expect(g.walks?.sample(...xiliPoint(u + 0.81, v))?.y).toBeCloseTo(top, 4);
    }
    for (let u = -17; u <= 94; u += 0.25) {
      const path = xiliPoint(u, 1.46);
      expect(g.solid(...path, 0.38)).toBe(false);
      expect(g.walks?.sample(...path)).toBeUndefined();
    }
    for (const [u, v] of [
      [11, -10],
      [61.12, -7],
      [-10, -21],
      [55, 0],
    ] as const) {
      const [x, z] = xiliPoint(u, v);
      expect(g.solid(x, z, 0.31)).toBe(true);
      const save = { ...g.snapshot(), player: { x, z, yaw: 0.86 }, visited: [1, 4] };
      g.restore(save);
      expect(g.solid(g.player.x, g.player.z, 0.34)).toBe(false);
      const clear = g.snapshot();
      g.restore(clear);
      expect(g.snapshot()).toEqual(clear);
      expect(clear.visited).toEqual(save.visited);
    }
  }
});
