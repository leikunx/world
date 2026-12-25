import { test, expect } from "bun:test";
import { decode, Land, Surface } from "../../src/land";
import { Navigation, roofLevel } from "../../src/navigation";
import { Journey, neutral } from "../../src/journey";
import { plantings } from "../../src/plantings";
import { local, toLocal, wings } from "../../src/survey";
import { Vector3 } from "three";
import { engine } from "./replay";
import { dataset, service } from "./dataset";
import { profileGeometry } from "../../src/profile-geometry";
import profiles from "../../../../data/survey/residence-profiles.json";
import roads from "../../../../data/survey/residential-streets.json";
import { dwellings, halls } from "../../src/residential-sites";

const data = await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer();
const land = new Land(decode(data));

test("every court allows a continuous walk to the door sill and back over each tread", () => {
  expect(halls).toHaveLength(7);
  for (const seed of [517, 941, 1321, 9299911]) {
    const nav = new Navigation(land, plantings(land, seed));
    for (const h of halls) {
      const where = h.name + " / " + seed;
      const j = new Journey(nav);
      const first = h.end - 0.6;
      const start = local(h, 0, first);
      expect(land.at(start.x, start.z), where).toBe(Surface.Plaza);
      expect(j.moveTo(start, -h.yaw), where).toBe(true);
      expect(toLocal(h, j.eye).z, where).toBeCloseTo(first, 3);
      const heights = [0, ...h.steps.map((step) => step.top).reverse()];
      for (const forward of [1, -1]) {
        const visited = new Set<number>([j.feet]);
        for (let tick = 0; tick < 310; tick++) {
          const y = j.feet;
          j.tick({ ...neutral(), forward });
          const q = toLocal(h, j.eye);
          expect(Math.abs(q.x), where).toBeLessThan(0.01);
          expect(q.z, where).toBeGreaterThanOrEqual(1.06);
          expect(Math.abs(y - j.feet), where).toBeLessThanOrEqual(0.16);
          expect(nav.support(j.eye.x, j.eye.z, j.feet), where).toBe(j.feet);
          visited.add(j.feet);
          if (forward < 0 && q.z >= first - 0.25) break;
        }
        for (let i = 0; i < 36; i++) j.tick(neutral());
        const at = toLocal(h, j.eye);
        expect(Array.from(visited), where).toEqual(
          forward > 0 ? heights : heights.slice().reverse(),
        );
        expect(Math.abs(at.z - (forward > 0 ? 1.065 : first)), where).toBeLessThan(0.32);
        expect(j.speed).toBe(0);
      }
      if ("pilaster0" in h.parts) {
        for (const [x, , z] of h.parts.pilaster0) {
          const p = local(h, x!, z!);
          expect(nav.support(p.x, p.z, h.steps[0]!.top), where).toBeNull();
          expect(nav.cameraClear(p.x, 1.71, p.z), where).toBe(false);
          expect(nav.canFly(p.x, p.z, h.steps[0]!.top), where).toBe(false);
        }
      }
    }
  }
}, 30000);

test("Lingyun trusses cannot be used as invisible landing pads", () => {
  const nav = new Navigation(land);
  const towers = wings.filter((w) => w.kind === "tower");
  expect(towers).toHaveLength(3);
  for (const w of towers) {
    for (const v of [-0.4, 0, 0.4]) {
      const p = local(w, 0, v * w.d);
      expect(nav.support(p.x, p.z, w.h + 8, true)).toBeNull();
      expect(nav.canFly(p.x, p.z, w.h + 1)).toBe(false);
      expect(nav.canFly(p.x, p.z, w.h + 6.1)).toBe(true);
    }
  }
});

test("walking diagonally against each entrance slides along the door in both directions", () => {
  const nav = new Navigation(land);
  for (const h of halls)
    for (const right of [-1, 1]) {
      const j = new Journey(nav);
      expect(j.moveTo(local(h, 0, h.end - 0.6), -h.yaw)).toBe(true);
      for (let n = 0; n < 310; n++) j.tick({ ...neutral(), forward: 1 });
      const before = toLocal(h, j.eye);
      for (let n = 0; n < 17; n++) j.tick({ ...neutral(), forward: 1, right });
      const after = toLocal(h, j.eye);
      expect(Math.abs(after.z - before.z), h.name).toBeLessThan(0.02);
      expect(after.x * right, h.name).toBeGreaterThan(0.65);
      expect(after.x * right, h.name).toBeLessThan(0.75);
    }
});

test("landings on residential ridges, gables and Nan'an service roofs use the visible surface", () => {
  const nav = new Navigation(land);
  const kinds = new Set<string>();
  for (const [w, style] of dwellings) {
    if (!style) continue;
    kinds.add(style.code ?? "137");
    for (const u of [0, 0.2, 0.34])
      for (const v of [-0.32, 0, 0.32]) {
        const { x, z } = local(w, u * w.w, v * w.d);
        const top = roofLevel(w, x, z);
        expect(top, w.id).toBeGreaterThan(w.h);
        expect(nav.support(x, z, top + 2, true), w.id).toBe(top);
        expect(nav.support(x, z, top), w.id).toBe(top);
        expect(nav.canFly(x, z, top - 0.5), w.id).toBe(false);
        expect(nav.cameraClear(x, top - 0.45, z), w.id).toBe(false);
      }
  }
  expect([...kinds].sort()).toEqual(["023", "024", "133", "137"]);
});

// Independently reconstruct the quadratic bends of the survey instead
// of tracing a path on the already rasterised road.
function bends(anchors: number[][]) {
  const path = [anchors[0]!];
  for (let i = 1; i < anchors.length - 1; i++) {
    const a = anchors[i - 1]!,
      b = anchors[i]!,
      c = anchors[i + 1]!;
    for (let n = 0; n <= 9; n++) {
      const t = n / 9;
      path.push(b.map((p, k) => p + 0.5 * ((a[k]! - p) * (1 - t) ** 2 + (c[k]! - p) * t * t)));
    }
  }
  path.push(anchors.at(-1)!);
  return path;
}
test("all three curved roads keep a three metre hard, supported corridor with trees off the path", () => {
  expect(roads).toHaveLength(3);
  for (const seed of [517, 941, 1321, 9299911]) {
    const trees = plantings(land, seed);
    const nav = new Navigation(land, trees);
    const margin = trees.filter(
      (p) => p.height > 5 && p.x > 950 && p.x < 1042 && p.z > -60 && p.z < -51,
    );
    expect(margin.length).toBeGreaterThanOrEqual(12);
    for (const p of margin) expect(land.at(p.x, p.z)).toBe(Surface.Grass);
    for (const road of roads) {
      const line = bends(road.anchors);
      const faults: string[] = [];
      let checked = 0;
      for (let j = 1; j < line.length; j++) {
        const a = line[j - 1]!,
          b = line[j]!,
          dx = b[0]! - a[0]!,
          dz = b[1]! - a[1]!;
        const span = Math.hypot(dx, dz);
        if (span < 0.01) continue;
        for (let q = 0; q < span; q += 0.55)
          for (const r of [-1.5, 0, 1.5]) {
            const x = a[0]! + (dx * q - r * dz) / span,
              z = a[1]! + (dz * q + r * dx) / span;
            const y = land.elevation(x, z),
              surface = land.at(x, z);
            const junction = surface === Surface.Plaza && r !== 0 && x < -728 && z < -155;
            if (
              (surface !== Surface.Asphalt && !junction) ||
              Math.abs(y) > 0.1 ||
              nav.support(x, z, y) !== y
            )
              faults.push([x.toFixed(2), z.toFixed(2), r, surface, y].join(","));
            checked++;
          }
      }
      expect(checked).toBeGreaterThan(400);
      expect(faults.slice(0, 5), road.name + " " + seed).toEqual([]);
    }
  }
}, 30000);

test("garden slopes stay outside rotated foundations along the whole edge", () => {
  const errors: string[] = [];
  for (const [w, style] of dwellings) {
    if (!style) continue;
    for (const s of [-1, 1]) {
      const samples = Math.ceil(Math.max(w.w, w.d) / 0.25);
      for (let i = 0; i <= samples; i++) {
        const t = i / samples - 0.5;
        for (const p of [local(w, w.w * t, (s * w.d) / 2), local(w, (s * w.w) / 2, w.d * t)]) {
          const y = land.ground(p.x, p.z);
          if (y !== 0) errors.push(w.id + " " + y);
        }
      }
    }
  }
  expect(errors.slice(0, 5)).toEqual([]);
  // The surrounding gardens must retain real relief after pad grading.
  for (const [x, z] of [
    [896, -462],
    [555, -426],
    [574, -356],
  ] as const) {
    let rise = 0;
    for (let i = -15; i <= 15; i++)
      for (let j = -15; j <= 15; j++)
        if (land.at(x + i, z + j) === Surface.Grass)
          rise = Math.max(rise, land.ground(x + i, z + j));
    expect(rise).toBeGreaterThan(0.65);
  }
});

test("indexed gable surfaces preserve each authored profile and have outward, flat normals", () => {
  for (const outline of [
    profiles["023"].outline,
    profiles["024"].outline,
    profiles["133"].outline,
    profiles["023"].fan,
  ]) {
    const mesh = profileGeometry(outline);
    const pos = mesh.getAttribute("position"),
      normals = mesh.getAttribute("normal");
    const index = mesh.index!;
    mesh.computeBoundingBox();
    expect(mesh.boundingBox!.getSize(new Vector3()).toArray()).toEqual([1, 1, 1]);
    const areas = [0, 0];
    let expected = 0;
    for (const [i, [x, y]] of outline.entries()) {
      const [u, v] = outline[(i + 1) % outline.length]!;
      expected += (x! * v! - u! * y!) / 2;
    }
    expect(expected).toBeGreaterThan(0);
    const v = (i: number) => new Vector3().fromBufferAttribute(pos, index.getX(i));
    for (let i = 0; i < index.count; i += 3) {
      const a = v(i),
        b = v(i + 1),
        c = v(i + 2);
      const normal = b.sub(a).cross(c.sub(a));
      expect(normal.length()).toBeGreaterThan(0.000001);
      if (Math.abs(normal.z) > 0.000001) {
        expect(normal.z * a.z).toBeGreaterThan(0);
        const face = a.z > 0 ? 1 : 0;
        areas[face] = areas[face]! + Math.abs(normal.z) / 2;
      } else {
        expect(normal.dot(a.clone().sub(new Vector3(0, -0.49, 0)))).toBeGreaterThan(0);
      }
      normal.normalize();
      for (const j of [i, i + 1, i + 2]) {
        const n = new Vector3().fromBufferAttribute(normals, index.getX(j));
        expect(n.dot(normal)).toBeCloseTo(1, 5);
      }
    }
    for (const area of areas) expect(area).toBeCloseTo(expected, 6);
    mesh.dispose();
  }
});

test("the inner bend and approaches retain a continuous hard surface on both legs", async () => {
  const data = dataset(),
    run = await engine(service);
  for (const seed of [517, 941, 1321, 9299911]) {
    for (const id of ["111/交互02", "024/交互01", "047/交互01", "138/交互01"]) {
      const record = run(data.cases.get(id)!, seed);
      const name = id + " " + seed;
      expect(record.reason, name).toBe("");
      expect(record.reverse, name).toBe(true);
      const contacts = Object.keys(record.surface).map(Number);
      expect(contacts.length, name).toBeGreaterThan(0);
      expect(
        contacts.every((c) => c === Surface.Asphalt || c === Surface.Plaza),
        name,
      ).toBe(true);
    }
  }
}, 30000);

import { terrace, bankFace } from "../../src/residential-sites";
import { tunnelWarning } from "../../src/avenues";
import face from "../../../../data/survey/nanguang-bank.json";

test("both sides of the hill warning remain open and the physical post blocks travel", () => {
  for (const seed of [517, 941, 1321, 9299911]) {
    const nav = new Navigation(land, plantings(land, seed));
    const p = tunnelWarning;
    expect(nav.support(p.x, p.z, 0)).toBeNull();
    expect(nav.cameraClear(p.x, 1.65, p.z)).toBe(false);
    for (const side of [-1, 1]) {
      const q = local(p, side * 1.2, 0);
      expect(nav.support(q.x, q.z, 0)).toBe(0);
      const r = local(p, side * 0.24, 0.084);
      expect(nav.cameraClear(r.x, 2.31, r.z)).toBe(false);
    }
  }
});

test("the first terrace has a solid stone face and raised roofs recover at the same point", async () => {
  const courts = wings.filter((w) => w.id.startsWith("nanguang-b-")).slice(0, 3);
  const front = courts[0]!;
  expect(courts.map(terrace)).toEqual([2.36, 3.46, 4.49]);
  const cap = face.bankCap0[0]!;
  expect(cap[1]! + cap[4]! / 2).toBeCloseTo(terrace(front), 3);
  expect(face.railTube1.length + face.railTube0.length).toEqual(3);
  expect(Math.abs(13 * face.bankCore0[0]![3]! - front.w)).toBeLessThan(0.02);
  const nav = new Navigation(land, plantings(land, 517));
  const player = new Journey(nav);
  for (const w of courts) {
    for (const u of [-0.445, 0, 0.445]) {
      for (const v of [-0.27, 0, 0.27]) {
        const q = local(w, w.w * u, w.d * v);
        const now = roofLevel(w, q.x, q.z);
        const old = JSON.stringify({
          ...JSON.parse(player.serialize()),
          ...q,
          groundRevision: 2,
          y: now - terrace(w),
          mode: "walk",
        });
        expect(player.restore(old)).toBe(false);
        expect(await player.restorePosition(old)).toBe(true);
        expect(player.feet).toBeCloseTo(now, 6);
        expect(player.eye.x).toBe(q.x);
        expect(player.eye.z).toBe(q.z);
        expect(new Journey(nav).restore(player.serialize())).toBe(true);
      }
    }
  }
  for (let u = -23; u < 23; u += 0.25) {
    const p = local(front, u, bankFace);
    expect(nav.support(p.x, p.z, 0)).toBeNull();
    expect(nav.cameraClear(p.x, 1.34, p.z)).toBe(false);
    expect(nav.canFly(p.x, p.z, 2.48)).toBe(false);
  }
  const near = local(front, 0, bankFace + 1.16);
  expect(player.moveTo(near, -front.yaw)).toBe(true);
  for (let i = 0; i < 60; i++) player.tick({ ...neutral(), forward: 1 });
  const stop = toLocal(front, player.eye);
  expect(stop.z - bankFace).toBeGreaterThan(0.31);
  expect(stop.z - bankFace).toBeLessThan(0.61);
  for (let i = 0; i < 60; i++) player.tick({ ...neutral(), forward: -1 });
  expect(toLocal(front, player.eye).z - stop.z).toBeGreaterThan(2.32);
});
