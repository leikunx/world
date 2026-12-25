import { expect, test } from "bun:test";
import { swimmingPool } from "../../src/indoor/pool";
import { accessible } from "../../src/indoor/motion";

const lane = swimmingPool("151");
const start = lane.stations.find((s) => s.photo === "VT142")!;
const near = lane.pieces.filter((p) => p.x < -13 && p.z > 23);

test("VT142: the double door faces the marked point across the starting blocks", () => {
  const label = near.find((p) => p.text === "PRAYER ROOM");
  expect(label).toBeDefined();
  const right = Math.atan2(label!.x - start.x, start.z - label!.z) + start.yaw;
  expect(Math.abs((right * 180) / Math.PI + 120.595)).toBeLessThan(1.2);
  expect(
    near.filter(
      (p) =>
        p.finish === "base" &&
        p.h > 2 &&
        p.h < 2.4 &&
        p.w > 0.63 &&
        Math.abs(p.yaw - Math.PI / 2) < 0.001,
    ),
  ).toHaveLength(2);
  expect(near.some((p) => p.finish === "chalk" && p.form === "drum" && p.w > 5 && p.y > 2)).toBe(
    true,
  );
  expect(near.some((p) => p.finish === "glass" && p.z > label!.z)).toBe(true);
  expect(near.some((p) => p.finish === "moss" && p.z > label!.z)).toBe(true);
});
test("the public deck leads to the prayer-room threshold without continuing through the door or pool", () => {
  for (let z = -25.87; z <= 28.43; z += 0.08) expect(accessible(lane, -11.46, z)).toBe(0);
  for (let x = -11.46; x > -16.42; x -= 0.05) expect(accessible(lane, x, 28.43)).toBe(0);
  expect(accessible(lane, -16.9, 28.43)).toBeNull();
  expect(accessible(lane, -17.1, 28.43)).toBeNull();
  expect(accessible(lane, -15, 24.92)).toBeNull();
  expect(accessible(lane, -9.97, 23.1)).toBeNull();
  expect(accessible(lane, -13, 31.68)).toBeNull();
  expect(accessible(lane, -14.5, 25.95)).toBe(0);
});
test("VT142 looks past blocks 6 and 7 towards the prayer room, 2 and 3 towards the bench", () => {
  const plaques = lane.pieces.filter((p) => p.form === "panel" && /^[1-8]$/.test(p.text ?? ""));
  expect(plaques).toHaveLength(24);
  for (let number = 1; number <= 8; number++) {
    const signs = plaques.filter((p) => p.text === String(number));
    expect(signs).toHaveLength(3);
    const x = (4.5 - number) * 2.5;
    expect(signs.every((p) => p.finish === "laneNumber" && Math.abs(p.x - x) < 0.24)).toBe(true);
    expect(accessible(lane, x, 25.381)).toBeNull();
    expect(accessible(lane, x, 26.913)).toEqual(0);
  }
  expect(
    lane.pieces.some(
      (p) => p.finish === "chrome" && p.x > 9.5 && p.z > 21 && p.z < 25 && p.y > 0.2,
    ),
  ).toBe(true);
});
test("the outer edge is a low open rail with planting. The unmarked door remains closed", () => {
  for (let x = -11; x <= 11; x += 0.12) {
    expect(accessible(lane, x, 28.33)).toBe(0);
    expect(accessible(lane, x, 30.92)).toBeNull();
  }
  expect(
    lane.pieces.filter((p) => p.finish === "iron" && p.z > 30.5 && p.h > 0.7 && p.w < 0.09).length,
  ).toBeGreaterThan(45);
  expect(
    lane.pieces.filter((p) => p.finish === "leaf" && p.z > 31 && p.y > 1).length,
  ).toBeGreaterThan(12);
  expect(accessible(lane, 13.75, 29.43)).toBeNull();
  expect(accessible(lane, 12.86, 29.43)).toBe(0);
  expect(lane.pieces.some((p) => p.text?.includes("LIFEGUARD"))).toBe(false);
});

test("VT142: both leaves and the narrow return door are visible between the link posts", () => {
  const doors = near.filter((p) => p.finish === "base" && p.w > 0.63 && p.h > 2 && p.h < 2.4);
  expect(doors).toHaveLength(3);
  const posts = near
    .concat(lane.pieces.filter((p) => p.x >= -13 && p.x < -11.6 && p.z > 24))
    .filter((p) => p.form === "drum" && p.finish === "chalk" && p.w < 0.7 && p.h > 2.4);
  expect(posts.length).toBeGreaterThanOrEqual(3);
  for (const door of doors) {
    for (const part of [-0.32, 0, 0.32]) {
      const dx = door.x + part * door.w * Math.cos(door.yaw) - start.x;
      const dz = door.z - part * door.w * Math.sin(door.yaw) - start.z;
      const distance = Math.hypot(dx, dz);
      for (const p of posts) {
        const x = p.x - start.x,
          z = p.z - start.z;
        const along = (dx * x + dz * z) / distance;
        if (along <= 0 || along >= distance) continue;
        expect(Math.abs(dx * z - dz * x) / distance).toBeGreaterThan(p.w / 2 + 0.018);
      }
    }
  }
});

test("VT142: the crown appears above the link rather than behind the crossbeam", () => {
  const cap = near.find((p) => p.form === "ball" && p.finish === "chalk" && p.w > 6)!;
  const link = near.find((p) => p.form === "box" && p.finish === "slate" && p.y > 2.6 && p.w > 5)!;
  const top = (cap.y + cap.h / 2 - lane.eyeHeight) / Math.abs(cap.x - start.x);
  const edge = (link.y + link.h / 2 - lane.eyeHeight) / (Math.abs(link.x - start.x) - link.w / 2);
  expect(top - edge).toBeGreaterThan(0.013);
});
