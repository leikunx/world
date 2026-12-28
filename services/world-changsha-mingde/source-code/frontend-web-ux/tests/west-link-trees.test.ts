import { expect, test } from "bun:test";
import { Box3, MeshBasicMaterial, Ray, Vector3 } from "three";
import { links, sideDoors } from "../src/covered-plan";
import {
  galleryRevision,
  landscapeRevision,
  libraryEntryRevision,
  revisedGround,
} from "../src/edition";
import { tree } from "../src/grove";
import { Builder, type Library } from "../src/kit";
import { airBase, allowed, initial, readSave, surface } from "../src/navigation";
import { clear } from "../src/path";
import { trees, westLinkTrees } from "../src/plantings";
import { rad } from "../src/site";

const materials = Object.fromEntries(
  ["plain", "leaves", "bark", "shadow"].map((name) => [name, new MeshBasicMaterial({ name })]),
);
const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
const sprig = new Box3(new Vector3(-0.5, -0.5, 0), new Vector3(0.5, 0.5, 0.91));
const pockets = [
  {
    bounds: [70.82, 79.2, -82.36, -73.48],
    views: [
      [73, -84.2, 90, -1.438458, 0],
      [68.8, -84.2, 90, 1, 0],
      [82, -84.2, -90, 0, 0],
      [69, -73, 24, 0, 0],
      [74, -79.7626, 0, -81, 28.116897],
    ],
  },
  {
    bounds: [70.24, 78.14, 5.4, 14.41],
    views: [
      [73, 16.25, 90, -1.438458, 0],
      [68, 14, 104, 1, 0],
      [79, 16, -90, 1, 0],
      [63, 15.7, 89, 15, 0],
      [74, 20.9059, 0, -81, 29.496207],
    ],
  },
] as const;

test("the current west links retain open grass, the two entries and all registered center sightlines", () => {
  expect(westLinkTrees).toHaveLength(revisedGround ? 2 : 0);
  for (const [index, stem] of westLinkTrees.entries()) {
    expect(trees.includes(stem)).toBeTrue();
    const {
      bounds: [west, east, north, south],
      views,
    } = pockets[index]!;
    const rays = views.map(([x, z, heading, pitch, altitude]) => {
      const yaw = heading * rad;
      const aim = pitch * rad;
      const eye = (altitude ? airBase + altitude : surface(x, z)) + 1.69;
      return new Ray(
        new Vector3(x, eye, z),
        new Vector3(Math.sin(yaw) * Math.cos(aim), Math.sin(aim), -Math.cos(yaw) * Math.cos(aim)),
      );
    });
    for (const low of [true, false]) {
      const b = new Builder({ materials } as unknown as Library, low);
      tree(b, stem);
      const crown = new Box3();
      for (const { mat, matrices, shape } of b.items.values()) {
        if (mat.name === "shadow") continue;
        for (const matrix of matrices) {
          const bounds = (shape === "sprig" ? sprig : unit).clone().applyMatrix4(matrix);
          for (const ray of rays) expect(ray.intersectsBox(bounds)).toBeFalse();
          if (mat.name === "leaves") crown.union(bounds);
        }
      }
      expect(crown.min.x).toBeGreaterThan(west + 0.2);
      expect(crown.max.x).toBeLessThan(east - 0.2);
      expect(crown.min.z).toBeGreaterThan(north + 0.6);
      expect(crown.max.z).toBeLessThan(south - 0.6);
      expect(crown.max.y).toBeGreaterThan(6.5);
    }
  }
  for (const { x, z } of Object.values(sideDoors)) {
    for (const dz of [-0.65, 0, 0.65]) expect(clear([x - 2, z + dz], [x + 1.6, z + dz])).toBeTrue();
  }
});

test("both sides of each current west link have nearby crowns and a gap at the eaves", () => {
  if (!revisedGround) return;
  for (const { x, z } of Object.values(sideDoors)) {
    const roof = links.find(
      ([west, east, north, south]) => x > west && x < east && z > north && z < south,
    );
    expect(roof).toBeDefined();
    const [west, east, north, south] = roof!;
    const span = east - west;
    const nearby = trees.filter(
      (stem) => stem.x > west && stem.x < east && Math.abs(stem.z - z) < span,
    );
    for (const low of [true, false]) {
      const northGaps: number[] = [];
      const southGaps: number[] = [];
      for (const stem of nearby) {
        const b = new Builder({ materials } as unknown as Library, low);
        tree(b, stem);
        const crown = new Box3();
        for (const { mat, matrices, shape } of b.items.values()) {
          if (mat.name !== "leaves") continue;
          for (const matrix of matrices)
            crown.union((shape === "sprig" ? sprig : unit).clone().applyMatrix4(matrix));
        }
        expect(crown.isEmpty()).toBeFalse();
        if (stem.z < z) northGaps.push(north - crown.max.z);
        else southGaps.push(crown.min.z - south);
      }
      for (const gaps of [northGaps, southGaps]) {
        const gap = Math.min(...gaps);
        expect(gap).toBeGreaterThan(0);
        expect(gap).toBeLessThan(span);
      }
    }
  }
});

function visitAt(x: number, z: number, altitude: number) {
  return {
    ...initial(),
    x,
    z,
    altitude,
    flying: altitude > 0,
    yaw: 0.78,
    pitch: -0.23,
    dusk: true,
    visited: ["gate", "walk", "library", "sizhen"],
  };
}

test("old walks and low flights move only to clear ground when a newly planted stem occupies them", () => {
  const recent = trees.filter((stem) => stem.recentTrunk);
  expect(recent.length >= westLinkTrees.length).toBeTrue();
  for (const { x, z, h } of recent) {
    for (const altitude of [0, 0.3, 2]) {
      const state = visitAt(x, z, altitude);
      const saved = { v: 1, layout: 6, landscape: galleryRevision, ...state };
      expect(allowed(x, z, altitude)).toBeFalse();
      for (const landscape of [undefined, 8, 10, 11]) {
        for (const libraryEntry of [undefined, libraryEntryRevision]) {
          const resumed = readSave(JSON.stringify({ ...saved, landscape, libraryEntry }));
          expect(resumed, JSON.stringify(saved)).toBeDefined();
          expect(resumed).toEqual({ ...state, x: resumed!.x, z: resumed!.z });
          expect(allowed(resumed!.x, resumed!.z, altitude)).toBeTrue();
          expect(Math.hypot(resumed!.x - x, resumed!.z - z)).toBeWithin(0.05, 1.2);
          const updated = { ...saved, ...resumed, landscape: landscapeRevision, libraryEntry };
          expect(readSave(JSON.stringify(updated))).toEqual(resumed);
          expect(readSave(JSON.stringify({ ...updated, x, z }))).toBeUndefined();
        }
      }
    }
    const above = visitAt(x, z, h + 1);
    expect(readSave(JSON.stringify({ ...above, v: 1, layout: 6, landscape: 11 }))).toEqual(above);
  }
});

test("old save migration does not move an already clear view or a pose inside an existing wall", () => {
  const save = (x: number, z: number) => ({
    ...visitAt(x, z, 0),
    v: 1,
    layout: 6,
    landscape: galleryRevision,
  });
  for (const { x, z } of Object.values(sideDoors)) {
    const { v, layout, landscape, ...view } = save(x - 2, z);
    expect(readSave(JSON.stringify({ v, layout, landscape, ...view }))).toEqual(view);
    expect(readSave(JSON.stringify(save(x, z + 1.7)))).toBeUndefined();
  }
});
