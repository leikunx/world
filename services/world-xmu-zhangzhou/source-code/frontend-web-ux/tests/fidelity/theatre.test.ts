import { expect, test } from "bun:test";
import { Land, decode, bank, height, width, resolution } from "../../src/land";
import { groundGeometry } from "../../src/ground-geometry";
import { local, toLocal, wings } from "../../src/survey";
import { audience, audienceFrame, stageLevel } from "../../src/theatre";
import { Navigation } from "../../src/navigation";
import { Journey, neutral } from "../../src/journey";
import { plantings } from "../../src/plantings";
import { expandLandmark } from "../../src/landmark-format";
import detail from "../../../../data/survey/stage-landings.json";

const data = await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer();
const land = new Land(decode(data));
const stage = wings.find((w) => w.id === "music")!;
const frame = audienceFrame(stage);
const seeds = [517, 941, 1321, 9299911];

test("the grass inset joins all four edges, preserving orientation, area and the ground used by the feet", () => {
  const g = groundGeometry(land),
    map = groundGeometry(land, true);
  const positions = g.getAttribute("position"),
    paper = map.getAttribute("position");
  const index = g.getIndex()!;
  expect(index.count).toBe(map.getIndex()!.count);
  const n = positions.count,
    edges = new Set<number>();
  const inside = (v: number) =>
    Math.abs(positions.getX(v) - bank.x - (bank.step * bank.columns) / 2) <=
      (bank.step * bank.columns) / 2 &&
    Math.abs(positions.getZ(v) - bank.z - (bank.step * bank.rows) / 2) <=
      (bank.step * bank.rows) / 2;
  let area = 0,
    error = 0,
    samples = 0;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    const x = positions.getX(a),
      z = positions.getZ(a);
    const signed =
      (positions.getZ(b) - z) * (positions.getX(c) - x) -
      (positions.getX(b) - x) * (positions.getZ(c) - z);
    if (!(signed > 0)) throw Error("Reversed or degenerate face " + i / 3);
    area += signed;
    if (!inside(a) && !inside(b) && !inside(c)) continue;
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, a],
    ] as const) {
      if (!(inside(p) || inside(q))) continue;
      if (!edges.delete(q * n + p)) edges.add(p * n + q);
      const span = Math.hypot(
        positions.getX(p) - positions.getX(q),
        positions.getZ(p) - positions.getZ(q),
      );
      if (span > Math.sqrt(72) + 0.0001) throw Error("Face spans the terrace " + i / 3);
      error = Math.max(error, Math.abs(positions.getY(p) - paper.getY(p) - 0.08));
    }
    const cx = (x + positions.getX(b) + positions.getX(c)) / 3;
    const cz = (z + positions.getZ(b) + positions.getZ(c)) / 3;
    if (stageLevel(cx, cz, stage) !== undefined) continue;
    const y = (positions.getY(a) + positions.getY(b) + positions.getY(c)) / 3;
    error = Math.max(error, Math.abs(land.ground(cx, cz) - y));
    if (land.water(cx, cz)) expect(y).toBe(0);
    samples++;
  }
  expect(samples).toBeGreaterThan(4000);
  expect(error).toBeLessThan(0.00001);
  expect(edges.size).toBe(0);
  expect(area).toBe(2 * height * width * resolution * resolution);
  map.dispose();
  g.dispose();
});

test("tread and seating foundations all meet soil without breaking the surface", () => {
  const nav = new Navigation(land, plantings(land, 517));
  const { start, count, pitch, rise, rows, divisions } = audience;
  let samples = 0;
  function verify(x: number, z: number, y: number, depth: number, minimum: number) {
    const at = local(frame, x, z);
    const soil = land.ground(at.x, at.z);
    expect(y - soil).toBeGreaterThan(minimum);
    expect(y - soil).toBeLessThanOrEqual(depth + 0.00001);
    expect(nav.support(at.x, at.z, y)).toBeCloseTo(y, 6);
    samples++;
  }
  for (let i = 0; i < count; i++)
    for (const x of [-1.42, -1, -0.5, 0, 0.5, 1, 1.42])
      for (const phase of [0.01, 0.5, 0.99]) {
        const top = (i + 1) * rise;
        verify(x, -(start + (i + phase) * pitch), top + 0.008, Math.min(0.54, top) + 0.008, 0.013);
      }
  for (const row of rows) {
    const [r, a, d, w, cap] = row as [number, number, number, number, number];
    for (const sign of [1, -1])
      for (let k = 0; k < divisions; k++) {
        const t = sign * (a + (k + 0.5) * d),
          c = Math.cos(t),
          s = Math.sin(t);
        for (const x of [-w * 0.485, 0, w * 0.485])
          for (const z of [-0.269, 0, 0.269])
            verify((r + z) * s + x * c, -(r + z) * c + x * s, cap, 0.48, 0.007);
      }
  }
  expect(samples).toBe(3276);
});

test("all 48 garden steps can be climbed and descended without drift under four planting seeds", () => {
  const { start, count, pitch, rise } = audience;
  for (const seed of seeds) {
    const nav = new Navigation(land, plantings(land, seed));
    const j = new Journey(nav);
    expect(j.moveTo(local(frame, 0, -18), -frame.yaw)).toBe(true);
    for (const forward of [1, -1]) {
      const treads = new Set<number>();
      for (let k = 0; k < 720; k++) {
        const before = j.feet;
        j.tick({ ...neutral(), forward });
        const q = toLocal(frame, j.eye);
        expect(Math.abs(before - j.feet)).toBeLessThan(0.161);
        expect(Math.abs(q.x)).toBeLessThan(0.005);
        if (-q.z >= start && -q.z < start + count * pitch) treads.add(j.feet);
        if (forward === 1 ? -q.z > 56 : -q.z < 18) break;
      }
      const order = Array.from({ length: 48 }, (_, i) => (i + 1) * rise + 0.008);
      expect([...treads]).toEqual(forward === 1 ? order : order.reverse());
      expect(-toLocal(frame, j.eye).z).toBeCloseTo(forward === 1 ? 56 : 18, 1);
    }
  }
});

test("both stage landings are walkable in both directions, the rails stop a side step and the saved deck is stable", () => {
  for (const seed of seeds) {
    const nav = new Navigation(land, plantings(land, seed));
    for (const direction of [-1, 1]) {
      const j = new Journey(nav);
      expect(
        j.moveTo(local(stage, -27 * direction, detail.z), -stage.yaw + (direction * Math.PI) / 2),
      ).toBe(true);
      const levels = new Set<number>();
      let last = -27;
      for (let i = 0; i < 850; i++) {
        const y = j.feet;
        j.tick({ ...neutral(), forward: 1 });
        const q = toLocal(stage, j.eye);
        expect(Math.abs(q.z - detail.z)).toBeLessThan(0.001);
        expect(Math.abs(y - j.feet)).toBeLessThan(0.29);
        expect(land.water(j.eye.x, j.eye.z)).toBe(false);
        expect(direction * q.x).toBeGreaterThan(last);
        last = direction * q.x;
        if (Math.abs(q.x) < 0.13 || Math.abs(Math.abs(q.x) - 14.41) < 0.075) {
          const resume = new Journey(nav);
          expect(resume.restore(j.serialize())).toBe(true);
          expect(resume.feet).toBe(j.feet);
          levels.add(j.feet);
        }
        if (last > 27) break;
      }
      expect(last).toBeGreaterThan(27);
      expect(levels).toEqual(new Set([1.565, 1.845]));
      for (const side of [1, -1]) {
        const at = local(stage, 19 * direction, detail.z + side * (detail.width / 2 - 0.055));
        expect(nav.support(at.x, at.z, land.elevation(at.x, at.z))).toBeNull();
      }
    }
  }
});

test("the walking line is supported by the packed timber deck with clearance below the arch", async () => {
  const m = await expandLandmark(
    await Bun.file(new URL("../../src/assets/landmark-music.bin", import.meta.url)).arrayBuffer(),
  );
  const points = Array.from({ length: m.positions.length / 4 }, (_, i) => {
    const at = toLocal(stage, {
      x: m.x + m.step * m.positions[i * 4]!,
      z: m.z + m.step * m.positions[i * 4 + 2]!,
    });
    return { ...at, y: m.y + m.step * m.positions[4 * i + 1]! };
  });
  // Probe the actual retained close mesh. Peripheral ribs and the white
  // nosing lie above the 1.565 m apron, below the new joint landings.
  for (const z of [detail.z - 0.48, detail.z, detail.z + 0.48]) {
    const top = new Map<number, number>();
    for (let i = 0; i < m.index.length; i += 3) {
      const a = points[m.index[i]!]!,
        b = points[m.index[i + 1]!]!,
        c = points[m.index[i + 2]!]!;
      if (z < Math.min(a.z, b.z, c.z) || z > Math.max(a.z, b.z, c.z)) continue;
      const dx = b.x - a.x,
        dz = b.z - a.z,
        ex = c.x - a.x,
        ez = c.z - a.z;
      const d = dx * ez - dz * ex;
      if (Math.abs(d) < 1e-9) continue;
      for (
        let t = Math.ceil(10 * Math.min(a.x, b.x, c.x));
        t <= 10 * Math.max(a.x, b.x, c.x);
        t++
      ) {
        const x = t / 10;
        const r = ((x - a.x) * ez - (z - a.z) * ex) / d,
          s = ((z - a.z) * dx - (x - a.x) * dz) / d;
        if (r < 0 || s < 0 || r + s > 1) continue;
        const y = a.y + (b.y - a.y) * r + (c.y - a.y) * s;
        const at = local(stage, x, z);
        const feet = land.elevation(at.x, at.z);
        if (y > feet + 0.005 && y < feet + 1.92)
          throw Error("Clipping the stage at " + [x, y, z, feet]);
        if (y <= feet + 0.005) top.set(t, Math.max(y, top.get(t) ?? -Infinity));
      }
    }
    for (let i = -137; i <= 137; i++) {
      expect(top.get(i)).toBeDefined();
      expect(Math.abs(top.get(i)! - detail.deck)).toBeLessThan(0.03);
    }
  }
});

test("all 64 treads above the landing have continuous support, even under both edges", () => {
  const nav = new Navigation(land, plantings(land, 517));
  const { half, pitch, rise, count, continuation, upper } = audience;
  let samples = 0;
  for (let k = 0; k < continuation; k++)
    for (const x of [-half, -1, 0, 1, half])
      for (const fraction of [0.004, 0.5, 0.996]) {
        const z = -upper - pitch * (k + fraction);
        const edge = local(frame, x, z),
          walk = local(frame, x * 0.99, z);
        const y = (count + k + 1) * rise + 0.008;
        const depth = y - land.ground(edge.x, edge.z);
        expect(depth).toBeGreaterThan(0.012);
        expect(depth).toBeLessThan(0.54);
        expect(land.elevation(walk.x, walk.z)).toBe(y);
        expect(nav.support(walk.x, walk.z, y)).toBe(y);
        samples++;
      }
  expect(samples).toBe(960);
});

test("walk the entire stair across the landing, then walk back down from the wooded crest", () => {
  const { start, count, pitch, rise, upper, continuation } = audience;
  const end = upper + continuation * pitch;
  for (const seed of seeds) {
    const nav = new Navigation(land, plantings(land, seed));
    const j = new Journey(nav);
    expect(j.moveTo(local(frame, 0, -18), -frame.yaw)).toBe(true);
    for (const forward of [1, -1]) {
      const treads = new Set<number>();
      let landing = 0,
        max = 0;
      for (let i = 0; i < 1500; i++) {
        const before = j.feet;
        j.tick({ ...neutral(), forward });
        const { x, z } = toLocal(frame, j.eye);
        max = Math.max(max, Math.abs(before - j.feet));
        expect(Math.abs(x)).toBeLessThan(0.005);
        if ((-z >= start && -z < start + count * pitch) || (-z >= upper && -z < end))
          treads.add(j.feet);
        if (-z >= start + count * pitch && -z < upper) landing++;
        if (forward === 1 ? -z > 110 : -z < 18) break;
      }
      const heights = Array.from({ length: 112 }, (_, i) => (i + 1) * rise + 0.008);
      expect([...treads]).toEqual(forward === 1 ? heights : heights.reverse());
      expect(landing).toBeGreaterThan(45);
      expect(max).toBeLessThan(0.325);
      expect(Math.abs(-toLocal(frame, j.eye).z - (forward === 1 ? 110 : 18))).toBeLessThan(0.08);
    }
  }
});

test("the last published dry slope can be restored just beyond the new stair footprint", async () => {
  const nav = new Navigation(land, plantings(land, 517));
  const j = new Journey(nav);
  const old = {
    ...JSON.parse(j.serialize()),
    groundRevision: 2,
    x: -264,
    y: 31.185000896453857,
    z: -658.5,
    stamps: ["gate"],
    best: 64.2,
  };
  expect(j.restore(JSON.stringify(old))).toBe(false);
  expect(await j.restorePosition(JSON.stringify(old))).toBe(true);
  expect([j.eye.x, j.feet, j.eye.z]).toEqual([old.x, land.elevation(old.x, old.z), old.z]);
  const reload = new Journey(nav);
  expect(reload.restore(j.serialize())).toBe(true);
  expect(reload.stamps.has("gate")).toBe(true);
  expect(reload.best).toBe(64.2);
  expect(reload.feet).toBe(j.feet);
  expect(await reload.restorePosition(JSON.stringify({ ...old, y: old.y + 1 }))).toBe(false);
});
