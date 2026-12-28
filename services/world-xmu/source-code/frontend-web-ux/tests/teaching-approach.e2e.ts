import { expect, test, type CDPSession, type Page, type TestInfo } from "@playwright/test";
import type { Object3D, Scene } from "three";
import { required } from "../../backend-service/characters";
import { Game } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

// 18-study-turn-look.json, 18-study-first-look.json, 18-down-look.json.
const corner = { x: 1126.65, z: -295.47 };
const sign = { x: 1118.4, z: -294.04, yaw: -14.31 };
const signView = -0.17203467365740188;
const signPitch = -0.04650009155273438;
const entry = { x: 1117.82, z: -297.25 };
const pillar = { x: 1118.7, z: -308.45, yaw: -15.45 };
const pillarView = 3.255465326342597;
const landing = { x: 1116.44, z: -308.616 };
const downstairs = { x: 1117.356, z: -301.072 };
const archInside = { x: 1127.462, z: -294.995 };
const archOutside = { x: 1128.51, z: -287.27 };
const keys = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0] } as const;

type Point = { x: number; z: number };
type Frame = Point & {
  serial: number;
  y: number;
  yaw: number;
  view: number;
  pitch: number;
  cameraPitch: number;
  eye: [number, number, number];
  figure: number[][];
  figureVisible: boolean;
  floor: number;
  steps: number;
  roomView: boolean;
  firstPerson: boolean;
  walking: boolean;
  speed: number;
  relocations: number;
};

declare global {
  interface Window {
    teachingApproachFrames?: Frame[];
  }
}

async function observe(page: Page) {
  await page.addInitScript(() => {
    if (location.protocol !== "http:") return;
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    const frames: Frame[] = [];
    window.teachingApproachFrames = frames;
    const devtools = new EventTarget();
    Object.assign(window, { __THREE_DEVTOOLS__: devtools });
    devtools.addEventListener("observe", (event) => {
      const scene = (event as CustomEvent<Scene>).detail;
      if (!scene?.isScene) return;
      const original = scene.onAfterRender;
      let body: Object3D | undefined;
      scene.onAfterRender = function (...args) {
        original.apply(this, args);
        const [renderer, , camera] = args;
        const game = window.game;
        const canvas = renderer.domElement;
        if (
          !game ||
          canvas.id !== "world" ||
          camera !== window.walkCamera ||
          canvas.dataset.buildings !== "ready"
        )
          return;
        const { x, z, yaw } = game.player;
        const { height: y, view, pitch, footSupport } = game;
        body ??= scene.children
          .find((child) => {
            const p = child.position;
            return (
              Math.hypot(p.x - x, p.z - z) < 0.025 &&
              Math.abs(p.y - y - 0.022) < 0.04 &&
              !!child.getObjectByName("Pelvis")
            );
          })
          ?.getObjectByName("Avatar");
        let figureVisible = !!body;
        for (let part: Object3D | null = body ?? null; part; part = part.parent)
          figureVisible &&= part.visible;
        const vec = camera.position.clone();
        const figure = [1.32, 1.67].map((height) =>
          vec
            .set(x, y + height, z)
            .project(camera)
            .toArray(),
        );
        frames.push({
          x,
          y,
          z,
          yaw,
          view,
          pitch,
          figure,
          figureVisible,
          serial: frames.length + 1,
          cameraPitch: Math.asin(camera.matrixWorld.elements[9]!),
          eye: camera.getWorldPosition(vec).toArray(),
          floor: footSupport?.floor ?? 0,
          steps: footSupport?.deck.count ?? 0,
          roomView: game.roomView,
          firstPerson: game.firstPerson,
          walking: game.walkingOnGround,
          speed: game.speed,
          relocations: game.relocations,
        });
      };
    });
  });
}

const last = (page: Page) => page.evaluate(() => window.teachingApproachFrames!.at(-1)!);
const wrap = (n: number) => Math.atan2(Math.sin(n), Math.cos(n));

async function boot(
  page: Page,
  player: Point & { yaw: number },
  view: number,
  pitch: number,
  upper = false,
) {
  await observe(page);
  await seedSave(page, {
    ...new Game().snapshot(),
    character: "zhiqing",
    experiences: [...required.sea],
    player,
    view,
    pitch,
    ...(upper ? { walkLevel: 2, roomView: true } : {}),
  });
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#world")).toHaveAttribute("data-hero", "Zhiqing");
  await expect(page.locator("#hud")).toBeVisible();
  await page.waitForFunction(() => !!window.teachingApproachFrames?.length, null, {
    timeout: 15000,
  });
  const frame = await last(page);
  expect(Math.hypot(frame.x - player.x, frame.z - player.z)).toBeLessThan(0.075);
  return frame;
}

async function look(page: Page, touch: CDPSession | undefined, view: number) {
  const start = await last(page);
  const dx = Math.round(wrap(view - start.view) / (touch ? 0.0075 : -0.0075));
  if (Math.abs(dx) < 4) return;
  const passes = Math.ceil(Math.abs(dx) / 120);
  const { width, height } = page.viewportSize()!;
  const x = Math.round(width * 0.51);
  const y = Math.round(height * 0.43);
  for (let i = 0; i < passes; i++) {
    const offset = Math.round((dx * (i + 1)) / passes) - Math.round((dx * i) / passes);
    if (touch) {
      await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      try {
        await touch.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: x + offset, y }],
        });
      } finally {
        await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      }
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      try {
        await page.mouse.move(x + offset, y);
      } finally {
        await page.mouse.up();
      }
    }
  }
  await page.waitForFunction(
    ({ target, after }) => {
      const f = window.teachingApproachFrames?.at(-1);
      if (!f || f.serial <= after) return false;
      const angle = f.view - target;
      return Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) < 0.042;
    },
    { target: view, after: start.serial },
    { timeout: 7000 },
  );
}

async function hold(
  page: Page,
  touch: CDPSession | undefined,
  key: keyof typeof keys,
  until: () => Promise<unknown>,
) {
  if (touch) {
    const b = (await page.locator("#stick").boundingBox())!;
    const x = b.x + b.width / 2;
    const y = b.y + b.height / 2;
    const [u, v] = keys[key];
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x + u * b.width * 0.25, y: y + v * b.width * 0.25 }],
    });
  } else await page.keyboard.down(key);
  try {
    await until();
  } finally {
    if (touch) await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    else await page.keyboard.up(key);
  }
  await page.waitForFunction(() => window.teachingApproachFrames?.at(-1)?.speed === 0);
}

async function step(
  page: Page,
  touch: CDPSession | undefined,
  key: keyof typeof keys,
  distance: number,
) {
  const start = await last(page);
  const [u, v] = keys[key];
  const dx = Math.cos(start.view) * u - Math.sin(start.view) * v;
  const dz = Math.sin(start.view) * u + Math.cos(start.view) * v;
  await hold(page, touch, key, () =>
    page.waitForFunction(
      ({ start, distance, dx, dz }) => {
        const f = window.teachingApproachFrames?.at(-1);
        if (!f || f.serial <= start.serial) return false;
        const progress = (f.x - start.x) * dx + (f.z - start.z) * dz;
        const braking = f.speed ** 2 / 58;
        return progress >= Math.max(0.03, distance - braking - 0.045);
      },
      { start, distance, dx, dz },
      { timeout: 8500 },
    ),
  );
}

async function walkTo(page: Page, touch: CDPSession | undefined, target: Point, margin = 0.21) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const f = await last(page);
    const dx = target.x - f.x,
      dz = target.z - f.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= margin) return f;
    await look(page, touch, Math.atan2(dx, -dz));
    await step(page, touch, "w", distance);
  }
  const arrived = await last(page);
  expect(
    Math.hypot(arrived.x - target.x, arrived.z - target.z),
    JSON.stringify(target),
  ).toBeLessThan(margin);
  return arrived;
}

function assertTracking(frame: Frame, initial: Frame) {
  expect(frame.walking && !frame.firstPerson).toBe(true);
  expect(frame.relocations).toBe(initial.relocations);
}

async function screenshot(page: Page, info: TestInfo, name: string) {
  await page.screenshot({ path: info.outputPath(name + ".png") });
}

async function attachFrames(page: Page, info: TestInfo) {
  await info.attach("teaching-approach-frames", {
    body: JSON.stringify(await page.evaluate(() => window.teachingApproachFrames ?? [])),
    contentType: "application/json",
  });
}

for (const narrow of [false, true]) {
  test.describe(narrow ? "097 触屏窄屏" : "097 桌面", () => {
    test.use(
      narrow
        ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
        : { viewport: { width: 848, height: 500 } },
    );
    test("绕过南廊转角能看清楼梯方向", async ({ page }, info) => {
      test.setTimeout(95000);
      const initial = await boot(page, { ...corner, yaw: -14.31 }, -1.7395346736574, signPitch);
      const touch = narrow ? await page.context().newCDPSession(page) : undefined;
      try {
        await walkTo(page, touch, sign);
        await look(page, touch, signView);
        const f = await last(page);
        await screenshot(page, info, "archive-stair-sign");
        assertTracking(f, initial);
        expect(f.roomView).toBe(false);
        expect(f.figureVisible).toBe(true);
        expect(f.eye[1] - f.y).toBeLessThan(2.7);
        expect(Math.abs(f.cameraPitch)).toBeLessThan(0.64);
        expect(Math.abs(wrap(f.view - signView))).toBeLessThan(0.042);
        expect(f.pitch).toBeCloseTo(signPitch, 3);
        expect(f.figure.every((position) => position.every((n) => Math.abs(n) < 1))).toBe(true);
        await step(page, touch, "a", 0.42);
        await look(page, touch, signView + 1.15);
        await look(page, touch, signView);
        await step(page, touch, "s", 0.38);
        const recovered = await walkTo(page, touch, entry);
        assertTracking(recovered, initial);
        expect(recovered.roomView).toBe(false);
        expect(recovered.steps).toBeGreaterThan(0);
        await screenshot(page, info, "reached-lower-steps");
      } finally {
        await attachFrames(page, info);
        await touch?.detach();
      }
    });
  });
}

test.describe("097 二楼 203 离室", () => {
  test.use({ viewport: { width: 868, height: 514 } });
  test("从原隔断柱位置侧行到平台并循梯回拱下", async ({ page }, info) => {
    test.setTimeout(105000);
    const initial = await boot(page, pillar, pillarView, 0.23849983215332007, true);
    try {
      await expect(page.locator("#english")).toContainText("203 教室");
      expect(initial.floor).toBe(2);
      expect(initial.roomView).toBe(true);
      expect(Math.hypot(initial.eye[0] - initial.x, initial.eye[2] - initial.z)).toBeLessThan(0.45);
      expect(initial.eye[1] - initial.y).toBeGreaterThan(1);
      expect(initial.eye[1] - initial.y).toBeLessThan(2.1);
      await screenshot(page, info, "203-partition-first-person");
      // The white partition still blocks movement at standing height. The
      // open gap is along the rear of the room, aligned with the landing.
      expect(
        await page.evaluate(
          (y) => window.game.walks?.blocked(1118.804, -307.594, y + 0.04, y + 1.78, 0.34),
          initial.y,
        ),
      ).toBe(true);
      const platform = await walkTo(page, undefined, landing, 0.16);
      expect(platform.floor).toBe(2);
      await expect(page.locator("#english")).not.toContainText("203 教室");
      await page.keyboard.press("v");
      await page.waitForFunction(() => window.teachingApproachFrames?.at(-1)?.roomView === false);
      const toggled = await last(page);
      expect(Math.hypot(toggled.x - platform.x, toggled.z - platform.z)).toBeLessThan(0.06);
      await look(page, undefined, Math.atan2(downstairs.x - toggled.x, toggled.z - downstairs.z));
      await screenshot(page, info, "203-clear-landing-third-person");
      const lower = await walkTo(page, undefined, downstairs, 0.18);
      expect(lower.floor).toBe(1);
      expect(platform.y - lower.y).toBeGreaterThan(2.65);
      await screenshot(page, info, "first-floor-after-descent");
      await walkTo(page, undefined, entry);
      await walkTo(page, undefined, { x: 1118.229, z: -293.874 }, 0.16);
      await walkTo(page, undefined, archInside, 0.17);
      const outside = await walkTo(page, undefined, archOutside);
      expect(outside.floor).toBe(0);
      expect(outside.steps).toBe(0);
      await screenshot(page, info, "returned-through-arch");
      const frames = await page.evaluate(() => window.teachingApproachFrames!);
      expect(frames.some(({ steps, y }) => steps > 4 && y > lower.y && y < platform.y)).toBe(true);
      expect(
        frames.every((f) => f.walking && !f.firstPerson && f.relocations === initial.relocations),
      ).toBe(true);
    } finally {
      await attachFrames(page, info);
    }
  });
});
