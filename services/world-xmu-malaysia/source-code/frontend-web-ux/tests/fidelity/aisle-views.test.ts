import { test, expect } from "bun:test";
import { galleryDeck } from "../../src/indoor/gallery-deck";
import { screening } from "../../src/indoor/screening";
import { spawn, accessible, advance } from "../../src/indoor/motion";

test("the projection room keeps both fixed cameras and a continuous stepped aisle beside the seats", () => {
  const cinema = screening("067");
  expect(spawn(cinema).floor).toBe(0.402);
  expect(accessible(cinema, -2.1, 4.224, 0.603)).toBe(0.603);
  const p = { ...spawn(cinema), x: -3.328, z: 4.224, floor: 0.603, yaw: 0 };
  const heights = new Set([p.floor]);
  for (let i = 0; i < 50; i++) {
    if (!advance(cinema, p, 1, 0, 0.096)) break;
    heights.add(p.floor);
    if (p.z <= -2.31) break;
  }
  expect(p.z).toBeLessThan(-2.28);
  expect([...heights].map((z) => Math.round(1000 * z))).toEqual([603, 402, 201, 0]);
  // The transverse aisle behind the last row must extend across the room.
  for (let j = -31; j <= 31; j++) expect(accessible(cinema, j * 0.1, 3.366, 0.603)).toBe(0.603);
  expect(
    cinema.pieces.filter((b) => b.finish === "silver" && b.w > 1.2 && b.w < 2.9 && b.h < 0.018)
      .length,
  ).toBeGreaterThanOrEqual(6);
});

test("the fixed upper-deck view separates adjacent silver exhibits with blue floor between", () => {
  const room = galleryDeck("116"),
    p = spawn(room, 2);
  expect(p.floor).toBe(3.324);
  const rows = room.pieces.filter(
    (b) =>
      b.form === "drum" && b.finish === "chrome" && b.y > 4 && b.w > 0.32 && b.h > 1.6 && b.x > p.x,
  );
  const u = rows
    .map((b) => {
      const dx = b.x - p.x,
        dz = b.z - p.z;
      return (
        (dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) /
        (-dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw))
      );
    })
    .sort((a, b) => a - b);
  // The visible left and right groups have distinct centre lines.
  expect(u.some((t) => t < -0.14 && t > -0.89)).toBe(true);
  expect(u.some((t) => t > 0.25 && t < 0.99)).toBe(true);
  expect(u.filter((t) => Math.abs(t) < 1).length).toBeGreaterThanOrEqual(3);
  for (let z = -3.12; z < 10.2; z += 0.075) expect(accessible(room, p.x, z, p.floor)).toBe(p.floor);
});
