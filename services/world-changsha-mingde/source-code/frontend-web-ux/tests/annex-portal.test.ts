import { expect, test } from "bun:test";
import { portalBack, portalCore, portalLeft, portalRear, stairLeft } from "../src/annex-plan";
import { portal, portalSoffit, westRoof, lowerRoof } from "../src/annex-portal";
import type { PortalBeam } from "../src/annex-portal-details";
import type { Facade } from "../src/kit";
import { wings } from "../src/south-bend";
import { offset } from "../src/fixtures";
import { landscapeRevision } from "../src/edition";
import { allowed, initial, readSave, surface, cameraBlocked, airBase } from "../src/navigation";

const at = (u: number, v: number) => offset(wings[0].frame, u, v);
test("080 has a continuous pale return over the corner and four narrow windows facing the track", () => {
  for (const low of [true, false]) {
    const pieces: Parameters<Facade>[] = [];
    portal((...args) => {
      pieces.push(args);
    }, low);
    const glass = pieces.filter(([, , , , z, , , , mat]) => mat === "glass" && z < -5);
    expect(glass).toHaveLength(4);
    expect(new Set(glass.map((p) => p[2])).size).toBe(1);
    expect(glass.every((p) => p[5] < 1 && p[6] > 1)).toBeTrue();
    expect(upper(pieces, -3.6, -3)).toBeCloseTo(portalSoffit - 0.039, 3);
    expect(upper(pieces, -3.6, -4.9)).toBeCloseTo(portalSoffit - 0.039, 3);
    expect(upper(pieces, 1.9, -3)).toBeLessThan(5);
    const tower = pieces.find((p) => p[8] === "brick" && p[6] > 9)!;
    expect(tower[3] + tower[6]).toBeCloseTo(westRoof);
    expect(westRoof).toBeGreaterThan(lowerRoof + 3);
  }
  function upper(boxes: Parameters<Facade>[], u: number, v: number) {
    return Math.min(
      ...boxes
        .filter((p) => Math.abs(p[2] - u) < p[5] / 2 && Math.abs(p[4] - v) < p[7] / 2)
        .map((p) => p[3]),
    );
  }
});

test("the canopy grille and folded stair guard stay outside the open approach in both graphics tiers", () => {
  for (const low of [true, false]) {
    const pieces: Parameters<Facade>[] = [];
    const beams: Parameters<PortalBeam>[] = [];
    portal(
      (...part) => pieces.push(part),
      low,
      (...beam) => beams.push(beam),
    );
    const grille = pieces.filter(
      (part) => part[3] > portalSoffit - 0.16 && part[3] < portalSoffit - 0.06,
    );
    expect(grille).toHaveLength(13);
    expect(
      grille.every(
        (part) => part[2] - part[5] / 2 > portalLeft && part[2] + part[5] / 2 < portalCore,
      ),
    ).toBeTrue();
    expect(grille.every((part) => part[4] + part[7] / 2 < portalBack)).toBeTrue();
    const handrail = beams.filter(([, , , width]) => width > 0.05);
    expect(handrail).toHaveLength(3);
    expect(handrail[0]![2][1]).toBeGreaterThan(handrail[0]![1][1]);
    expect(handrail[0]![2]).toEqual(handrail[1]![1]);
    expect(handrail[1]![2]).toEqual(handrail[2]![1]);
    expect(handrail[2]![2][2]).toBeLessThan(handrail[2]![1][2]);
    expect(beams.every(([, a, b, w]) => Math.max(a[2], b[2]) + w / 2 < stairLeft)).toBeTrue();
    const foliage = pieces.filter((part) => part[0] === "sprig");
    expect(foliage.some((part) => part[4] < stairLeft)).toBeTrue();
    expect(
      foliage.some((part) => part[2] < portalLeft && part[4] > portalBack && part[4] < portalRear),
    ).toBeTrue();
    expect(foliage.every((part) => part[4] < stairLeft || part[4] > portalBack)).toBeTrue();
  }
});

test("the south bend apron reaches the recessed door on the track level, clear under the canopy only", () => {
  for (let i = 0; i <= 36; i++) {
    const [x, z] = at(-3, -5.9 + 0.2 * i);
    expect(surface(x, z)).toBeCloseTo(-2.845, 5);
    expect(allowed(x, z)).toBeTrue();
    expect(allowed(x, z, 5.7)).toBeTrue();
    expect(allowed(x, z, 6.7)).toBeFalse();
    expect(cameraBlocked(x, 5, z)).toBeFalse();
    expect(cameraBlocked(x, portalSoffit + 0.2, z)).toBeTrue();
    expect(allowed(x, z, 11.4)).toBeTrue();
  }
  expect(allowed(...at(-3, 2.21))).toBeFalse();
  expect(allowed(...at(-0.38, -2.12))).toBeFalse();
  expect(allowed(...at(1.03, -5.02))).toBeFalse();
  expect(allowed(...at(1.1, -3), westRoof - airBase)).toBeFalse();
  expect(allowed(...at(1.1, -3), westRoof + 1)).toBeTrue();
  expect(allowed(-126, 27)).toBeTrue();
});
test("layout 6 saves on the former clear ground floor keep their visit, view and flight height", () => {
  // These points were walkable and flyable in the 70-point client.
  for (const [u, v] of [
    [-3, 2.14],
    [0.8, -5.08],
    [-0.4, -3],
  ] as const)
    for (const altitude of [0, 1.4, 2.2]) {
      const [x, z] = at(u, v);
      const kept = {
        altitude,
        flying: altitude > 0,
        visited: ["gate"],
        dusk: true,
        yaw: -1.072,
        pitch: 0.34,
      };
      const saved = { ...initial(), x, z, v: 1, layout: 6, landscape: 5, ...kept };
      const pose = readSave(JSON.stringify(saved));
      expect(allowed(x, z, altitude)).toBeFalse();
      expect(pose).toMatchObject(kept);
      expect(allowed(pose!.x, pose!.z, altitude)).toBeTrue();
      expect(Math.hypot(pose!.x - x, pose!.z - z)).toBeLessThan(1.01);
      expect(readSave(JSON.stringify({ ...saved, landscape: landscapeRevision }))).toBeUndefined();
      expect(readSave(JSON.stringify({ ...saved, ...pose, landscape: landscapeRevision }))).toEqual(
        pose!,
      );
    }
});

test("moving off the new back wall stays on the lowered court, even where both steps meet the wall", () => {
  for (const [x, z] of [
    [-149.75, 34],
    [-146.75, 35.5],
    [-142.5, 37.25],
  ] as const)
    for (const altitude of [0, 0.4]) {
      expect(allowed(x, z, altitude)).toBeFalse();
      const old = {
        ...initial(),
        x,
        z,
        altitude,
        flying: altitude > 0,
        visited: ["gate"],
        v: 1,
        layout: 6,
        landscape: 5,
      };
      const pose = readSave(JSON.stringify(old))!;
      expect(pose).toMatchObject({ altitude, flying: altitude > 0, visited: ["gate"] });
      expect(allowed(pose.x, pose.z, altitude)).toBeTrue();
      expect(surface(pose.x, pose.z)).toBeCloseTo(-2.525, 4);
      expect(Math.hypot(pose.x - x, pose.z - z)).toBeLessThan(1);
      expect(readSave(JSON.stringify({ ...old, landscape: landscapeRevision }))).toBeUndefined();
    }
});
