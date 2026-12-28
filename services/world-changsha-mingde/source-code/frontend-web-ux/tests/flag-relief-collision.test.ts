import { expect, test } from "bun:test";
import { landscapeRevision, revisedGround } from "../src/edition";
import { northCourtGuidePoints } from "../src/north-court-plan";
import {
  airBase,
  allowed,
  cameraBlocked,
  initial,
  move,
  obstacles,
  readSave,
} from "../src/navigation";
import { clear, unobstructed } from "../src/path";
import { flagReliefParts, planters } from "../src/west-court-plan";

const wallCenter = { x: 10.592716049382716, z: -34.435 };

test("only the current edition registers the relief wall in the collision grid", () => {
  const { x, z } = wallCenter;
  expect(allowed(x, z)).toBe(!revisedGround);
  expect(allowed(x, z, 1.2)).toBe(!revisedGround);
  expect(flagReliefParts).toHaveLength(revisedGround ? 54 : 0);

  for (const { x, y, z, w, h, d, yaw } of flagReliefParts) {
    expect(obstacles).toContainEqual({
      x,
      z,
      rx: w / 2 + 0.31,
      rz: d / 2 + 0.31,
      lo: y,
      hi: y + h,
      c: Math.cos(yaw),
      s: Math.sin(yaw),
    });
  }
});

test.skipIf(!revisedGround)("walking and low flight stop at the wall and all bay joins", () => {
  const coping = flagReliefParts.filter(({ color }) => color === 0xbeaf9d);
  const middle = coping[4]!;
  const { x, y, z, h } = middle;
  const over = y + h - airBase + 0.01;
  expect(allowed(x, z, over - 0.02)).toBeFalse();
  expect(allowed(x, z, over)).toBeTrue();
  expect(cameraBlocked(x, y + h - 0.01, z)).toBeTrue();
  expect(cameraBlocked(x, y + h + 0.17, z)).toBeFalse();
  expect(unobstructed([x - 1, z], [x + 1, z])).toBeFalse();

  for (const { x, z, w, yaw } of coping.slice(0, -1)) {
    const edge = (w - 0.025) / 2;
    const u = x + Math.cos(yaw) * edge;
    const v = z - Math.sin(yaw) * edge;
    expect(allowed(u, v)).toBeFalse();
    expect(allowed(u, v, 1.2)).toBeFalse();
  }

  for (const side of [-1, 1]) {
    for (const altitude of [0, 1.05]) {
      const st = {
        ...initial(),
        x: x + side * 1.02,
        z,
        yaw: (-side * Math.PI) / 2,
        altitude,
        flying: altitude > 0,
      };
      expect(allowed(st.x, st.z, altitude)).toBeTrue();
      for (let i = 0; i < 12; i++) move(st, 0.1, 1, 0, 0, true);
      expect((st.x - x) * side).toBeGreaterThan(0.3);
      expect((st.x - x) * side).toBeLessThan(1);
    }
  }
  const flyer = { ...initial(), x: x - 1.02, z, yaw: Math.PI / 2, altitude: over, flying: true };
  move(flyer, 0.1, 1, 0, 0);
  expect(flyer.x).toBeGreaterThan(x + 0.5);
});

test.skipIf(!revisedGround)(
  "both flag terrace gaps and the established north and south routes stay clear",
  () => {
    for (let i = 0; i < planters.length - 1; i++) {
      const a = planters[i]!;
      const b = planters[i + 1]!;
      const z = (a.z + a.d / 2 + b.z - b.d / 2) / 2;
      expect(clear([4, z], [9.65, z])).toBeTrue();
    }
    for (let i = 1; i < northCourtGuidePoints.length; i++) {
      expect(clear(northCourtGuidePoints[i - 1]!, northCourtGuidePoints[i]!)).toBeTrue();
    }
    for (const offset of [-0.75, 0, 0.75]) {
      const z = (x: number) => -24 - (x + 6) / 44 + offset;
      expect(clear([4, z(4)], [11.5, z(11.5)])).toBeTrue();
    }
  },
);

test("the existing save loader still restores clear poses in the supported layouts", () => {
  const template = { ...initial(), yaw: 1.2, dusk: true, visited: ["gate"] };
  const poses = [
    { ...template, x: 9.55, z: wallCenter.z },
    { ...template, ...wallCenter, altitude: 1.45, flying: true },
  ];
  if (!revisedGround) poses.push({ ...template, ...wallCenter });
  for (const state of poses) {
    for (const landscape of new Set([undefined, 8, landscapeRevision])) {
      const saved = { ...state, v: 1, layout: 6, landscape };
      expect(readSave(JSON.stringify(saved))).toEqual(state);
    }
  }
});
