import { expect, test } from "bun:test";
import { CanvasTexture, Mesh, PerspectiveCamera, Raycaster, Scene, Vector3 } from "three";
import { directoryPlaces, searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { furong13Entrance, furongUpperArchives } from "../src/pages/home/furong-upper";
import { Game, type Point } from "../src/pages/home/game";
import { distanceToSegment, inside, type Outline, type Pair } from "../src/pages/home/geography";
import { isArchivalNumberedBuilding } from "../src/pages/home/numbered-building-presentation";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";

const door = furong13Entrance;
const point = ([x, z]: Pair) => ({ x, z });
const heading = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.z - to.z);
const stop = point(door.walk);
const threshold = point(door.look);
const yaw = heading(stop, threshold);
const dt = 1 / 60;

function district(high: boolean) {
  const context = new Proxy(
    {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  );
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  const game = new Game();
  const scene = new Scene();
  try {
    for (const _ of worldSections(scene, game, high, new CanvasTexture(canvas))) {
      // Use the runtime walking surfaces and collision model.
    }
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return { game, scene };
}

function outside(u: number, v: number) {
  return {
    x: threshold.x + Math.cos(yaw) * u - Math.sin(yaw) * v,
    z: threshold.z + Math.sin(yaw) * u + Math.cos(yaw) * v,
  };
}

const survey = {
  "osm-560033610": [-200.4, -145.5],
  "osm-560033611": [-198.2, -132.1],
  "osm-560033613": [-247.6, -176.3],
} satisfies Record<keyof typeof furongUpperArchives, Pair>;

test("the directory keeps the Furong 13 stop and frames the modeled closed door", () => {
  const place = searchPlaces("芙蓉13", "").find(({ key }) => key === door.key)!;
  expect(place).toMatchObject({ key: door.key, x: -246.4, z: -207.8, walk: [-236.14, -214.53] });
  expect(place.access).toEqual(door.access);
  for (const direct of [false, true]) {
    expect(walkTarget(place, direct)).toMatchObject({
      ...stop,
      key: door.key,
      entrance: threshold,
      pitch: door.pitch,
      arrivalHint: door.access.hint,
    });
  }
});

test("numbered archive rows retain survey IDs and feet with exterior-only framing", () => {
  const names = new Set();
  for (const key of Object.keys(survey) as (keyof typeof survey)[]) {
    const place = directoryPlaces.find((place) => place.key === key)!;
    const way = key.slice(4);
    const { displayName, approach } = furongUpperArchives[key];
    expect(place).toMatchObject({
      key,
      displayName,
      walk: survey[key],
      noStamp: true,
      origin: { label: "OpenStreetMap", url: `https://www.openstreetmap.org/way/${way}` },
    });
    for (const query of [way, way.slice(-5), ...furongUpperArchives[key].aliases])
      expect(searchPlaces(query, "").find((place) => place.key === key)).toBe(place);
    expect(isArchivalNumberedBuilding(place)).toBe(true);
    for (const direct of [false, true]) {
      const target = walkTarget(place, direct);
      expect(target).toMatchObject({
        ...point(survey[key]),
        lookAt: point(approach.look),
        pitch: approach.pitch,
      });
      expect(target.entrance).toBeUndefined();
    }
    names.add(displayName);
  }
  expect(names.size).toBe(3);
});

for (const high of [false, true]) {
  test(`the graded connection joins the existing staircase and road · high=${high}`, () => {
    const { game, scene } = district(high);
    const pavedMeshes = scene.children.filter(
      (child) => child instanceof Mesh && child.geometry.hasAttribute("survey"),
    );
    scene.updateMatrixWorld(true);
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    for (const v of [2.02, 3.1, 5.57, 8, 11.8, 13.8, 14.05]) {
      const { x, z } = outside(0, v);
      ray.ray.origin.set(x, 35, z);
      const hit = ray.intersectObjects(pavedMeshes)[0];
      expect(hit?.point.y).toBeCloseTo(terrainHeight(x, z) + 0.019, 3);
    }
    const join = outside(0, 14.05);
    expect(distanceToSegment(join.x, join.z, [-259.9, -248.4], [-227.1, -223.3])).toBeLessThan(4);
    const toe = outside(0, 2.02);
    const tread = game.walks?.sample(toe.x, toe.z);
    expect(tread?.y).toBeGreaterThan(terrainHeight(toe.x, toe.z) + 0.019);
    expect(tread?.y).toBeLessThan(terrainHeight(toe.x, toe.z) + 0.18);
    if (high) {
      const pavedAreas = scene.userData.pavedAreas as Outline[];
      expect(pavedAreas.some((area) => inside(area, stop.x, stop.z))).toBe(true);
    }

    expect(game.walkTo(stop, yaw + 1.5, 0.025)).toBe(true);
    expect(game.player).toMatchObject(stop);
    const relocations = game.relocations;
    game.faceArrival(threshold, 0, door.pitch);
    for (let i = 0; i < 180; i++) game.tick(dt, 0, 0, false, false);
    expect(Math.cos(game.view - yaw)).toBeGreaterThan(0.99999);
    expect(game.pitch).toBeCloseTo(door.pitch, 5);
    if (high) {
      for (const aspect of [390 / 844, 1360 / 800]) {
        for (const eye of [true, false]) {
          game.roomView = eye;
          const camera = new PerspectiveCamera(61, aspect, 0.19, 300);
          const chase = chaseState({ matches: false });
          for (let i = 0; i < 40; i++) follow(game, camera, chase, dt);
          camera.updateMatrixWorld(true);
          const frame = (p: Point, y: number) => new Vector3(p.x, y, p.z).project(camera);
          const landmarks = [frame(toe, tread!.y)];
          for (const u of [-1.2, 1.2]) {
            const leaf = outside(u, 0);
            for (const y of [23.484, 26.41]) landmarks.push(frame(leaf, y));
          }
          for (const mark of landmarks)
            expect(Math.max(Math.abs(mark.x), Math.abs(mark.y), Math.abs(mark.z))).toBeLessThan(
              0.98,
            );
        }
      }
    }
    for (let i = 0; i < 220; i++) game.tick(dt, 0, 1, false, false);
    const contact = { ...game.player };
    const gap = Math.hypot(contact.x - threshold.x, contact.z - threshold.z);
    expect(gap).toBeGreaterThan(0.33);
    expect(gap).toBeLessThan(0.58);
    expect(game.footSupport?.y).toBeCloseTo(23.484, 2);
    for (let i = 0; i < 40; i++) game.tick(dt, 0, 1, false, false);
    expect(game.player).toEqual(contact);
    for (let i = 0; i < 320; i++) game.tick(dt, 0, -1, false, false);
    expect(Math.hypot(game.player.x - threshold.x, game.player.z - threshold.z)).toBeGreaterThan(
      15,
    );
    for (let i = 0; i < 370; i++) game.tick(dt, 0, 1, false, false);
    expect(game.player.x).toBeCloseTo(contact.x, 1);
    expect(game.player.z).toBeCloseTo(contact.z, 1);
    expect(game.relocations).toBe(relocations);

    for (const { approach } of Object.values(furongUpperArchives)) {
      const feet = point(approach.walk);
      expect(game.walkTo(feet, heading(feet, point(approach.look)), approach.pitch)).toBe(true);
      expect(game.player).toMatchObject(feet);
      expect(game.underground).toBe(false);
    }
  });
}
