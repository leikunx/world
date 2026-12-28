import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { beforeStand, revisedGround } from "../src/edition";
import { drop, fieldCoords, pitchY, rostrum, standSteps } from "../src/field-plan";
import { offset, track } from "../src/fixtures";
import { standDeck } from "../src/hall-stand";
import { Builder, type Library } from "../src/kit";
import { allowed, surface } from "../src/navigation";
import { northStand } from "../src/stand-shape";

function assembly(low: boolean) {
  const materials = Object.fromEntries(
    ["plain", "brick", "stone", "glass"].map((name, id) => [name, { name, id }]),
  );
  return new Builder({ materials } as unknown as Library, low);
}

function volume(b: Builder) {
  const matrices = [...b.items.values()].flatMap((bucket) => bucket.matrices);
  const inverses = matrices.map((matrix) => {
    expect(matrix.determinant()).toBeGreaterThan(0);
    return matrix.clone().invert();
  });
  const point = new Vector3();
  return (u: number, y: number, v: number) => {
    const [x, z] = offset(track, u, v);
    return inverses.some((inverse) => {
      point.set(x, y, z).applyMatrix4(inverse);
      return Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) < 0.5;
    });
  };
}

test("019 rostrum keeps its tread elevations and clears the lower visual volume only in the current model", () => {
  const mid = (rostrum.inner + rostrum.front) / 2;
  for (const low of [true, false]) {
    const b = assembly(low);
    b.atLevel(-drop, (builder) => standDeck(builder, "plain"));
    const occupied = volume(b);
    for (const side of [-1, 1]) {
      for (const { v, y } of standSteps) {
        const point = offset(track, mid, v * side);
        if (!beforeStand) expect(surface(...point)).toBeCloseTo(y - drop);
        expect(occupied(mid, y - drop - 0.034, v * side)).toBeTrue();
        expect(occupied(mid, y - drop + 0.05, v * side)).toBeFalse();
      }
      expect(occupied(mid, 0.52 - drop, side * 7.9)).toBe(!revisedGround);
      expect(occupied(mid, 0.52 - drop, side * 12)).toBe(!revisedGround);
    }
    expect(occupied(rostrum.inner - 0.06, 1.65 - drop, 2.75)).toBe(!revisedGround);
  }
});

test("019 north tower fits two and three tall windows and a split stair inside the existing blocked strip", () => {
  if (!revisedGround) return;
  for (const low of [true, false]) {
    const b = assembly(low);
    northStand(b);
    const occupied = volume(b);
    let gotInner = 0;
    let gotOuter = 0;
    const [glass] = [...b.items.values()].filter(({ mat }) => mat.name === "glass");
    expect(glass!.matrices).toHaveLength(6);
    for (const matrix of glass!.matrices) {
      const { x, y, z } = new Vector3().setFromMatrixPosition(matrix);
      if (y < 0) continue;
      const [, v] = fieldCoords(x, z);
      if (v > -68.85) gotInner++;
      else gotOuter++;
    }
    expect([gotInner, gotOuter]).toEqual([2, 3]);
    const u = -48.38;
    const stop = pitchY + 0.95;
    expect(occupied(u, stop - 0.03, -68.05)).toBeTrue();
    expect(occupied(u, stop - 0.03, -67.45)).toBeTrue();
    expect(occupied(u, stop + 0.03, -67.45)).toBeFalse();
    expect(occupied(u, pitchY + 0.23, -66)).toBeFalse();
    expect(allowed(...offset(track, u, -66))).toBeFalse();
    expect(allowed(...offset(track, -46.3, -66))).toBeTrue();
    expect(b.items.size).toBe(4);
  }
});
