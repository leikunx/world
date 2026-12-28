import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { Object3D, Scene } from "three";
import { Game } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

const approach = { x: -256.37, z: -75.84, yaw: -12.64 };
const inward = -0.076103;
const outward = 3.028897;
const pitch = -0.14;
const sillYaw = 0.1882215053;
const sillNormal = { x: Math.sin(sillYaw), z: Math.cos(sillYaw) };
const angle = (delta: number) => Math.atan2(Math.sin(delta), Math.cos(delta));
const profile = process.env.WORLD_XMU_WINDOW_PROFILE === "1";

type Point = { x: number; z: number };
type Frame = Point & {
  time: number;
  view: number;
  pitch: number;
  cameraPitch: number;
  eye: [number, number, number];
  walking: boolean;
  firstPerson: boolean;
  closeCamera: boolean;
  relocations: number;
  visible: boolean;
  framed: string[];
};
type Timing = {
  callbacks: number[];
  renders: number[];
  firstInput?: number;
  firstInputYaw?: number;
  firstResponse?: number;
  longTasks?: { startTime: number; duration: number }[];
};
type Observation = { frames: Frame[]; timing?: Timing; stopLongTasks?: () => void };

declare global {
  interface Window {
    furongWindowCamera?: Observation;
  }
}

async function observeDraw(page: Page) {
  await page.addInitScript(() => {
    if (location.protocol !== "http:") return;
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    const observation: Observation = { frames: [] };
    window.furongWindowCamera = observation;
    window.addEventListener(
      "pointermove",
      (event) => {
        const timing = observation.timing;
        if (!timing || timing.firstInput !== undefined || !(event.buttons & 1)) return;
        timing.firstInput = performance.now();
        timing.firstInputYaw = window.game.view;
      },
      true,
    );

    const devtools = new EventTarget();
    Object.assign(window, { __THREE_DEVTOOLS__: devtools });
    devtools.addEventListener("observe", (event) => {
      const scene = (event as CustomEvent<Scene>).detail;
      if (!scene?.isScene) return;
      const original = scene.onAfterRender;
      let avatar: Object3D | undefined;
      scene.onAfterRender = function (...args) {
        original.apply(this, args);
        const [renderer, , camera] = args;
        const game = window.game;
        if (renderer.domElement.id !== "world" || !game || camera !== window.walkCamera) return;
        const { x, z } = game.player;
        // A pedestrian can share the skeleton names. Match the player position first.
        avatar ??= scene.children.find((child) => {
          const p = child.position;
          return (
            Math.hypot(p.x - x, p.z - z) < 0.02 &&
            Math.abs(p.y - game.height - 0.022) < 0.04 &&
            !!child.getObjectByName("Pelvis")
          );
        });
        if (!avatar) return;
        const vector = camera.position.clone();
        const framed = ["Head", "UpperArm_L", "UpperArm_R"].filter((name) => {
          const joint = avatar?.getObjectByName(name);
          if (!joint) return false;
          for (let part: Object3D | null = joint; part; part = part.parent)
            if (!part.visible) return false;
          const p = joint.getWorldPosition(vector).project(camera);
          return Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.98 && p.z > -1 && p.z < 1;
        });
        const now = performance.now();
        const timing = observation.timing;
        if (timing) {
          timing.renders.push(now);
          if (
            timing.firstInputYaw !== undefined &&
            timing.firstResponse === undefined &&
            Math.abs(game.view - timing.firstInputYaw) > 0.005
          )
            timing.firstResponse = now;
        }
        observation.frames.push({
          x,
          z,
          time: now,
          view: game.view,
          pitch: game.pitch,
          cameraPitch: Math.asin(camera.matrixWorld.elements[9]!),
          eye: camera.position.toArray(),
          walking: game.walkingOnGround,
          firstPerson: game.firstPerson || game.roomView,
          closeCamera: game.closeCamera,
          relocations: game.relocations,
          visible: avatar.visible,
          framed,
        });
        if (observation.frames.length > 180) observation.frames.shift();
      };
    });
  });
}

async function frame(page: Page) {
  return page.evaluate(() => window.furongWindowCamera!.frames.at(-1)!);
}

async function lookAt(page: Page, yaw: number, nextPitch = pitch) {
  const current = await frame(page);
  const { width, height } = page.viewportSize()!;
  const x = Math.round(width * 0.5);
  const y = Math.round(height * 0.37);
  const dx = Math.round(-angle(yaw - current.view) / 0.0075);
  const dy = Math.round((nextPitch - current.pitch) / 0.005);
  if (Math.hypot(dx, dy) >= 4) {
    const passes = Math.max(1, Math.ceil(Math.abs(dx) / (width * 0.3)));
    for (let i = 0; i < passes; i++) {
      const offset = (value: number) =>
        Math.round(((i + 1) * value) / passes) - Math.round((i * value) / passes);
      await page.mouse.move(x, y);
      await page.mouse.down();
      try {
        await page.mouse.move(x + offset(dx), y + offset(dy), { steps: 6 });
      } finally {
        await page.mouse.up();
      }
    }
  }
  await expect
    .poll(async () => {
      const f = await frame(page);
      return Math.hypot(angle(f.view - yaw), f.pitch - nextPitch);
    })
    .toBeLessThan(0.038);
}

async function settledView(page: Page, after: number) {
  // Sample presented scene passes after the input settles, not repeated reads of the same frame.
  await page.waitForFunction((start) => {
    const frames = window.furongWindowCamera!.frames;
    const tail = frames.at(-1);
    return (
      tail && tail.time > start + 380 && frames.filter((f) => f.time > start + 200).length >= 2
    );
  }, after);
  return frame(page);
}

async function windowContact(page: Page) {
  await page.waitForFunction(
    (normal) => {
      const frames = window.furongWindowCamera!.frames;
      const current = frames.at(-1);
      if (!current || current.z >= -79.02) return false;
      let index = frames.length - 2;
      while (index >= 0 && frames[index]!.time > current.time - 150) index--;
      const previous = frames[index];
      if (!previous || previous.z >= -79.02) return false;
      const dx = current.x - previous.x;
      const dz = current.z - previous.z;
      return Math.abs(dx * normal.x + dz * normal.z) < 0.016;
    },
    sillNormal,
    { timeout: 7000 },
  );
  return frame(page);
}

function assertProfile(frame: Frame, position: Point, relocations: number) {
  expect(frame.walking).toBe(true);
  expect(frame.firstPerson).toBe(false);
  expect(frame.closeCamera).toBe(false);
  expect(frame.visible && frame.framed.length > 0).toBe(true);
  expect(Math.abs(frame.cameraPitch)).toBeLessThan(0.65);
  expect(Math.hypot(frame.x - position.x, frame.z - position.z)).toBeLessThan(0.06);
  expect(frame.relocations).toBe(relocations);
}

async function timingOn(page: Page) {
  await page.evaluate(() => {
    const read = window.furongWindowCamera!;
    const timing: Timing = { callbacks: [], renders: [] };
    read.timing = timing;
    if (PerformanceObserver.supportedEntryTypes.includes("longtask")) {
      timing.longTasks = [];
      const collect = (entries: PerformanceEntry[]) => {
        timing.longTasks!.push(
          ...entries.map(({ startTime, duration }) => ({ startTime, duration })),
        );
      };
      const monitor = new PerformanceObserver((list) => collect(list.getEntries()));
      monitor.observe({ type: "longtask" });
      read.stopLongTasks = () => {
        collect(monitor.takeRecords());
        monitor.disconnect();
      };
    }
    function callback(now: number) {
      if (read.timing !== timing) return;
      timing.callbacks.push(now);
      requestAnimationFrame(callback);
    }
    requestAnimationFrame(callback);
  });
}

async function timingOff(page: Page) {
  return page.evaluate(() => {
    const read = window.furongWindowCamera!;
    const timing = read.timing!;
    read.stopLongTasks?.();
    delete read.stopLongTasks;
    delete read.timing;
    const canvas = document.querySelector<HTMLCanvasElement>("#world")!;
    return {
      ...timing,
      canvas: [canvas.width, canvas.height],
      dpr: devicePixelRatio,
      viewport: [innerWidth, innerHeight],
      foreground: !document.hidden,
    };
  });
}

async function measure(page: Page, info: TestInfo) {
  await page.waitForTimeout(950);
  await timingOn(page);
  await page.waitForTimeout(8000);
  const quiet = await timingOff(page);
  const { width, height } = page.viewportSize()!;
  const x = width * 0.5,
    y = height * 0.37;
  await page.mouse.move(x, y);
  await timingOn(page);
  await page.mouse.down();
  try {
    for (let i = 1; i <= 48; i++) {
      await page.mouse.move(x + Math.round(100 * Math.sin(i / 10)), y);
      await page.waitForTimeout(20);
    }
  } finally {
    await page.mouse.up();
  }
  const turn = await timingOff(page);
  const intervals = (times: number[]) => {
    const samplesMs = times.slice(1).map((time, i) => time - times[i]!);
    const sorted = [...samplesMs].sort((a, b) => a - b);
    return {
      samplesMs,
      p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1] ?? null,
      over100Ms: samplesMs.filter((duration) => duration > 100).length,
    };
  };
  const data = (sample: typeof quiet) => ({
    ...sample,
    callbackIntervals: intervals(sample.callbacks),
    renderIntervals: intervals(sample.renders),
  });
  await info.attach("window-frame-timing", {
    contentType: "application/json",
    body: JSON.stringify(
      {
        quiet: data(quiet),
        turn: data(turn),
        firstInputToCameraRenderMs:
          turn.firstResponse !== undefined && turn.firstInput !== undefined
            ? turn.firstResponse - turn.firstInput
            : null,
      },
      null,
      2,
    ),
  });
}

test.use({ viewport: { width: 920, height: 544 }, deviceScaleFactor: 1 });

test("15 · 芙蓉11两次靠窗、左右环顾、切视角并步行离开", async ({ page }, info) => {
  test.setTimeout(100_000);
  const game = new Game();
  game.player = approach;
  game.view = inward;
  game.pitch = pitch;
  await seedSave(page, game.snapshot());
  await observeDraw(page);
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await page.waitForFunction(() => !!window.furongWindowCamera?.frames.length);
  const start = await frame(page);
  expect(Math.hypot(start.x - approach.x, start.z - approach.z)).toBeLessThan(0.2);
  const poses: Record<string, Frame> = { start };

  for (const attempt of [1, 2]) {
    await test.step(`第 ${attempt} 次靠窗和原路退出`, async () => {
      await lookAt(page, inward);
      await page.keyboard.down("w");
      try {
        const atSill = await windowContact(page);
        const stopped = await settledView(page, atSill.time);
        expect(stopped.z).toBeGreaterThan(-79.42);
        const dx = stopped.x - atSill.x;
        const dz = stopped.z - atSill.z;
        // The recorded approach slides along the angled hedge while it blocks inward movement.
        expect(Math.abs(dx * sillNormal.x + dz * sillNormal.z)).toBeLessThan(0.04);
        expect(
          (Math.abs(dx * sillNormal.z - dz * sillNormal.x) * 1000) / (stopped.time - atSill.time),
        ).toBeLessThan(0.75);
        expect(stopped.relocations).toBe(start.relocations);
      } finally {
        await page.keyboard.up("w");
      }
      const wall = await settledView(page, (await frame(page)).time);
      poses[`${attempt}-window`] = wall;
      if (profile && attempt === 1) await measure(page, info);
      for (const [name, yaw, tilt] of [
        ["right", 0.953897, -0.14],
        ["left", 4.603897, 0.015],
        ["exit-facing", outward, -0.14],
      ] as const) {
        await lookAt(page, yaw, tilt);
        const stopped = await settledView(page, (await frame(page)).time);
        assertProfile(stopped, wall, start.relocations);
        poses[`${attempt}-${name}`] = stopped;
        await page.screenshot({ path: info.outputPath(`${attempt}-${name}.jpg`), quality: 88 });
      }
      for (const toggle of [1, 2]) {
        const before = await frame(page);
        await page.keyboard.press("v");
        const switched = await settledView(page, before.time);
        expect(Math.hypot(switched.x - wall.x, switched.z - wall.z)).toBeLessThan(0.06);
        expect(switched.relocations).toBe(start.relocations);
        if (!switched.firstPerson) assertProfile(switched, wall, start.relocations);
        poses[`${attempt}-v${toggle}`] = switched;
      }
      assertProfile(poses[`${attempt}-v2`]!, wall, start.relocations);
      await page.keyboard.down("w");
      try {
        await page.waitForFunction(() => window.game.player.z > -75.82, null, { timeout: 7000 });
      } finally {
        await page.keyboard.up("w");
      }
      const exit = await settledView(page, (await frame(page)).time);
      expect(exit.z - wall.z).toBeGreaterThan(3);
      assertProfile(exit, exit, start.relocations);
      poses[`${attempt}-exit`] = exit;
      await page.screenshot({ path: info.outputPath(`${attempt}-exit.jpg`), quality: 88 });
    });
  }
  await info.attach("furong-window-poses", {
    contentType: "application/json",
    body: JSON.stringify(poses, null, 2),
  });
});
