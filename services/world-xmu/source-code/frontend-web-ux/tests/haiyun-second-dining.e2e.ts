import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { SaveData } from "../../backend-service/save";
import { Game } from "../src/pages/home/game";
import { seedSave, stored } from "./local-progress";
import { walkControls } from "./walk-controls";

type Start = Pick<SaveData, "player" | "view" | "pitch">;
const door = { x: 1271, z: -444, yaw: 0 };
const outside: Start = { player: { x: 1271, z: -435.09, yaw: 0 }, view: 0, pitch: -0.24 };
const positions = [
  {
    name: "桌边",
    player: { x: 1272.68, z: -453.17, yaw: -23.56 },
    view: 1.571937434155616,
    pitch: 0.00999992370605466,
  },
  {
    name: "宽过道",
    player: { x: 1271.01, z: -457.46, yaw: -25.1 },
    view: 9.424437434155614,
    pitch: 0.10999992370605464,
  },
];

function state(page: Page) {
  return page.evaluate(() => {
    const { game, walkCamera } = window;
    return {
      player: { ...game.player },
      view: game.view,
      pitch: game.pitch,
      height: game.height,
      camera: walkCamera.position.toArray(),
      relocations: game.relocations,
      room: game.indoorRoom?.id,
      roomView: game.roomView,
      biking: game.biking,
      flying: game.flying,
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

async function startAt(page: Page, start: Start) {
  const { player, view, pitch } = start;
  await seedSave(page, { ...new Game().snapshot(), player, view, pitch });
  await page.addInitScript(() =>
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
  );
  await page.goto("/?prefetch=0&quality=balanced");
  await ready(page);
  const first = await state(page);
  expect(first.player).toEqual(start.player);
  expect(first.view).toBeCloseTo(start.view, 5);
  expect(first.pitch).toBeCloseTo(start.pitch, 5);
  return first;
}

async function control(page: Page, touch: boolean, key: "b" | "f" | "v") {
  const buttons = { b: "bike", f: "flight", v: "perspective" };
  if (touch) await page.locator(`#${buttons[key]}`).tap();
  else await page.keyboard.press(key);
}

async function indoorGuard(page: Page) {
  const before = await state(page);
  expect(before.room).toBe("second-dining");
  await expect(page.locator("#bike")).toBeHidden();
  await expect(page.locator("#flight")).toBeHidden();
  await expect(page.locator("#perspective")).toBeVisible();
  const notice = page.locator("#notice");
  // Check hidden touch controls and the input handler independently.
  for (const [key, text] of [
    ["b", /室内.*骑车/],
    ["f", /室内.*腾云/],
  ] as const) {
    await page.keyboard.press(key);
    await expect(notice).toBeVisible();
    await expect(notice).toContainText(text);
    await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
    await expect(page.locator("#world")).toHaveAttribute("data-motorcycle", "off");
    const after = await state(page);
    expect(after).toMatchObject({
      player: before.player,
      relocations: before.relocations,
      biking: false,
      flying: false,
    });
  }
}

async function viewOnFoot(page: Page, touch: boolean, enabled: boolean) {
  const button = page.locator("#perspective");
  await expect(button).toBeVisible();
  const before = await state(page);
  await control(page, touch, "v");
  await expect(button).toContainText(enabled ? "第三人称" : "第一人称");
  await page.waitForFunction((enabled) => {
    const { game } = window;
    return game.roomView === enabled && (!enabled || game.closeCamera) && !game.firstPerson;
  }, enabled);
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  expect(await state(page)).toMatchObject({
    player: before.player,
    height: before.height,
    relocations: before.relocations,
    biking: false,
    flying: false,
  });
}

async function rideToSteps(page: Page, touch: boolean) {
  async function stopped() {
    await expect(page.locator("#destination")).toContainText(/请先下车.*二期餐厅/, {
      timeout: 12000,
    });
    await page.waitForFunction(() => window.game.biking && window.game.speed === 0);
  }
  if (!touch) {
    await page.keyboard.down("w");
    try {
      await stopped();
    } finally {
      await page.keyboard.up("w");
    }
    return;
  }
  const session = await page.context().newCDPSession(page);
  const stick = page.locator("#stick");
  await expect(stick).toBeVisible();
  const box = (await stick.boundingBox())!;
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
  try {
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ ...point, y: point.y - box.width * 0.38 }],
    });
    await stopped();
  } finally {
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await session.detach();
  }
}

async function capture(page: Page, info: TestInfo, name: string, samples: Record<string, State>) {
  samples[name] = await state(page);
  await page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 90, scale: "css" });
  return samples[name];
}

for (const touch of [false, true]) {
  test.describe(touch ? "二期餐厅触屏" : "二期餐厅桌面", () => {
    test.use(
      touch
        ? { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } }
        : { viewport: { width: 946, height: 558 } },
    );

    test("20 · 099 正门骑行停在台阶外，下车通过并可重载步行眼位", async ({ page }, info) => {
      test.setTimeout(150000);
      const samples: Record<string, State> = {};
      const world = page.locator("#world");
      try {
        const start = await startAt(page, outside);
        await expect(page.locator("#bike")).toBeVisible();
        await expect(page.locator("#flight")).toBeVisible();
        await viewOnFoot(page, touch, true);
        await viewOnFoot(page, touch, false);
        await control(page, touch, "b");
        await expect(world).toHaveAttribute("data-travel", "bike");
        await rideToSteps(page, touch);
        const stopped = await capture(page, info, "01-steps-dismount", samples);
        expect(stopped.player.z).toBeGreaterThan(door.z + 3.5);
        expect(stopped.player.z).toBeLessThan(start.player.z - 3);
        expect(stopped.relocations).toBe(start.relocations);
        expect(stopped.room).toBeUndefined();
        await control(page, touch, "b");
        await expect(world).toHaveAttribute("data-travel", "walk");

        const move = await walkControls(page, door, touch);
        await move("w", -1.65);
        await indoorGuard(page);
        const inside = await capture(page, info, "02-inside-door", samples);
        expect(inside.player.z).toBeLessThan(door.z - 0.9);
        expect(Math.abs(inside.player.x - door.x)).toBeLessThan(0.6);
        expect(inside.relocations).toBe(start.relocations);
        await viewOnFoot(page, touch, true);
        await expect.poll(async () => (await stored(page))?.state?.roomView).toBe(true);

        await page.reload();
        await ready(page);
        await expect(page.locator("#perspective")).toContainText("第三人称");
        await page.waitForFunction(() => window.game.roomView && window.game.closeCamera);
        const reloaded = await capture(page, info, "03-reloaded-eye-view", samples);
        expect(reloaded.player).toEqual(inside.player);
        expect(reloaded.roomView).toBe(true);
        await viewOnFoot(page, touch, false);
        const returnMove = await walkControls(page, door, touch);
        await returnMove("s", 8.91);
        const returned = await capture(page, info, "04-returned-outside", samples);
        expect(returned.room).toBeUndefined();
        expect(Math.abs(returned.player.x - door.x)).toBeLessThan(0.6);
        expect(returned.relocations).toBe(reloaded.relocations);
        await expect(page.locator("#bike")).toBeVisible();
        await expect(page.locator("#flight")).toBeVisible();
        await viewOnFoot(page, touch, true);
        await viewOnFoot(page, touch, false);
        await control(page, touch, "b");
        await expect(world).toHaveAttribute("data-travel", "bike");
        await control(page, touch, "b");
        await expect(world).toHaveAttribute("data-travel", "walk");
        await control(page, touch, "f");
        await expect(world).toHaveAttribute("data-travel", "jet");
        const takeoff = await capture(page, info, "05-outdoor-takeoff", samples);
        expect(takeoff.flying).toBe(true);
      } finally {
        await info.attach("positions", {
          body: JSON.stringify(samples, null, 2),
          contentType: "application/json",
        });
      }
    });

    for (const fixture of positions) {
      test(`20 · 099 ${fixture.name}拒绝载具并允许步行眼位`, async ({ page }, info) => {
        test.setTimeout(85000);
        const samples: Record<string, State> = {};
        try {
          const before = await startAt(page, fixture);
          await indoorGuard(page);
          await capture(page, info, "01-indoor-guard", samples);
          await viewOnFoot(page, touch, true);
          const at = await capture(page, info, "02-walking-eye-view", samples);
          expect(at.player).toEqual(before.player);
          expect(at.relocations).toBe(before.relocations);
          expect(Math.hypot(at.camera[0]! - at.player.x, at.camera[2]! - at.player.z)).toBeLessThan(
            0.14,
          );
          expect(at.camera[1]! - at.height).toBeGreaterThan(1.4);
          expect(at.camera[1]! - at.height).toBeLessThan(1.9);
          await viewOnFoot(page, touch, false);
        } finally {
          await info.attach("positions", {
            body: JSON.stringify(samples, null, 2),
            contentType: "application/json",
          });
        }
      });
    }
  });
}
