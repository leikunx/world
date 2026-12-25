import { expect, test } from "bun:test";
import { rad } from "../../src/indoor/layout";
import { upper } from "../../src/indoor/upper";
import { accessible, spawn } from "../../src/indoor/motion";
const deck = upper("098");
test("VT062 and VT061 view the two ends of the same framed case and its strip of seats", () => {
  const stops = deck.stations;
  expect(stops[1]!.x).toBeLessThan(stops[0]!.x);
  const markers = deck.pieces.filter(
    (p) => p.finish === "oak" && p.z > 17.5 && p.z < 17.64 && p.w > 4.5 && p.x < -13,
  );
  expect(markers.length).toBeGreaterThan(0);
  const columns = deck.pieces.filter(
    (p) =>
      p.finish === "chalk" &&
      p.form === "drum" &&
      p.h > 3 &&
      p.z > 17.62 &&
      p.z < 19.04 &&
      p.x < -10,
  );
  expect(columns.length).toBeGreaterThanOrEqual(2);
  for (const c of columns) expect(accessible(deck, c.x, c.z)).toBeNull();
  for (let x = -13.85; x >= -20.11; x -= 0.041) expect(accessible(deck, x, 19.366)).toBe(0);
  const eye = stops[1]!;
  const yaw = eye.yaw + rad(-40.29 - 36);
  // The second azimuth is the independent marker for Science Zone.
  expect(Math.abs(Math.atan2(-(-12.224 - eye.x), -(18.35 - eye.z)) - yaw)).toBeLessThan(rad(31));
});
test("VT059: window seats and the public table straddle the near pier, with room for a walker", () => {
  const bays = deck.pieces.filter(
    (p) => p.finish === "mesh" && p.z > 13 && p.z < 18 && p.x > 7 && p.x < 13.25,
  );
  expect(bays.length).toBeGreaterThanOrEqual(4);
  expect(deck.pieces.some((p) => p.finish === "sun" && p.x > 10 && p.z > 14 && p.z < 20)).toBe(
    true,
  );
  expect(deck.pieces.some((p) => p.form === "drum" && p.x > 7 && p.z > 13 && p.h > 3)).toBe(true);
  for (let x = 5; x < 15; x += 0.05) expect(accessible(deck, x, 15.51)).toBe(0);
});
test("VT060: a book aisle points to the counter and the original science walk has a solid edge on both sides", () => {
  const room = upper("097");
  const eye = room.stations[0]!;
  const start = spawn(room);
  expect([start.x, start.z]).toEqual([-9.978, 14.346]);
  const end = Math.atan2(-(0.083 - eye.x), -(14.906 - eye.z));
  expect(
    Math.abs(Math.atan2(Math.sin(end - eye.yaw + rad(112)), Math.cos(end - eye.yaw + rad(112)))),
  ).toBeLessThan(rad(12));
  const plates = room.pieces.filter(
    (p) => p.finish === "maple" && p.x > -2.21 && p.x < -1.34 && p.z > 12 && p.z < 19,
  );
  expect(plates.length).toBeGreaterThanOrEqual(3);
  for (let x = -5.03; x < -1.28; x += 0.041) expect(accessible(room, x, 15.21)).toBe(0);
  for (const x of [-6.254, -8.177]) expect(accessible(room, x, 15.763)).toBeNull();
  for (let z = 12.028; z < 16.36; z += 0.046) expect(accessible(room, -7.215, z)).toBe(0);
});
test("VT060: a fan from the reference lens clears all shelf ends before reaching the light counter", () => {
  const r = upper("097"),
    eye = r.stations[0]!;
  for (const z of [14.78, 14.94, 15.13, 15.34]) {
    for (const o of r.stops) {
      if (o.x < eye.x || o.x > -0.32 || o.top < 1.12 || o.bottom > 1.35) continue;
      const c = Math.cos(o.yaw),
        s = Math.sin(o.yaw);
      for (let n = 0; n <= 90; n++) {
        const x = eye.x * (1 - n / 90) - o.x;
        const v = eye.z + ((z - eye.z) * n) / 90 - o.z;
        if (Math.abs(x * c - v * s) < o.w * 0.5 && Math.abs(v * c + x * s) < o.d * 0.5)
          throw Error("Obstructed by " + o.x + "," + o.z);
      }
    }
  }
});
test("VT059: the red and yellow seats remain visible on the near side of two stacks", () => {
  const r = upper("096");
  const seats = r.pieces.filter(
    (p) =>
      ["sun", "cherry"].includes(p.finish) && p.w > 0.58 && p.z > 15.9 && p.z < 17.4 && p.x > 10.6,
  );
  expect(new Set(seats.map((p) => p.finish))).toEqual(new Set(["sun", "cherry"]));
  for (const p of seats) expect(accessible(r, p.x, p.z)).toBeNull();
});
test("VT060: the low section of the fan of wood cubbies can also be seen from between the books", () => {
  const r = upper("097"),
    eye = r.stations[0]!;
  for (const tx of [2.602, 2.76, 3.07]) {
    const tz = 11.74;
    for (let n = 0; n <= 93; n++) {
      const x = eye.x + ((tx - eye.x) * n) / 100,
        z = eye.z + ((tz - eye.z) * n) / 100;
      for (const b of r.stops) {
        if (b.bottom > 1.4 || b.top < 1.05) continue;
        const u = x - b.x,
          v = z - b.z,
          a = Math.cos(b.yaw),
          c = Math.sin(b.yaw);
        if (
          b.round
            ? Math.hypot(u, v) < b.w / 2
            : Math.abs(a * u - c * v) < b.w / 2 && Math.abs(c * u + a * v) < b.d / 2
        )
          throw Error("Reading display behind " + b.x + " " + b.z);
      }
    }
  }
});

test("VT059 and VT060: two rows of low curved open cases and the display stands face the science aisle", () => {
  const scene = upper("097");
  const eye = scene.stations[0]!;
  const bays = scene.stops.filter(
    (p) =>
      p.top > 1.09 &&
      p.top < 1.14 &&
      p.x > 0 &&
      p.x < 4.2 &&
      p.z > 10.32 &&
      p.z < 11.7 &&
      p.w < 0.64,
  );
  expect(bays.length).toBeGreaterThanOrEqual(7);
  expect(Math.max(...bays.map((b) => b.yaw)) - Math.min(...bays.map((b) => b.yaw))).toBeGreaterThan(
    0.65,
  );
  for (const b of bays) expect(accessible(scene, b.x, b.z)).toBeNull();
  expect(
    scene.pieces.filter(
      (p) =>
        p.finish === "walnut" &&
        p.h > 0.9 &&
        p.h < 1.14 &&
        p.z > 10.25 &&
        p.z < 11.75 &&
        p.x > 0 &&
        p.x < 4.2,
    ).length,
  ).toBeGreaterThanOrEqual(7);
  const edges = bays.filter((p) => p.x < 2.8).sort((a, b) => a.x - b.x);
  expect(edges.length).toBeGreaterThanOrEqual(4);
  for (const p of edges.slice(1)) {
    for (let k = 0; k <= 93; k++) {
      const x = eye.x + ((p.x - eye.x) * k) / 100,
        z = eye.z + ((p.z - eye.z) * k) / 100;
      for (const o of scene.stops) {
        if (o.top < 0.88 || o.bottom > 1.16) continue;
        const u = x - o.x,
          v = z - o.z,
          a = Math.cos(o.yaw),
          b = Math.sin(o.yaw);
        if (
          o.round
            ? Math.hypot(u, v) < o.w * 0.5
            : Math.abs(u * a - v * b) < o.w * 0.5 && Math.abs(u * b + v * a) < o.d * 0.5
        )
          throw Error("Bookcase blocks low bays at " + o.x + " " + o.z);
      }
    }
  }
  // Enter from the north side of the stack end before passing under
  // the angled sightline. Keep the entire route beyond the counter clear.
  for (let x = -3.12; x < 1.9; x += 0.044) {
    const z = 12.265 + Math.max(0, Math.min(1, (-x - 0.328) / 1.72)) * 0.787;
    expect(accessible(scene, x, z)).toBe(0);
  }
});
