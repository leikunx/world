import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { InstancedMesh, Scene } from "three";
import { staffPlan } from "../src/pages/home/east-plan";
import { Game } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

// Distances in the game's porch layout, measured outward from the facade.
const road = 7.2;
const glass = 1.146;
const doorstep = 1.92;
const column = { u: 2.49, v: 2.58 };
const pitch = -0.14;
type Point = { x: number; z: number };
type Porch = Point & { yaw: number; front: number };
type Leaf = { u0: number; u1: number; v0: number; v1: number };
type Pose = {
  serial: number;
  buildings: string | undefined;
  player: Point & { yaw: number; y: number };
  view: number;
  pitch: number;
  eye: [number, number, number];
  walking: boolean;
  firstPerson: boolean;
  roomView: boolean;
  relocations: number;
};
type Observation = { pose?: Pose; foliage?: Leaf[] };

declare global {
  interface Window {
    haiyunPorchProbe?: Observation;
  }
}

function point({ x, z, yaw, front }: Porch, u: number, v: number) {
  return {
    x: x + Math.cos(yaw) * u + Math.sin(yaw) * (front + v),
    z: z - Math.sin(yaw) * u + Math.cos(yaw) * (front + v),
  };
}

function offset({ x, z, yaw, front }: Porch, at: Point) {
  return {
    u: (at.x - x) * Math.cos(yaw) - (at.z - z) * Math.sin(yaw),
    v: (at.x - x) * Math.sin(yaw) + (at.z - z) * Math.cos(yaw) - front,
  };
}

async function observeDraw(page: Page, porch: Porch) {
  await page.addInitScript(({ x, z, yaw, front }) => {
    if (location.protocol !== "http:") return;
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    const observation: Observation = {};
    const devtools = new EventTarget();
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    window.haiyunPorchProbe = observation;
    Object.assign(window, { __THREE_DEVTOOLS__: devtools });
    devtools.addEventListener("observe", (event) => {
      const scene = (event as CustomEvent<Scene>).detail;
      if (!scene?.isScene) return;
      const original = scene.onAfterRender;
      scene.onAfterRender = function (...args) {
        original.apply(this, args);
        const [renderer, , camera] = args;
        const game = window.game;
        const canvas = renderer.domElement;
        if (!game || canvas.id !== "world" || camera !== window.walkCamera) return;
        const buildings = canvas.dataset.buildings;
        const { player, view, pitch, height, relocations } = game;
        observation.pose = {
          serial: (observation.pose?.serial ?? 0) + 1,
          buildings,
          player: { ...player, y: height },
          view,
          pitch,
          eye: camera.getWorldPosition(camera.position.clone()).toArray(),
          walking: game.walkingOnGround,
          firstPerson: game.firstPerson,
          roomView: game.roomView,
          relocations,
        };
        if (buildings !== "ready" || observation.foliage) return;
        const foliage: Leaf[] = [];
        const instance = camera.matrixWorld.clone();
        const vertex = camera.position.clone();
        // Plants and flowers share the same alpha-tested plane format. Test
        // their installed world transforms, including overlapping rear beds.
        scene.traverseVisible((object) => {
          const batch = object as InstancedMesh;
          if (
            !batch.isInstancedMesh ||
            batch.geometry.type !== "PlaneGeometry" ||
            Array.isArray(batch.material) ||
            batch.material.alphaTest !== 0.38
          )
            return;
          const positions = batch.geometry.getAttribute("position");
          for (let i = 0; i < batch.count; i++) {
            batch.getMatrixAt(i, instance);
            instance.premultiply(batch.matrixWorld);
            const world = instance.elements;
            const dx = world[12]! - x;
            const dz = world[14]! - z;
            const u = dx * c - dz * s;
            const v = dx * s + dz * c - front;
            if (Math.abs(u) > 9 || v < 1 || v > 7 || world[13]! > height + 2.1) continue;
            let u0 = Infinity,
              u1 = -Infinity,
              v0 = Infinity,
              v1 = -Infinity;
            for (let j = 0; j < positions.count; j++) {
              vertex.fromBufferAttribute(positions, j).applyMatrix4(instance);
              const vx = vertex.x - x;
              const vz = vertex.z - z;
              const a = vx * c - vz * s;
              const b = vx * s + vz * c - front;
              u0 = Math.min(u0, a);
              u1 = Math.max(u1, a);
              v0 = Math.min(v0, b);
              v1 = Math.max(v1, b);
            }
            foliage.push({ u0, u1, v0, v1 });
          }
        });
        observation.foliage = foliage;
      };
    });
  }, porch);
}

const readPose = (page: Page) => page.evaluate(() => window.haiyunPorchProbe!.pose!);
const angle = (yaw: number) => Math.atan2(Math.sin(yaw), Math.cos(yaw));

async function face(page: Page, yaw: number) {
  const before = await readPose(page);
  const distance = Math.round(-angle(yaw - before.view) / 0.0075);
  if (Math.abs(distance) < 4) return;
  const passes = Math.ceil(Math.abs(distance) / 130);
  const { width, height } = page.viewportSize()!;
  const x = Math.round(width * 0.52);
  const y = Math.round(height * 0.44);
  for (let i = 0; i < passes; i++) {
    const dx = Math.round((distance * (i + 1)) / passes) - Math.round((distance * i) / passes);
    await page.mouse.move(x, y);
    await page.mouse.down();
    try {
      await page.mouse.move(x + dx, y, { steps: 3 });
    } finally {
      await page.mouse.up();
    }
  }
  await page.waitForFunction(
    ({ yaw, previous }) => {
      const current = window.haiyunPorchProbe?.pose;
      if (!current || current.serial <= previous) return false;
      const error = current.view - yaw;
      return Math.abs(Math.atan2(Math.sin(error), Math.cos(error))) < 0.035;
    },
    { yaw, previous: before.serial },
    { timeout: 6500 },
  );
}

async function walkTo(page: Page, target: Point) {
  const { player: start } = await readPose(page);
  const dx = target.x - start.x;
  const dz = target.z - start.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.2) return readPose(page);
  await face(page, Math.atan2(dx, -dz));
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(
      ({ start, dx, dz, distance }) => {
        const p = window.haiyunPorchProbe?.pose?.player;
        if (!p) return false;
        const progress = ((p.x - start.x) * dx + (p.z - start.z) * dz) / distance;
        return progress >= distance - 0.11;
      },
      { start, dx, dz, distance },
      { timeout: 6500 },
    );
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  const end = await readPose(page);
  expect(Math.hypot(end.player.x - target.x, end.player.z - target.z)).toBeLessThan(0.62);
  return end;
}

async function capture(page: Page, info: TestInfo, name: string, porch: Porch) {
  const pose = await readPose(page);
  await page.screenshot({ path: info.outputPath(`${name}.png`) });
  return {
    name,
    ...pose,
    localPlayer: offset(porch, pose.player),
    localEye: offset(porch, { x: pose.eye[0], z: pose.eye[2] }),
  };
}

test.use({ viewport: { width: 960, height: 568 }, reducedMotion: "no-preference" });

for (const [index, [x, z, yaw, , depth]] of staffPlan.slice(0, 3).entries()) {
  test(`17 · 海韵北区游戏 ${index + 1} 号 · 门廊入口和砖路可来回步行`, async ({ page }, info) => {
    test.setTimeout(100000);
    const porch = { x, z, yaw, front: depth / 2 };
    const start = point(porch, 0, road);
    const threshold = point(porch, 0, doorstep);
    const checkpoints: Awaited<ReturnType<typeof capture>>[] = [];
    const samples: Pose[] = [];
    await observeDraw(page, porch);
    await seedSave(page, {
      ...new Game().snapshot(),
      player: { ...start, yaw: -yaw },
      view: -yaw,
      pitch,
    });
    const world = page.locator("#world");
    await page.goto("/?prefetch=0&quality=high");
    await expect(page.locator("#hud")).toBeVisible({ timeout: 45000 });
    await page.waitForFunction(() => !!window.haiyunPorchProbe?.pose, null, { timeout: 15000 });
    const initial = await readPose(page);
    samples.push(initial);
    expect(Math.hypot(initial.player.x - start.x, initial.player.z - start.z)).toBeLessThan(0.12);
    try {
      samples.push(await walkTo(page, threshold));
      await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 45000 });
      await page.waitForFunction(() => !!window.haiyunPorchProbe?.foliage);
      await walkTo(page, start);
      await face(page, -yaw);
      checkpoints.push(await capture(page, info, "loaded-from-brick-path", porch));
      const foliage = await page.evaluate(() => window.haiyunPorchProbe!.foliage!);
      const inBelt = foliage.filter(({ v0, v1 }) => v0 < 5.5 && v1 > 2.9);
      const blocksMiddle = inBelt.filter(({ u0, u1 }) => u0 < 0.55 && u1 > -0.55);
      // Complete all approaches and preserve their screenshots even if vegetation fails.
      expect.soft(blocksMiddle, "foliage in the door's walking corridor").toEqual([]);
      expect.soft(inBelt.some(({ u1 }) => u1 < -1.5)).toBe(true);
      expect.soft(inBelt.some(({ u0 }) => u0 > 1.5)).toBe(true);
      samples.push(await walkTo(page, threshold));
      checkpoints.push(await capture(page, info, "loaded-center", porch));
      await face(page, Math.PI - yaw);
      checkpoints.push(await capture(page, info, "loaded-turn-from-doorside", porch));
      samples.push(await walkTo(page, start));
      for (const [side, sign] of [
        ["left", -1],
        ["right", 1],
      ] as const) {
        await walkTo(page, point(porch, sign * 3.1, road));
        samples.push(await walkTo(page, threshold));
        checkpoints.push(await capture(page, info, `loaded-${side}-diagonal`, porch));
        samples.push(await walkTo(page, start));
      }
      const collision = await page.evaluate(
        ({ door, pillar, street }) => {
          const solid = (p: Point) => window.game.solid(p.x, p.z, 0.3);
          return { door: solid(door), pillar: solid(pillar), street: solid(street) };
        },
        {
          door: point(porch, 0, glass - 0.07),
          pillar: point(porch, column.u, column.v),
          street: start,
        },
      );
      expect(collision).toEqual({ door: true, pillar: true, street: false });
      for (const sample of [...samples, ...checkpoints]) {
        expect(sample.walking && !sample.firstPerson && !sample.roomView).toBe(true);
        expect(sample.relocations).toBe(initial.relocations);
      }
      for (const { name, localPlayer } of checkpoints.filter(
        ({ name }) => name === "loaded-center" || name.endsWith("-diagonal"),
      )) {
        expect(Math.abs(localPlayer.u), name).toBeLessThan(0.54);
        expect(localPlayer.v, name).toBeGreaterThan(glass + 0.11);
        expect(localPlayer.v, name).toBeLessThan(doorstep + 0.48);
      }
    } finally {
      const foliage = await page.evaluate(() => window.haiyunPorchProbe?.foliage ?? []);
      await info.attach("porch-poses-and-foliage", {
        body: JSON.stringify({ porch, initial, samples, checkpoints, foliage }, null, 2),
        contentType: "application/json",
      });
    }
  });
}
