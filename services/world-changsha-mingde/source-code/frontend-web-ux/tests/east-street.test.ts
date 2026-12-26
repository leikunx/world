import { expect, test } from "bun:test";
import { gateZ, zebraZ } from "../src/box-junction";
import { setStreets, streetMap } from "../src/district/extent";
import { spans, streetMap as survey } from "../src/district/plan";
import {
  bollardDiameter,
  bollardFoot,
  bollardTop,
  eastBollards,
  eastGateHatching,
  eastStreetPosts,
} from "../src/east-street";
import { landscapeRevision } from "../src/edition";
import { airBase, allowed, cameraBlocked, initial, landOrFly, readSave } from "../src/navigation";

test("the posts follow the outer edge of the school-side hatch and continue through the zebra", () => {
  const span = spans.find(
    ({ road, a, b }) => road.id === 186035992 && a[1] < gateZ && b[1] > gateZ,
  )!;
  const slope = (span.b[0] - span.a[0]) / (span.b[1] - span.a[1]);
  const c = Math.cos(Math.atan(slope)),
    s = Math.sin(Math.atan(slope));
  const centre = span.a[0] + (gateZ - span.a[1]) * slope;
  const lateral = (x: number, z: number) => (x - centre) * c - (z - gateZ) * s;
  let eastEdge = -Infinity;
  eastGateHatching((x, _y, z, w, _h, d, yaw) => {
    for (const side of [-1, 1])
      for (const end of [-1, 1]) {
        const u = x + (side * w * Math.cos(yaw) + end * d * Math.sin(yaw)) / 2;
        const v = z + (end * d * Math.cos(yaw) - side * w * Math.sin(yaw)) / 2;
        const offset = lateral(u, v);
        expect(Math.abs(offset)).toBeLessThan(span.road.width / 2);
        expect(v).toBeLessThan(zebraZ - 3);
        eastEdge = Math.max(eastEdge, offset);
      }
  });
  expect(eastEdge).toBeGreaterThan(3.5);
  expect(eastBollards[0]!.z).toBeLessThan(gateZ - 7);
  expect(eastBollards.at(-1)!.z).toBeGreaterThan(zebraZ + 2.85);
  expect(eastBollards.filter(({ z }) => Math.abs(z - zebraZ) < 2.85)).toHaveLength(4);
  for (const { x, z } of eastBollards) {
    expect(lateral(x, z)).toBeGreaterThan(eastEdge);
    expect(lateral(x, z)).toBeLessThan(eastEdge + 0.12);
  }
  let parts = 0;
  eastStreetPosts((x, y, z, diameter, height) => {
    expect(eastBollards).toContainEqual({ x, z });
    expect(y).toBeGreaterThanOrEqual(bollardFoot);
    expect(y + height).toBeLessThanOrEqual(bollardTop + 1e-8);
    expect(diameter).toBeLessThanOrEqual(bollardDiameter);
    parts++;
  });
  expect(parts).toBe(eastBollards.length * 4);
});

test("the post tops block low flight and landing while players can cross at the gate and zebra", () => {
  const previous = streetMap();
  try {
    setStreets(survey);
    for (const { x, z } of eastBollards) {
      expect(allowed(x, z)).toBeFalse();
      expect(cameraBlocked(x, 0.7, z)).toBeTrue();
      expect(allowed(x, z, bollardTop - airBase - 0.01)).toBeFalse();
      expect(allowed(x, z, bollardTop - airBase + 0.01)).toBeTrue();
      expect(landOrFly({ ...initial(), x, z, altitude: 11, flying: true })).toBeFalse();
    }
    for (const [z, start] of [
      [gateZ, 149],
      [zebraZ, 172],
    ] as const)
      for (let x = start; x <= 194; x += 0.125) expect(allowed(x, z)).toBeTrue();
  } finally {
    setStreets(previous);
  }
});

test("existing ground and flight saves displaced by posts retain their orientation and stamps", () => {
  const previous = streetMap();
  try {
    setStreets(survey);
    for (const { x, z } of [eastBollards[5]!, eastBollards.at(-2)!]) {
      for (const altitude of [0, 0.4]) {
        const pose = {
          ...initial(),
          x,
          z,
          yaw: 1.2,
          pitch: -0.2,
          dusk: true,
          flying: altitude > 0,
          altitude,
          visited: ["gate"],
        };
        for (const landscape of [4, 5, 6]) {
          const saved = readSave(JSON.stringify({ ...pose, layout: 6, landscape, v: 1 }))!;
          expect(saved).toEqual({ ...pose, x: saved.x, z: saved.z });
          expect(allowed(saved.x, saved.z, altitude)).toBeTrue();
          expect(Math.hypot(saved.x - x, saved.z - z)).toBeLessThan(0.81);
        }
        expect(
          readSave(JSON.stringify({ ...pose, layout: 6, landscape: landscapeRevision, v: 1 })),
        ).toBeUndefined();
      }
    }
  } finally {
    setStreets(previous);
  }
});
