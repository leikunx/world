import { expect, test } from "bun:test";
import { Matrix4, MeshBasicMaterial, Vector3 } from "three";
import { laterBend } from "../src/edition";
import { deckTop, flights, lengthOf, northHalf, pitchY } from "../src/field-plan";
import { offset, track } from "../src/fixtures";
import { grounds } from "../src/grounds";
import { Builder, type Library } from "../src/kit";
import { footstep, initial, surface } from "../src/navigation";
import { trees } from "../src/plantings";
import { line, local, theta, type Point } from "../src/site";
import { placeWhite } from "../src/white-layout";

const stair = flights.find(({ dx }) => dx === 1)!;
const lip = offset(track, stair.u, stair.v);
const [junction, corner, approach] = line(470178192);
const frontWalk = line(470178230);
const connection = [lip, approach!, corner!, junction!, frontWalk.at(-2)!];

function samples(path: Point[]) {
  return path.slice(1).flatMap(([x, z], i) => {
    const [a, b] = path[i]!;
    const count = Math.ceil(Math.hypot(x - a, z - b) / 0.12);
    return Array.from(
      { length: count },
      (_, j): Point => [a + ((x - a) * (j + 1)) / count, b + ((z - b) * (j + 1)) / count],
    );
  });
}

function pavingAt(parts: Matrix4[]) {
  const slabs = parts.map((part) => ({
    inverse: part.clone().invert(),
    top: new Vector3(0, 0.5, 0).applyMatrix4(part).y,
  }));
  const local = new Vector3();
  return ([x, z]: Point) =>
    slabs.reduce((top, slab) => {
      local.set(x, 0, z).applyMatrix4(slab.inverse);
      return Math.abs(local.x) <= 0.500001 && Math.abs(local.z) <= 0.500001
        ? Math.max(top, slab.top)
        : top;
    }, -Infinity);
}

test("paving runs from the north stair lip to the mapped front walk in both detail levels and the white model", () => {
  expect(junction).toEqual(frontWalk.at(-1));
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
  const passes = [pavingAt(white)];
  for (const low of [true, false]) {
    const b = new Builder({ materials } as unknown as Library, low);
    grounds(b);
    passes.push(
      pavingAt(
        [...b.items.values()]
          .filter(({ mat }) => mat.name === "path")
          .flatMap(({ matrices }) => matrices),
      ),
    );
  }
  for (const topAt of passes) {
    expect(topAt(frontWalk.at(-2)!)).toBeGreaterThan(0);
    if (!laterBend) {
      expect(topAt(lip)).toBe(-Infinity);
      expect(topAt([-44, -127])).toBe(-Infinity);
      continue;
    }
    for (const side of [-1, 0, 1]) {
      const edge = offset(track, stair.u + 0.02, stair.v + side * (northHalf - 0.01));
      expect(topAt(edge)).toBeCloseTo(deckTop, 6);
    }
    for (const p of samples(connection)) expect(topAt(p), String(p)).toBeGreaterThan(0);
    for (const { x, z, h } of trees) {
      if (x < -56 || x > -32 || z < -132 || z > -128.5) continue;
      const trunkRadius = h * 0.028;
      for (const dx of [-trunkRadius, trunkRadius])
        for (const dz of [-trunkRadius, trunkRadius])
          expect(topAt([x + dx, z + dz]), String([x, z])).toBe(-Infinity);
    }
  }
});

test("the existing stair and its mapped upper approach remain walkable in both directions", () => {
  const bottom = offset(track, stair.u - lengthOf(stair) - 0.4, stair.v);
  const path = [bottom, ...connection];
  const state = { ...initial(), x: bottom[0], z: bottom[1] };
  expect(surface(...bottom)).toBeCloseTo(pitchY, 6);
  for (const p of [...samples(path), ...samples(path.slice().reverse())]) {
    const previous = surface(state.x, state.z);
    expect(footstep(state, ...p), String(p)).toBeTrue();
    expect(Math.abs(surface(...p) - previous)).toBeLessThan(0.151);
  }
  expect([state.x, state.z]).toEqual([...bottom]);
});
