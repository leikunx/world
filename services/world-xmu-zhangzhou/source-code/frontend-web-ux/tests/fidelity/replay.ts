// Replays the public Journey and Navigation code, never teleporting between legs.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { parseArgs } from "node:util";
import type { Navigation } from "../../src/navigation";
import type { Point } from "../../src/survey";
import type { Journey } from "../../src/journey";
import { dataset, type Scenario, type Track, type XZ, service } from "./dataset";

const point = ([x, z]: XZ) => ({ x, z });
const round = (a: number) => Math.round(a * 1000) / 1000;
const offset = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
function deviation(p: Point, a: Point, b: Point) {
  const x = b.x - a.x,
    z = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1)));
  return Math.hypot(p.x - a.x - x * t, p.z - a.z - z * t);
}
export async function engine(base: string) {
  const path = join(base, "source-code/frontend-web-ux/src");
  const { Journey, neutral, stepTime }: typeof import("../../src/journey") = await import(
    join(path, "journey.ts")
  );
  const { planRoute, crossing }: typeof import("../../src/routes") = await import(
    join(path, "routes.ts")
  );
  const { Navigation }: typeof import("../../src/navigation") = await import(
    join(path, "navigation.ts")
  );
  const { plantings }: typeof import("../../src/plantings") = await import(
    join(path, "plantings.ts")
  );
  const { crossingLevel }: typeof import("../../src/crossings") = await import(
    join(path, "crossings.ts")
  );
  const { Land, decode }: typeof import("../../src/land") = await import(join(path, "land.ts"));
  const land = new Land(decode(await Bun.file(join(path, "assets/land.bin")).arrayBuffer()));
  const all = new Map<number, Navigation>();
  function navFor(seed: number) {
    if (!all.has(seed)) all.set(seed, new Navigation(land, plantings(land, seed)));
    return all.get(seed)!;
  }
  // Navigation suggests turns. Only player ticks actually move the character.
  function legs(j: Journey, target: Point, radius: number) {
    const start = { x: j.eye.x, z: j.eye.z, y: j.feet };
    if (crossing(j.nav, start, target) !== null) return [target];
    if (j.nav.support(target.x, target.z, land.elevation(target.x, target.z)) === null) return [];
    for (const step of [Math.min(2.5, radius * 0.85), 0.75]) {
      const g = planRoute(j.nav, start, target, false, step);
      for (let k = 0; k < 100; k++) {
        const next = g.next();
        if (!next.done) continue;
        if (next.value && next.value.every((p) => deviation(p, start, target) <= radius))
          return next.value.slice(1);
        break;
      }
    }
    return [];
  }
  function run(t: Track | Scenario, seed: number) {
    const nav = navFor(seed);
    const j = new Journey(nav);
    const ps = t.轨迹.map(point);
    const stop = "方式" in t && t.方式 === "止步";
    const first = ps[0]!;
    let start = first,
      goal = first;
    const entry = (p: Point) => [round(p.x), round(j.feet), round(p.z)];
    let ticks = 0,
      segment = 0,
      reverse = false,
      last = 0,
      farthest = 0,
      walked = 0,
      rise = 0,
      peak = -Infinity,
      floor = Infinity;
    let reason = "";
    const samples: number[][] = [];
    const surface = new Map<number, number>();
    let spanTicks = 0,
      contacts = 0;
    const track = () => {
      const p = entry(j.eye);
      if (!samples.length || samples.at(-1)![0] !== ticks)
        samples.push([ticks, ...p, round(j.eye.yaw), segment, reverse ? 1 : 0]);
    };
    const fail = (s: string) => {
      if (!reason) reason = s;
      return false;
    };
    function tick(forward = 0) {
      const old = { x: j.eye.x, z: j.eye.z, y: j.feet };
      j.tick({ ...neutral(), forward });
      ticks++;
      const e = j.eye;
      const delta = offset(e, old);
      if (
        !Number.isFinite(delta) ||
        !Number.isFinite(j.feet) ||
        j.mode !== "walk" ||
        delta > 4.41 * stepTime
      )
        return fail("非步行或位置突变");
      if (land.water(e.x, e.z)) return fail("进入水面");
      const supported = nav.support(e.x, e.z, j.feet);
      if (supported === null || Math.abs(supported - j.feet) > 0.002) return fail("支撑不连续");
      if (j.feet - old.y > 0.41 || old.y - j.feet > 0.71) return fail("高差超出步行上限");
      peak = Math.max(peak, j.feet);
      floor = Math.min(floor, j.feet);
      walked += delta;
      rise += Math.max(0, j.feet - old.y);
      const error = deviation(e, start, goal);
      farthest = Math.max(farthest, error);
      if (error > t.走廊半宽米) return fail("离开限定通道");
      if (ticks - last > t.限时秒 / stepTime) return fail("单程超时");
      if (ticks % 15 === 0) track();
      if (delta > 0.002) {
        const code = land.at(e.x, e.z);
        surface.set(code, (surface.get(code) ?? 0) + 1);
        if (crossingLevel(e.x, e.z) !== undefined) spanTicks++;
      }
      return true;
    }
    function settle() {
      for (let k = 0; k < 50 && j.speed > 0; k++) if (!tick()) return false;
      track();
      return j.speed === 0 || fail("未停稳");
    }
    function move(p: Point) {
      let stall = 0;
      while (offset(p, j.eye) > 0.13) {
        const d = offset(p, j.eye);
        j.look(Math.atan2(p.x - j.eye.x, j.eye.z - p.z) - j.eye.yaw, 0);
        if (!tick(Math.min(1, d * 1.7))) return false;
        if (d - offset(p, j.eye) < 0.002) stall++;
        else stall = 0;
        if (stall > 32) return fail("移动受阻");
      }
      return true;
    }
    function travel(a: Point, b: Point) {
      start = a;
      goal = b;
      const path = legs(j, b, t.走廊半宽米);
      if (!path.length) return fail("通道阻断或终点无支撑");
      for (const p of path) if (!move(p)) return false;
      if (!settle()) return false;
      return offset(j.eye, b) <= t.到点容差米 || fail("停止后未到达检查点");
    }
    function contact() {
      const edge = ps[1]!,
        forbidden = ps[2]!;
      start = first;
      goal = forbidden;
      if (nav.support(forbidden.x, forbidden.z, land.elevation(forbidden.x, forbidden.z)) !== null)
        return fail("禁止面内部可以落脚");
      const signed = (v: Point) =>
        (v.x - edge.x) * (forbidden.x - edge.x) + (v.z - edge.z) * (forbidden.z - edge.z);
      let stopped = 0;
      j.look(Math.atan2(forbidden.x - first.x, first.z - forbidden.z) - j.eye.yaw, 0);
      while (stopped < 24) {
        const before = { x: j.eye.x, z: j.eye.z };
        if (!tick(1)) return false;
        if (signed(j.eye) > 0.05 * offset(edge, forbidden)) return fail("穿越禁行面");
        if (offset(before, j.eye) < 0.0005) stopped++;
        else stopped = 0;
      }
      if (!settle()) return false;
      if (offset(j.eye, edge) > t.走廊半宽米 || walked < 0.5) return fail("预期边界前提前受阻");
      contacts++;
      last = ticks;
      reverse = true;
      return travel({ x: j.eye.x, z: j.eye.z }, first);
    }
    function attempt() {
      const foot = nav.nearest(first, 0);
      if (!foot || !j.moveTo(first) || offset(first, j.eye) > 0.001)
        return fail("原定起点无法落脚");
      track();
      if (stop) return contact();
      for (let s = 1; s < ps.length; s++) {
        segment = s;
        if (!travel(ps[s - 1]!, ps[s]!)) return false;
      }
      last = ticks;
      reverse = true;
      for (let s = ps.length - 1; s > 0; s--) {
        segment = s;
        if (!travel(ps[s]!, ps[s - 1]!)) return false;
      }
      return true;
    }
    const ok = attempt();
    track();
    const traversed = Array.from(surface.values()).reduce((a, b) => a + b, 0);
    const part = (...codes: number[]) =>
      codes.reduce((a, k) => a + (surface.get(k) ?? 0), 0) / Math.max(1, traversed);
    let manual = false;
    if (ok && "必经表面" in t && t.必经表面) {
      switch (t.必经表面) {
        case "桥面":
          if (spanTicks < traversed * 0.75) fail("未沿桥面通过");
          break;
        case "上阶":
          if (peak - floor < 2.8 || rise < 2.8) fail("未经过台阶高差");
          break;
        case "平台":
          if (floor < 2.8) fail("未在高台上通行");
          break;
        case "跑道":
          if (part(5) < 0.75) fail("未持续经过跑道");
          break;
        case "球场":
          if (part(6, 8, 9) < 0.65) fail("未经过运动面");
          break;
        case "道路":
        case "硬地":
        case "林径":
          if (part(2, 3, 7, 13) < 0.67) fail("通行面与道路不符");
          break;
        default:
          manual = true; // Surface codes alone cannot establish a pavilion, tunnel or court type.
      }
    }
    return {
      seed,
      ok: !reason,
      reason,
      manual,
      segment,
      reverse,
      contacts,
      seconds: round(ticks * stepTime),
      turnaround: round(last * stepTime),
      distance: round(walked),
      maxDeviation: round(farthest),
      range: [round(floor), round(peak)],
      surface: Object.fromEntries(surface),
      samples,
    };
  }
  return run;
}
async function main() {
  const { values } = parseArgs({
    options: { service: { type: "string" }, out: { type: "string" }, only: { type: "string" } },
  });
  const base = resolve(values.service || service);
  const out = values.out ? resolve(values.out) : mkdtempSync(join(tmpdir(), "zz-replay-"));
  assert(!out.startsWith(resolve(service, "test/dataset")));
  const data = dataset();
  const run = await engine(base);
  const tests = [...data.cases, ...data.routes.map((t) => [t.编号, t] as const)];
  const select = values.only?.split(",");
  const summary = [];
  console.log("Output", out, data.roster);
  mkdirSync(out, { recursive: true });
  for (const [id, t] of tests) {
    if (select && !select.includes(id) && !select.includes(id.split("/")[0]!)) continue;
    const both = [517, 941].map((seed) => run(t, seed));
    const file = id.replace("/", "-") + ".json";
    writeFileSync(
      join(out, file),
      JSON.stringify({
        id,
        roster: data.roster,
        trace: ["tick", "x", "feet", "z", "yaw", "leg", "return"],
        both,
      }),
    );
    summary.push({
      id,
      file,
      passed: both.every((r) => r.ok),
      manual: both.some((r) => r.manual),
      runs: both.map(({ samples, ...r }) => ({ ...r, last: samples.at(-1) })),
    });
    if (id.startsWith("R"))
      console.log(
        id,
        both.map((r) => r.reason || "ok"),
      );
  }
  assert(summary.length > 0);
  writeFileSync(
    join(out, "replay.json"),
    JSON.stringify({ roster: data.roster, summary }, null, 2),
  );
  console.log(
    "Trajectories",
    summary.length,
    "kinematic pass",
    summary.filter((t) => t.passed).length,
  );
}
if (import.meta.main) await main();
