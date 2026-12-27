import { expect, test, type Page } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { hoopsHand } from "../src/pages/home/hoops-ball";
import { ballGravity, shotVelocity, yanwuHoop } from "../src/pages/home/hoops-physics";
import { seedSave } from "./local-progress";

type Point = { x: number; z: number };
const arrival = { x: -1086.83, z: -145.2 };
const bearing = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.z - to.z);
const court = (page: Page) => page.getByRole("region", { name: "演武球场投篮练习" });
const action = (page: Page, name: string) => court(page).getByRole("button", { name, exact: true });
const power = (page: Page) => court(page).getByRole("slider", { name: "投篮力度" });

async function startAt(page: Page, point: Point, facing: Point) {
  const yaw = bearing(point, facing);
  await seedSave(page, {
    ...new Game().snapshot(),
    player: { x: point.x, z: point.z, yaw },
    view: yaw,
  });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(court(page)).toBeVisible({ timeout: 15000 });
}

function pose(page: Page) {
  return page.evaluate(() => {
    const { player, height, view, pitch, relocations } = window.game;
    return { player: { ...player }, height, view, pitch, relocations };
  });
}

async function turn(page: Page, yaw: number, pitch?: number) {
  const start = await pose(page);
  const offset = yaw - start.view;
  const dx = -Math.atan2(Math.sin(offset), Math.cos(offset)) / 0.0075;
  const dy = pitch === undefined ? 0 : (pitch - start.pitch) / 0.005 - 1;
  if (Math.hypot(dx, dy) < 4) return;
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.down();
  try {
    await page.mouse.move(width / 2 + dx, height / 2 + dy);
  } finally {
    await page.mouse.up();
  }
}

async function walkTo(page: Page, target: Point) {
  await turn(page, bearing((await pose(page)).player, target));
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(
      ({ x, z }) => Math.hypot(window.game.player.x - x, window.game.player.z - z) < 0.45,
      { x: target.x, z: target.z },
      { timeout: 14000 },
    );
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
}

async function aimAtRim(page: Page) {
  const before = await pose(page);
  const from = hoopsHand(before.player, before.height);
  const rim = yanwuHoop.rim;
  await turn(page, bearing(from, rim), -0.7);
  const { view, pitch } = await pose(page);
  const distance = Math.hypot(rim.x - from.x, rim.z - from.z);
  const low = shotVelocity(view, pitch, 0);
  const high = shotVelocity(view, pitch, 1);
  const horizontal = Math.hypot(low.x, low.z);
  const minimum = Math.hypot(horizontal, low.y);
  const maximum = Math.hypot(high.x, high.y, high.z);
  const duration = Math.sqrt(
    (2 * ((distance * low.y) / horizontal - (rim.y - from.y))) / ballGravity,
  );
  const speed = ((distance / duration) * minimum) / horizontal;
  const target = Math.round(((speed - minimum) / (maximum - minimum)) * 200) / 2;
  expect(target).toBeGreaterThanOrEqual(0);
  expect(target).toBeLessThanOrEqual(100);
  const slider = power(page);
  const steps = Math.round((target - Number(await slider.inputValue())) * 2);
  await slider.focus();
  for (let i = 0; i < Math.abs(steps); i++) {
    await page.keyboard.press(steps > 0 ? "ArrowRight" : "ArrowLeft");
  }
  await expect(slider).toHaveValue(String(target));
  await expect(court(page).getByRole("status")).toHaveText("瞄点已对准篮筐");
  await expect(page.locator(".shootaround-marker.aligned")).toBeVisible();
}

test.use({ viewport: { width: 1280, height: 780 } });

test("walk into Yanwu practice, pick up, aim, make a shot and reset", async ({ page }, info) => {
  test.setTimeout(100000);
  await startAt(page, arrival, yanwuHoop.pickup);
  const relocations = (await pose(page)).relocations;
  await expect(action(page, "拿球")).toBeDisabled();
  await walkTo(page, yanwuHoop.pickup);
  await expect(action(page, "拿球")).toBeEnabled();
  await page.keyboard.press("q");
  await expect(action(page, "投篮")).toBeVisible();

  await walkTo(page, yanwuHoop.spot);
  await aimAtRim(page);
  await page.screenshot({ path: info.outputPath("yanwu-aim.png") });
  await action(page, "投篮").click();
  await expect(power(page)).toBeHidden();
  await expect(court(page).getByRole("status")).toContainText("投进了", { timeout: 10000 });
  const retry = action(page, "再来一球");
  await expect(retry).toBeVisible({ timeout: 12000 });
  await page.screenshot({ path: info.outputPath("yanwu-result.png") });
  await retry.click();
  await expect(court(page).getByRole("status")).toContainText("篮球已放回拾球点");
  await expect(action(page, "再来一球")).toBeHidden();

  await walkTo(page, yanwuHoop.pickup);
  await action(page, "拿球").click();
  await expect(action(page, "结束练习")).toBeVisible();
  await page.locator("#pause").click();
  await expect(page.locator("#menu")).toBeVisible();
  await expect(court(page)).toBeHidden();
  await page.locator("#resume").click();
  await expect(action(page, "拿球")).toBeEnabled();
  await expect(action(page, "结束练习")).toBeHidden();
  expect((await pose(page)).relocations).toBe(relocations);
});

test.describe("portrait touch controls", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("tap to pick up, adjust the power and leave practice", async ({ page }, info) => {
    test.setTimeout(75000);
    await startAt(page, yanwuHoop.pickup, yanwuHoop.rim);
    await action(page, "拿球").tap();
    await expect(action(page, "投篮")).toBeVisible();
    await expect(power(page)).toBeInViewport();
    await power(page).tap();
    await expect(power(page)).not.toHaveValue("62");
    await page.screenshot({ path: info.outputPath("yanwu-touch.png") });
    await action(page, "结束练习").tap();
    await expect(action(page, "拿球")).toBeEnabled();
    await expect(power(page)).toBeHidden();
    await expect(action(page, "结束练习")).toBeHidden();
  });
});
