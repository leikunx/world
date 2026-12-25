import { expect, test } from "bun:test";
import { Line3, Vector3 } from "three";
import { links, walks } from "../src/covered-plan";
import { basketball, offset, track } from "../src/fixtures";
import { drop, gym, gymTreads, rostrum, standSteps } from "../src/field-plan";
import { boundary, inside, local, survey, theta } from "../src/site";
import { trees } from "../src/plantings";
import { placeWhite } from "../src/white-layout";

type Piece = {
  name: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  angle: number;
};
const pieces: Piece[] = [];
placeWhite({}, (name, _color, u = 0, y = 0, v = 0, w = 1, h = 1, d = 1, a = 0) => {
  const [x, z] = local([u, v]);
  pieces.push({ name, x, z, y, w, h, d, angle: a + theta });
});

test("white massing matches the walk's campus trees, including diameters and heights", () => {
  const campus = trees.filter((t) => inside(t.x, t.z, boundary));
  expect(campus.length).toBeGreaterThan(250);
  for (const name of ["crown", "disc"]) {
    const models = pieces.filter((p) => p.name === name);
    expect(models).toHaveLength(campus.length);
    models.forEach((m, i) => {
      const t = campus[i]!;
      expect(m.x).toBeCloseTo(t.x, 6);
      expect(m.z).toBeCloseTo(t.z, 6);
      if (name === "crown") {
        expect(m.w).toBeCloseTo(2 * t.r, 6);
        expect(m.y + m.h / 2).toBeCloseTo(t.h + t.y, 6);
      } else {
        // The southwest tree beds sit 32 cm above the track, not on the upper court.
        const grade = t.plot === "SW" ? 0.155 - 3 + 0.32 : 0;
        expect(m.y - m.h / 2).toBeCloseTo(grade, 6);
        expect(m.y + m.h / 2).toBeCloseTo(t.y + t.h * 0.65, 6);
      }
    });
  }
});

test("tree crowns clear mapped footprints and covered walks, trunks clear the full paved width", () => {
  const point = new Vector3(),
    nearest = new Vector3();
  for (const { id, kind, p } of survey) {
    const building = kind === "building";
    if (!building && !["residential", "service", "footway"].includes(kind)) continue;
    const lines = p
      .slice(1)
      .map(([u, v], i) => new Line3(new Vector3(p[i]![0], 0, p[i]![1]), new Vector3(u, 0, v)));
    for (const { x, z, r, h } of trees) {
      const distance = Math.min(
        ...lines.map((l) =>
          l.closestPointToPoint(point.set(x, 0, z), true, nearest).distanceTo(point),
        ),
      );
      if (building) expect(inside(x, z, p), id).toBeFalse();
      expect(distance, id).toBeGreaterThan(
        building ? r : (kind === "residential" ? 3.75 : 1.55) + h * 0.028,
      );
    }
  }
  for (const { x, z, r } of trees) {
    for (const [a, b, n, s] of links)
      expect(
        Math.hypot(x - Math.min(b, Math.max(a, x)), z - Math.min(s, Math.max(n, z))),
      ).toBeGreaterThan(r);
    for (const w of walks) {
      const d = w.bays * w.step;
      expect(
        Math.hypot(
          Math.max(0, Math.abs(x - w.x) - 2.46),
          Math.max(0, Math.abs(z - w.z - d / 2) - Math.abs(d / 2) - 0.5),
        ),
      ).toBeGreaterThan(r);
    }
  }
});

test("white sports model uses all eight court centres, sixteen backboards and the walk's centre line", () => {
  const courts = pieces.filter((p) => p.w === 15 && p.d === 28);
  const boards = pieces.filter((p) => p.w === 1.82 && p.h === 1.06);
  expect(courts).toHaveLength(8);
  expect(boards).toHaveLength(16);
  function check(p: Piece, frame: typeof track, u: number, v: number) {
    const [x, z] = offset(frame, u, v);
    expect(p.x).toBeCloseTo(x, 5);
    expect(p.z).toBeCloseTo(z, 5);
    expect(p.angle).toBeCloseTo(frame[2], 5);
  }
  let i = 0;
  for (const u of [-9, 9])
    for (const v of [-48, -16, 16, 48]) {
      check(courts[i]!, basketball, u, v);
      for (const side of [-1, 1])
        check(boards[2 * i + (side === 1 ? 1 : 0)]!, basketball, u, v + side * 12.8);
      i++;
    }
  check(pieces.find((p) => p.w > 65 && p.w < 66 && p.d === 0.44)!, track, 0, 0);
});

test("grade and tread tops match the walking surface at each gym and stand stair", () => {
  const gymSteps = pieces.filter((p) => p.w === 2 * gym.half && Math.abs(p.x - gym.x) < 0.001);
  expect(gymSteps).toHaveLength(22);
  for (const [i, t] of gymTreads.entries()) {
    const p = gymSteps[i]!;
    expect(p.z - p.d / 2).toBeCloseTo(t.from, 6);
    expect(p.z + p.d / 2).toBeCloseTo(t.to, 6);
    expect(p.y + p.h / 2).toBeCloseTo(t.top, 6);
  }
  const steps = pieces.filter((p) => p.d === rostrum.run && p.w === rostrum.front - rostrum.inner);
  expect(steps).toHaveLength(44);
  for (const side of [-1, 1])
    for (const t of standSteps) {
      const [x, z] = offset(track, (rostrum.inner + rostrum.front) / 2, side * t.v);
      const p = steps.find((q) => Math.hypot(q.x - x, q.z - z) < 0.001)!;
      expect(p.y + p.h / 2).toBeCloseTo(t.y - drop, 6);
    }
});
