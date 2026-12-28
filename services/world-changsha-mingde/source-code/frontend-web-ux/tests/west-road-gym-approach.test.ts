import { expect, test } from "bun:test";
import { Matrix4, MeshBasicMaterial, Vector3 } from "three";
import { laterBend, revisedGround } from "../src/edition";
import { grounds } from "../src/grounds";
import { Builder, type Library } from "../src/kit";
import { footstep, initial, surface } from "../src/navigation";
import { line, local, theta, type Point } from "../src/site";
import { placeWhite } from "../src/white-layout";

function pathTop(slabs: Matrix4[], [x, z]: Point) {
  const point = new Vector3();
  const heights = slabs.flatMap((slab) => {
    point.set(x, 0, z).applyMatrix4(slab.clone().invert());
    if (Math.abs(point.x) > 0.5 || Math.abs(point.z) > 0.5) return [];
    return [point.set(0, 0.5, 0).applyMatrix4(slab).y];
  });
  return Math.max(...heights);
}

test("the current court apron reaches the gym crosswalk in both detail levels and the white model", () => {
  const materials = Object.fromEntries(
    ["grass", "plain", "asphalt", "path", "plaza", "paving", "shadow"].map((name) => [
      name,
      new MeshBasicMaterial({ name }),
    ]),
  );
  const white: Matrix4[] = [];
  placeWhite({}, (key, color, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, angle = 0) => {
    if (key !== "slab" || color !== 0xe8e7de) return;
    const [u, v] = local([x, z]);
    white.push(
      new Matrix4()
        .makeRotationY(angle + theta)
        .scale(new Vector3(w, h, d))
        .setPosition(u, y, v),
    );
  });
  const levels = [white];
  for (const low of [true, false]) {
    const b = new Builder({ materials } as unknown as Library, low);
    grounds(b);
    levels.push(
      [...b.items.values()]
        .filter(({ mat, shape }) => mat.name === "path" && shape === "block")
        .flatMap(({ matrices }) => matrices),
    );
  }
  for (const slabs of levels) {
    for (const p of [
      [-14, -23],
      [-14, -10],
      [-16.8, 2.98],
      [-10.05, 2.98],
    ] as const) {
      const top = pathTop(slabs, p);
      if (revisedGround) expect(top).toBeCloseTo(0.063, 6);
      else expect(top).toBe(-Infinity);
    }
    if (laterBend) expect(pathTop(slabs, [-14, 3.1])).toBeCloseTo(0.095, 6);
    expect(pathTop(slabs, [-7, -10])).toBe(-Infinity);
    expect(pathTop(slabs, [-14, -29.1])).toBe(-Infinity);
  }
});

test("walkers can turn from the teaching road onto the gym crosswalk and return", () => {
  const westRoad = line(470178147);
  const [, northJunction] = line(470178259);
  const [southJunction] = line(470178227);
  expect(westRoad[1]).toEqual(northJunction);
  expect(westRoad[8]).toEqual(southJunction);
  const route: Point[] = [...westRoad.slice(0, 9), [-14, 4.9]];
  const [x, z] = route[0]!;
  const state = { ...initial(), x, z };
  for (const path of [route, [...route].reverse()]) {
    for (const [endX, endZ] of path.slice(1)) {
      const { x, z } = state;
      const dx = endX - x;
      const dz = endZ - z;
      const steps = Math.ceil(Math.hypot(dx, dz) / 0.12);
      for (let i = 1; i <= steps; i++) {
        const next: Point = [x + (dx * i) / steps, z + (dz * i) / steps];
        const floor = surface(state.x, state.z);
        expect(footstep(state, ...next), String(next)).toBeTrue();
        expect(Math.abs(surface(...next) - floor)).toBeLessThan(0.06);
      }
    }
  }
  expect([state.x, state.z]).toEqual([x, z]);
});
