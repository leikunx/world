import { expect, test } from "bun:test";
import { CanvasTexture, Mesh, PerspectiveCamera, Raycaster, Scene, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { distance, Game } from "../src/pages/home/game";
import { map, span } from "../src/pages/home/geography";
import { bayWidth, frontagePlan } from "../src/pages/home/porch-plan";
import { along } from "../src/pages/home/public-places";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { shijingHomeFronts } from "../src/pages/home/shijing-homes";

const lot = 156167732;
const outline = map.buildings.find(([id]) => id === lot)![2];
const face = frontagePlan(outline, bayWidth(lot), lot)[0]!;
const u = face.width * (3.5 / face.bays - 0.5);
const start = { x: -256.37, z: -75.84 };
const old = { x: -256.87, z: -80.36, yaw: -0.076103054 };
const dt = 1 / 60;
const at = (u: number, v: number) => {
  const [x, z] = along(face, u, v);
  return { x, z };
};
const depth = ({ x, z }: { x: number; z: number }) =>
  (x - face.x) * Math.sin(face.yaw) + (z - face.z) * Math.cos(face.yaw);

function world(high: boolean, lettering: string[] = []) {
  const context = new Proxy(
    {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
      fillText: (text: string) => lettering.push(text),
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
      // Use the actual district surface and obstacles.
    }
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return { game, scene };
}

test("Furong 11's graded sill projects into the reported avatar space", async () => {
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: model } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(model);
  model.updateMatrixWorld(true);
  const block = model.getObjectByName("block_-2_-1_")!;
  const { x, z } = at(u, 1.65);
  const center = span(outline);
  const ray = new Raycaster(
    new Vector3(x, terrainHeight(center.x, center.z) + 1.15, z),
    new Vector3(-Math.sin(face.yaw), 0, -Math.cos(face.yaw)),
    0,
    1.5,
  );
  const hit = ray.intersectObject(block)[0]!;
  expect(depth(hit.point)).toBeCloseTo(0.5175, 2);
  expect(depth(old)).toBeLessThan(depth(hit.point));
});

for (const high of [false, true]) {
  test(`Furong 11 stops outside the hedge and preserves foot access to its closed porch · high=${high}`, () => {
    const { game } = world(high);
    expect(game.solid(old.x, old.z, 0.34)).toBe(true);
    expect(game.walkTo(start, old.yaw, -0.14)).toBe(true);
    expect(distance(game.player, start)).toBeLessThan(0.001);
    game.manualView = 100;
    const relocation = game.relocations;
    for (let i = 0; i < 87; i++) game.tick(dt, 0, 1, false, false);
    expect(depth(game.player)).toBeGreaterThan(1.53);
    expect(depth(game.player)).toBeLessThan(1.64);
    expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
    const forward = { ...game.player };
    game.view = 3.0288969458;
    for (let i = 0; i < 45; i++) game.tick(dt, 0, 1, false, false);
    expect(distance(game.player, forward)).toBeGreaterThan(1.8);
    expect(depth(game.player)).toBeGreaterThan(3.3);
    expect(game.relocations).toBe(relocation);

    const porch = at(0, 6.2);
    expect(game.walkTo(porch, -face.yaw, -0.14)).toBe(true);
    game.manualView = 100;
    for (let i = 0; i < 135; i++) game.tick(dt, 0, 1, false, false);
    expect(distance(game.player, at(0, 1.05))).toBeLessThan(0.15);
    const closed = at(0, 0.65);
    expect(game.solid(closed.x, closed.z, 0.34)).toBe(true);

    const archive = game.snapshot();
    const visited = [2, 6];
    game.restore({ ...archive, player: old, view: old.yaw, visited });
    expect(distance(game.player, old)).toBeLessThan(1.6);
    expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
    expect([...game.visited]).toEqual(visited);
    const clear = { ...archive, player: { ...start, yaw: old.yaw }, visited };
    game.restore(clear);
    expect(game.player).toEqual(clear.player);
    expect([...game.visited]).toEqual(visited);
  });
}

test("both graphics tiers share a readable exterior campus-map label for each named shell", async () => {
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: model } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(model);
  const homes = shijingHomeFronts();
  expect(homes.map(({ name }) => name)).toEqual([
    "芙蓉8",
    "芙蓉9",
    "芙蓉11",
    "石井1",
    "石井2",
    "石井3",
    "石井4-5",
    "石井6",
    "石井7",
  ]);
  for (const high of [false, true]) {
    const lettering: string[] = [];
    const { game, scene } = world(high, lettering);
    scene.add(model);
    scene.updateMatrixWorld(true);
    const markers = scene.getObjectByName("住宅外 · 校图导览");
    expect(markers).toBeInstanceOf(Mesh);
    if (!(markers instanceof Mesh)) throw new Error("Housing wayfinding mesh missing");
    const vertices = markers.geometry.getAttribute("position");
    expect(vertices.count).toBe(homes.length * 4);
    expect(lettering.filter((text) => text === "校图")).toHaveLength(homes.length);
    for (const [index, home] of homes.entries()) {
      expect(lettering).toContain(home.name);
      const [x, z] = home.walk;
      const [lookX, lookZ] = home.look;
      const yaw = Math.atan2(lookX - x, z - lookZ);
      expect(game.walkTo({ x, z }, yaw, home.pitch)).toBe(true);
      const bottom = new Vector3().fromBufferAttribute(vertices, index * 4);
      const top = new Vector3().fromBufferAttribute(vertices, index * 4 + 3);
      const center = bottom.clone().lerp(top, 0.5);
      for (const aspect of [1360 / 800, 390 / 844]) {
        for (const first of [true, false]) {
          game.firstPerson = first;
          const camera = new PerspectiveCamera(61, aspect, 0.19, 240);
          const chase = chaseState({ matches: false });
          for (let i = 0; i < 90; i++) follow(game, camera, chase, dt);
          camera.updateMatrixWorld(true);
          for (const point of [center, bottom, top]) {
            const label = home.name + " " + aspect + " " + first;
            const projection = point.clone().project(camera);
            expect(Math.max(Math.abs(projection.x), Math.abs(projection.y)), label).toBeLessThan(1);
            const delta = point.clone().sub(camera.position);
            const ray = new Raycaster(
              camera.position,
              delta.clone().normalize(),
              0.19,
              delta.length() - 0.045,
            );
            const hit = ray.intersectObjects(scene.children, true)[0];
            if (hit)
              throw new Error(label + " label obscured at " + hit.point.toArray().join(", "));
          }
        }
      }
    }
  }
});
