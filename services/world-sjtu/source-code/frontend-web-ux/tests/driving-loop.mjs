import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { settle } from "./site.mjs";
import { RoadNetwork } from "../network.js";

// Follow a fixed loop around the block instead of making a U-turn in
// front of the lawn. Steering uses only the pose visible to inspect mode.
// Project onto nearby segments so a crossing never skips half the loop.
const delta = (u) => Math.atan2(Math.sin(u), Math.cos(u));
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const bearing = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
function lane(route) {
  const arcs = [0],
    curves = [];
  for (let i = 1; i < route.length; i++) arcs[i] = arcs[i - 1] + dist(route[i - 1], route[i]);

  const end = route.length - 1;
  let seg = 0,
    progress = 0;
  for (let i = 1; i < end; i++) {
    const bend = Math.abs(delta(bearing(route[i - 1], route[i]) - bearing(route[i], route[i + 1])));
    if (bend > 0.46) curves.push([arcs[i], bend]);
  }
  const dest = arcs[end];
  function control(s) {
    const { x, y, yaw, speed } = s;
    const p = [x, y];
    let deviation = Infinity,
      near = seg;
    for (let k = Math.max(0, seg - 1); k <= Math.min(end - 1, seg + 3); k++) {
      const a = route[k],
        b = route[k + 1],
        l = arcs[k + 1] - arcs[k];
      const t = Math.max(
        0,
        Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / (l * l)),
      );
      const offset = dist(p, mix(a, b, t));
      if (offset < deviation) {
        deviation = offset;
        near = k;
        progress = arcs[k] + t * l;
      }
    }
    seg = Math.max(seg, near);
    let next = 10.5;
    const left = dest - progress;
    for (const [where, theta] of curves) {
      if (progress > where + 6 || where - progress > 20) continue;
      next = Math.min(next, theta > 1.8 ? 3.3 : theta > 0.75 ? 4.6 : 6.4);
    }
    if (left < 23) next = Math.min(next, Math.sqrt(Math.max(0, 12.5 * (left - 0.42))));
    if (left < 0.7) next = 0;
    const reach = Math.max(4.3, 3 + speed * 0.51);
    const sTarget = Math.min(dest, progress + reach);
    let idx = seg;
    while (idx < end - 1 && arcs[idx + 1] < sTarget) idx++;
    const q = mix(route[idx], route[idx + 1], (sTarget - arcs[idx]) / (arcs[idx + 1] - arcs[idx]));
    const gap = delta(bearing(p, q) - yaw);
    const drive = +(speed < next - 0.12),
      brake = speed > next + 0.45 || next === 0;
    let side = 0;
    if (Math.abs(gap) > 0.024 && left > 1.15) side = Math.sign(gap);
    return { side, drive, brake, done: left < 0.78 && speed === 0, progress, deviation, seg };
  }
  return { control, arcs };
}

export async function drive({ p, log, record, snap, ids }, { nodes, stops }, point) {
  const bytes = readFileSync(new URL("../../../models/paths.bin", import.meta.url));
  const roads = new RoadNetwork(JSON.parse(gunzipSync(bytes)), 4);
  const route = [point(ids[0]), ...nodes.map((k) => roads.nodes[k])];
  assert.deepEqual(
    stops.map((s) => s[0]),
    [...ids.slice(1), ...ids.slice().reverse()],
  );
  for (const [id, idx] of stops) assert.equal(nodes[idx - 1], roads.snap(point(id)));
  for (let i = 1; i < nodes.length; i++) {
    assert(
      roads.edges[nodes[i - 1]].some(([id]) => id === nodes[i]),
      "One-way road at " + i,
    );
  }
  const ctl = lane(route);
  const errors = [],
    held = new Set(),
    photos = [];
  async function key(k, enabled) {
    if (enabled && !held.has(k)) {
      await p.keyboard.down(k);
      held.add(k);
    }
    if (!enabled && held.has(k)) {
      await p.keyboard.up(k);
      held.delete(k);
    }
  }
  const sample = async () =>
    p.evaluate(() => {
      const { x, y, yaw, pace, feet, blocked, mode, speed } = window.sjtuStats();
      return {
        x,
        y,
        yaw,
        pace,
        feet,
        blocked,
        mode,
        speed,
        actor: document.body.dataset.actor,
        t: performance.now(),
      };
    });

  try {
    await p.keyboard.press("e");
    await p.waitForSelector('body[data-actor="coupe"]');
    await p.waitForTimeout(280);
    await snap("east-gate");
    let last = await sample();
    assert(dist([last.x, last.y], route[0]) < 4);
    log("Departing East Gate", last);
    let j = 0,
      max = 0,
      vmax = 0,
      maxInterval = 0,
      maxStep = 0,
      minimum = 1000,
      n = 0;
    const t = Date.now();
    while (Date.now() - t < 450000) {
      const s = await sample(),
        c = ctl.control(s);
      max = Math.max(max, c.deviation);
      vmax = Math.max(vmax, s.speed);
      maxInterval = Math.max(maxInterval, s.t - last.t);
      maxStep = Math.max(maxStep, s.pace - last.pace);
      minimum = Math.min(minimum, s.feet);
      assert.equal(s.mode, "car");
      assert(!s.blocked, "Car blocked near " + c.seg);
      assert(c.deviation < 3.65, "Outside lane near " + c.seg + " Δ" + c.deviation);
      assert(s.feet >= 0 && s.feet < 4);
      assert(
        s.pace >= last.pace && s.pace - last.pace < 5,
        `At segment ${c.seg}, travelled ${s.pace - last.pace} m between samples ${s.t - last.t} ms apart`,
      );
      assert(dist([s.x, s.y], [last.x, last.y]) <= s.pace - last.pace + 0.04);
      if (n++ % 4 === 0) record({ ...s, dev: c.deviation, progress: c.progress, seg: c.seg });
      if (j < stops.length && c.progress >= ctl.arcs[stops[j][1]] - 1.1) {
        const [place, idx] = stops[j],
          d = dist([s.x, s.y], route[idx]);
        log(
          "Road by",
          place,
          "node",
          idx,
          "actual Δ",
          d.toFixed(3),
          "m",
          "distance",
          s.pace.toFixed(1),
        );
        assert(d < 3.5);
        photos.push(snap("stop-" + j + "-" + place).catch((e) => errors.push(String(e))));
        j++;
      }
      if (c.done) break;
      await key("a", c.side < 0);
      await key("d", c.side > 0);
      await key("w", !!c.drive);
      await key("Space", c.brake);
      last = s;
      await p.waitForTimeout(37);
    }
    for (const k of [...held]) await key(k, false);
    await Promise.all(photos);
    await settle(p);
    const end = await sample();
    assert(end.pace > 3000 && end.pace < 3190);
    assert.equal(j, stops.length);
    assert.equal(end.speed, 0);
    assert(dist([end.x, end.y], route.at(-1)) < 0.9);
    await snap("parked");

    assert.deepEqual(errors, []);
    log(
      "vehicle loop",
      JSON.stringify({
        pace: end.pace,
        deviation: max,
        visits: j,
        nearGround: minimum,
        vmax,
        maxInterval,
        maxStep,
        samples: n,
      }),
    );
  } finally {
    for (const k of [...held]) await key(k, false);
    await Promise.all(photos);
  }
}
