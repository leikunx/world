// Exercise the same guide that the visitor can pause and resume. Independently
// resample every frozen leg at <= 8 cm as a guard against a skipped corner.
import { aroundPlanting, lowLobby } from "./courtyard-controls.mjs";
import {
  alignedLibraryEntry,
  libraryEntryRevision,
  originalPlan,
  revisedGround,
} from "../../src/edition";
import { southEntry } from "./library-controls.mjs";
import section from "../../../../test/实景增补/S32-通行断面.json";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { canStand, footstep, initial, surface } from "../../src/navigation.ts";
import { guided } from "../../src/guided.ts";
import { trailTrip } from "../../src/trails.ts";

export const frozenRoutes = JSON.parse(
  readFileSync(join(import.meta.dir, "../../../../test/dataset/路线.json"), "utf8"),
);
// Independent visitor-guide regression. Keep the original surveys and
// the older court itinerary intact. This version follows the MD-REAL-2
// R01 controls, including the detour around the cabinet on the landing.
export function clockPassage(r) {
  if (r.编号 !== "R01") return r;
  const route = [
    [79, -34],
    [75.3, -34],
    [74.75, -31.65],
    [70.8, -31.65],
    [67.8, -31.65],
    [65.86, -34],
  ];
  const levels = [0.095, 1.255, 1.255, 1.255, 0.095, 0.095].map((h) => [h, 0]);
  return {
    ...r,
    坐标版本: "MD-XZ-1 · 主拱展廊",
    里程米: 186.034,
    路点: [...r.路点.slice(0, 6), ...route, ...r.路点.slice(6)],
    标高与楼层偏移米: [
      ...r.标高与楼层偏移米.slice(0, 6),
      ...levels,
      ...r.标高与楼层偏移米.slice(6),
    ],
    路段: r.路段.map((part) => ({
      ...part,
      路点下标闭区间: part.路点下标闭区间.map((i) => (i >= 6 ? i + 6 : i)),
    })),
  };
}
// Controls for the current game guide. The original R05 remains the same-path
// walking comparison and the expected guide in the old editions.
function terraceRamp(route) {
  if (route.编号 !== "R05") return route;
  return {
    ...route,
    坐标版本: "MD-XZ-1 · 成德楼临湖阶坡",
    里程米: 72.426,
    路点: [
      ...route.路点.slice(0, 5),
      [111.8, -115.1],
      [111.8, -119.45],
      [108.85, -119.45],
      [108.85, -124.48],
      [108.85, -127.45],
      route.终点,
    ],
    标高与楼层偏移米: [
      ...route.标高与楼层偏移米.slice(0, 5),
      [0.095, 0],
      [0.1632, 0],
      [0.345, 0],
      [0.525, 0],
      [0.265, 0],
      route.标高与楼层偏移米.at(-1),
    ],
  };
}
const groundRoutes = revisedGround
  ? frozenRoutes.map(aroundPlanting).map(clockPassage).map(terraceRamp)
  : frozenRoutes;
export const routes =
  libraryEntryRevision === alignedLibraryEntry ? groundRoutes.map(southEntry) : groundRoutes;
const distance = (s, p) => Math.hypot(s.x - p[0], s.z - p[1]);
const y = (s) => surface(s.x, s.z) + s.rise;
export function itinerary(route, reverse) {
  const path = [...route.路点],
    levels = [...route.标高与楼层偏移米];
  // Never transfer the clock arch step count to the current hall.
  // Preserve the original plan and ground 8 heights for comparison.
  if (!originalPlan && route.编号 === section.路线) {
    for (const [x, z, level] of revisedGround ? lowLobby : section.实景版路点) {
      const i = path.findIndex(([a, b]) => x === a && z === b);
      if (i < 0 || levels[i][0] !== 0.35) throw Error("Original gallery changed");
      levels[i] = [level, levels[i][1]];
    }
  }
  if (reverse) {
    path.reverse();
    levels.reverse();
  }
  return { path, levels };
}
export function simulate(route, reverse, dt = 1 / 60) {
  const id = route.编号 + (reverse ? "-返" : "-往");
  const { path, levels } = itinerary(route, reverse);
  const { start, dest } = trailTrip(route.编号, reverse);
  const st = initial(start);
  let lastY = y(st),
    jump = 0,
    step = 0,
    total = 0,
    count = 0,
    previous = { ...st };
  function validate(where) {
    if (!canStand(st.x, st.z, st.rise) || st.flying)
      throw Error(id + " cannot stand " + where + " " + JSON.stringify(st));
    const delta = Math.abs(y(st) - lastY);
    if (delta > 0.25 + 1e-8) throw Error(id + " height jump " + delta + " at " + where);
    const m = distance(st, [previous.x, previous.z]);
    if (m > 0.08 + 1e-8) throw Error(id + " skipped step " + m);
    jump = Math.max(jump, delta);
    lastY = y(st);
    count++;
    step = Math.max(step, m);
    total += m;
    previous = { ...st };
  }
  const checkpoints = [];
  for (const [i, p] of path.entries()) {
    const n = Math.ceil(distance(st, p) / 0.075),
      a = st.x,
      b = st.z;
    if (!i && n) throw Error(id + " start");
    for (let k = 1; k <= n; k++) {
      if (!footstep(st, a + ((p[0] - a) * k) / n, b + ((p[1] - b) * k) / n))
        throw Error(id + " blocked on leg " + i + " " + JSON.stringify(st));
      validate(i);
    }
    const diff = Math.max(Math.abs(y(st) - levels[i][0]), Math.abs(st.rise - levels[i][1]));
    if (diff > 0.04 || distance(st, p) > 0.3) throw Error(id + " missed " + i + " height " + diff);
    checkpoints.push([st.x, st.z, y(st), st.rise, diff]);
  }
  // Replay in the real time integrator. Observe, never set, the player state.
  const walker = initial(start),
    events = [];
  let done = false,
    time = 0,
    next = 0,
    drift = 0;
  const auto = guided(
    walker,
    dest,
    (t) => events.push(t),
    () => (done = true),
  );
  if (!auto) throw Error(id + " no route");
  for (; time <= route.超时秒; time += dt) {
    if (next < path.length && distance(walker, path[next]) < 1e-5) {
      drift = Math.max(
        drift,
        Math.abs(y(walker) - levels[next][0]),
        Math.abs(walker.rise - levels[next][1]),
      );
      next++;
    }
    if (!auto.frame(dt)) break;
  }
  if (!done || next !== path.length || drift > 0.04 || time > route.超时秒)
    throw Error(
      id + " failed " + JSON.stringify({ next, count: path.length, drift, time, walker, events }),
    );
  return { id, total, count, step, jump, checkpoints, drift, time, events };
}
if (import.meta.main) {
  const results = [];
  let failures = 0;
  for (const route of routes)
    for (const reverse of [false, true]) {
      try {
        results.push(simulate(route, reverse));
      } catch (e) {
        failures++;
        console.error(String(e));
      }
    }
  if (failures) process.exit(1);
  console.log(JSON.stringify(results, null, 2));
}
