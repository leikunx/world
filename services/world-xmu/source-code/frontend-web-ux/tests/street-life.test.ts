import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PerspectiveCamera, Raycaster, Scene, Vector3 } from "three";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { terrainHeight } from "../src/pages/home/relief";
import { Crowd } from "../src/pages/home/crowd";
import { MuralCrowd } from "../src/pages/home/mural-viewers";
import { distance, type Game, type Point } from "../src/pages/home/game";
import type { Pair } from "../src/pages/home/geography";
import { qunxianPassage } from "../src/pages/home/qunxian-passage";
import { walkFromScene } from "../src/pages/home/scene-guide";
import { streetScenes } from "../src/pages/home/street-scenes";
import {
  catLane,
  fromFront,
  marketRoad,
  muralPanels,
  pawStation,
  stalls,
  streetActivity,
  streetAt,
  westRoad,
} from "../src/pages/home/street-plan";
import {
  shoppingWalks,
  villageWalks,
  streetCapacity,
  streetWalkers,
} from "../src/pages/home/street-walkers";
import { onWalk } from "../src/pages/home/walking-routes";
import { loadDistrict } from "./west-village-world";

const observations = [
  "136-群贤校门/02-标准视图/群贤至西村.json",
  "143-海韵学生公寓大门/02-标准视图/公寓外街门口.json",
  "291-厦大西村站/02-标准视图/西村至顶澳仔.json",
  "330-海韵学生公寓生活区/02-标准视图/公寓小吃街.json",
].flatMap((file) => {
  const source = resolve(import.meta.dir, "../../../test/dataset", file);
  const record = JSON.parse(readFileSync(source, "utf8")) as {
    机位: { 机位键: string; 位置: [number, number, number] }[];
  };
  return record.机位;
});

function along(line: Pair[], from: number, to: number, lateral = 0) {
  const result = [];
  for (let s = from; s < to - 0.3; s += 3) result.push(streetAt(line, s, lateral));
  result.push(streetAt(line, to, lateral));
  return result;
}
function visit(g: Game, path: Point[], bridge = false) {
  expect(g.walkTo(path[0]!, 0)).toBe(true);
  expect(distance(g.player, path[0]!)).toBeLessThan(0.12);
  const initial = g.relocations;
  let maxRise = 0,
    span = 0;
  for (const target of path.slice(1)) {
    let budget = 95 + Math.ceil(distance(g.player, target) * 22);
    while (distance(g.player, target) > 0.16 && --budget > 0) {
      g.view = Math.atan2(target.x - g.player.x, g.player.z - target.z);
      const h = g.height;
      g.tick(1 / 60, 0, 1, true, false);
      maxRise = Math.max(maxRise, Math.abs(h - g.height));
      if (
        g.onBridge &&
        g.player.x > -1179 &&
        g.player.x < -1162 &&
        g.player.z > -456 &&
        g.player.z < -448
      )
        span++;
    }
    expect(
      distance(g.player, target),
      "Could not walk past " + JSON.stringify(g.player) + " towards " + JSON.stringify(target),
    ).toBeLessThan(0.17);
  }
  expect(g.relocations).toBe(initial);
  expect(g.walkingOnGround).toBe(true);
  expect(maxRise).toBeLessThan(bridge ? 0.18 : 0.09);
  if (bridge) expect(span).toBeGreaterThan(90);
}
function both(g: Game, path: Point[], bridge = false) {
  visit(g, path, bridge);
  visit(g, path.slice().reverse(), bridge);
}
const lanes = [...shoppingWalks, ...villageWalks];

test("The paw counter stays visible below the shop awning in portrait and landscape", () => {
  const g = loadDistrict(false);
  const opposite = muralPanels[14]!;
  const [point, yaw, pitch] = walkFromScene(streetScenes[1]!, 1);
  const front = fromFront(opposite, 0, 0.974);
  const button = fromFront(pawStation, 0, 0.34);
  for (const aspect of [390 / 686, 390 / 844, 320 / 690, 844 / 280, 16 / 9]) {
    const camera = new PerspectiveCamera(61, aspect, 0.15, 2000);
    const chase = chaseState({ matches: false });
    expect(g.walkTo(point, yaw, pitch)).toBe(true);
    for (let i = 0; i < 32; i++) follow(g, camera, chase, 1 / 60);
    camera.updateMatrixWorld(true);
    const dx = camera.position.x - front.x,
      dz = camera.position.z - front.z;
    const gap = dx * Math.sin(opposite.yaw) + dz * Math.cos(opposite.yaw);
    expect(gap, "lens must stay in front of the hanging fabric").toBeGreaterThan(0.1);
    const target = new Vector3(
      button.x,
      terrainHeight(button.x, button.z) + 1.22,
      button.z,
    ).project(camera);
    expect(Math.abs(target.x)).toBeLessThan(0.5);
    expect(Math.abs(target.y)).toBeLessThan(0.5);
    expect(target.z).toBeLessThan(1);
    expect(streetActivity(g)).toBe("paw");
  }
});

for (const high of [false, true])
  test(
    "Public gate to stalls, and Qunxian over the bridge to both ends of Cat Street · high=" + high,
    () => {
      const world = new Scene();
      const g = loadDistrict(high, world);
      world.updateMatrixWorld(true);
      expect(observations.length).toBe(28);
      for (const {
        机位键,
        位置: [x, , z],
      } of observations)
        expect(g.clearFootstep(x, z), 机位键).toBe(true);
      for (const scene of streetScenes)
        for (const i of scene.views.keys()) {
          const [point, yaw, pitch] = walkFromScene(scene, i);
          expect(g.walkTo(point, yaw, pitch)).toBe(true);
          expect(distance(g.player, point), scene.id + " view " + (i + 1)).toBeLessThan(0.1);
          const [x, y, z, u, v, w] = scene.views[i]!;
          const origin = new Vector3(x, y, z);
          const ray = new Raycaster(origin, new Vector3(u, v, w).sub(origin).normalize(), 0, 1.85);
          const blocker = ray
            .intersectObjects(world.children, true)
            .find((hit) => !hit.object.userData.ground);
          expect(blocker?.distance, scene.id + " sightline " + (i + 1)).toBeUndefined();
        }
      // Walk from inside the existing gate, on the west pavement past the
      // bicycles, then use the one crossing south of the bend.
      both(g, [
        { x: 1177.14, z: -366.936 },
        { x: 1181, z: -368 },
        { x: 1184.856, z: -369.064 },
        { x: 1187.65, z: -365.84 },
        ...along(marketRoad, 3, 24.8, 5.94),
        ...along(marketRoad, 24.8, 161, -7.22),
        streetAt(marketRoad, 166, -5.94),
        streetAt(marketRoad, 179, -3.55),
        { x: 1146.1, z: -184.8 },
      ]);
      both(g, along(marketRoad, 5, 25, -7.22));
      for (let d = 6; d < 24; d += 0.2)
        for (const side of [5.5, 5.9, 6.24]) {
          const p = streetAt(marketRoad, d, side);
          expect(g.clearFootstep(p.x, p.z)).toBe(true);
        }
      // Start on the Qunxian side. Cross the main span at the upper level.
      // The west shelter narrows the path, so pass behind it before turning.
      both(
        g,
        [
          qunxianPassage[5]!,
          { x: -1165.55, z: -298.5 },
          ...qunxianPassage.slice(2, 5).reverse(),
          { x: -1177.5, z: -325.5 },
          { x: -1172.7, z: -348.8 },
          { x: -1166, z: -409 },
          { x: -1161.4, z: -418.9 },
          { x: -1160.47, z: -421.71 },
          { x: -1160.3, z: -423.2 },
          { x: -1157.1, z: -451.2 },
          { x: -1183.2, z: -453.3 },
          { x: -1180.8, z: -473 },
          { x: -1180.074, z: -478.956 },
          { x: -1179.87, z: -480.69 },
          { x: -1180.8, z: -483.9 },
          { x: -1180.4, z: -494.8 },
          { x: -1174, z: -494 },
          { x: -1166.2, z: -543.5 },
          { x: -1166.2, z: -552 },
          ...along(westRoad, 11, 191, 4.2),
          ...along(catLane, 3, 105),
        ],
        true,
      );
      both(g, along(westRoad, 11, 191, -4.2));
      for (const side of [-1, 1])
        for (let n = 8.1; n < 14; n += 0.17) {
          const p = streetAt(westRoad, n, side * 4.13);
          expect(g.pavementHeight(p.x, p.z)).toBeDefined();
        }
      for (const stall of stalls) {
        const foot = fromFront(stall, 0, 1.75);
        visit(g, [streetAt(marketRoad, stall.along, -7.22), foot]);
        g.view = -stall.yaw;
        expect(streetActivity(g)).toBe(stall);
        g.view += Math.PI;
        expect(streetActivity(g)).toBeUndefined();
        expect(g.solid(stall.x, stall.z, 0.34)).toBe(true);
      }
      visit(g, [streetAt(catLane, 32.8), fromFront(pawStation, 0, 1.64)]);
      g.view = -pawStation.yaw;
      expect(streetActivity(g)).toBe("paw");
      g.driving = true;
      expect(streetActivity(g)).toBeUndefined();
      g.driving = false;
      for (const lane of lanes) {
        const p = { x: 0, z: 0 };
        for (let s = 0; s < lane.half * 2; s += 0.14) {
          onWalk(lane, s, p);
          if (!g.clearFootstep(p.x, p.z))
            throw Error("Pedestrian path blocked at " + JSON.stringify(p));
        }
      }
    },
    20000,
  );

test("Street activities require ground, customer side, orientation and proximity", () => {
  for (const [i, f] of [...stalls, pawStation].entries()) {
    const from = (side: number, depth: number, turn = 0, onGround = true, below = false) =>
      streetActivity({
        player: { ...fromFront(f, side, depth), yaw: -f.yaw },
        view: -f.yaw + turn,
        walkingOnGround: onGround,
        underground: below,
      });
    expect(from(0, 2)).toBe(stalls[i] ?? "paw");
    for (const result of [
      from(0, -2),
      from(0, 4.1),
      from(2.2, 2),
      from(0, 2, Math.PI),
      from(0, 2, 0, false),
      from(0, 2, 0, true, true),
    ])
      expect(result).toBeUndefined();
  }
});

test("Visitors enter once per neighbourhood, with stable identities in either order", () => {
  const market = stalls[0]!;
  const samples = (order: Point[]) => {
    const c = new Crowd([]);
    const enter = streetWalkers(c);
    enter({ x: 0, z: 0 });
    expect(c.people).toHaveLength(0);
    for (const p of order) {
      enter(p);
      enter(p);
    }
    expect(c.people).toHaveLength(streetCapacity);
    expect(new Set(c.people.map((p) => p.id)).size).toBe(streetCapacity);
    return c.people.map((p) => [p.id, p.x, p.z, p.yaw, p.cruise]).sort((a, b) => a[0]! - b[0]!);
  };
  expect(samples([market, pawStation])).toEqual(samples([pawStation, market]));
});

test("Visitors keep walking past the customer and the cat mural without entering fixtures", () => {
  const g = loadDistrict(false);
  const c = new MuralCrowd();
  const first = c.people.length;
  const enter = streetWalkers(c);
  enter(stalls[0]!);
  enter(pawStation);
  const visitors = c.people.slice(first);
  const travelled = visitors.map((v) => v.distance);
  let clearance = Infinity,
    spacing = Infinity;
  for (const f of [stalls[0]!, pawStation]) {
    expect(g.walkTo(fromFront(f, 0, 2.2), -f.yaw)).toBe(true);
    for (let i = 0; i < 480; i++) {
      c.step(1 / 30, g);
      for (const person of visitors) {
        if (g.solid(person.x, person.z, 0.28, 0.001)) throw Error("walker blocked " + person.id);
        clearance = Math.min(clearance, distance(person, g.player));
        for (const other of person.neighbours) spacing = Math.min(spacing, distance(person, other));
      }
    }
  }
  expect(clearance).toBeGreaterThanOrEqual(0.62);
  expect(spacing).toBeGreaterThanOrEqual(0.56);
  for (const [i, person] of visitors.entries())
    expect(person.distance - travelled[i]!).toBeGreaterThan(10);
}, 20000);
