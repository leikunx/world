import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { sportsLocal } from "../src/pages/home/haiyun-sports-grade";
import { haiyunWingForKey } from "../src/pages/home/haiyun-wings";
import { sportsOpening } from "../src/pages/home/sports-exit";
import { seedSave } from "./local-progress";

const field = {
  x: 1204.07,
  z: -729.26,
  yaw: -31.57,
  view: 0.5315503090221111,
  pitch: -0.055,
};
const hedge = {
  x: 1235.33,
  z: -772.62,
  yaw: 4.04,
  view: -2.129765611306906,
  pitch: -0.135,
};
const exterior = {
  query: "34105",
  key: "osm-1587334105",
  name: "棒垒球场外的红顶楼",
  landing: () => ({ x: 1274.7, z: -861.6 }),
};
const residence = {
  query: "海韵学生公寓15号楼",
  key: "haiyun-15",
  name: "海韵学生公寓15号楼",
  landing: () => haiyunWingForKey("haiyun-15")!.approach,
};
const visited = [0, 2, 11, 18];

type Point = { x: number; z: number };
type Destination = typeof exterior;
const separation = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

function state(page: Page) {
  return page.evaluate(() => {
    const { game } = window;
    const passport = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return {
      player: { ...game.player },
      view: game.view,
      pitch: game.pitch,
      height: game.height,
      speed: game.speed,
      walking: game.walkingOnGround,
      floor: game.footSupport?.floor ?? 0,
      relocations: game.relocations,
      visited: [...game.visited],
      marks: ((passport.marks ?? []) as { site: string }[]).map(({ site }) => site).sort(),
    };
  });
}

type State = Awaited<ReturnType<typeof state>>;

async function startAt(page: Page, { view, pitch, ...player }: typeof field) {
  await seedSave(page, { ...new Game().snapshot(), player, view, pitch, visited });
  await page.addInitScript(() =>
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
  );
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 55000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  const initial = await state(page);
  expect(separation(initial.player, player)).toBeLessThan(0.3);
  expect(initial).toMatchObject({ walking: true, speed: 0, floor: 0, marks: [] });
  return initial;
}

async function unreachable(page: Page, destination: Destination) {
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(destination.query);
  await page.locator(`#birdList button[data-key="${destination.key}"]`).click();
  await expect(page.locator("#birdName")).toContainText(destination.name);
  await page.locator("#birdPoint").click();
  const guide = page.locator("#target");
  await expect(guide).toHaveAttribute("data-route", "unavailable", { timeout: 40000 });
  await expect(guide).toContainText("无法给出可走路线");
  await expect(guide).not.toContainText(/直线|跟随|\d+\s*(?:m\b|米)/);
  await expect(guide).not.toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#bearing")).toBeHidden();
}

async function openRecovery(page: Page, destination: Destination, shortcut = false) {
  if (shortcut) await page.keyboard.press("g");
  else await page.locator("#target").click();
  const dialog = page.locator("#routeRecovery");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(destination.name);
  await expect(dialog.locator("[data-confirm]")).toBeHidden();
  return dialog;
}

async function expectUnchanged(page: Page, initial: State) {
  await page.waitForFunction(() => window.game.speed === 0);
  expect(await state(page)).toMatchObject(initial);
}

function capture(page: Page, info: TestInfo, name: string) {
  return page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 92, scale: "css" });
}

function attach(info: TestInfo, states: Record<string, State>) {
  return info.attach("poses", {
    body: JSON.stringify(states, null, 2),
    contentType: "application/json",
  });
}

test.use({ viewport: { width: 1124, height: 662 } });

for (const { name, source, destination } of [
  { name: "练习场到红顶楼", source: field, destination: exterior },
  { name: "花篱外回15号楼", source: hedge, destination: residence },
]) {
  test(`20 · ${name}断路时取消留在原地，确认后才改变起点`, async ({ page }, info) => {
    test.setTimeout(125000);
    const states: Record<string, State> = {};
    try {
      const initial = await startAt(page, source);
      states.initial = initial;
      await unreachable(page, destination);
      await expectUnchanged(page, initial);
      await capture(page, info, "01-unavailable");

      const dialog = await openRecovery(page, destination);
      const restart = dialog.locator('[data-choice="restart"]');
      const confirm = dialog.locator("[data-confirm]");
      await restart.click();
      await expect(confirm).toBeVisible();
      await expectUnchanged(page, initial);
      await dialog.locator("[data-cancel]").click();
      await expect(dialog).toBeHidden();
      await expectUnchanged(page, initial);
      states.canceled = await state(page);

      await openRecovery(page, destination, true);
      await restart.click();
      await expect(confirm).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expectUnchanged(page, initial);
      states.escaped = await state(page);

      await openRecovery(page, destination);
      await restart.click();
      await expect(confirm).toBeVisible();
      await expectUnchanged(page, initial);
      await capture(page, info, "02-confirm-restart");
      await confirm.click();
      await expect(dialog).toBeHidden();
      const landing = destination.landing();
      await expect
        .poll(async () => separation((await state(page)).player, landing), {
          timeout: 15000,
        })
        .toBeLessThan(1);
      const arrived = await state(page);
      states.restarted = arrived;
      expect(arrived.relocations).toBeGreaterThan(initial.relocations);
      expect(arrived).toMatchObject({
        walking: true,
        speed: 0,
        floor: 0,
        visited: initial.visited,
        marks: initial.marks,
      });
      if (destination.key === exterior.key) await expect(page.locator("#stampNow")).toBeHidden();
      await capture(page, info, "03-restarted-outside");
    } finally {
      await attach(info, states);
    }
  });
}

test("20 · 从既有球网开口步行离场，不把失败的目的地当成可跟随路线", async ({ page }, info) => {
  test.setTimeout(140000);
  const states: Record<string, State> = {};
  try {
    const initial = await startAt(page, field);
    states.initial = initial;
    await unreachable(page, exterior);
    const dialog = await openRecovery(page, exterior);
    await dialog.locator('[data-choice="exit"]').click();
    const confirm = dialog.locator("[data-confirm]");
    await expect(confirm).toHaveText("确认步行出场");
    await expectUnchanged(page, initial);
    await confirm.click();
    await expect(dialog).toBeHidden();
    expect(await state(page)).toMatchObject({
      player: initial.player,
      speed: 0,
      relocations: initial.relocations,
      visited: initial.visited,
      marks: initial.marks,
    });
    const guide = page.locator("#target");
    await expect(guide).toHaveAttribute("data-route", "ready", { timeout: 25000 });
    if ((await guide.getAttribute("aria-pressed")) !== "true") await guide.click();
    await expect(guide).toHaveAttribute("aria-pressed", "true");
    await capture(page, info, "01-walk-to-opening");

    await page.keyboard.down("w");
    try {
      await expect
        .poll(async () => separation((await state(page)).player, sportsOpening.outside), {
          timeout: 45000,
        })
        .toBeLessThan(0.65);
    } finally {
      await page.keyboard.up("w");
    }
    await page.waitForFunction(() => window.game.speed === 0);
    const outside = await state(page);
    states.exited = outside;
    const [u, v] = sportsLocal(outside.player.x, outside.player.z);
    expect(u).toBeGreaterThan(58);
    expect(u).toBeLessThan(64);
    expect(v).toBeGreaterThan(92.2);
    expect(outside).toMatchObject({
      walking: true,
      floor: 0,
      relocations: initial.relocations,
      marks: initial.marks,
    });
    await capture(page, info, "02-outside-the-fence");
  } finally {
    await attach(info, states);
  }
});
