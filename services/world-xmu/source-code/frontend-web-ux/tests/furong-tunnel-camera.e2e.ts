import { expect, test, type CDPSession, type Page } from "@playwright/test";
import type { Object3D, PerspectiveCamera, Scene, SkinnedMesh, Vector3 } from "three";
import { required, seriesOf } from "../../backend-service/characters";
import { Game } from "../src/pages/home/game";
import { tunnelYaw, tunnelZ } from "../src/pages/home/relief";
import { seedSave, stored } from "./local-progress";

// 第 16 轮实走日志 16-hairrest.json / 16-hairfinal.json。
const wall = { x: 298.05, z: -147.68, yaw: -14.99 };
const view = 1.0887234562969883;
const pitch = 0.02;
const mouseScale = 0.0075;
const fullTurn = 2 * Math.PI;
const clearLane = (x: number, z: number) => (z - tunnelZ(x)) * Math.cos(tunnelYaw);
const cases = [
  { id: "zhiqing", label: "夏知晴", hero: "Zhiqing", trim: ["SeaSilkLustre"], touch: false },
  { id: "linyu", label: "林屿", hero: "Linyu", trim: [], touch: false },
  { id: "qingxian", label: "晴弦", hero: "Qingxian", trim: ["Hardware", "Gem"], touch: true },
] as const;

type Point = { x: number; z: number };
type Frame = Point & {
  serial: number;
  view: number;
  pitch: number;
  near: number;
  close: boolean;
  firstPerson: boolean;
  roomView: boolean;
  walking: boolean;
  relocations: number;
  speed: number;
  materials: string[];
  depths: Record<string, number>;
};
type Observation = { frames: Frame[] };

declare global {
  interface Window {
    furongTunnelCamera?: Observation;
  }
}

async function observeDraw(page: Page, trim: readonly string[]) {
  await page.addInitScript((trim) => {
    if (location.protocol !== "http:") return;
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    const read: Observation = { frames: [] };
    window.furongTunnelCamera = read;
    const devtools = new EventTarget();
    Object.assign(window, { __THREE_DEVTOOLS__: devtools });
    devtools.addEventListener("observe", (event) => {
      const scene = (event as CustomEvent<Scene>).detail;
      if (!scene?.isScene) return;
      const before = scene.onBeforeRender;
      const after = scene.onAfterRender;
      const target = new Set(["Main", "Hair", ...trim]);
      const drawn = new Set<string>();
      const depths: Record<string, number> = {};
      let avatar: Object3D | undefined;
      let serial = 0;
      scene.onBeforeRender = function (...args) {
        before.apply(this, args);
        const [renderer, , camera] = args;
        const game = window.game;
        if (renderer.domElement.id !== "world" || !game || camera !== window.walkCamera) return;
        drawn.clear();
        for (const key of Object.keys(depths)) delete depths[key];
        if (avatar) return;
        const { x, z } = game.player;
        // Pedestrians can share the bones and model. Resolve the player by its scene root.
        const root = scene.children.find((child) => {
          const p = child.position;
          return (
            Math.hypot(p.x - x, p.z - z) < 0.02 &&
            Math.abs(p.y - game.height - 0.022) < 0.04 &&
            !!child.getObjectByName("Avatar")
          );
        });
        avatar = root?.getObjectByName("Avatar");
        if (!avatar) return;
        avatar.traverse((object) => {
          const mesh = object as SkinnedMesh & {
            getVertexPosition(index: number, target: Vector3): Vector3;
          };
          if (!mesh.isSkinnedMesh) return;
          const original = mesh.onAfterRender;
          const positions = new Map<object, number[]>();
          const point = camera.position.clone();
          const matrix = camera.matrixWorldInverse.clone();
          mesh.onAfterRender = function (...args) {
            original.apply(this, args);
            const [, , lens, geometry, material, group] = args;
            if (lens !== window.walkCamera) return;
            const name = material.name;
            drawn.add(name);
            if (!target.has(name)) return;
            matrix.multiplyMatrices(lens.matrixWorldInverse, mesh.matrixWorld);
            let nearest = depths[name] ?? Infinity;
            // GLTFLoader normally exposes one primitive per skinned mesh. For
            // grouped geometries read only this draw's indices.
            const range = group as unknown as { start: number; count: number } | null;
            const key = range ?? geometry;
            let vertices = positions.get(key);
            if (!vertices) {
              const count =
                range?.count ?? geometry.index?.count ?? geometry.getAttribute("position").count;
              const start = range?.start ?? 0;
              const used = new Set<number>();
              for (let i = start; i < start + count; i++) used.add(geometry.index?.getX(i) ?? i);
              vertices = [...used];
              positions.set(key, vertices);
            }
            for (const vertex of vertices) {
              const depth = -mesh.getVertexPosition(vertex, point).applyMatrix4(matrix).z;
              if (depth < nearest) nearest = depth;
            }
            depths[name] = nearest;
          };
        });
      };
      scene.onAfterRender = function (...args) {
        after.apply(this, args);
        const [renderer, , camera] = args;
        const game = window.game;
        if (renderer.domElement.id !== "world" || !avatar || !game || camera !== window.walkCamera)
          return;
        const { x, z } = game.player;
        read.frames.push({
          x,
          z,
          serial: ++serial,
          view: game.view,
          pitch: game.pitch,
          near: (camera as PerspectiveCamera).near,
          close: game.closeCamera,
          firstPerson: game.firstPerson,
          roomView: game.roomView,
          walking: game.walkingOnGround,
          relocations: game.relocations,
          speed: game.speed,
          materials: [...drawn].sort(),
          depths: { ...depths },
        });
      };
    });
  }, trim);
}

async function frame(page: Page) {
  return page.evaluate(() => window.furongTunnelCamera!.frames.at(-1)!);
}

async function pan(page: Page, session: CDPSession | undefined, dx: number, dy: number) {
  const { width, height } = page.viewportSize()!;
  const x = Math.round(width * 0.51);
  const y = Math.round(height * 0.42);
  const previous = await frame(page);
  if (session) {
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    try {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x + dx, y: y + dy }],
      });
    } finally {
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    try {
      await page.mouse.move(x + dx, y + dy);
    } finally {
      await page.mouse.up();
    }
  }
  await page.waitForFunction(
    ({ serial, view, pitch }) => {
      const f = window.furongTunnelCamera?.frames.at(-1);
      return (
        f &&
        f.serial > serial &&
        Math.max(Math.abs(f.view - view), Math.abs(f.pitch - pitch)) < 0.01
      );
    },
    {
      serial: previous.serial,
      view: previous.view + (session ? dx : -dx) * mouseScale,
      pitch: previous.pitch + dy * 0.005,
    },
    { timeout: 6500 },
  );
}

async function lookAt(page: Page, session: CDPSession | undefined, angle: number) {
  const current = await frame(page);
  const delta = Math.atan2(Math.sin(angle - current.view), Math.cos(angle - current.view));
  const dx = Math.round(delta / (session ? mouseScale : -mouseScale));
  if (Math.abs(dx) < 4) return;
  const steps = Math.ceil(Math.abs(dx) / 110);
  for (let i = 0; i < steps; i++)
    await pan(page, session, Math.round((dx * (i + 1)) / steps) - Math.round((dx * i) / steps), 0);
}

async function walkUntil(
  page: Page,
  session: CDPSession | undefined,
  key: "w" | "s",
  axis: "x" | "z",
  target: number,
  sign: number,
) {
  if (session) {
    const box = (await page.locator("#stick").boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: y + (key === "w" ? -1 : 1) * box.width * 0.35 }],
    });
  } else await page.keyboard.down(key);
  try {
    await page.waitForFunction(
      ({ axis, target, sign }) => {
        const f = window.furongTunnelCamera?.frames.at(-1);
        return f && sign * (f[axis] - target) >= 0 && f.speed > 0.1;
      },
      { axis, target, sign },
      { timeout: 10000 },
    );
  } finally {
    if (session)
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    else await page.keyboard.up(key);
  }
  await page.waitForFunction(() => (window.furongTunnelCamera?.frames.at(-1)?.speed ?? 1) < 0.05);
  return frame(page);
}

for (const { id, label, hero, touch, trim } of cases) {
  test.describe(`16 · 芙蓉隧道贴壁相机 · ${label}`, () => {
    test.use(
      touch
        ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
        : { viewport: { width: 960, height: 568 } },
    );
    test("双向转镜无发片，沿墙退回后恢复存档", async ({ page }, info) => {
      test.setTimeout(110000);
      await observeDraw(page, trim);
      await seedSave(page, {
        ...new Game().snapshot(),
        character: id,
        experiences: [...required[seriesOf[id]]],
        player: wall,
        view,
        pitch,
      });
      const world = page.locator("#world");
      const ready = async () => {
        await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 45000 });
        await expect(world).toHaveAttribute("data-hero", hero);
        await expect(page.locator("#hud")).toBeVisible();
        await page.waitForFunction(() => !!window.furongTunnelCamera?.frames.length, null, {
          timeout: 15000,
        });
      };
      await page.goto("/?prefetch=0");
      await ready();
      const session = touch ? await page.context().newCDPSession(page) : undefined;
      const initial = await frame(page);
      const readFrames = () => page.evaluate(() => window.furongTunnelCamera?.frames ?? []);
      let beforeReload: Frame[] | undefined;
      const sweeps: { start: number; end: number }[] = [];
      expect(Math.hypot(initial.x - wall.x, initial.z - wall.z)).toBeLessThan(0.07);
      expect(initial.view).toBeCloseTo(view, 7);
      expect(initial.pitch).toBeCloseTo(pitch, 7);
      const checkClose = (current: Frame) => {
        expect(current.close).toBe(true);
        expect(current.materials).toEqual([]);
      };
      const checkRecovered = (current: Frame) => {
        expect(current.close).toBe(false);
        expect(current.materials).toEqual(expect.arrayContaining(["Main", "Hair", ...trim]));
        for (const material of ["Main", "Hair", ...trim])
          expect(current.depths[material]!, material).toBeGreaterThan(current.near);
      };
      try {
        checkClose(initial);
        await page.screenshot({ path: info.outputPath("wall.png") });
        for (const [dx, dy] of [
          [32, 0],
          [-32, 0],
          [0, 48],
          [0, -48],
        ] as const)
          await pan(page, session, dx, dy);
        for (const sign of [1, -1]) {
          const start = await frame(page);
          for (let step = 0; step < 20; step++) await pan(page, session, sign * 42, 0);
          const end = await frame(page);
          sweeps.push({ start: start.serial, end: end.serial });
          expect(Math.abs(end.view - start.view)).toBeGreaterThanOrEqual(fullTurn);
          expect(Math.hypot(end.x - wall.x, end.z - wall.z)).toBeLessThan(0.07);
          checkClose(end);
        }
        await lookAt(page, session, -tunnelYaw);
        const center = await walkUntil(
          page,
          session,
          "w",
          "z",
          tunnelZ(wall.x) - (touch ? 1.5 : 0),
          -1,
        );
        expect(Math.abs(clearLane(center.x, center.z))).toBeLessThan(2.2);
        if (touch) expect(clearLane(center.x, center.z)).toBeLessThan(-0.7);
        await lookAt(page, session, Math.PI / 2 - tunnelYaw);
        await page.waitForFunction(() => !window.furongTunnelCamera!.frames.at(-1)!.close);
        checkRecovered(await frame(page));
        await page.screenshot({ path: info.outputPath("recovered.png") });
        const east = await walkUntil(page, session, "w", "x", 310.64, 1);
        expect(east.x).toBeGreaterThan(center.x + 10);
        const returned = await walkUntil(page, session, "s", "x", 302.66, -1);
        expect(returned.x).toBeLessThan(east.x - 7);
        expect(Math.abs(clearLane(returned.x, returned.z))).toBeLessThan(2.4);
        checkRecovered(returned);
        await expect
          .poll(async () => {
            const position = (await stored(page))?.state?.player;
            return position
              ? Math.hypot(position.x - returned.x, position.z - returned.z)
              : Infinity;
          })
          .toBeLessThan(0.12);
        const saved = (await stored(page))?.state;
        if (!saved) throw Error("Expected the tunnel visit to be saved");
        expect(saved.firstPerson).not.toBe(true);
        expect(saved.roomView).not.toBe(true);
        beforeReload = await readFrames();
        for (const { start, end } of sweeps) {
          const samples = beforeReload.filter(({ serial }) => serial >= start && serial <= end);
          expect(samples.some(({ close }) => close)).toBe(true);
          expect(samples.some(({ close }) => !close)).toBe(true);
          for (let i = 1; i < samples.length; i++)
            expect(Math.abs(samples[i]!.view - samples[i - 1]!.view)).toBeLessThan(0.34);
        }
        for (const sample of beforeReload.filter(({ serial }) => serial >= initial.serial)) {
          expect(sample.walking && !sample.firstPerson && !sample.roomView).toBe(true);
          expect(sample.relocations).toBe(initial.relocations);
          const { close, materials, depths, near } = sample;
          const at = `frame ${sample.serial}, yaw ${sample.view.toFixed(3)}, pitch ${sample.pitch.toFixed(3)}`;
          expect(
            close
              ? materials.length === 0
              : ["Main", "Hair", ...trim].every(
                  (name) => materials.includes(name) && depths[name]! > near,
                ),
            at,
          ).toBe(true);
        }
        await page.reload();
        await ready();
        const restored = await frame(page);
        expect(Math.hypot(restored.x - returned.x, restored.z - returned.z)).toBeLessThan(0.2);
        checkRecovered(restored);
      } finally {
        // Keep first-page data across reload so the sweep and recovery remain diagnosable.
        const frames = await readFrames();
        await info.attach("tunnel-camera-frames", {
          body: JSON.stringify({
            sweeps,
            frames: beforeReload ?? frames,
            restored: beforeReload ? frames : [],
          }),
          contentType: "application/json",
        });
        await session?.detach();
      }
    });
  });
}
