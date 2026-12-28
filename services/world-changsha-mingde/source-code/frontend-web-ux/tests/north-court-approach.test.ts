import { expect, test } from "bun:test";
import { MeshBasicMaterial } from "three";
import { quadrangle } from "../src/courts";
import { laterBend, revisedGround } from "../src/edition";
import { guided } from "../src/guided";
import { Builder, type Library } from "../src/kit";
import { footstep, initial, surface } from "../src/navigation";
import { northCourtApproach } from "../src/north-court-plan";
import { yards } from "../src/plantings";
import type { Point } from "../src/site";
import { trailTrip } from "../src/trails";

if (!revisedGround)
  test("the north gallery apron joins the courtyard paving with planted ground on both sides", () => {
    const materials = Object.fromEntries(
      ["plain", "stone", "grass", "leaves", "paving", "lantern"].map((name) => [
        name,
        new MeshBasicMaterial({ name }),
      ]),
    );
    const { north, south, top } = northCourtApproach;
    for (const low of [true, false]) {
      const builder = new Builder({ materials } as unknown as Library, low);
      quadrangle(builder, yards[0]!);
      quadrangle(builder, yards[1]!);
      function topAt(material: string, x: number, z: number, tint?: number) {
        let highest = -Infinity;
        for (const { mat, matrices, colors } of builder.items.values()) {
          if (mat.name !== material) continue;
          for (const [index, { elements: m }] of matrices.entries()) {
            if (tint !== undefined && colors[index]!.getHex() !== tint) continue;
            if (Math.abs(x - m[12]) > m[0] / 2 + 1e-8 || Math.abs(z - m[14]) > m[10] / 2 + 1e-8)
              continue;
            highest = Math.max(highest, m[13] + m[5] / 2);
          }
        }
        return highest;
      }
      if (laterBend) {
        for (const x of [22.5, 24, 26.5]) {
          for (let z = north; z <= south; z += 0.1) {
            expect(topAt("paving", x, z), String([x, z])).toBeCloseTo(top, 8);
            expect(topAt("paving", x, z, 0xb8bab9), String([x, z])).toBeCloseTo(top, 8);
            expect(topAt("paving", x, z, 0xe1d2ba), String([x, z])).toBe(-Infinity);
            expect(topAt("grass", x, z), String([x, z])).toBe(-Infinity);
            expect(topAt("stone", x, z), String([x, z])).toBe(-Infinity);
            if (z > north) expect(surface(x, z), String([x, z])).toBeCloseTo(top, 8);
          }
          expect(topAt("paving", x, south, 0xb8bab9)).toBeCloseTo(top, 8);
        }
        expect(topAt("plain", 24, yards[0]! - 1.79, 0xb29479)).toBe(-Infinity);
        for (const x of [18, 31]) {
          expect(topAt("plain", x, yards[0]! - 1.79, 0xb29479)).toBeCloseTo(0.163, 8);
        }
        expect(topAt("paving", 6, -61, 0xe1d2ba)).toBeCloseTo(top, 8);
        expect(topAt("stone", 24, yards[0]!, 0xd9cdb7)).toBeCloseTo(0.147, 8);
        expect(topAt("grass", 16, -61)).toBeCloseTo(0.265, 8);
        expect(topAt("grass", 30, -60)).toBeCloseTo(0.265, 8);
      } else {
        expect(topAt("paving", 24, -66)).toBe(-Infinity);
        expect(topAt("grass", 24, -61)).toBeCloseTo(0.265, 8);
      }
      expect(topAt("paving", 24, yards[1]!, 0xe1d2ba)).toBeCloseTo(top, 8);
      expect(topAt("grass", 24, -20)).toBeCloseTo(0.265, 8);
    }
  });

test("a walker can turn from the north gallery onto the court aisle and return", () => {
  const lane: Point[] = revisedGround
    ? [
        [23, -71],
        [23, -67.1],
        [24, -66],
        [29.75, -66],
        [29.75, -41],
      ]
    : [
        [23, -71],
        [23, -54.5],
        [38, -53.9],
      ];
  const start = lane[0]!;
  const state = { ...initial(), x: start[0], z: start[1] };
  for (const walk of [lane, lane.slice().reverse()]) {
    for (const [x, z] of walk.slice(1)) {
      const { x: a, z: b } = state;
      const count = Math.ceil(Math.hypot(x - a, z - b) / 0.06);
      for (let k = 1; k <= count; k++) {
        const point: Point = [a + ((x - a) * k) / count, b + ((z - b) * k) / count];
        const previous = surface(state.x, state.z);
        expect(footstep(state, ...point), String(point)).toBeTrue();
        expect(Math.abs(surface(...point) - previous), String(point)).toBeLessThan(0.171);
      }
    }
  }
  expect([state.x, state.z]).toEqual([...start]);
});

test("R01 and R07 still reach both ends with the existing guided itineraries", () => {
  for (const id of ["R01", "R07"]) {
    for (const reverse of [false, true]) {
      const { start, dest } = trailTrip(id, reverse)!;
      const state = initial(start);
      let arrived = false;
      const walk = guided(
        state,
        dest,
        () => {},
        () => (arrived = true),
      )!;
      let running = true;
      for (let frame = 0; frame < 7200 && running; frame++) running = walk.frame(1 / 60);
      expect(arrived, id + (reverse ? " return" : " outward")).toBeTrue();
    }
  }
});
