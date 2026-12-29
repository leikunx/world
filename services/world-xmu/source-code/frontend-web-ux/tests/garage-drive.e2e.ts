import { expect, test, type Page } from "@playwright/test";
import { carEditions, type CarModel } from "../../backend-service/save";
import { Game } from "../src/pages/home/game";
import { cars } from "../src/pages/home/cars";
import { seedSave, stored } from "./local-progress";

const all: readonly CarModel[] = ["gt3", "electric", ...carEditions];
const layouts = [
  ["keyboard", 1280, 800, "meridian"],
  ["portrait", 390, 844, "solis"],
  ["landscape", 844, 390, "astrag"],
] as const;
async function read(page: Page) {
  return page.evaluate(() => {
    const g = window.game;
    return {
      ...g.car,
      model: g.carModel,
      speed: g.speed,
      steering: g.steer,
      driving: g.driving,
      hood: g.hoodView,
      visited: [...g.visited],
    };
  });
}

async function pedals(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  async function centre(id: string) {
    const el = page.locator(id);
    await expect(el).toBeVisible();
    const b = (await el.boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2, size: b.width * 0.36 };
  }
  const ring = await centre("#stick"),
    gas = await centre("#gas"),
    brake = await centre("#boost");
  const stick = (dx: number, dy = 0) => ({
    id: 1,
    x: ring.x + dx * ring.size,
    y: ring.y + dy * ring.size,
  });
  const pedal = (p: typeof gas) => ({ id: 2, x: p.x, y: p.y });
  const send = (
    type: "touchStart" | "touchMove" | "touchEnd",
    ...touchPoints: ReturnType<typeof stick>[]
  ) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  return {
    left: () => send("touchStart", stick(-0.8), pedal(gas)),
    right: () => send("touchMove", stick(0.85), pedal(gas)),
    stop: () => send("touchMove", stick(0), pedal(brake)),
    reverse: () => send("touchStart", stick(0, 0.94)),
    stopReverse: () => send("touchStart", pedal(brake)),
    release: () => send("touchEnd"),
  };
}

async function drive(page: Page, mobile: boolean) {
  const initial = await read(page);
  const keys = page.keyboard;
  const touch = mobile ? await pedals(page) : undefined;
  if (touch) await touch.left();
  else {
    await keys.down("a");
    await keys.down("w");
  }
  await page.waitForFunction(
    (yaw) => window.game.speed > 2 && window.game.car.yaw < yaw - 0.04,
    initial.yaw,
    { timeout: 6000 },
  );
  const left = await read(page);
  if (touch) await touch.right();
  else {
    await keys.up("a");
    await keys.down("d");
  }
  await page.waitForFunction(
    (yaw) => window.game.steer > 0.25 && window.game.car.yaw > yaw + 0.03,
    left.yaw,
    { timeout: 6000 },
  );
  const right = await read(page);
  if (touch) {
    await touch.stop();
    await expect(page.locator("#boost")).toHaveClass(/held/);
    await expect(page.locator("#gas")).not.toHaveClass(/held/);
  } else {
    await keys.up("d");
    await keys.press("e");
    expect((await read(page)).driving).toBe(true);
    await keys.up("w");
    await keys.down("Space");
  }
  await page.waitForFunction(() => window.game.speed === 0, undefined, { timeout: 5000 });
  if (touch) await touch.release();
  else await keys.up("Space");
  const stop = await read(page);
  const forward =
    (stop.x - initial.x) * Math.sin(initial.yaw) - (stop.z - initial.z) * Math.cos(initial.yaw);
  expect(forward).toBeGreaterThan(0.5);
  expect(left.speed).toBeGreaterThan(2);
  expect(left.steering).toBeLessThan(0);
  expect(right.steering).toBeGreaterThan(0);
  expect(stop.driving).toBe(true);
  if (touch) await touch.reverse();
  else await keys.down("s");
  await page.waitForFunction(() => window.game.speed < -2, undefined, { timeout: 6000 });
  const reverse = await read(page);
  if (touch) {
    await touch.release();
    await touch.stopReverse();
  } else {
    await keys.up("s");
    await keys.down("Space");
  }
  await page.waitForFunction(() => window.game.speed === 0, undefined, { timeout: 5000 });
  if (touch) await touch.release();
  else await keys.up("Space");
  const finish = await read(page);
  const back = (finish.x - stop.x) * Math.sin(stop.yaw) - (finish.z - stop.z) * Math.cos(stop.yaw);
  expect(back).toBeLessThan(-0.2);
  expect(reverse.speed).toBeLessThan(-1);
  expect(finish.speed).toBe(0);
  return { initial, left, right, stop, reverse, finish, forward, back };
}

async function reload(page: Page, id: CarModel, driving: boolean) {
  const before = await read(page);
  expect(before.driving).toBe(driving);
  expect(before.model).toBe(id);
  await page.reload({ waitUntil: "domcontentloaded" });
  const root = page.locator("#world");
  await expect(root).toHaveAttribute("data-car-model", id, { timeout: 20000 });
  await expect(root).toHaveAttribute("data-travel", driving ? "car" : "walk");
  const after = await read(page);
  const record = await stored(page);
  if (!record?.state) throw new Error("Vehicle save is missing after reload");
  expect(record.state.carModel).toBe(id);
  expect(record.state.driving).toBe(driving);
  expect(record.state.visited).toEqual(expect.arrayContaining([0, 2]));
  expect(after.visited).toEqual(expect.arrayContaining(before.visited));
  expect(after.driving).toBe(driving);
  if (driving) expect(after.hood).toBe(true);
  expect(after.model).toBe(id);
  for (const k of ["x", "z", "yaw"] as const) {
    expect(after[k]).toBeCloseTo(before[k], 4);
    expect(record.state.car[k]).toBeCloseTo(before[k], 4);
  }
  return { after, revision: record.revision };
}

for (const [layout, width, height, representative] of layouts) {
  const mobile = layout !== "keyboard";
  test.describe("garage drive " + layout, () => {
    test.use({ hasTouch: mobile, isMobile: mobile, viewport: { width, height } });
    const ids = process.env.XMU_GARAGE_DRIVE === "all" ? all : [representative];
    for (const id of ids)
      test(
        "both turns, signed movement, brake, reload driving and parked " + id,
        async ({ page }) => {
          test.setTimeout(65000);
          const old = id === "gt3" ? "electric" : "gt3";
          await seedSave(page, { ...new Game().snapshot(), carModel: old, visited: [0, 2] });
          await page.goto("/");
          const world = page.locator("#world");
          await expect(world).toHaveAttribute("data-car-model", old, { timeout: 20000 });
          const choose = (selector: string) =>
            mobile ? page.locator(selector).tap() : page.locator(selector).click();
          const enter = () => (mobile ? choose("#enter") : page.keyboard.press("e"));
          await choose("#garageOpen");
          await choose('#garage [data-car="' + id + '"]');
          await expect(page.locator("#garage h3")).toHaveText(cars[id].label);
          await choose("#garage .take");
          await expect(world).toHaveAttribute("data-car-model", id);
          await enter();
          await expect(world).toHaveAttribute("data-travel", "car");
          const movement = await drive(page, mobile);
          if (mobile) await choose("#perspective");
          else await page.keyboard.press("v");
          await page.waitForFunction(() => window.game.hoodView);
          const driver = await reload(page, id, true);
          await enter();
          await expect(world).toHaveAttribute("data-travel", "walk");
          const parked = await reload(page, id, false);
          expect(parked.revision).toBeGreaterThan(driver.revision);
          await expect(page.locator("#garageOpen")).toBeVisible();
          expect(await page.pageErrors()).toEqual([]);
          console.log("C24_DRIVE " + JSON.stringify({ layout, id, movement, driver, parked }));
        },
      );
  });
}
