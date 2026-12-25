import { expect, test } from "bun:test";
import { upper } from "../../src/indoor/upper";
import { accessible } from "../../src/indoor/motion";

const r = upper("093");

test("VT056 shows separate stack ends beyond the yellow seats with a walkable aisle between them", () => {
  const panels = r.pieces.filter(
    (p) => p.finish === "veneer" && p.x > 12.75 && p.z < -18.6 && p.z > -19.86 && p.h > 1.8,
  );
  expect(panels.length).toBeGreaterThanOrEqual(3);
  for (const p of panels) expect(accessible(r, p.x, p.z)).toBeNull();
  for (let z = -20.36; z < -17.43; z += 0.052) expect(accessible(r, 15.538, z)).toBe(0);
  expect(r.pieces.some((p) => p.finish === "warm" && p.x > 13 && p.z < -18 && p.y > 2.35)).toBe(
    true,
  );
});

test("VT052 faces groups of light desks and mesh chairs at both ends, with a way through along the rail", () => {
  for (const side of [-1, 1]) {
    const inside = r.pieces.filter(
      (p) =>
        p.z < -19.5 && p.z > -22.7 && Math.abs(p.x - 4.772) < 6.95 && (p.x - 4.772) * side > 2.6,
    );
    const desks = inside.filter(
      (p) => p.finish === "ivory" && p.w > 1.16 && p.h < 0.1 && p.y > 0.68 && p.y < 0.8,
    );
    expect(desks.length).toBeGreaterThanOrEqual(2);
    const seats = inside.filter((p) => p.finish === "mesh");
    expect(seats.length).toBeGreaterThanOrEqual(6);
    for (const p of [...desks, ...seats]) expect(accessible(r, p.x, p.z)).toBeNull();
  }
  for (let x = -1.22; x < 18.3; x += 0.073) expect(accessible(r, x, -23.033)).toBe(0);
});
test("VT048: the technology aisle is framed by two wood end boards and extends towards the window", () => {
  const panels = r.pieces.filter(
    (p) => p.finish === "veneer" && p.h > 1.9 && p.z < -14 && p.z > -16 && p.x > -1.2 && p.x < 2.5,
  );
  expect(panels.length).toBe(2);
  expect(panels.every((p) => p.w > 0.55 && p.w < 0.75 && accessible(r, p.x, p.z) === null)).toBe(
    true,
  );
  for (let z = -12.961; z > -20.1; z -= 0.05) expect(accessible(r, 0.9, z)).toBe(0);
});
test("VT057 and VT053 see a red cube beside the opening between medical and study shelving", () => {
  const seat = r.pieces.find(
    (p) =>
      p.finish === "cherry" && p.x < -10 && p.x > -11.3 && p.z < -5.7 && p.z > -8.9 && p.w > 0.43,
  );
  expect(seat).toBeDefined();
  expect(accessible(r, seat!.x, seat!.z)).toBeNull();
  for (let z = -5.8; z > -10.8; z -= 0.04) expect(accessible(r, -9.47, z)).toBe(0);
});
test("VT048: the southern end of the wood display reveals the doorway and part of the white bookcase", () => {
  const p = upper("088").stations[1]!;
  // Compare a fan of rays to the opening, not one pinhole through a book.
  function clearAt(z: number) {
    const endX = -13.72;
    for (let i = 0; i < 350; i++) {
      const f = i / 350,
        x = p.x + (endX - p.x) * f,
        v = p.z + (z - p.z) * f;
      for (const b of r.stops) {
        if (b.top < 1.25 || b.bottom > 1.25) continue;
        const s = Math.sin(b.yaw),
          c = Math.cos(b.yaw),
          dx = x - b.x,
          dz = v - b.z;
        if (
          b.round
            ? Math.hypot(dx, dz) < b.w / 2
            : Math.abs(c * dx - s * dz) < b.w / 2 && Math.abs(s * dx + c * dz) < b.d / 2
        )
          return false;
      }
    }
    return true;
  }
  const direct = [-9.75, -9.5, -9.25, -9, -8.75].map(clearAt);
  expect(direct.filter(Boolean).length).toBeGreaterThan(0);
  expect(direct.filter(Boolean).length).toBeLessThan(direct.length);
});

test("VT056: the white pier stands between the red chairs and the first row of black desk chairs", () => {
  const eye = r.stations[0]!;
  const column = r.pieces.find(
    (p) =>
      p.finish === "chalk" && p.h > 3 && p.form === "drum" && p.x > 10 && p.x < 12.7 && p.z < -18.6,
  )!;
  const az = (x: number, z: number) => (Math.atan2(eye.x - x, z - eye.z) * 180) / Math.PI;
  expect(az(column.x, column.z)).toBeGreaterThan(42);
  expect(az(column.x, column.z)).toBeLessThan(64);
  expect(az(column.x, column.z)).toBeLessThan(az(9.113, -21.153));
  expect(accessible(r, column.x, column.z)).toBeNull();
  for (const other of r.stops) {
    if (other.x === column.x && other.z === column.z) continue;
    const x = other.x - column.x,
      z = other.z - column.z,
      a = Math.sin(other.yaw),
      b = Math.cos(other.yaw);
    const gap = Math.hypot(
      Math.max(0, Math.abs(b * x - a * z) - other.w * 0.5),
      Math.max(0, Math.abs(a * x + b * z) - other.d * 0.5),
    );
    if (gap < column.w * 0.5)
      throw Error("Pier intersects a chair or stack at " + other.x + "," + other.z);
  }
});
