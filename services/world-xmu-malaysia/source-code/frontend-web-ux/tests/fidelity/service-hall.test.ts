import { expect, test } from "bun:test";
import { innovationHall as innovation } from "../../src/indoor/innovation-hall";
import { accessible } from "../../src/indoor/motion";
const office = innovation("062"),
  printing = innovation("066");
test("VT011 and VT015 see the same glazed entrance and the same furnishings in their own save frames", () => {
  const s = Math.sin((51 * Math.PI) / 180),
    c = Math.cos((51 * Math.PI) / 180);
  const project = (u: number, v: number) => ({
    x: 1.476 + c * u + s * v,
    z: 0.132 - s * u + c * v,
  });
  const toOffice = ({ x, z }: { x: number; z: number }) => ({
    x: c * (x - 1.476) - s * (z - 0.132) - 3.64,
    z: s * (x - 1.476) + c * (z - 0.132) - 9.14,
  });
  expect(office.pieces.length).toBe(printing.pieces.length);
  for (const p of printing.pieces.filter(
    (p) => p.text || p.finish === "frost" || p.finish === "lime",
  )) {
    const target = toOffice(p);
    expect(
      office.pieces.some(
        (v) =>
          v.finish === p.finish &&
          v.text === p.text &&
          Math.hypot(target.x - v.x, target.z - v.z) < 0.0001,
      ),
    ).toBe(true);
  }
  expect(office.pieces.some((p) => p.text === "IT OFFICE")).toBe(true);
  // The six lime desk dividers now share this floor with the single
  // small square lime door on the open shelf in the makerspace.
  const green = printing.pieces.filter((p) => p.finish === "lime");
  expect(green.filter((p) => p.w === 2.269 && p.h === 0.365 && p.x > 8 && p.x < 15)).toHaveLength(
    6,
  );
  expect(green.filter((p) => p.w === 0.448 && p.h === 0.416 && p.x < -24 && p.z > 36)).toHaveLength(
    1,
  );
  expect(green).toHaveLength(7);
  for (let v = 0.132; v <= 12.05; v += 0.05) {
    const p = project(3.64, v);
    expect(accessible(printing, p.x, p.z)).toEqual(0);
    const q = toOffice(p);
    expect(accessible(office, q.x, q.z)).toEqual(0);
  }
  const clear = (u: number, v: number) => {
    const p = project(u, v);
    return accessible(printing, p.x, p.z);
  };
  expect(clear(4.52, 3.315)).toBeNull();
  for (const [v, seat] of [
    [1.067, 0.835],
    [2.217, 2.395],
  ] as const) {
    expect(clear(4.392, v)).toEqual(0);
    expect(clear(5.48, v)).toBeNull();
    expect(clear(6.12, seat)).toBeNull();
  }
});
test("VT015 at 154 degrees faces the copiers, followed by the long bench", () => {
  const tray = printing.pieces.filter((p) => p.finish === "screen" && p.w === 0.241);
  const bank = tray.filter((p) => p.z > 1.41);
  expect(bank).toHaveLength(3);
  const bearings = bank.map(
    (p) => 25 + 180 - (Math.atan2(p.x - 1.476, p.z - 0.132) * 180) / Math.PI,
  );
  expect(Math.min(...bearings)).toBeGreaterThan(137);
  expect(Math.max(...bearings)).toBeLessThan(181);
});

test("the pale column stays beside the terminal rail in the original VT015 view", () => {
  const printing = innovation("066");
  const post = printing.pieces.find(
    (p) => p.form === "drum" && p.finish === "chalk" && p.h > 3.5 && p.w > 0.94,
  );
  expect(post).toBeDefined();
  const lens = printing.stations[0]!;
  const azimuth = ((lens.yaw - Math.atan2(lens.x - post!.x, lens.z - post!.z)) * 180) / Math.PI;
  expect(azimuth).toBeGreaterThan(-56);
  expect(azimuth).toBeLessThan(-33);
});
