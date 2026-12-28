import { expect, test, type CDPSession, type Page, type TestInfo } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { seedSave, stored } from "./local-progress";

type Point = { x: number; z: number };
type Waypoint = Point & { name?: string; floor?: number; stairs?: boolean };

// From 202 through the open stair-side doorway and along the actual slope.
// Both directions were checked with the district collision surfaces loaded.
const course: Waypoint[] = [
  { x: 908.82, z: 436.56, name: "202", floor: 2 },
  { x: 908.32, z: 436.977 },
  { x: 905.114, z: 436.687 },
  { x: 904.741, z: 440.811, name: "stairs", floor: 1, stairs: true },
  { x: 904.163, z: 447.225 },
  { x: 903.749, z: 451.806 },
  { x: 901.5, z: 454.25 },
  { x: 898, z: 458, name: "outside-steps", floor: 0 },
  { x: 892, z: 464 },
  { x: 892, z: 474, name: "slope", floor: 0 },
  { x: 890, z: 476 },
  { x: 890, z: 485 },
  { x: 888, z: 488 },
  { x: 888, z: 492 },
  { x: 886, z: 494 },
  { x: 861.64, z: 491.03, name: "office-lawn", floor: 0 },
];

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

function state(page: Page) {
  return page.evaluate(() => {
    const { game, walkCamera } = window;
    const { x, z, yaw } = game.player;
    return {
      x,
      z,
      yaw,
      view: game.view,
      pitch: game.pitch,
      height: game.height,
      floor: game.footSupport?.floor ?? 0,
      stairs: !!game.footSupport?.deck.count,
      roomView: game.roomView,
      firstPerson: game.firstPerson,
      walking: game.walkingOnGround,
      relocations: game.relocations,
      camera: walkCamera.position.toArray(),
      cameraDistance: Math.hypot(walkCamera.position.x - x, walkCamera.position.z - z),
    };
  });
}

type State = Awaited<ReturnType<typeof state>>;

async function ready(page: Page) {
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 55000,
  });
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  await page.waitForFunction(() => window.game.speed === 0);
}

async function lookAt(page: Page, yaw: number, touch?: CDPSession) {
  const { width, height } = page.viewportSize()!;
  const origin = { x: Math.round(width * 0.5), y: Math.round(height * 0.44), id: 1 };
  for (let attempt = 0; attempt < 3; attempt++) {
    const difference = wrap(yaw - (await state(page)).view);
    const pixels = Math.round((touch ? difference : -difference) / 0.0075);
    if (pixels === 0) return;
    const count = Math.ceil(Math.abs(pixels) / 110);
    for (let i = 0; i < count; i++) {
      const delta = Math.round((pixels * (i + 1)) / count) - Math.round((pixels * i) / count);
      const end = { ...origin, x: origin.x + delta };
      if (touch) {
        await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [origin] });
        try {
          await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [end] });
        } finally {
          await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        }
      } else {
        await page.mouse.move(origin.x, origin.y);
        await page.mouse.down();
        try {
          // A stationary click requests pointer lock. Start a tiny turn with a drag.
          if (Math.abs(delta) < 4) await page.mouse.move(origin.x + Math.sign(delta) * 5, origin.y);
          await page.mouse.move(end.x, end.y);
        } finally {
          await page.mouse.up();
        }
      }
    }
  }
  expect(Math.abs(wrap((await state(page)).view - yaw))).toBeLessThan(0.012);
}

async function walkTo(page: Page, point: Point, touch?: CDPSession) {
  const stick = page.locator("#stick");
  let at = await state(page);
  for (let attempt = 0; attempt < 3 && distance(at, point) > 0.14; attempt++) {
    const dx = point.x - at.x;
    const dz = point.z - at.z;
    const length = Math.hypot(dx, dz);
    await lookAt(page, Math.atan2(dx, -dz), touch);
    const reached = () =>
      page.waitForFunction(
        ({ start, dx, dz, length }) => {
          const { player, speed } = window.game;
          const moved = ((player.x - start.x) * dx + (player.z - start.z) * dz) / length;
          return moved >= Math.max(0.03, length - speed ** 2 / 58 - 0.04);
        },
        { start: { x: at.x, z: at.z }, dx, dz, length },
        { timeout: 21000 },
      );
    if (touch) {
      await expect(stick).toBeVisible();
      const box = (await stick.boundingBox())!;
      const finger = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
      await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [finger] });
      try {
        await touch.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ ...finger, y: finger.y - box.width * 0.38 }],
        });
        await reached();
      } finally {
        await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      }
    } else {
      await page.keyboard.down("w");
      try {
        await reached();
      } finally {
        await page.keyboard.up("w");
      }
    }
    await page.waitForFunction(() => window.game.speed === 0);
    at = await state(page);
  }
  expect(distance(at, point), `walking checkpoint (${point.x}, ${point.z})`).toBeLessThan(0.22);
  return at;
}

async function cycle(
  page: Page,
  info: TestInfo,
  checkpoint: Waypoint,
  leg: string,
  touch: boolean,
  records: Record<string, State>,
) {
  const id = `${leg}-${checkpoint.name}`;
  const button = page.locator("#perspective");
  const press = () => (touch ? button.tap() : page.keyboard.press("v"));
  await expect(button).toBeVisible();
  await expect(button).toContainText("第三人称");
  const before = await state(page);
  expect(before).toMatchObject({
    roomView: true,
    firstPerson: false,
    walking: true,
    floor: checkpoint.floor,
    ...(checkpoint.stairs ? { stairs: true } : {}),
  });
  expect(distance(before, checkpoint)).toBeLessThan(0.22);
  if (checkpoint.name === "202") await expect(page.locator("#english")).toContainText("202 教室");
  await press();
  await expect(button).toBeVisible();
  await expect(button).toContainText("第一人称");
  expect(await state(page)).toMatchObject({
    x: before.x,
    z: before.z,
    height: before.height,
    roomView: false,
    firstPerson: false,
    relocations: before.relocations,
  });
  if (checkpoint.name === "office-lawn") {
    await expect.poll(async () => (await state(page)).cameraDistance).toBeGreaterThan(0.5);
    await page.screenshot({ path: info.outputPath(`${id}-third.jpg`), quality: 90, scale: "css" });
  }
  records[`${id}-third`] = await state(page);
  await press();
  await expect(button).toBeVisible();
  await expect(button).toContainText("第三人称");
  await page.waitForFunction(() => window.game.roomView && window.game.closeCamera);
  const eye = await state(page);
  expect(eye).toMatchObject({
    x: before.x,
    z: before.z,
    height: before.height,
    roomView: true,
    firstPerson: false,
    walking: true,
    relocations: before.relocations,
  });
  expect(eye.cameraDistance).toBeLessThan(0.12);
  records[`${id}-eye`] = eye;
  await page.screenshot({ path: info.outputPath(`${id}-eye.jpg`), quality: 90, scale: "css" });
}

for (const touch of [false, true]) {
  test.describe(touch ? "触屏" : "桌面", () => {
    test.use(
      touch
        ? { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } }
        : { viewport: { width: 1124, height: 662 } },
    );
    test("21 · 202 教室至 091 窗边草地往返，每个停点连续切换两次步行视角", async ({
      page,
    }, info) => {
      test.setTimeout(240000);
      const records: Record<string, State> = {};
      const origin = course[0]!;
      const lawn = course.at(-1)!;
      const touchInput = touch ? await page.context().newCDPSession(page) : undefined;
      try {
        await seedSave(page, {
          ...new Game().snapshot(),
          player: { x: origin.x, z: origin.z, yaw: 14.23 },
          view: -1.5183026570879896,
          pitch: 0.065,
          roomView: true,
          walkLevel: 2,
          visited: [0, 2, 11, 18],
        });
        await page.addInitScript(() =>
          localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
        );
        await page.goto("/?prefetch=0&quality=balanced");
        await ready(page);
        const start = await state(page);
        await cycle(page, info, origin, "out", touch, records);
        for (const point of course.slice(1)) {
          const arrived = await walkTo(page, point, touchInput);
          expect(arrived).toMatchObject({ relocations: start.relocations, roomView: true });
          if (point.name) await cycle(page, info, point, "out", touch, records);
        }

        const beforeReload = await state(page);
        await expect
          .poll(async () => {
            const save = (await stored(page))?.state;
            return save?.roomView ? distance(save.player, beforeReload) : Infinity;
          })
          .toBeLessThan(0.02);
        await page.reload();
        await ready(page);
        const reloaded = await state(page);
        expect(distance(reloaded, beforeReload)).toBeLessThan(0.02);
        expect(reloaded.roomView).toBe(true);
        await cycle(page, info, lawn, "back", touch, records);
        for (const point of course.slice(0, -1).reverse()) {
          const arrived = await walkTo(page, point, touchInput);
          expect(arrived).toMatchObject({ relocations: reloaded.relocations, roomView: true });
          if (point.name) await cycle(page, info, point, "back", touch, records);
        }
      } finally {
        await touchInput?.detach();
        await info.attach("poses", {
          body: JSON.stringify(records, null, 2),
          contentType: "application/json",
        });
      }
    });
  });
}
