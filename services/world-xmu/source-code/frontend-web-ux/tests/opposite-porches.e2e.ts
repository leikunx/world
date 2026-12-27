import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { jingxianFronts } from "../src/pages/home/jingxian-front";
import type { ResidenceFront } from "../src/pages/home/residence-front";
import { seedSave } from "./local-progress";

const twelve = jingxianFronts.b391424!;
const thirteen = jingxianFronts.b391426!;
const fourteen = jingxianFronts.b391428!;
// Both recorded arrivals originally fired from this single position.
const lawn = { x: -461.76, z: -615.51, yaw: 1.75089378 };

type Point = { x: number; z: number };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const angleGap = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const facing = (p: Point, front: ResidenceFront) =>
  Math.atan2(front.look[0] - p.x, p.z - front.look[1]);

function pose(page: Page) {
  return page.evaluate(() => {
    const g = window.game;
    const { x, z, yaw } = g.player;
    return {
      x,
      z,
      yaw,
      view: g.view,
      pitch: g.pitch,
      relocations: g.relocations,
      floor: g.footSupport?.floor ?? 0,
    };
  });
}

async function expectEntranceView(page: Page, front: ResidenceFront) {
  await expect
    .poll(async () => {
      const p = await pose(page);
      return angleGap(p.view, facing(p, front));
    })
    .toBeLessThan(0.12);
  await expect
    .poll(() =>
      page.evaluate(([x, z]) => {
        const camera = window.walkCamera;
        const dx = x - camera.position.x;
        const dz = z - camera.position.z;
        const m = camera.matrixWorld.elements;
        return -(m[8]! * dx + m[10]! * dz) / (Math.hypot(m[8]!, m[10]!) * Math.hypot(dx, dz));
      }, front.look),
    )
    .toBeGreaterThan(0.94);
}

async function photograph(page: Page, info: TestInfo, name: string) {
  await page.screenshot({
    path: info.outputPath(name + ".jpg"),
    scale: "css",
    quality: 90,
    style: "#hud { visibility: hidden !important; }",
  });
}

async function choose(page: Page, front: ResidenceFront) {
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(front.name);
  await page.locator(`#birdList button[data-key="${front.key}"]`).click();
  await expect(page.locator("#birdName")).toHaveText(front.name);
  await expect(page.locator("#birdKind")).toContainText("住宅 · 仅外观");
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 16000 });
  await expect(target).toContainText(front.name);
  await expect(target).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#notice")).not.toContainText("已抵达");
}

async function walkTo(page: Page, front: ResidenceFront, autoTurn: boolean) {
  const before = await pose(page);
  await choose(page, front);
  const target = page.locator("#target");
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  // G can align to the start of the route. With camera follow off, walking
  // from that point should preserve the chosen view through arrival.
  const following = await pose(page);
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#notice")).toHaveText("已抵达 · " + front.name, { timeout: 24000 });
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await expect(page.locator("#location")).toHaveText(front.name);
  await expect(page.locator("#destination")).toContainText("住宅 · 仅外观");
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  const stop = await pose(page);
  expect(distance(stop, before)).toBeGreaterThan(1);
  expect(distance(stop, { x: front.walk[0], z: front.walk[1] })).toBeLessThan(0.6);
  expect(stop.relocations).toBe(before.relocations);
  expect(stop.floor).toBe(0);
  if (autoTurn) await expectEntranceView(page, front);
  else expect(angleGap(stop.view, following.view)).toBeLessThan(0.05);
  return stop;
}

async function holdBack(page: Page, until: () => Promise<unknown>) {
  await page.keyboard.down("s");
  try {
    await until();
  } finally {
    await page.keyboard.up("s");
  }
  await page.waitForFunction(() => window.game.speed === 0);
}

async function inspectPair(page: Page, front: ResidenceFront, info: TestInfo) {
  const center = page.locator("#center");
  await expect(center).toHaveAccessibleName("面向" + front.name);
  await expect(center).toHaveAttribute("data-aim", "看入口");
  const before = await pose(page);
  await center.click();
  await expectEntranceView(page, front);
  const looked = await pose(page);
  expect(distance(looked, before)).toBeLessThan(0.03);
  await photograph(page, info, front.key + "-entrance");

  // One backstep turns the body away while the camera still faces the door.
  // This distinguishes recentering on the player from looking at the entrance.
  await holdBack(page, () =>
    page.waitForFunction(
      ([x, z]) => {
        const { player } = window.game;
        const door = Math.atan2(x - player.x, player.z - z);
        return Math.cos(player.yaw - door) < 0;
      },
      front.look,
      { timeout: 3500 },
    ),
  );
  await expect(center).toHaveAttribute("data-aim", "看入口");
  const turned = await pose(page);
  expect(angleGap(turned.view, turned.yaw)).toBeGreaterThan(0.55);
  await page.keyboard.press("c");
  const recentered = await pose(page);
  expect(angleGap(recentered.view, turned.yaw)).toBeLessThan(0.07);
  expect(angleGap(recentered.view, facing(recentered, front))).toBeGreaterThan(0.8);
  expect(distance(recentered, turned)).toBeLessThan(0.03);

  await center.click();
  await expectEntranceView(page, front);
  await holdBack(page, () =>
    page.waitForFunction(
      ({ x, z, yaw }) => {
        const p = window.game.player;
        return (p.x - x) * Math.sin(yaw) + (p.z - z) * Math.cos(yaw) > 6;
      },
      { x: front.x, z: front.z, yaw: front.yaw },
      { timeout: 6000 },
    ),
  );
  const outside = await pose(page);
  await expect(page.locator("#location")).not.toHaveText(front.name);
  await expect(center).not.toHaveAttribute("data-aim", "看入口");
  expect(outside.relocations).toBe(before.relocations);
  expect(outside.floor).toBe(0);
  await photograph(page, info, front.key + "-step-away");
  await info.attach(front.key + "-poses", {
    contentType: "application/json",
    body: JSON.stringify({ before, looked, turned, recentered, outside }),
  });
}

test.use({ viewport: { width: 1360, height: 800 }, reducedMotion: "no-preference" });

for (const autoTurn of [true, false]) {
  test(`select opposite Jingxian porches and walk 13 to 14 to 12 with camera follow ${autoTurn ? "on" : "off"}`, async ({
    page,
  }, info) => {
    test.setTimeout(85000);
    await seedSave(page, { ...new Game().snapshot(), player: lawn, view: lawn.yaw, daylight: 0 });
    await page.addInitScript(() => {
      localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    });
    await page.goto("/?prefetch=0&quality=balanced");
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
      timeout: 45000,
    });
    await expect(page.locator("#hud")).toBeVisible();
    await page.locator("#pause").click();
    const setting = page.locator("#followView");
    if ((await setting.getAttribute("aria-pressed")) !== String(autoTurn)) await setting.click();
    await expect(setting).toHaveAttribute("aria-pressed", String(autoTurn));
    await page.locator("#resume").click();
    const start = await pose(page);
    expect(distance(start, lawn)).toBeLessThan(0.35);
    const location = (await page.locator("#location").innerText()).trim();
    await photograph(page, info, "shared-lawn");

    for (const front of [twelve, fourteen, twelve]) {
      await choose(page, front);
      const selected = await pose(page);
      expect(distance(selected, start)).toBeLessThan(0.03);
      expect(angleGap(selected.view, start.view)).toBeLessThan(0.03);
      expect(selected.relocations).toBe(start.relocations);
      await expect(page.locator("#location")).toHaveText(location);
      await expect(page.locator("#location")).not.toHaveText(front.name);
    }

    await walkTo(page, thirteen, autoTurn);
    const atFourteen = await walkTo(page, fourteen, autoTurn);
    await inspectPair(page, fourteen, info);
    const atTwelve = await walkTo(page, twelve, autoTurn);
    await inspectPair(page, twelve, info);
    expect(distance(atFourteen, atTwelve)).toBeGreaterThan(4);
    expect(angleGap(facing(atFourteen, fourteen), facing(atTwelve, twelve))).toBeGreaterThan(2.65);
    await expect(page.locator("#stampSuccess")).toBeHidden();
    expect(
      await page.evaluate(() => {
        const passport = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
        return passport.marks ?? [];
      }),
    ).toEqual([]);
  });
}
