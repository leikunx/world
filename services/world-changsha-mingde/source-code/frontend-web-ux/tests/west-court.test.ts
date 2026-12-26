import { expect, test } from "bun:test";
import type { Builder } from "../src/kit";
import { schools, levelY } from "../src/school-plan";
import { middleEnd, splitGable } from "../src/middle-wing";
import {
  masts,
  plinth,
  planters,
  middleCourt,
  westLane,
  yellowStripe,
  courtKerbs,
} from "../src/west-court-plan";
import { allowed, cameraBlocked, initial, readSave, surface } from "../src/navigation";
import { trees } from "../src/plantings";
import { landscapeRevision } from "../src/edition";
import { gap, line } from "../src/site";

const mid = schools.find((s) => s.name === middleCourt)!;
const center = (mid.face + mid.rear) / 2;
test("the short middle wing has one recessed casement on each floor behind a split parapet", () => {
  expect(
    schools.filter((s) => s.name.startsWith("乐诚堂") && s !== mid && s.left < mid.left - 5),
  ).toHaveLength(2);
  for (const low of [false, true]) {
    const parts: {
      shape: string;
      color: number;
      x: number;
      y: number;
      z: number;
      w: number;
      h: number;
      d: number;
      yaw: number;
      finish?: string;
    }[] = [];
    const b = {
      low,
      add(
        shape: string,
        color: number,
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        d: number,
        yaw = 0,
        finish?: string,
      ) {
        parts.push({ shape, color, x, y, z, w, h, d, yaw, finish });
      },
      box(...values: Parameters<Builder["box"]>) {
        (this as unknown as Builder).add("block", ...values);
      },
      beam() {},
    } as unknown as Builder;
    middleEnd(b, mid);
    splitGable(b, mid);
    const panes = parts.filter((p) => p.finish === "glass");
    expect(panes).toHaveLength(mid.n);
    for (const [i, pane] of panes.entries()) {
      expect(pane.y).toBeGreaterThan(levelY(i));
      expect(pane.y + pane.h).toBeLessThan(levelY(i + 1));
      expect(pane.z).toBeCloseTo(panes[0]!.z);
      expect(pane.d).toBeLessThan(0.2);
      expect(pane.w).toBeGreaterThan(2);
      expect(pane.yaw).toBeCloseTo(-Math.PI / 2);
    }
    const slopes = parts.filter((p) => p.shape === "gableSlope");
    expect(slopes).toHaveLength(2);
    const [a, c] = slopes;
    expect(a!.yaw).toBe(0);
    expect(c!.yaw).toBeCloseTo(Math.PI);
    expect(c!.z - c!.d / 2 - a!.z - a!.d / 2).toBeGreaterThan(2);
    const pipe = parts.find((p) => p.y > 19 && p.h > 1.6 && p.z > center && p.w > 0.5)!;
    expect(pipe.z - pipe.d / 2).toBeGreaterThan(a!.z + a!.d / 2);
    expect(pipe.z + pipe.d / 2).toBeLessThan(c!.z - c!.d / 2);
    expect(
      parts.some(
        (p) => p.color === 0x282327 && p.d > 12 && p.y < levelY(1) && p.y + p.h > levelY(1),
      ),
    ).toBeTrue();
  }
  expect(cameraBlocked(mid.left - 0.51, 4.05, center)).toBeTrue();
  for (const z of [mid.face + 1.1, mid.rear - 1.1])
    for (const dx of [-0.8, 0, 0.8]) expect(allowed(mid.left + dx, z)).toBeTrue();
});
test("three masts and clipped hedges are solid without cutting off the walkway or displacing old stamps", () => {
  expect(masts).toHaveLength(3);
  expect(new Set(masts.map((p) => p.z)).size).toBe(3);
  expect(masts[1]!.height).toBeGreaterThan(masts[0]!.height);
  for (const { x, z } of [plinth, ...masts, ...planters]) {
    expect(allowed(x, z)).toBeFalse();
    const old = {
      ...initial(),
      x,
      z,
      visited: ["gate"],
      v: 1,
      layout: 6,
      landscape: 5, // Last version without the flag terrace.
    };
    const restored = readSave(JSON.stringify(old));
    expect(restored?.visited).toEqual(["gate"]);
    expect(allowed(restored!.x, restored!.z)).toBeTrue();
    expect(Math.hypot(restored!.x - x, restored!.z - z)).toBeLessThanOrEqual(3.01);
  }
  for (const { x, z, height } of masts) {
    expect(allowed(x, z, height - 1)).toBeFalse();
    expect(allowed(x, z, height + 0.3)).toBeTrue();
  }
  for (let z = -39; z < -27; z += 0.25) expect(allowed(4, z)).toBeTrue();
  expect(
    trees.some((t) => t.x > -14 && t.x < 4 && Math.abs(t.z - plinth.z) < t.r + 4.1),
  ).toBeFalse();
});
test("the yellow marking follows every bend and the kerbs give way at the inner courts", () => {
  const road = line(470178147);
  for (const segment of yellowStripe)
    for (const end of segment) {
      const distance = Math.min(...road.slice(1).map((p, i) => gap(...end, road[i]!, p)));
      expect(distance).toBeCloseTo(1.48, 2);
    }
  for (const z of [-53, -33, -15]) {
    for (const [a, b] of courtKerbs) expect(a[1] <= z && b[1] >= z).toBeFalse();
  }
  for (let z = -62; z <= -2; z += 0.25) expect(allowed(...westLane(z))).toBeTrue();
});

test("each end of the west court keeps a clear landing for a returning walker", () => {
  const stems = trees.filter((t) => t.plot === "Q" && t.number !== undefined);
  expect(stems).toHaveLength(2);
  for (const { x, z } of stems) {
    const state = {
      ...initial(),
      v: 1,
      layout: 6,
      landscape: 5,
      x,
      z,
      visited: ["gate"],
      yaw: 1.7,
    };
    expect(allowed(x, z)).toBeFalse();
    const moved = readSave(JSON.stringify(state));
    expect(moved).toMatchObject({ visited: state.visited, yaw: 1.7, flying: false });
    expect(allowed(moved!.x, moved!.z)).toBeTrue();
    expect(Math.hypot(moved!.x - x, moved!.z - z)).toBeLessThan(1);
    expect(readSave(JSON.stringify({ ...state, landscape: landscapeRevision }))).toBeUndefined();
  }
});
test("the kerb rises by a single small step and the lane stays level", () => {
  for (const [a, b] of courtKerbs) {
    const x = (a[0] + b[0]) / 2,
      z = (a[1] + b[1]) / 2;
    expect(allowed(x, z)).toBeTrue();
    expect(surface(x, z)).toBeCloseTo(0.188, 4);
    for (const side of [-0.18, 0.18]) expect(surface(x + side, z)).toBeCloseTo(0.095, 4);
  }
  for (const z of [-53, -33, -15]) expect(surface(...westLane(z, -3.88))).toBeCloseTo(0.095, 4);
});

test("a full-width path remains at the south hedge on the R19 approach", () => {
  // The hedge and the player capsule must clear each other on both edges of the path.
  for (let x = 4; x <= 11.5; x += 0.125) {
    const center = -24 - (x + 6) / 44;
    for (const offset of [-0.75, 0, 0.75]) expect(allowed(x, center + offset)).toBeTrue();
  }
});
