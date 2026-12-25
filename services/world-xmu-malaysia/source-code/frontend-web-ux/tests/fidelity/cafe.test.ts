import { expect, test } from "bun:test";
import { join } from "node:path";
import { cafe } from "../../src/indoor/cafe";
import { advance, accessible, spawn, restorePose, type Location } from "../../src/indoor/motion";
import { trips } from "./room-plans";

const room = cafe();
test("the three starts are separate from the five local camera records and their walking proof", async () => {
  const dataset = join(import.meta.dir, "../../../../test/dataset");
  const item = (await Bun.file(join(dataset, "补证沿革-02.json")).json()).补证["211"];
  expect(item.门前或室内实走).toBe(true);
  const shots = Object.values(item.取景) as { 定点实拍: { 站位: Location }; 原图SHA256: string }[];
  expect(shots).toHaveLength(5);
  expect(new Set(shots.map((s) => s.原图SHA256)).size).toBe(5);
  for (const shot of shots) {
    const pose = shot.定点实拍.站位;
    expect(restorePose(room, JSON.stringify({ id: room.id, ...pose }))).toEqual(pose);
  }
  expect(trips["211"]!.slice(0, 3).map((a) => a[0])).toEqual(item.待补转实证["动作-1"].实走.碰撞);
  expect(room.alternateEntries).toHaveLength(2);
  for (const [i, name] of ["aisle", "shopfront", "banquette"].entries()) {
    const photo = item.取景["211-" + name].定点实拍.站位;
    const pose = spawn(room, i);
    for (const k of ["x", "z", "yaw", "pitch", "floor"] as const)
      expect(pose[k]).toBeCloseTo(photo[k], 8);
    expect(restorePose(room, JSON.stringify({ id: "216", ...pose }))).toBeUndefined();
  }
  expect(() => spawn(room, 3)).toThrow();
});
test("cafe approach, lobby and inside walks cannot pass closed glazing", () => {
  for (const [start, z, sign] of [
    [0, -4.92, -1],
    [1, -4.92, 1],
    [2, 4.92, -1],
  ] as const) {
    const p = spawn(room, start);
    p.yaw = sign > 0 ? Math.PI : 0;
    const first = p.z;
    for (let i = 0; i < 120; i++) advance(room, p, 1, 0, 0.091, true);
    expect(Math.abs(p.z - first)).toBeGreaterThan(1.5);
    expect((z - p.z) * sign).toBeGreaterThanOrEqual(0.279);
    expect((z - p.z) * sign).toBeLessThan(0.36);
    expect(accessible(room, p.x, z)).toBeNull();
  }
  expect(accessible(room, 0.214, 2.385)).toBeNull();
  expect(accessible(room, -2.311, -0.131)).toBeNull();
  expect(accessible(room, 0.531, 4.337)).toBeNull();
  expect(accessible(room, -1.12, 4.11)).toBe(0);
});
test("the café front has paired handles, a blue sign, track heads and two small tables at the bench", () => {
  const glass = room.pieces.filter((p) => p.finish === "glass" && p.w > 6);
  expect(glass).toHaveLength(2);
  const letters = room.pieces.find((p) => p.text === "ZUS COFFEE" && p.z < -4.92);
  expect(letters?.x).toBeGreaterThan(0.9);
  const pulls = room.pieces.filter(
    (p) => p.form === "drum" && p.finish === "chrome" && p.z < -4.93 && p.h > 0.47,
  );
  expect(pulls).toHaveLength(2);
  expect(pulls.every((p) => p.x < 0)).toBe(true);
  const lights = room.pieces.filter(
    (p) => p.form === "drum" && p.finish === "lamp" && p.y > 3 && Math.abs(p.z) < 4.5,
  );
  expect(lights.filter((p) => p.x < 0).length).toBeGreaterThanOrEqual(4);
  expect(lights.filter((p) => p.x > 0).length).toBeGreaterThanOrEqual(4);
  expect(
    room.pieces.filter((p) => p.finish === "ivory" && p.form === "drum" && p.z > 4 && p.w > 0.48),
  ).toHaveLength(2);
  expect(room.pieces.some((p) => p.finish === "warm" && p.y < 1.2 && p.d > 2)).toBe(true);
});
