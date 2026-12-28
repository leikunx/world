import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Raycaster, Scene, Vector3 } from "three";
import { byKey, siteById } from "../../backend-service/social-sites";
import { searchPlaces, walkStart, walkTarget } from "../src/pages/home/campus-index";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game, groundLevel } from "../src/pages/home/game";
import { map } from "../src/pages/home/geography";
import { frameAt } from "../src/pages/home/lot-kit";
import {
  isArchivalNumberedBuilding,
  isLocationOnlyNumberedBuilding,
  numberedBuildingLocation,
  numberedBuildingReference,
  passportCollection,
} from "../src/pages/home/numbered-building-presentation";
import { bayWidth, frontagePlan, porchLevel, publicPorch } from "../src/pages/home/porch-plan";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear, walkingRoute } from "../src/pages/home/walking-route";

const records = [
  {
    id: 560033604,
    displayName: "石井坡地 · 红墙转角外",
    origins: [
      { x: -156.84, z: -37.25 },
      { x: -150.37, z: -58.53 },
    ],
    sightHeight: 1.6,
  },
  {
    id: 560033608,
    displayName: "芙蓉坡地 · 高挡墙外",
    origins: [{ x: -256.1, z: -73.5 }],
    sightHeight: 2.4,
  },
];

function model(high: boolean) {
  const context = new Proxy(
    {
      createImageData: (width: number, height: number) => ({
        data: new Uint8ClampedArray(width * height * 4),
      }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  );
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  const game = new Game();
  const scene = new Scene();
  try {
    for (const _ of worldSections(scene, game, high, new CanvasTexture(canvas))) {
      // Register the normal scene geometry and walk surfaces.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  scene.updateMatrixWorld(true);
  return { game, scene };
}

test("the two archival exterior records retain their survey identities and historical marks", () => {
  const shijingSeven = byKey.get("b390008")!;
  const sites = [shijingSeven];
  const historicalMarks = new Set<string>();
  for (const { id, displayName } of records) {
    const key = `osm-${id}`;
    const short = String(id).slice(-5);
    const site = byKey.get(key)!;
    const originalName = `思明建筑 · ${short}`;
    const reference = numberedBuildingReference(site)!;
    sites.push(site);
    historicalMarks.add(key);
    expect(siteById(key)).toBe(site);
    expect(site.name).toBe(originalName);
    expect(numberedBuildingLocation(site)).toBe(displayName);
    expect(isArchivalNumberedBuilding(site)).toBe(true);
    expect(isLocationOnlyNumberedBuilding(site)).toBe(true);
    for (const query of [short, String(id), originalName, displayName, ...reference.aliases]) {
      const [result] = searchPlaces(query, "");
      expect(result).toMatchObject({ key, name: originalName, displayName, noStamp: true });
      expect(result!.origin?.url).toBe(`https://www.openstreetmap.org/way/${id}`);
      const target = walkTarget(result!);
      expect(target.entrance).toBeUndefined();
      expect(target.arrivalHint).toContain("楼名及入口待核");
    }
  }
  expect(searchPlaces("石井7", "").map(({ key }) => key)).toEqual([shijingSeven.key]);
  expect(isArchivalNumberedBuilding(shijingSeven)).toBe(false);
  expect(passportCollection(sites, historicalMarks)).toEqual({
    main: [shijingSeven],
    references: sites.slice(1),
    mainCollected: 0,
    referenceCollected: 2,
  });
});

test("the outdoor approaches are visible and the Furong west wall has no false porch", () => {
  const id = 560033608;
  const outline = map.buildings.find(([way]) => way === id)![2];
  const faces = frontagePlan(outline, bayWidth(id), id);
  const west = faces[0]!;
  const [south, north] = [faces[1]!, faces[3]!];
  expect(publicPorch(id, west)).toBeUndefined();
  expect(publicPorch(id, north)).toBeUndefined();
  expect(publicPorch(id, south)).toBe(south.door);
  const frame = frameAt(west.x, west.z, west.yaw);
  const [stepX, stepZ] = frame(west.door, 2);
  const [coverX, coverZ] = frame(west.door, 1.85);
  const [wallX, wallZ] = frame(west.door, -0.35);
  const [aX, aZ] = frame(west.door - 3, 6.5);
  const [bX, bZ] = frame(west.door + 3, 6.5);
  for (const high of [false, true]) {
    const { game, scene } = model(high);
    expect(game.walks?.sample(stepX, stepZ)).toBeUndefined();
    const canopyRay = new Raycaster(
      new Vector3(coverX, porchLevel(west) + 3.85, coverZ),
      new Vector3(0, -1, 0),
      0,
      0.65,
    );
    expect(canopyRay.intersectObjects(scene.children, true)).toHaveLength(0);
    expect(game.solid(wallX, wallZ, 0.34)).toBe(true);
    expect(walkClear(game, { x: aX, z: aZ }, { x: bX, z: bZ })).toBe(true);
    for (const { id, displayName, origins, sightHeight } of records) {
      const [place] = searchPlaces(String(id), "");
      const start = walkStart(place!);
      const target = walkTarget(place!);
      for (const origin of origins) {
        expect(game.walkTo(origin, 0)).toBe(true);
        const route = walkingRoute(game, target);
        let step = route.next();
        while (!step.done) step = route.next();
        expect(step.value?.at(-1), displayName).toMatchObject({ x: start.x, z: start.z });
      }
      expect(game.solid(start.x, start.z, 0.72), displayName).toBe(false);
      expect(game.walkTo(start, start.yaw, place!.pitch)).toBe(true);
      expect(game.player).toMatchObject({ x: start.x, z: start.z });
      if (id === 560033608) expect(walkClear(game, start, { x: wallX, z: wallZ })).toBe(false);
      const { x, z } = target.lookAt!;
      const aim = new Vector3(x, groundLevel(x, z) + sightHeight, z);
      for (const firstPerson of [false, true]) {
        game.firstPerson = firstPerson;
        const camera = new PerspectiveCamera(61, 390 / 844, 0.19, 2400);
        follow(game, camera, chaseState({ matches: false }), 1 / 60);
        camera.updateMatrixWorld();
        const view = aim.clone().project(camera);
        expect(Math.max(Math.abs(view.x), Math.abs(view.y), Math.abs(view.z))).toBeLessThan(1);
        const direction = aim.clone().sub(camera.position);
        const sight = new Raycaster(
          camera.position,
          direction.clone().normalize(),
          0,
          direction.length() - 0.06,
        );
        expect(sight.intersectObjects(scene.children, true)).toHaveLength(0);
      }
    }
  }
});
