import { expect, test } from "bun:test";
import { Land, decode } from "../../src/land";
import { local, toLocal, distance, type Pose } from "../../src/survey";
import { hall, science, passage } from "../../src/court-profile";
import { engineering, trade, publicRoom, courtLevel } from "../../src/teaching-courts";
import { Navigation } from "../../src/navigation";
import { Journey, neutral } from "../../src/journey";
import { plantings } from "../../src/plantings";
import { expandLandmark } from "../../src/landmark-format";

const data = await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer();
const land = new Land(decode(data));
const walks = [517, 941, 1321, 9299911].map((seed) => {
  const trees = plantings(land, seed);
  return { trees, nav: new Navigation(land, trees) };
});

test("three faces of the hall and the engineering stairs allow a full ascent, stop at the wall and descend in reverse", () => {
  for (const { trees, nav } of walks) {
    for (const t of trees) {
      if (courtLevel(t.x, t.z) !== undefined)
        throw Error("Plant on court stair " + t.x + "," + t.z);
    }
    for (const [frame, x, z, angle, count, rise, length] of [
      [hall, 2, 17, 0, 14, 0.148, 9.16],
      [hall, -17, 1, Math.PI / 2, 14, 0.148, 9.16],
      [hall, 17, 1, -Math.PI / 2, 14, 0.148, 9.16],
      [engineering, 6.95, 14.4, 0, 10, 0.138, 12.84],
    ] as const) {
      const j = new Journey(nav),
        start = local(frame, x, z);
      expect(j.moveTo(start, -frame.yaw + angle)).toBe(true);
      expect(distance(j.eye, start)).toBeLessThan(0.001);
      const levels = new Set<number>();
      for (let i = 0; i < 240; i++) {
        const y = j.feet;
        j.tick({ ...neutral(), forward: 1 });
        expect(Math.abs(j.feet - y)).toBeLessThan(rise + 0.00001);
        levels.add(j.feet);
      }
      expect([...levels]).toEqual(Array.from({ length: count + 1 }, (_, i) => i * rise));
      expect(distance(j.eye, start)).toBeGreaterThan(length);
      expect(distance(j.eye, start)).toBeLessThan(length + 0.92);
      const reload = new Journey(nav);
      expect(reload.restore(j.serialize())).toBe(true);
      expect(reload.feet).toBe(count * rise);
      const down = new Set<number>();
      for (let i = 0; i < 230; i++) {
        reload.tick({ ...neutral(), forward: -1 });
        down.add(reload.feet);
        if (distance(reload.eye, start) < 0.075) break;
      }
      expect(distance(reload.eye, start)).toBeLessThan(0.075);
      expect([...down]).toEqual([...levels].reverse());
    }
  }
});

test("the galleries leave clear space underneath, while columns and the low sides of the stairs remain solid", () => {
  for (const { nav } of walks) {
    for (const [p, x, z] of [
      [publicRoom, 18.32, 0],
      [trade, 16.85, 0],
      [trade, -5, passage.offset + 1.97],
      [engineering, -1.5 * science.bay, 5.35],
      [hall, -8.14, 0],
      [hall, 8.14, -8.14],
    ] as const) {
      const a = local(p, x, z);
      expect(nav.support(a.x, a.z, land.elevation(a.x, a.z))).toBeNull();
    }
    for (const [p, x, z, angle, length] of [
      [trade, -8, -1.9, Math.PI / 2, 16],
      [trade, 2.5, 5.22, 0, 12],
      [engineering, -34.88, -0.42, Math.PI / 2, 29.7],
    ] as const) {
      const start = local(p, x, z);
      const j = new Journey(nav);
      expect(j.moveTo(start, -p.yaw + angle)).toBe(true);
      expect(distance(j.eye, start)).toBeLessThan(0.001);
      for (let i = 0; i < 465 && distance(j.eye, start) < length; i++)
        j.tick({ ...neutral(), forward: 1 });
      expect(distance(j.eye, start)).toBeGreaterThanOrEqual(length);
      expect(j.feet).toBe(p === trade && z === -1.9 ? 0.26 : 0);
    }
    const a = local(engineering, science.landing, 5);
    expect(nav.support(a.x, a.z, 0)).toBeNull();
    expect(nav.support(a.x, a.z, 7, true)).toBeCloseTo(1.38);
    expect(nav.canFly(a.x, a.z, 4.49)).toBe(false);
  }
});

test("old lake courtyard saves keep the correct storey, including the sloping wing over the old gallery", async () => {
  const nav = walks[0]!.nav;
  for (const [x, y, z] of [
    [-188, 0, -161.5],
    [-226.5, 14.19, -150.5],
    [-226.5, 18.929836823698224, -147.5],
    [36.5, 0, -287.5],
    [26.5, 21.490000000000002, -306.5],
    [263, 0, -164.5],
    [162, 0, -203],
    [137.5, 14.19, -224.5],
  ] as const) {
    const raw = JSON.stringify({
      v: 1,
      groundRevision: 2,
      x,
      y,
      z,
      yaw: 0.64,
      pitch: 0.32,
      mode: "walk",
      dusk: true,
      sound: true,
      best: 64.2,
      stamps: ["gate"],
      trail: 1,
    });
    const j = new Journey(nav);
    expect(await j.restorePosition(raw)).toBe(true);
    expect(j.feet > 6).toBe(y > 6);
    expect(distance(j.eye, { x, z })).toBeLessThanOrEqual(15.001);
    const check = new Journey(nav);
    expect(check.restore(j.serialize())).toBe(true);
    expect(check.feet).toBe(j.feet);
    expect(check.trail).toBe(1);
    expect(check.dusk && check.sound && check.stamps.has("gate")).toBe(true);
    expect(check.best).toBe(64.2);
    expect(await check.restorePosition(JSON.stringify({ ...JSON.parse(raw), y: 75 }))).toBe(false);
  }
});

// Intersect the packed, quantised close mesh with rays through each
// stair centre. Reject any intrusion at head, torso or ankle height.
async function surfaces(key: string, pose: Pose, locations: [number, number, number][]) {
  const mesh = await expandLandmark(
    await Bun.file(
      new URL("../../src/assets/landmark-" + key + ".bin", import.meta.url),
    ).arrayBuffer(),
  );
  const vertices = Array.from({ length: mesh.positions.length / 4 }, (_, i) => {
    const point = toLocal(pose, {
      x: mesh.x + mesh.step * mesh.positions[4 * i]!,
      z: mesh.z + mesh.step * mesh.positions[4 * i + 2]!,
    });
    return { ...point, y: mesh.y + mesh.step * mesh.positions[4 * i + 1]! };
  });
  const highest = locations.map(() => -Infinity);
  for (let i = 0; i < mesh.index.length; i += 3) {
    const a = vertices[mesh.index[i]!]!,
      b = vertices[mesh.index[i + 1]!]!,
      c = vertices[mesh.index[i + 2]!]!;
    const dx = b.x - a.x,
      dz = b.z - a.z,
      ex = c.x - a.x,
      ez = c.z - a.z;
    const det = dx * ez - dz * ex;
    if (Math.abs(det) < 1e-10 || Math.min(a.y, b.y, c.y) > 4.1) continue;
    const xmin = Math.min(a.x, b.x, c.x),
      xmax = Math.max(a.x, b.x, c.x),
      zmin = Math.min(a.z, b.z, c.z),
      zmax = Math.max(a.z, b.z, c.z);
    for (let k = 0; k < locations.length; k++) {
      const [x, z, feet] = locations[k]!;
      if (x < xmin || x > xmax || z < zmin || z > zmax) continue;
      const r = ((x - a.x) * ez - (z - a.z) * ex) / det,
        t = ((z - a.z) * dx - (x - a.x) * dz) / det;
      if (r < 0 || t < 0 || r + t > 1) continue;
      const y = a.y + (b.y - a.y) * r + (c.y - a.y) * t;
      if (y > feet + 0.01 && y < feet + 1.92) throw Error([key, x, z, y, feet].join(","));
      if (y <= feet + 0.01) highest[k] = Math.max(y, highest[k]!);
    }
  }
  for (let i = 0; i < locations.length; i++) expect(highest[i]).toBeCloseTo(locations[i]![2], 2);
}

test("the actual compressed treads support all three hall stairs and the open science entrance", async () => {
  const pts: [number, number, number][] = [];
  for (let k = 0; k < 14; k++) {
    const v = 9.43 + (13.5 - k) * 0.406,
      h = 0.148 * (k + 1);
    pts.push([2, v, h], [-v, 1, h], [v, 1, h]);
  }
  await surfaces("humanities", hall, pts);
  await surfaces(
    "technology",
    engineering,
    Array.from({ length: 10 }, (_, k) => [6.95, 9.3 + (9.5 - k) * 0.405, 0.138 * (k + 1)]),
  );
});
