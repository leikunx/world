import { expect, test } from "bun:test";
import { landing } from "../../src/indoor/lingyun-flat";
import { accessible, restorePose, spawn } from "../../src/indoor/motion";
import { rad } from "../../src/indoor/layout";

test("VT218 faces the right-hand desk, VT219 the window in the other bay", () => {
  const r = landing("201"),
    [one, two] = r.stations;
  expect(one!.photo).toBe("VT218");
  expect(two!.photo).toBe("VT219");
  expect(one!.x).toBeGreaterThan(1.255);
  expect(two!.x).toBeLessThan(1.158);
  for (const p of [one!, two!]) {
    expect(accessible(r, p.x, p.z)).toBe(0);
    expect(restorePose(r, JSON.stringify({ ...p, id: "201" }))).toBeDefined();
  }
  const angle = (x: number, z: number) => {
    const a = Math.atan2(x - one!.x, one!.z - z) + one!.yaw;
    return Math.atan2(Math.sin(a), Math.cos(a));
  };
  expect(Math.abs(angle(4.01, -0.552))).toBeLessThan(rad(10));
  expect(Math.abs(angle(2.145, 0.968) - rad(117))).toBeLessThan(rad(7));
  const keep = spawn(r);
  expect(keep.x).toBe(-0.152);
  expect(keep.z).toBe(-0.384);
  expect(keep.yaw).toBeCloseTo(Math.PI / 2 - 0.118, 7);
  expect(restorePose(r, JSON.stringify({ id: "201", ...keep }))).toEqual(keep);
});

test("the short cabinet to the left of the open bedroom leaf has twin brass pulls and a drawer", () => {
  const r = landing("201");
  const cabinet = r.pieces.find(
    (p) => p.finish === "merbau" && p.z > 0.35 && p.x > 2.69 && p.x < 3.57,
  );
  expect(cabinet).toBeDefined();
  expect(accessible(r, cabinet!.x, cabinet!.z)).toBeNull();
  const trim = r.pieces.filter(
    (p) => p.finish === "brass" && Math.abs(p.x - cabinet!.x) < 0.41 && p.z < 0.41 && p.z > 0.31,
  );
  expect(trim.filter((p) => p.h > p.w)).toHaveLength(2);
  expect(trim.filter((p) => p.w > p.h)).toHaveLength(2);
  expect(accessible(r, 2.145, 0.627)).toBe(0);
});
test("the hall table has a timber apron and four wooden feet visible from the lounge", () => {
  const r = landing("200");
  const feet = r.pieces.filter(
    (p) =>
      p.finish === "oak" &&
      p.y < 0.38 &&
      p.h > 0.6 &&
      p.x > 3.85 &&
      p.x < 6.08 &&
      p.z > 2.28 &&
      p.z < 3.07,
  );
  expect(feet).toHaveLength(4);
  expect(
    r.pieces.some(
      (p) => p.finish === "maple" && p.h > 0.06 && p.w > 1.96 && p.z > 2.28 && p.z < 2.5,
    ),
  ).toBe(true);
});

test("the metal handle on the entry leaf is visible between both jambs from the one-bed bay", () => {
  const r = landing("201"),
    lens = r.stations[0]!;
  const handle = r.pieces.find(
    (p) => p.finish === "chrome" && p.z > 2.89 && p.z < 3.092 && p.y > 0.9 && p.y < 1.12,
  );
  expect(handle).toBeDefined();
  for (const z of [0.912, 1.04]) {
    const t = (z - lens.z) / (handle!.z - lens.z);
    const x = lens.x + t * (handle!.x - lens.x);
    expect(x).toBeGreaterThan(1.67);
    expect(x).toBeLessThan(2.608);
  }
});

test("VT216: sockets sit on wall returns, clear of both open bedroom and sitting-room doors", () => {
  const r = landing("199");
  const sockets = r.pieces.filter(
    (p) => p.finish === "putty" && p.y === 0.427 && p.w === 0.197 && p.z > 1,
  );
  expect(sockets).toHaveLength(3);
  for (const p of sockets)
    for (const dx of [-0.098, 0, 0.098]) {
      expect(
        r.stops.some(
          (s) =>
            Math.abs(s.z - 0.968) < 0.01 &&
            s.bottom <= p.y &&
            s.top >= p.y &&
            Math.abs(s.z + s.d / 2 - p.z + p.d / 2) < 0.003 &&
            Math.abs(s.x - p.x - dx) < s.w / 2,
        ),
      ).toBe(true);
    }
});

test("VT216: a visitor can see the back of the chair through the first door, with the bed visible through the other", () => {
  const r = landing("199"),
    lens = r.stations[0]!;
  expect(spawn(r)).toMatchObject({ x: 1.824, z: 2.026, yaw: 0.694 });
  const back = r.pieces.find(
    (p) => p.finish === "#353436" && p.y > 0.73 && p.x < 0 && p.z < 0 && p.h > 0.29,
  )!;
  const cushion = r.pieces.find((p) => p.finish === "#51525b" && p.x > 1.5)!;
  expect(back).toBeDefined();
  expect(cushion).toBeDefined();
  const atJamb = (x: number, z: number) =>
    lens.x + ((lens.z - 1.052) * (x - lens.x)) / (lens.z - z);
  for (const dz of [-0.12, 0, 0.12]) {
    const x = atJamb(back.x, back.z + dz);
    expect(x).toBeGreaterThan(-0.38);
    expect(x).toBeLessThan(0.61);
  }
  expect(atJamb(cushion.x, cushion.z)).toBeGreaterThan(1.68);
  expect(atJamb(cushion.x, cushion.z)).toBeLessThan(2.6);
  expect(accessible(r, lens.x, lens.z)).toBe(0);
});
