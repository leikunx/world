import { expect, test } from "bun:test";
import { innovation } from "../../src/indoor/innovation";
import { upper } from "../../src/indoor/upper";
import { accessible, spawn, restorePose } from "../../src/indoor/motion";
import type { Layout } from "../../src/indoor/layout";

function clear(r: Layout, ...pts: [number, number][]) {
  let { x, z } = spawn(r);
  for (const [u, v] of pts) {
    const n = Math.ceil(Math.hypot(u - x, v - z) / 0.045);
    for (let i = 1; i <= n; i++) {
      const a = x + ((u - x) * i) / n,
        b = z + ((v - z) * i) / n;
      expect(accessible(r, a, b), r.id + " at " + a.toFixed(2) + "," + b.toFixed(2)).toBe(0);
    }
    x = u;
    z = v;
  }
  const pose = { ...spawn(r), x, z };
  expect(restorePose(r, JSON.stringify({ ...pose, id: r.id }))).toEqual(pose);
}

test("VT013: the first-floor approach has a recess between the blue display and the bench", () => {
  const r = innovation("064");
  clear(r, [3.41, 2.151], [3.41, -5.76], [-4.58, -5.76], [-4.58, -8.05]);
  expect(accessible(r, -4.58, -8.62)).toBeNull();
  expect(accessible(r, -5.75, -7.64)).toBeNull();
  expect(accessible(r, -3.42, -7.64)).toBeNull();
  expect(accessible(r, -6.6, -6.9)).toBeNull();
  expect(accessible(r, -1.43, -6.72)).toBeNull();
  expect(
    r.pieces.some((p) => p.finish === "cobalt" && p.x < -6.2 && p.z < -6.55 && p.w > 0.55),
  ).toBe(true);
  expect(r.pieces.filter((p) => p.finish === "putty" && p.h > 2 && p.z < -7.3)).toHaveLength(2);
});
test("VT013: the round column has a dark, low seat around it, with the monitor desks on the other side", () => {
  const r = innovation("064");
  const col = r.pieces.find(
    (p) => p.form === "drum" && p.finish === "chalk" && p.w > 1 && p.h > 3,
  )!;
  expect(col).toBeDefined();
  expect(
    r.pieces.some(
      (p) =>
        p.finish === "graphite" &&
        p.form === "drum" &&
        p.w > 2 &&
        p.y < 0.56 &&
        p.x === col.x &&
        p.z === col.z,
    ),
  ).toBe(true);
  expect(accessible(r, col.x + 0.96, col.z)).toBeNull();
  expect(accessible(r, col.x + 1.55, col.z)).toBe(0);
  expect(
    r.pieces.filter(
      (p) => p.finish === "linenGrey" && p.x < -0.5 && p.z < -1.3 && p.z > -5 && p.h > 0.2,
    ).length,
  ).toBeGreaterThanOrEqual(4);
});
test("VT047: one can walk from the third-floor court into the signed public recess and back", () => {
  const r = upper("088");
  clear(r, [1.896, -9.19], [-14.48, -9.19]);
  expect(accessible(r, -15.046, -9.19)).toBeNull();
  expect(accessible(r, -14.12, -8.22)).toBeNull();
  expect(accessible(r, -14.12, -10.15)).toBeNull();
  expect(accessible(r, -13.61, -11.31)).toBeNull();
  expect(accessible(r, -13.61, -7.48)).toBeNull();
  expect(
    r.pieces.some(
      (p) => p.finish === "graphiteBlue" && p.x < -13 && p.z > -8.4 && p.z < -7.7 && p.y > 1.45,
    ),
  ).toBe(true);
  for (const side of [-1, 1]) {
    expect(
      r.pieces.some(
        (p) =>
          p.finish === "warm" &&
          p.x < -13 &&
          p.z < -6 &&
          p.z > -14 &&
          (p.z + 9.19) * side > 1 &&
          p.w > 1,
      ),
    ).toBe(true);
  }
});
test("VT047: the inner door has no usable route from either side, including from the reading corridor", () => {
  const r = upper("090");
  for (let z = -12.6; z < -6.7; z += 0.09) {
    expect(accessible(r, -19.687, z)).toBe(0);
    expect(accessible(r, -17.65, z)).toBeNull();
  }
});
