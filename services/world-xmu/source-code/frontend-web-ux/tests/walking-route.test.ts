import { expect, test } from "bun:test";
import { Scene } from "three";
import { chenWalk } from "../src/pages/home/atlas";
import { Game, angleDiff, distance, stops } from "../src/pages/home/game";
import { tunnelZ } from "../src/pages/home/relief";
import {
  WalkingGuide,
  walkingRoute,
  walkingSurvey,
  walkClear,
} from "../src/pages/home/walking-route";

function settle(nav: WalkingGuide) {
  for (let i = 0; i < 500 && nav.state === "planning"; i++) nav.update();
  expect(nav.state).toBe("ready");
}

test("a direction to the lake clears the parked car without changing the walk or vehicle", () => {
  const g = new Game();
  const state = g.snapshot();
  const plan = walkingSurvey(g);
  expect(walkClear(plan, g.player, g.car, true)).toBe(false);
  const guide = new WalkingGuide(g, 1);
  settle(guide);
  expect(guide.remaining).toBeGreaterThan(g.landmarkDistance(1));
  expect(walkClear(plan, g.player, guide.aim!, true)).toBe(true);
  expect(g.snapshot()).toEqual(state);
  const scene = new Scene();
  guide.project(scene, true);
  const child = scene.getObjectByName("步行导航");
  expect(child?.visible).toBe(true);
  guide.project(scene, false);
  expect(child?.visible).toBe(false);
  guide.project(scene, true);
  expect(scene.children.length).toBe(1);
  const here = { ...g.player };
  g.obstacles.push({ x: here.x + 800, z: here.z + 100, w: 2, d: 4, height: 2 });
  guide.update();
  expect(guide.state).toBe("planning");
  settle(guide);
  guide.dispose();
  expect(scene.children.length).toBe(0);
});

test("a directory pin ends at its own approach without adding a stamp or moving the player", () => {
  const g = new Game();
  const before = g.snapshot();
  const nav = new WalkingGuide(g, chenWalk);
  settle(nav);
  expect(nav.remaining!).toBeGreaterThanOrEqual(distance(g.player, chenWalk) - 0.001);
  expect(g.snapshot()).toEqual(before);
  const near = { x: g.player.x + 3, z: g.player.z };
  const local = new WalkingGuide(g, near);
  settle(local);
  expect(local.aim).toEqual(near);
  expect(local.remaining).toBeCloseTo(3, 4);
});

test("following only steers deliberate forward input and lets the player and camera take over", () => {
  const g = new Game();
  const guide = new WalkingGuide(g, 1);
  settle(guide);
  const origin = { ...g.player };
  expect(guide.steer(0, 1, 1 / 60, false)).toBeUndefined();
  guide.toggleFollow();
  expect(g.player).toEqual(origin);
  expect(guide.steer(0, 0, 1 / 60, false)).toBeUndefined();
  g.view += 1;
  const before = g.view;
  const tilted = guide.steer(0.015, 0.5, 1 / 60, true)!;
  expect(g.view).toBe(before);
  expect(Math.hypot(tilted.x, tilted.y)).toBeCloseTo(Math.hypot(0.015, 0.5), 8);
  expect(Math.atan2(tilted.x, tilted.y)).toBeCloseTo(-1, 8);
  guide.steer(0, 1, 1 / 60, false);
  expect(g.view).toBeLessThan(before);
  expect(before - g.view).toBeLessThan(0.05);
  expect(guide.steer(0.4, 1, 1 / 60, false)).toBeUndefined();
  expect(guide.following).toBe(false);
  guide.toggleFollow();
  g.manualView = 1.8;
  expect(guide.steer(0, 1, 1 / 60, false)).toBeUndefined();
  expect(guide.following).toBe(false);
  guide.toggleFollow();
  expect(guide.steer(0, -1, 1 / 60, false)).toBeUndefined();
  expect(guide.following).toBe(false);
  expect(g.player).toEqual(origin);
});

test("01-B · the walk to Song'en Hall can recenter after the avenue bends", () => {
  const id = stops.findIndex((stop) => stop.name === "颂恩楼");
  const arrivals = [];
  const dt = 1 / 60;
  for (const steady of [false, true]) {
    const g = new Game();
    g.player = { x: -739.32, z: -507.96, yaw: 1.972 }; // just beyond Danan Gate
    const guide = new WalkingGuide(g, id);
    settle(guide);
    expect(guide.canRecenter).toBe(false);
    expect(guide.recenterView()).toBe(false);
    guide.toggleFollow();
    expect(guide.canRecenter).toBe(false);
    const firstView = g.view;
    let checkedBend = false;
    let maxTurn = 0;
    for (let i = 0; i < 1800 && !g.visited.has(id); i++) {
      guide.update();
      const before = g.view;
      const input = guide.steer(0, 1, dt, steady);
      maxTurn = Math.max(maxTurn, Math.abs(angleDiff(g.view, before)));
      g.tick(dt, input?.x ?? 0, input?.y ?? 1, true, false);
      if (checkedBend || (guide.remaining ?? Infinity) >= 120) continue;
      checkedBend = true;
      expect(guide.following).toBe(true);
      expect(guide.canRecenter).toBe(steady);
      if (steady) {
        expect(g.view).toBe(firstView);
        const player = { ...g.player };
        const aim = guide.aim!;
        const remaining = guide.remaining;
        expect(guide.recenterView()).toBe(true);
        expect(g.view).toBeCloseTo(Math.atan2(aim.x - player.x, player.z - aim.z), 8);
        expect(g.player).toEqual(player);
        expect(guide.aim).toBe(aim);
        expect(guide.remaining).toBe(remaining);
        expect(guide.following).toBe(true);
        expect(guide.canRecenter).toBe(false);
      } else {
        expect(Math.abs(angleDiff(g.view, firstView))).toBeGreaterThan(1);
      }
    }
    expect(checkedBend).toBe(true);
    expect(g.visited.has(id)).toBe(true);
    expect(maxTurn).toBeLessThanOrEqual(2.8 * dt + 1e-8);
    if (steady) expect(maxTurn).toBe(0);
    arrivals.push(g.player);
  }
  expect(distance(arrivals[0]!, arrivals[1]!)).toBeLessThan(0.001);
});

test("blocked starts have a direct bearing until the player returns to a path", () => {
  const g = new Game();
  g.obstacles = [{ ...g.player, w: 2, d: 2, height: 2 }];
  const guide = new WalkingGuide(g, 1);
  for (let i = 0; i < 500 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("direct");
  expect(guide.aim).toBeUndefined();
  g.obstacles = [];
  g.player.x += 14;
  guide.update();
  settle(guide);
  g.player.z += 60;
  guide.update();
  expect(guide.state).toBe("planning");
});

test("a tunnel start exits at a portal, never through a path over the tunnel", () => {
  const g = new Game();
  g.player = { x: 200, z: tunnelZ(200), yaw: 0 };
  expect(g.underground).toBe(true);
  for (const id of [0, 17]) {
    const route = walkingRoute(g, id);
    let value = route.next();
    while (!value.done) value = route.next();
    const first = value.value?.[0];
    expect(first?.x).toBe(id === 0 ? -201 : 808);
    expect(distance(first!, g.subject)).toBeGreaterThan(300);
  }
  expect(walkingRoute(g, stops.length).next().value).toBeUndefined();
});

// A coach can yield to the walker indefinitely while the walker is
// following a map segment straight at its windscreen. Keep the live
// collision solid; the static road graph cannot know where it will stop.
test("R02 · a face-to-face coach and walker can pass without walking through the bus", () => {
  const g = new Game();
  const start = { x: -269.9, z: 181.8 };
  const end = { x: -238, z: 203 };
  const yaw = Math.atan2(21.2, 31.9);
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const u = (x: number, z: number) => (x - start.x) * c + (z - start.z) * s;
  const v = (x: number, z: number) => (z - start.z) * c - (x - start.x) * s;
  expect(g.walkTo(start, 0)).toBe(true);
  let blocked = false;
  g.busAt = (x, z, r) => {
    const hit = u(x, z) > 12 - r && u(x, z) < 23 + r && Math.abs(v(x, z)) < 1.18 + r;
    if (hit) blocked = true;
    return hit;
  };
  const guide = new WalkingGuide(g, end);
  for (let i = 0; i < 3000 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  guide.toggleFollow();
  for (let i = 0; i < 1400 && distance(g.player, end) > 1.3; i++) {
    if (i % 5 === 0) guide.update();
    if (guide.state === "planning") continue;
    const dir = guide.steer(0, 1, 1 / 60, false);
    g.tick(1 / 60, dir?.x ?? 0, dir?.y ?? 1, true, false);
    if (g.busAt(g.player.x, g.player.z, 0.339, 0)) throw Error("Entered the coach");
  }
  expect(blocked).toBe(true);
  expect(distance(g.player, end)).toBeLessThan(1.31);
});

test("yield to passing traffic without rerouting through a closed shoulder", () => {
  const g = new Game();
  const start = { x: -269.9, z: 181.8 },
    end = { x: -238, z: 203 };
  expect(g.walkTo(start, 0)).toBe(true);
  const guide = new WalkingGuide(g, end);
  settle(guide);
  guide.toggleFollow();
  const aim = guide.aim;
  const remaining = guide.remaining;
  // A wall of traffic leaves no clear first leg in any direction.
  g.busAt = (x, z, r) => Math.hypot(x - start.x, z - start.z) + r > 1.4;
  for (let i = 0; i < 100; i++) {
    expect(guide.steer(0, 1, 1 / 60, false)).toEqual({ x: 0, y: 0 });
    if (i % 5 === 0) guide.update();
  }
  expect(guide.aim).toBe(aim);
  expect(guide.remaining).toBe(remaining);
  expect(guide.following).toBe(true);
  g.busAt = () => false;
  const dir = guide.steer(0, 0.5, 1 / 60, false)!;
  expect(Math.hypot(dir.x, dir.y)).toBeCloseTo(0.5, 8);
  guide.dispose();
});
