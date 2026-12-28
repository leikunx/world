import { expect, test } from "bun:test";
import { Box3, MeshBasicMaterial, Ray, Vector3 } from "three";
import { revisedGround } from "../src/edition";
import { tree } from "../src/grove";
import { Builder, type Library } from "../src/kit";
import { guided } from "../src/guided";
import { allowed, initial, surface } from "../src/navigation";
import { inCourtBounds, northCourtPlanting } from "../src/north-court-plan";
import { northCourtTrees, previousNorthCourtTrees, trees } from "../src/plantings";
import { trailTrip } from "../src/trails";

const materials = Object.fromEntries(
  ["plain", "leaves", "bark", "shadow"].map((name) => [name, new MeshBasicMaterial({ name })]),
);
const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));

test("north-court greenery stays inside the existing bed edges in both detail tiers", () => {
  if (!revisedGround) {
    expect(northCourtTrees).toHaveLength(0);
    expect(
      trees.filter((t) => t.y === 0.21 && t.x >= 9 && t.x <= 50.3 && -64 < t.z && t.z < -46),
    ).toHaveLength(10);
    return;
  }
  expect(
    northCourtPlanting.map(
      (bed) => northCourtTrees.filter((t) => inCourtBounds(t.x, t.z, bed)).length,
    ),
  ).toEqual([5, 5, 3, 2]);
  expect(previousNorthCourtTrees).toHaveLength(10);
  expect(new Set(trees.map(({ seed }) => seed)).size).toBe(
    new Set(trees.filter((t) => !northCourtTrees.includes(t)).map(({ seed }) => seed)).size +
      northCourtTrees.length,
  );
  for (const low of [true, false]) {
    for (const t of northCourtTrees) {
      const b = new Builder({ materials } as unknown as Library, low);
      tree(b, t);
      const bed = northCourtPlanting.find((plot) => inCourtBounds(t.x, t.z, plot))!;
      for (const { matrices } of b.items.values()) {
        for (const matrix of matrices) {
          const { min, max } = unit.clone().applyMatrix4(matrix);
          expect(inCourtBounds(min.x, min.z, bed), String([t.seed, low, min.toArray()])).toBeTrue();
          expect(inCourtBounds(max.x, max.z, bed), String([t.seed, low, max.toArray()])).toBeTrue();
        }
      }
    }
  }
});

test("north-court detour still reaches both ends with the live walking code", () => {
  if (!revisedGround) {
    expect(trailTrip("N014", false)).toBeUndefined();
    return;
  }
  for (const reverse of [false, true]) {
    const { start, dest } = trailTrip("N014", reverse)!;
    const st = initial(start);
    const log: string[] = [];
    let arrived = false;
    const tour = guided(
      st,
      dest,
      (line) => log.push(line),
      () => {
        arrived = true;
      },
    )!;
    for (let frame = 0; frame < 1800; frame++) {
      const previous = surface(st.x, st.z);
      const active = tour.frame(1 / 60);
      expect(allowed(st.x, st.z)).toBeTrue();
      expect(Math.abs(surface(st.x, st.z) - previous)).toBeLessThan(0.171);
      if (!active) break;
    }
    expect(arrived, log.join(" / ")).toBeTrue();
    expect([st.x, st.z]).toEqual([dest.x, dest.z]);
  }
});

test("the added plants clear the central sightlines in the valid ground frames", () => {
  if (!revisedGround) return;
  const views = [
    [-4, -45, 84, 6],
    [60, -53.9, -90, 5],
    [38, -65, 180, 22],
  ] as const;
  for (const low of [true, false]) {
    for (const t of northCourtTrees) {
      const b = new Builder({ materials } as unknown as Library, low);
      tree(b, t);
      for (const [x, z, heading, pitch] of views) {
        const yaw = (heading * Math.PI) / 180;
        const rise = (pitch * Math.PI) / 180;
        const ray = new Ray(
          new Vector3(x, surface(x, z) + 1.69, z),
          new Vector3(
            Math.sin(yaw) * Math.cos(rise),
            Math.sin(rise),
            -Math.cos(yaw) * Math.cos(rise),
          ),
        );
        for (const { mat, matrices } of b.items.values()) {
          if (mat.name === "shadow") continue;
          for (const matrix of matrices)
            expect(
              ray.intersectsBox(unit.clone().applyMatrix4(matrix)),
              String([t.seed, low, heading]),
            ).toBeFalse();
        }
      }
    }
  }
});
