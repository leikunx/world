import { expect, test } from "bun:test";
import { coffee } from "../../src/indoor/coffee";
import { accessible } from "../../src/indoor/motion";
import { rad } from "../../src/indoor/layout";

test("VT201 sees the return piers on opposite sides of the kiosk and public aisle", () => {
  const r = coffee("185"),
    a = r.stations[0]!;
  const piers = r.pieces.filter(
    (p) => p.finish === "travertine" && p.form === "drum" && p.h > 3.6 && p.w > 1.18 && p.z > a.z,
  );
  expect(piers).toHaveLength(2);
  for (const side of [-1, 1]) {
    const pier = piers.find((p) => side * (p.x - a.x) > 0)!;
    const bearing = Math.atan2(pier.x - a.x, a.z - pier.z) + a.yaw + rad(30.57);
    expect(Math.abs(bearing - side * rad(side === 1 ? 127 : 134))).toBeLessThan(rad(9));
    expect(accessible(r, pier.x, pier.z)).toBeNull();
  }
  expect(accessible(r, -4, 5.21)).toBe(0);
});
test("VT187 and VT201 share the same curved illuminated plinth and three open shelves", () => {
  const r = coffee("177");
  // The wide plinth lights sit under the shelf, while the narrower
  // floor ribbon continues into the passage and must stay traversable.
  const band = r.pieces.filter((p) => p.finish === "warm" && p.y < 0.1);
  const lights = band.filter((p) => p.d > 0.66);
  const inset = band.filter((p) => p.d <= 0.66);
  expect(inset.length).toBeGreaterThan(5);
  for (const p of inset) expect(accessible(r, p.x, p.z)).not.toBeNull();
  expect(lights.length).toBeGreaterThanOrEqual(7);
  const ends = lights.sort((a, b) => a.z - b.z);
  expect(ends[0]!.yaw * ends.at(-1)!.yaw).toBeLessThan(0);
  const xs = lights.map((p) => p.x);
  expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.12);
  for (const p of lights) expect(accessible(r, p.x + 0.248, p.z)).toBeNull();
  const shelves = r.pieces.filter(
    (p) => p.finish === "birch" && p.x < 1.05 && p.x > 0 && p.h < 0.065 && p.y < 2,
  );
  expect(shelves.length).toBeGreaterThanOrEqual(21);
  expect(
    r.pieces.filter(
      (p) =>
        p.finish === "bronzeOak" && p.y > 3.4 && p.w < 0.1 && p.d > 7 && Math.abs(p.yaw) > 1.35,
    ).length,
  ).toBeGreaterThan(48);
});

test("from VT187 the kiosk is beyond the curved shelf, and windows face both groups of chairs", () => {
  const r = coffee("177"),
    a = r.stations[0]!;
  const bearing = (x: number, z: number) => {
    const b = a.yaw + Math.atan2(x - a.x, a.z - z);
    return Math.atan2(Math.sin(b), Math.cos(b));
  };
  const sign = r.pieces.find((p) => p.text?.includes("COTTI"));
  expect(sign).toBeDefined();
  expect(Math.abs(bearing(sign!.x, sign!.z) - rad(-137))).toBeLessThan(rad(9));
  expect(Math.abs(bearing(0.569, 1.154) - rad(-109))).toBeLessThan(rad(15));
  const curtains = r.pieces.filter((p) => p.finish === "curtainNet" && p.h > 3.25);
  expect(curtains.some((p) => Math.abs(bearing(p.x, p.z)) < rad(23))).toBe(true);
  expect(r.walkStart).toMatchObject({ x: 3.988, z: -1.595, floor: 0.014 });
  expect(accessible(r, a.x, a.z, a.floor)).toBe(a.floor);
  expect(a.z).toBeGreaterThan(1.154);
  expect(
    r.pieces.filter((p) => p.finish === "chrome" && p.y > 3.6 && p.form === "drum").length,
  ).toBeGreaterThan(4);
});

test("the louvered shelf ends before the line of sight to the menu boards", () => {
  const r = coffee("177"),
    a = r.stations[0]!;
  const menus = r.pieces.filter((p) => p.text === "MENU");
  expect(menus.length).toBeGreaterThan(2);
  for (const p of menus) {
    for (let i = 1; i <= 80; i++) {
      const t = i / 80,
        x = a.x + t * (p.x - a.x),
        z = a.z + t * (p.z - a.z);
      const y = a.floor + r.eyeHeight + t * (p.y - a.floor - r.eyeHeight);
      const blocks = r.stops
        .filter((b) => b.top > y && b.bottom < y && b.x > -1.65 && b.z > 0)
        .some((b) => {
          const dx = x - b.x,
            dz = z - b.z,
            c = Math.cos(b.yaw),
            s = Math.sin(b.yaw);
          if (b.round) return Math.hypot(dx, dz) < b.w * 0.5;
          return Math.abs(dx * c - dz * s) < b.w * 0.5 && Math.abs(dx * s + dz * c) < b.d * 0.5;
        });
      expect(blocks).toBe(false);
    }
  }
});
