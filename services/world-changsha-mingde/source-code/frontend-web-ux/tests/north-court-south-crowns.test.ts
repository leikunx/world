import { expect, test } from "bun:test";
import { Box3, MeshBasicMaterial, Ray, Vector3 } from "three";
import { revisedGround } from "../src/edition";
import { tree } from "../src/grove";
import { Builder, type Library } from "../src/kit";
import { inCourtBounds, northCourtPlanting } from "../src/north-court-plan";
import { northCourtTrees, trees } from "../src/plantings";

const southBed = northCourtPlanting.at(-1)!;
const southTrees = northCourtTrees.filter(({ x, z }) => inCourtBounds(x, z, southBed));
const southSeeds = [140031, 140032];
const materials = Object.fromEntries(
  ["plain", "leaves", "bark", "shadow"].map((name) => [name, new MeshBasicMaterial({ name })]),
);
const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));

test("the two south-bed crowns fill out within the bed in both detail tiers", () => {
  if (!revisedGround) {
    expect(trees.filter(({ seed }) => southSeeds.includes(seed))).toHaveLength(0);
    return;
  }
  expect(southTrees.map(({ seed }) => seed)).toEqual(southSeeds);
  for (const low of [true, false]) {
    for (const [index, plant] of southTrees.entries()) {
      const builder = new Builder({ materials } as unknown as Library, low);
      tree(builder, plant);
      const crown = new Box3();
      for (const { mat, matrices } of builder.items.values()) {
        for (const matrix of matrices) {
          const bounds = unit.clone().applyMatrix4(matrix);
          expect(inCourtBounds(bounds.min.x, bounds.min.z, southBed)).toBeTrue();
          expect(inCourtBounds(bounds.max.x, bounds.max.z, southBed)).toBeTrue();
          if (mat.name === "leaves") crown.union(bounds);
        }
      }
      const size = crown.getSize(new Vector3());
      expect(size.x).toBeGreaterThan(index === 0 ? 4.05 : 3.8);
      expect(size.z).toBeGreaterThan(index === 0 ? 4.05 : 3.75);
      expect(crown.max.y).toBeGreaterThan(index === 0 ? 6.4 : 5.8);
    }
  }
});

test("south-bed vegetation clears landmark sightlines in the fixed views", () => {
  if (!revisedGround) return;
  // Targets use the wall face, screen, through aisle and roofs visible
  // in the accepted frames. Stop each sightline at its target.
  const views = [
    {
      id: "M053-01",
      eye: [35, 1.785, -13.9],
      targets: [
        [38, 3, -27.25],
        [38, 14, -27.25],
      ],
    },
    {
      id: "M053-02",
      eye: [-34, 1.785, -34],
      targets: [
        [12.2, 4.3, -33.3],
        [12.75, 13, -32.44],
        [12.75, 21, -32.44],
      ],
    },
    {
      id: "M053-03",
      eye: [-16, 1.785, -33],
      targets: [
        [12.2, 4.3, -33.3],
        [12.75, 13, -32.44],
        [12.75, 21, -32.44],
      ],
    },
    {
      id: "M014-02",
      eye: [-4, 1.785, -45],
      targets: [
        [68.8, 0.114, -50.5],
        [68.8, 3.5, -50.5],
      ],
    },
    {
      id: "M014-03",
      eye: [60, 1.804, -53.9],
      targets: [
        [1, 0.114, -53.9],
        [1, 1.8, -53.9],
      ],
    },
    {
      id: "M014-04",
      eye: [38, 1.804, -65],
      targets: [
        [38, 3, -39.35],
        [38, 11, -39.35],
      ],
    },
    {
      id: "M014-05",
      eye: [35, 60.291034, -44.44],
      targets: [
        [56, 0.114, -50.5],
        [64, 0.114, -50.5],
      ],
    },
    {
      id: "M053-05",
      eye: [38.8, 72.878966, -23.1826],
      targets: [
        [54, 18, -39.35],
        [65, 18, -33.3],
        [62, 0.114, -50.5],
      ],
    },
  ] as const;
  const sightlines = views.flatMap(({ id, eye, targets }) =>
    targets.map((point) => {
      const from = new Vector3().fromArray(eye);
      const delta = new Vector3().fromArray(point).sub(from);
      const distance = delta.length();
      return { id, distance, ray: new Ray(from, delta.normalize()) };
    }),
  );
  const hit = new Vector3();
  for (const low of [true, false]) {
    for (const plant of southTrees) {
      const builder = new Builder({ materials } as unknown as Library, low);
      tree(builder, plant);
      for (const { mat, matrices } of builder.items.values()) {
        if (mat.name === "shadow") continue;
        for (const matrix of matrices) {
          const bounds = unit.clone().applyMatrix4(matrix);
          for (const { id, distance, ray } of sightlines) {
            const intersection = ray.intersectBox(bounds, hit);
            expect(
              intersection === null || ray.origin.distanceTo(intersection) > distance,
              String([id, low, plant.seed]),
            ).toBeTrue();
          }
        }
      }
    }
  }
});
