import { expect, test } from "bun:test";
import { Box3, MeshBasicMaterial, Ray, Vector3 } from "three";
import { quadrangle } from "../src/courts";
import {
  editionQuery,
  landscapeRevision,
  poetryWallRevision,
  previousGround,
} from "../src/edition";
import { tree } from "../src/grove";
import { guided } from "../src/guided";
import { Builder, type Library } from "../src/kit";
import { resolveTarget } from "../src/landing";
import {
  allowed,
  canStand,
  footstep,
  initial,
  landOrFly,
  readSave,
  surface,
} from "../src/navigation";
import {
  inCourtBounds,
  northCourtEastBed,
  northCourtPaving,
  northCourtSoil,
  northCourtTop,
  northCourtZ,
} from "../src/north-court-plan";
import { clear } from "../src/path";
import { northCourtEastTrees, trees } from "../src/plantings";
import { c, s, type Point } from "../src/site";
import { trailTrip } from "../src/trails";
import { placeWhite } from "../src/white-layout";

const pavedView = [60, -50.5] as const;
const covered: Point[] = [
  [60, -55.4],
  [62, -55],
];
const pierFeet: Point[] = [
  [64.52, -56.43],
  [67.15, -56.6],
];
const materials = Object.fromEntries(
  ["plain", "stone", "grass", "leaves", "paving", "lantern", "bark", "shadow"].map((name) => [
    name,
    new MeshBasicMaterial({ name }),
  ]),
);
const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));

function groundSave([x, z]: Point, altitude = 0, landscape = 8) {
  return {
    ...initial(),
    x,
    z,
    altitude,
    flying: altitude > 0,
    yaw: -Math.PI / 2,
    pitch: 0.09,
    dusk: true,
    visited: ["gate", "garden"],
    v: 1,
    layout: 6,
    landscape,
  };
}

test("ground 8 preserves ground and low flight that version 9 moves to paving", () => {
  expect(landscapeRevision).toBe(previousGround ? 8 : poetryWallRevision);
  expect(editionQuery).toBe(previousGround ? "&ground=8" : "");
  for (const point of covered) {
    for (const altitude of [0, 0.25]) {
      const old = groundSave(point, altitude);
      const restored = readSave(JSON.stringify(old));
      expect(restored).toMatchObject({
        altitude,
        flying: old.flying,
        yaw: old.yaw,
        pitch: old.pitch,
        dusk: true,
        visited: old.visited,
      });
      expect(allowed(restored!.x, restored!.z, altitude)).toBeTrue();
      if (previousGround) {
        expect([restored!.x, restored!.z]).toEqual([...point]);
      } else {
        expect(allowed(...point, altitude)).toBeFalse();
        expect(
          northCourtPaving.some((slab) => inCourtBounds(restored!.x, restored!.z, slab, 0.01)),
        ).toBeTrue();
        expect(Math.hypot(restored!.x - old.x, restored!.z - old.z)).toBeLessThan(3);
        expect(readSave(JSON.stringify({ ...old, landscape: 9 }))).toBeUndefined();
      }
    }
  }
  for (const point of pierFeet) expect(readSave(JSON.stringify(groundSave(point)))).toBeUndefined();
  expect(readSave(JSON.stringify(groundSave(pavedView)))).toMatchObject({ x: 60, z: -50.5 });
  expect(readSave(JSON.stringify({ ...groundSave([61, -69.7]), rise: 3.65 }))).toMatchObject({
    x: 61,
    z: -69.7,
    rise: 3.65,
  });
});

if (!previousGround) {
  test("the east paving stays directly walkable both ways and supports an open landing", async () => {
    const west = [49.6, -50.5] as const;
    const east = [69.3, -50.5] as const;
    for (const [from, to] of [
      [west, east],
      [east, west],
    ] as const) {
      const walker = { ...initial(), x: from[0], z: from[1] };
      expect(clear(from, to)).toBeTrue();
      for (let step = 1; step <= 165; step++) {
        const x = from[0] + ((to[0] - from[0]) * step) / 165;
        const fromY = surface(walker.x, walker.z);
        expect(footstep(walker, x, -50.5)).toBeTrue();
        expect(Math.abs(surface(walker.x, walker.z) - fromY)).toBeLessThan(0.037);
      }
      expect(walker.x).toBeCloseTo(to[0], 9);
    }
    expect(clear([69.3, -60], [69.3, -50.5])).toBeTrue();
    expect(clear([62, -60], [62, -50.5])).toBeFalse();
    expect(clear([62, -34], [62, -54])).toBeTrue();
    expect(clear([68.8, -69.45], [68.8, -47.6])).toBeTrue();
    expect(clear([65.52, -54], [77.6, -54])).toBeTrue();
    expect(allowed(60, -53.9)).toBeTrue();
    expect(clear([49.6, -51], [69.3, -51])).toBeFalse();
    const yaw = -Math.PI / 2;
    const landing = await resolveTarget({ x: 60, z: -50.5, yaw, fly: false });
    expect(landing).toMatchObject({ x: 60, z: -50.5, yaw, flying: false, altitude: 0, rise: 0 });
    const pose = { ...initial(), ...landing! };
    expect(landOrFly(pose)).toBeTrue();
    expect(pose.flying).toBeTrue();
    expect(landOrFly(pose)).toBeTrue();
    expect(pose.flying).toBeFalse();
    const formerView = { ...initial(), x: 60, z: -55.4, altitude: 11, flying: true };
    expect(landOrFly(formerView)).toBeFalse();
    const redirected = await resolveTarget({ x: formerView.x, z: formerView.z, yaw, fly: false });
    expect(redirected).toBeDefined();
    expect([redirected!.x, redirected!.z]).not.toEqual([formerView.x, formerView.z]);
    expect(allowed(redirected!.x, redirected!.z)).toBeTrue();
    const beneathRoof = await resolveTarget({ x: 69.3, z: -50.5, yaw, fly: false });
    expect(beneathRoof).toBeDefined();
    expect([beneathRoof!.x, beneathRoof!.z]).not.toEqual([69.3, -50.5]);
    expect(allowed(beneathRoof!.x, beneathRoof!.z)).toBeTrue();
  });

  test("the visible plan and white model share the raised strip and both pier cutouts", () => {
    const whitePlots: Array<{ x: number; z: number; w: number; d: number; top: number }> = [];
    placeWhite({}, (key, color, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1) => {
      if (key === "slab" && color === 0xc1c8b1 && y + h / 2 > northCourtSoil)
        whitePlots.push({ x: c * x + s * z, z: -s * x + c * z, w, d, top: y + h / 2 });
    });
    const whiteAt = ([x, z]: Point) =>
      whitePlots.some(
        (p) => Math.abs(x - p.x) < p.w / 2 && Math.abs(z - p.z) < p.d / 2 && p.top === 0.49,
      );
    for (const low of [true, false]) {
      const b = new Builder({ materials } as unknown as Library, low);
      quadrangle(b, northCourtZ);
      function topAt(finish: string, [x, z]: Point) {
        let top = -Infinity;
        for (const { mat, matrices } of b.items.values()) {
          if (mat.name !== finish) continue;
          for (const { elements: m } of matrices)
            if (Math.abs(x - m[12]!) < m[0]! / 2 && Math.abs(z - m[14]!) < m[10]! / 2)
              top = Math.max(top, m[13]! + m[5]! / 2);
        }
        return top;
      }
      expect(topAt("grass", [58.94, -55.2])).toBeCloseTo(northCourtSoil, 8);
      for (const point of [...covered, [63, -56.5], [65.8, -56.5], [67.83, -56.5]] as Point[]) {
        expect(topAt("paving", point)).toBe(-Infinity);
        expect(topAt("grass", point)).toBeCloseTo(northCourtSoil, 8);
        expect(whiteAt(point)).toBeTrue();
        expect(allowed(...point)).toBeFalse();
      }
      for (const point of [...pierFeet, pavedView]) {
        expect(whiteAt(point)).toBeFalse();
        expect(topAt("stone", point)).toBe(-Infinity);
        expect(topAt("grass", point)).toBe(-Infinity);
        expect(topAt("paving", point)).toBeCloseTo(northCourtTop, 8);
      }
    }
  });

  test("the additional crowns and stems stay in the bed below the arcade and out of the view", () => {
    expect(northCourtEastTrees).toHaveLength(3);
    const pitch = (5 * Math.PI) / 180;
    const view = new Ray(
      new Vector3(60, surface(...pavedView) + 1.69, -50.5),
      new Vector3(-Math.cos(pitch), Math.sin(pitch), 0),
    );
    for (const low of [true, false]) {
      for (const t of northCourtEastTrees) {
        expect(trees.includes(t)).toBeTrue();
        expect(allowed(t.x, t.z, 0.5)).toBeFalse();
        const b = new Builder({ materials } as unknown as Library, low);
        tree(b, t);
        for (const { mat, matrices } of b.items.values()) {
          for (const matrix of matrices) {
            const bounds = unit.clone().applyMatrix4(matrix);
            expect(bounds.max.y, String(t.seed)).toBeLessThan(4.3);
            for (const x of [bounds.min.x, bounds.max.x])
              for (const z of [bounds.min.z, bounds.max.z])
                expect(
                  northCourtEastBed.some((plot) => inCourtBounds(x, z, plot)),
                  String([t.seed, x, z]),
                ).toBeTrue();
            if (mat.name !== "shadow") expect(view.intersectsBox(bounds)).toBeFalse();
          }
        }
      }
    }
  });

  test("all existing north-court guides complete in both directions", () => {
    for (const id of ["R01", "R02", "R06", "R07", "N014"]) {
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
        for (let frame = 0; frame < 7200 && walk.frame(1 / 60); frame++)
          expect(canStand(state.x, state.z, state.rise), id).toBeTrue();
        expect(arrived, `${id} ${reverse ? "return" : "outward"}`).toBeTrue();
      }
    }
  });
}
