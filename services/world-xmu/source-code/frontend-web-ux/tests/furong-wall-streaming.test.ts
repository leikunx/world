import { expect, test } from "bun:test";
import {
  CanvasTexture,
  MeshLambertMaterial,
  type Object3D,
  Raycaster,
  Scene,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { openingAreas } from "../../development-automation/opening-areas";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { Game } from "../src/pages/home/game";
import { map } from "../src/pages/home/geography";
import { frameAt } from "../src/pages/home/lot-kit";
import { areaKey, readArea } from "../src/pages/home/opening-area";
import { canopy } from "../src/pages/home/plants";
import { bayWidth, frontagePlan, porchLevel } from "../src/pages/home/porch-plan";
import { worldSections } from "../src/pages/home/scenery";
import { buildVicinity } from "../src/pages/home/vicinity";
import { walkClear } from "../src/pages/home/walking-route";

const id = 560033608;
const saved = { x: -208.26, z: -94.64, yaw: -14.3 };
const outline = map.buildings.find(([way]) => way === id)![2];
const face = frontagePlan(outline, bayWidth(id), id)[0]!;
const project = frameAt(face.x, face.z, face.yaw);
const lowerGrade = porchLevel(face);

function point(u: number, v: number) {
  const [x, z] = project(face.door + u, v);
  return { x, z };
}

function localPayload() {
  const key = areaKey(saved);
  const prefix = `{"key":"${key}"`;
  const decoder = new TextDecoder();
  let transfer: ArrayBuffer | undefined;
  const index = openingAreas((_, frame) => {
    const start = new DataView(frame.buffer).getUint32(0, true);
    if (decoder.decode(frame.subarray(start, start + prefix.length)) === prefix)
      transfer = new Uint8Array(Bun.zstdCompressSync(frame)).buffer;
    return { bytes: 1, files: ["/area.part"] };
  });
  const area = readArea(index, saved)!;
  expect(area.key).toBe(key);
  expect(area.covers(saved)).toBe(true);
  expect(transfer).toBeDefined();
  return { area, transfer: transfer! };
}

function settled(high: boolean, detail: Object3D) {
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
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  const scene = new Scene();
  const game = new Game();
  try {
    for (const _ of worldSections(scene, game, high, new CanvasTexture(canvas))) {
      // Register the normal settled layer and its colliders.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  scene.add(detail);
  return { scene, game };
}

function expectClosedWall(game: Game, scene: Scene, layer: string) {
  scene.updateMatrixWorld(true);
  game.restore({ ...game.snapshot(), player: saved });
  expect(game.player, layer).toMatchObject(saved);
  const near = point(0, 3.4);
  const wall = point(0, 1.55);
  const oldStair = point(0, 2);
  expect(game.walkTo(near, -face.yaw), layer).toBe(true);
  expect(game.player, layer).toMatchObject(near);
  expect(game.walks?.sample(oldStair.x, oldStair.z), layer).toBeUndefined();
  expect(game.solid(wall.x, wall.z, 0.34), layer).toBe(true);
  expect(walkClear(game, near, wall), layer).toBe(false);
  expect(walkClear(game, point(-3, 6.5), point(3, 6.5)), layer).toBe(true);
  // The existing terrain and obstacles leave a clear path farther out at both ends.
  for (const side of [-1, 1]) {
    const edge = (side * face.width) / 2 - face.door;
    expect(walkClear(game, point(edge - 2, 4.5), point(edge + 2, 4.5)), layer).toBe(true);
  }

  const formerApproach = { x: -194.07, z: -97.13, yaw: saved.yaw };
  expect(game.solid(formerApproach.x, formerApproach.z, 0.34), layer).toBe(true);
  game.restore({ ...game.snapshot(), player: formerApproach, visited: [8] });
  expect(game.solid(game.player.x, game.player.z, 0.34), layer).toBe(false);
  expect(
    Math.hypot(game.player.x - formerApproach.x, game.player.z - formerApproach.z),
    layer,
  ).toBeLessThan(3);
  expect(game.player.yaw, layer).toBe(formerApproach.yaw);
  expect(game.snapshot().visited, layer).toContain(8);

  const overhang = point(0, 1.85);
  const canopyRay = new Raycaster(
    new Vector3(overhang.x, lowerGrade + 3.85, overhang.z),
    new Vector3(0, -1, 0),
    0,
    0.65,
  );
  expect(canopyRay.intersectObjects(scene.children, true), layer).toHaveLength(0);

  for (const u of [-1.2, 0, 1.2]) {
    const outside = point(u, 6);
    // The masonry projects 1.69 m past the mapped frontage at all three door samples.
    for (const rise of [0.8, 1.55, 2.45]) {
      const ray = new Raycaster(
        new Vector3(outside.x, lowerGrade + rise, outside.z),
        new Vector3(-Math.sin(face.yaw), 0, -Math.cos(face.yaw)),
        0,
        6.35,
      );
      const contact = ray.intersectObjects(scene.children, true)[0];
      expect(contact, layer).toBeDefined();
      expect(contact!.distance, layer).toBeGreaterThan(4.26);
      expect(contact!.distance, layer).toBeLessThan(4.36);
    }
  }
}

test("the saved-position area and graded detail agree on the blank Furong plinth", async () => {
  const [entry] = searchPlaces(String(id), "");
  expect(entry).toMatchObject({ key: `osm-${id}`, noStamp: true });
  expect(walkTarget(entry!).entrance).toBeUndefined();
  const { area, transfer } = localPayload();
  const source = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: detail } = await new GLTFLoader().parseAsync(await source.arrayBuffer(), "");
  gradeBuildings(detail);
  for (const high of [false, true]) {
    const local = new Scene();
    const game = new Game();
    game.loadedAt = area.covers;
    buildVicinity(
      local,
      game,
      high,
      new CanvasTexture(),
      new Map([[canopy, new MeshLambertMaterial()]]),
      area.key,
      transfer,
    );
    expectClosedWall(game, local, `saved-position area, high=${high}`);
    const full = settled(high, detail);
    expectClosedWall(full.game, full.scene, `graded district, high=${high}`);
  }
}, 10000);
