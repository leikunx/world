import { expect, test } from "bun:test";
import {
  CanvasTexture,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Scene,
  Vector3,
} from "three";
import { Campus, cube } from "../src/pages/home/campus";
import { phaseTwoColleges } from "../src/pages/home/college-haiyun-phase-two";
import { phaseTwoSites } from "../src/pages/home/college-scenes";
import { Game, type Point } from "../src/pages/home/game";
import { pathFinish } from "../src/pages/home/path-finish";
import { terrainHeight } from "../src/pages/home/relief";
import { guideEntries, walkFromScene } from "../src/pages/home/scene-guide";
import { worldSections } from "../src/pages/home/scenery";

const route = [
  [957.65, 237.83],
  [953.22, 229.47],
  [958.53, 221.09],
  [957.6, 210.6],
  [955.2, 199.5],
  [953.4, 194.24],
  [941, 193.2],
  [933.05, 192.52],
  [910.63, 191.31],
  [886.26, 189.62],
  [876.68, 189.39],
  [868, 189],
  [852, 189],
  [850.3, 190.3],
  [850.24, 195.6],
  [850.3, 190.3],
  [828, 189],
  [809, 189],
  [805.5, 199.5],
  [804.8, 223],
  [807.6, 242.2],
  [819, 249],
  [853.3, 245.5],
  [853.38, 242.6],
] as const;

function loadWorld(high: boolean) {
  const game = new Game();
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
  const document = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => canvas },
  });
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Include the district boundary and shared walk-surface index.
    }
  } finally {
    if (document) Object.defineProperty(globalThis, "document", document);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function walk(game: Game, to: Point, sprint: boolean) {
  const distance = () => Math.hypot(to.x - game.player.x, to.z - game.player.z);
  let last = game.height;
  for (let i = 0; i < 600 && distance() >= 0.1; i++) {
    game.view = Math.atan2(to.x - game.player.x, game.player.z - to.z);
    game.tick(1 / 60, 0, Math.min(1, distance() * 3), sprint && distance() > 2, false);
    if (!game.walkingOnGround || game.falling || Math.abs(game.height - last) >= 0.19)
      throw new Error(`Lost footing near ${game.player.x}, ${game.player.z}`);
    last = game.height;
  }
  expect(distance(), JSON.stringify(to)).toBeLessThan(0.1);
}

for (const high of [false, true]) {
  test(`Film school hardscape drapes both plaza heights and keeps the route connected (high=${high})`, () => {
    const scene = new Scene();
    const campus = new Campus(scene, new Game(), high);
    phaseTwoColleges(campus);
    const paving = scene.children.filter(
      (part): part is Mesh => part instanceof Mesh && part.material === pathFinish,
    );
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    const ground = (x: number, z: number) => {
      ray.ray.origin.set(x, 35, z);
      return ray.intersectObjects(paving)[0]?.point.y;
    };
    for (const [x, z] of [...route, [860.93, 184.31], [951, 197.3], [951.8, 204.5], [953, 245.8]]) {
      expect(ground(x, z), `${x}, ${z}`).toBeCloseTo(terrainHeight(x, z) + 0.019, 3);
    }
    expect(ground(958, 193)).toBeUndefined();
    expect(ground(877, 189)).toBeCloseTo(15.919, 3);
    expect(ground(828, 189)).toBeCloseTo(20.119, 3);

    const game = loadWorld(high);
    const { entry } = guideEntries.get("college-film2")!;
    const [start, yaw, pitch] = walkFromScene(entry, 1);
    // Keep the original lens beyond the fence. The visitor must reach both
    // the recorded plaza view and the north doors without crossing the wall.
    expect(entry.views[1]![2]).toBeLessThan(183);
    expect(game.teleport(start, yaw, pitch)).toBe(true);
    const first = game.relocations;
    walk(game, { x: 860.93, z: 184.31 }, high);
    walk(game, { x: 850.3, z: 190.3 }, high);
    walk(game, { x: 850.24, z: 195.6 }, high);
    expect(game.footSupport?.floor).toBe(0);
    expect(game.relocations).toBe(first);
    expect(game.walkTo({ x: route[0][0], z: route[0][1] }, 0)).toBe(true);
    const relocations = game.relocations;
    for (const [x, z] of route.slice(1)) {
      walk(game, { x, z }, high);
      if (x === 850.24 || x === 853.38) expect(game.footSupport?.floor).toBe(0);
    }
    expect(game.relocations).toBe(relocations);
    expect(game.solid(951.65, 226.7, 0.34)).toBe(true);
    expect(game.solid(927.05, 231.75, 0.34)).toBe(true);
    expect(game.walkTo({ x: 928, z: 237 }, 0)).toBe(true);
    expect(game.clearFootstep(928, 237)).toBe(true);
    const priorFoot = { x: 927.05, z: 233, yaw: 0 };
    const save = game.snapshot();
    game.restore({ ...save, player: priorFoot, visited: [0, 5] });
    expect(Math.hypot(game.player.x - priorFoot.x, game.player.z - priorFoot.z)).toBeLessThan(8);
    expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
    expect(game.snapshot().visited).toEqual([0, 5]);
  });
}

test("Film school north frame has projecting returns and a stepped inset wall", () => {
  const campus = new Campus(new Scene(), new Game());
  phaseTwoColleges(campus);
  const boxes = campus.bins.get(cube)!;
  const mesh = new InstancedMesh(cube, new MeshBasicMaterial(), boxes.length);
  boxes.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
  const { x, z, depth, yaw } = phaseTwoSites.filmWest;
  campus.place(x, z, yaw);
  const facade = campus.project(0, -depth / 2);
  campus.place(facade.x, facade.z, yaw + Math.PI);
  const view = new Vector3(-Math.sin(campus.axis), 0, -Math.cos(campus.axis));
  const ray = new Raycaster(new Vector3(), view, 0, 9);
  const height = terrainHeight(x, z) + 0.12;
  const first = (u: number, y: number) => {
    const eye = campus.project(u, 8);
    ray.ray.origin.set(eye.x, height + y, eye.z);
    return ray.intersectObject(mesh)[0]!.distance;
  };
  expect(first(0, 11) - first(7.25, 11)).toBeGreaterThan(4);
  expect(first(0, 11) - first(0, 17.53)).toBeGreaterThan(4);
  expect(first(4.98, 8.5) - first(-4.98, 8.5)).toBeGreaterThan(1);
});
