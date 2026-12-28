import { expect, test } from "bun:test";
import { CanvasTexture, InstancedMesh, MeshBasicMaterial, Raycaster, Scene, Vector3 } from "three";
import { Campus, cube } from "../src/pages/home/campus";
import { phaseTwoColleges } from "../src/pages/home/college-haiyun-phase-two";
import { Game, type Point } from "../src/pages/home/game";
import { haiyunPhasePorches } from "../src/pages/home/haiyun-phase-stops";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";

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
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => canvas },
  });
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function entrance(id: "N04" | "N05") {
  const { door, yaw, top, pitch } = haiyunPhasePorches.find((porch) => porch.id === id)!;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const sill = id === "N04" ? 0.92 : 1.54;
  return {
    top,
    pitch,
    sill,
    point(u: number, v: number) {
      return { x: door.x + u * cos + (v - sill) * sin, z: door.z - u * sin + (v - sill) * cos };
    },
  };
}

function walk(game: Game, to: Point, sprint = false) {
  const distance = () => Math.hypot(to.x - game.player.x, to.z - game.player.z);
  const relocations = game.relocations;
  let previous = game.height;
  let maxChange = 0;
  let continuous = true;
  for (let i = 0; i < 720 && distance() >= 0.09; i++) {
    game.view = Math.atan2(to.x - game.player.x, game.player.z - to.z);
    game.tick(1 / 60, 0, Math.min(1, distance() * 3), sprint && distance() > 2, false);
    maxChange = Math.max(maxChange, Math.abs(previous - game.height));
    previous = game.height;
    continuous &&= game.walkingOnGround && !game.falling && !game.boating;
  }
  expect(distance(), JSON.stringify(to)).toBeLessThan(0.09);
  expect(game.relocations).toBe(relocations);
  expect(continuous).toBe(true);
  expect(maxChange).toBeLessThan(0.19);
}

for (const high of [false, true]) {
  test(`DeWang stairs, exterior door collision and corner stay walkable (high=${high})`, () => {
    const game = loadWorld(high);
    const a = entrance("N05");
    const b = entrance("N04");

    for (const u of [-7.85, 0, 7.85]) {
      const foot = a.point(u, 13.1);
      expect(game.walkTo(foot, 0, a.pitch)).toBe(true);
      walk(game, a.point(u, 6.14), true);
      expect(game.height).toBeCloseTo(a.top, 3);
      walk(game, a.point(0, 6.14));
      walk(game, a.point(0, 2.34));
      expect(game.height).toBeCloseTo(a.top, 3);
      walk(game, a.point(0, 6.14));
      walk(game, foot);
    }

    for (const u of [-2.3, 0, 2.3]) {
      const foot = b.point(u, 4.8);
      expect(game.walkTo(foot, 0, b.pitch)).toBe(true);
      walk(game, b.point(u, 1.61));
      expect(game.height).toBeCloseTo(b.top, 3);
      walk(game, b.point(0, 1.61));
      expect(game.height).toBeCloseTo(b.top, 3);
      walk(game, foot);
    }

    for (const [site, u, v] of [
      [a, 0, 1.5],
      [b, 0, 0.88],
      [a, 7.64, 5.02],
      [b, 3.35, 1.5],
    ] as const) {
      const { x, z } = site.point(u, v);
      expect(game.solid(x, z, 0.01)).toBe(true);
    }

    for (const site of [a, b]) {
      const front = site.point(0, site.sill + 0.8);
      const behind = site.point(0, site.sill - 0.4);
      const { x, z } = site.point(0, site.sill);
      const yaw = Math.atan2(behind.x - front.x, front.z - behind.z);
      expect(game.walkTo(front, yaw, site.pitch)).toBe(true);
      for (let i = 0; i < 90; i++) game.tick(1 / 60, 0, 1, false, false);
      const gap = Math.hypot(game.player.x - x, game.player.z - z);
      expect(gap).toBeGreaterThanOrEqual(0.34);
      expect(gap).toBeLessThan(0.41);
      expect(game.height).toBeCloseTo(site.top, 3);
    }

    walk(game, b.point(0, 4.8));
    walk(game, b.point(5, 7.4));
    walk(game, b.point(29.5, 7.4), true);
    walk(game, b.point(29.5, -9), true);
    walk(game, b.point(29.5, 7.4));
    walk(game, b.point(0, 4.8), true);
  });

  test(`drawn threshold steps and pairs of recessed leaves agree with support (high=${high})`, () => {
    const game = new Game();
    const campus = new Campus(new Scene(), game, high);
    phaseTwoColleges(campus);
    const boxes = campus.bins.get(cube)!;
    const mesh = new InstancedMesh(cube, new MeshBasicMaterial(), boxes.length);
    boxes.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
    for (const [site, half, lip, toe, jamb] of [
      [entrance("N05"), 8.7, 6.29, 11.15, 5.56],
      [entrance("N04"), 3.6, 1.75, 2.76, 3.35],
    ] as const) {
      const { x, z } = site.point(0, site.sill);
      const front = site.point(0, site.sill + 4);
      const inward = new Vector3(x - front.x, 0, z - front.z).normalize();
      const fromFront = (u: number) => {
        const { x, z } = site.point(u, site.sill + 4);
        return new Raycaster(new Vector3(x, site.top + 1.4, z), inward, 0, 4.3)
          .intersectObject(mesh)
          .at(0)!;
      };
      const left = fromFront(-1.4);
      const right = fromFront(1.4);
      expect(left.distance).toBeCloseTo(4, 1);
      expect(right.distance).toBeCloseTo(4, 1);
      expect(left.instanceId).not.toBe(right.instanceId);
      expect(fromFront(jamb).distance).toBeLessThan(left.distance - 0.6);

      for (const u of [-half, 0, half]) {
        for (const fraction of [0.15, 0.53, 0.83]) {
          const { x, z } = site.point(u, lip + fraction * (toe - lip));
          const ray = new Raycaster(new Vector3(x, site.top + 0.1, z), new Vector3(0, -1, 0), 0, 4);
          const tread = ray.intersectObject(mesh).at(0)?.point.y ?? -Infinity;
          const support = game.walks!.sample(x, z)?.y;
          expect(support).toBeCloseTo(Math.max(tread, terrainHeight(x, z)), 2);
        }
      }
    }
  });
}

test("the north apron and west path share flush paving across the DeWang B corner", () => {
  const scene = new Scene();
  phaseTwoColleges(new Campus(scene, new Game()));
  const b = entrance("N04");
  const paving = scene.children.filter((mesh) => mesh.userData.ground === true);
  const down = new Vector3(0, -1, 0);
  for (const u of [27.1, 29.5, 32]) {
    for (const v of [-9, 0.8, 0.84, 7.4]) {
      const { x, z } = b.point(u, v);
      const y = terrainHeight(x, z);
      const ray = new Raycaster(new Vector3(x, y + 0.25, z), down, 0, 0.3);
      const hit = ray.intersectObjects(paving, false).at(0);
      expect(hit?.point.y, JSON.stringify({ u, v })).toBeCloseTo(y + 0.019, 3);
    }
  }
});
