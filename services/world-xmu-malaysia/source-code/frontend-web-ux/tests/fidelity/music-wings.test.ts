import { expect, test } from "bun:test";
import { foyer } from "../../src/indoor/foyer";
import { backstage } from "../../src/indoor/backstage";
import { accessible } from "../../src/indoor/motion";

test("VT176 has two timber-clad piers beyond the round ones, glass returns and an exterior arcade", () => {
  const r = foyer("168");
  for (const side of [-1, 1]) {
    const column = r.pieces.find(
      (p) =>
        p.finish === "oak" &&
        p.form === "box" &&
        p.h > 3 &&
        p.w > 0.65 &&
        p.x * side > 4 &&
        p.x * side < 8,
    );
    expect(column).toBeDefined();
    expect(accessible(r, column!.x, column!.z)).toBeNull();
    expect(
      r.pieces.some(
        (p) =>
          p.finish === "glass" &&
          p.x * side > 4 &&
          p.x * side < 9 &&
          p.h > 3 &&
          Math.abs(p.yaw) > 1.1,
      ),
    ).toBe(true);
    const arcs = r.pieces.filter(
      (p) => p.finish === "chalk" && p.x * side > 4 && p.z > 3 && Math.abs(p.roll) > 0.1,
    );
    expect(arcs.length).toBeGreaterThan(24);
  }
});
test("VT183 and VT184 have paneled turns, pendant rows and different end features", () => {
  const r = foyer("174");
  // Inspect the two bends in their original local arc coordinates.
  const pieces = r.pieces
    .filter((p) => p.z < -12.921)
    .map((p) => {
      const sign = Math.sign(p.x),
        u = Math.abs(p.x) - 7.231014618503,
        v = p.z - -7.105007464625;
      const a = Math.PI / 2 - (4.5 * 1.294) / 74;
      return {
        ...p,
        x: sign * (u * Math.cos(a) - v * Math.sin(a)),
        z: u * Math.sin(a) + v * Math.cos(a),
      };
    });
  for (const sign of [-1, 1]) {
    const shades = pieces.filter(
      (p) =>
        p.form === "drum" &&
        p.finish === "warm" &&
        p.x * sign > 4 &&
        p.y > 2.8 &&
        p.y < 4.15 &&
        p.w > 0.27 &&
        p.z > -3.4,
    );
    expect(shades.length).toBeGreaterThanOrEqual(6);
  }
  expect(pieces.some((p) => p.x < -13 && p.h > 2.3 && p.finish === "glass" && p.z < -3.45)).toBe(
    true,
  );
  expect(pieces.some((p) => p.x < -19 && p.finish === "screen" && p.w > 1)).toBe(true);
  expect(
    pieces.some(
      (p) => p.x < -12 && p.form === "drum" && p.finish === "steel" && p.h > 0.5 && p.y < 0.55,
    ),
  ).toBe(true);
  expect(pieces.filter((p) => p.x > 4 && p.x < 11 && p.finish === "leaf").length).toBeGreaterThan(
    4,
  );
});
test("VT180 sees a continuous side passage, a marble plinth and the window grille through the curtain gap", () => {
  const r = backstage("171");
  expect(r.pieces.some((p) => p.z > 5 && p.finish === "polishedTile")).toBe(true);
  expect(r.pieces.some((p) => p.z > 7.5 && p.finish === "black" && p.h > 2)).toBe(true);
  expect(r.pieces.some((p) => p.z > 8 && p.finish === "marble" && p.y < 1)).toBe(true);
  expect(accessible(r, -2.98, 2.53)).toBe(0);
  expect(accessible(r, -2.98, 3.18)).toBeNull();
});
test("VT179: the light follows the curved cove on both sides and is exposed to the visitor", () => {
  const r = backstage("170");
  for (const side of [-1, 1]) {
    const band = r.pieces.filter(
      (p) => p.finish === "warm" && p.z * side > 1 && p.w < 1 && p.y > 2.8 && p.y < r.height,
    );
    expect(band.length).toBeGreaterThanOrEqual(13);
    expect(Math.max(...band.map((p) => p.y)) - Math.min(...band.map((p) => p.y))).toBeGreaterThan(
      0.25,
    );
    expect(band.filter((p) => Math.abs(p.roll) > 0.08).length).toBeGreaterThan(4);
  }
});
test("VT176: two pairs of columns surround the lens, with the entrance behind and both timber piers visible", () => {
  const r = foyer("168"),
    eye = r.stations[0]!;
  const columns = r.pieces.filter(
    (p) => p.form === "drum" && p.h > 4 && p.finish === "chalk" && Math.abs(p.x) < 3.6,
  );
  expect(columns).toHaveLength(4);
  expect(accessible(r, eye.x, eye.z)).toBe(0);
  const az = (p: { x: number; z: number }) =>
    Math.abs((Math.atan2(p.x - eye.x, eye.z - p.z) * 180) / Math.PI);
  for (const sign of [-1, 1]) {
    const pair = columns.filter((c) => c.x * sign > 0).sort((a, b) => a.z - b.z);
    expect(pair).toHaveLength(2);
    for (const [n, p] of pair.entries()) {
      expect(accessible(r, p.x, p.z)).toBeNull();
      expect(Math.abs(az(p) - (n ? 135 : 45))).toBeLessThan(5.5);
      const diameter =
        (Math.asin((p.w * 0.5) / Math.hypot(p.x - eye.x, p.z - eye.z)) * 360) / Math.PI;
      expect(diameter).toBeGreaterThan(14);
      expect(diameter).toBeLessThan(21);
    }
    const pier = r.pieces.find(
      (p) => p.finish === "oak" && p.x * sign > 4 && p.x * sign < 8 && p.h > 3 && p.w > 0.65,
    )!;
    expect(Math.abs(az(pier) - 76)).toBeLessThan(4);
    for (const object of r.stops) {
      if (object.top < 1.2 || object.bottom > 1.6 || object.x * sign < 0) continue;
      const a = Math.cos(object.yaw),
        b = Math.sin(object.yaw);
      for (let k = 0; k < 86; k++) {
        const x = eye.x + ((pier.x - eye.x) * k) / 100 - object.x,
          z = eye.z + ((pier.z - eye.z) * k) / 100 - object.z;
        if (
          object.round
            ? Math.hypot(x, z) < object.w / 2
            : Math.abs(a * x - b * z) < object.w / 2 && Math.abs(a * z + b * x) < object.d / 2
        )
          throw Error("Timber pier hidden behind " + object.x + ", " + object.z);
      }
    }
  }
  for (let z = -1; z < 7.6; z += 0.035) expect(accessible(r, 0, z)).toBe(0);
});
test("VT176: look past both timber piers towards the lateral glazing, then turn towards the stage", () => {
  const lobby = foyer("168"),
    left = foyer("174"),
    right = foyer("175");
  // VT176 shows angled front glazing, then the *side* of the building across
  // both ends of the lobby. The direction to the stage follows the side.
  for (const side of [-1, 1]) {
    const station = (side < 0 ? left : right).stations[0]!;
    expect(station.z).toBeLessThan(-8);
    expect(Math.cos(station.yaw)).toBeGreaterThan(0.94);
    const wall = lobby.pieces.filter(
      (p) =>
        p.finish === "glass" &&
        p.x * side > 9 &&
        p.z >= -2.6 &&
        p.z < 5.5 &&
        Math.abs(Math.sin(p.yaw)) > 0.95 &&
        p.h > 4,
    );
    expect(wall.length).toBeGreaterThanOrEqual(6);
    for (const z of [-2, 0.4, 1.35, 3.6, 4.7]) {
      const panel = wall.find((p) => Math.abs(p.z - z) < p.w / 2);
      expect(panel).toBeDefined();
      expect(accessible(lobby, panel!.x, z)).toBeNull();
    }
    const arches = lobby.pieces.filter(
      (p) =>
        p.finish === "chalk" && Math.abs(p.roll) > 0.1 && p.x * side > 11 && p.z < 6 && p.z > -3,
    );
    expect(arches.length).toBeGreaterThanOrEqual(24);
    for (let z = -12; z < 2; z += 0.05) expect(accessible(lobby, side * 7.46, z)).toBe(0);
  }
});

test("VT176: one polished floor crosses the entrance, with inlaid stone and planters at the glass", () => {
  const r = foyer("168");
  // No opaque trim covering the centre or the path already defined by the floor.
  const trim = r.pieces.filter(
    (p) =>
      p.form === "box" &&
      Math.abs(p.x) < 8 &&
      p.z > -2.2 &&
      p.z < 6.5 &&
      p.h < 0.03 &&
      p.y >= 0 &&
      p.y < 0.015 &&
      Math.max(p.w, p.d) > 1,
  );
  expect(trim).toHaveLength(0);
  expect(r.stoneShader).toBeDefined();
  const pots = r.pieces.filter(
    (p) =>
      p.form === "drum" &&
      p.finish === "black" &&
      p.w > 0.4 &&
      p.y < 0.38 &&
      p.z > 3 &&
      Math.abs(p.x) < 6,
  );
  expect(pots).toHaveLength(2);
  for (const sign of [-1, 1]) {
    const pot = pots.find((p) => p.x * sign > 0)!;
    expect(pot.z).toBeGreaterThan(4.4);
    expect(accessible(r, pot.x, pot.z)).toBeNull();
    for (let x = 0; x < 9.7; x += 0.14) expect(accessible(r, sign * x, 3.629)).toBe(0);
  }
});
