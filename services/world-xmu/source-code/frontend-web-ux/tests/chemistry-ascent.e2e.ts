import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  hallFrame,
  hallFront,
  hallKey,
  hallLocal,
  hallName,
  hallStairs,
} from "../src/pages/home/chemistry-plan";
import { Game, type Point } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

const tongAn = { x: -1018.52, z: -347.53, yaw: 3.528 };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

async function pose(page: Page) {
  const reading = await page.evaluate(() => {
    const { game, walkCamera } = window;
    const m = walkCamera.matrixWorld.elements;
    return {
      ...game.player,
      height: game.height,
      ground: game.walkingOnGround,
      steps: game.footSupport?.deck.count ?? 0,
      supported: !!game.footSupport,
      speed: game.speed,
      boosted: game.boosted,
      relocations: game.relocations,
      view: game.view,
      pitch: game.pitch,
      cameraYaw: Math.atan2(-m[8]!, m[10]!),
    };
  });
  return { ...reading, ...hallLocal(reading.x, reading.z) };
}

function passportMarks(page: Page) {
  return page.evaluate(() => {
    const passport = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return (passport.marks ?? []).map(({ site }: { site: string }) => site) as string[];
  });
}

async function held<T>(page: Page, keys: string[], run: () => Promise<T>) {
  for (const key of keys) await page.keyboard.down(key);
  try {
    return await run();
  } finally {
    for (const key of [...keys].reverse()) await page.keyboard.up(key);
    await page.waitForFunction(() => window.game.speed === 0);
  }
}

async function moveTo(
  page: Page,
  keys: string[],
  axis: "u" | "v",
  to: number,
  increasing: boolean,
) {
  return held(page, keys, async () => {
    await page.waitForFunction(
      ({ frame, axis, to, increasing }) => {
        const p = window.game.player;
        const dx = p.x - frame.x;
        const dz = p.z - frame.z;
        const s = Math.sin(frame.yaw);
        const c = Math.cos(frame.yaw);
        const value = axis === "u" ? dx * c - dz * s : dx * s + dz * c;
        return increasing ? value >= to : value <= to;
      },
      { frame: hallFrame, axis, to, increasing },
      { timeout: 16000 },
    );
    return pose(page);
  });
}

async function waitFrames(page: Page, duration: number) {
  const start = await page.evaluate(() => performance.now());
  await page.waitForFunction(({ start, duration }) => performance.now() - start >= duration, {
    start,
    duration,
  });
}

async function lookDownstairs(page: Page) {
  const before = await pose(page);
  const outward = Math.PI - hallFrame.yaw;
  const angle = outward - before.view;
  const dx = -Math.round(Math.atan2(Math.sin(angle), Math.cos(angle)) / 0.0075);
  const dy = Math.round((0.28 - before.pitch) / 0.005);
  await page.mouse.move(670, 370);
  await page.mouse.down();
  try {
    await page.mouse.move(670 + dx, 370 + dy, { steps: 8 });
  } finally {
    await page.mouse.up();
  }
  await expect
    .poll(async () => Math.cos((await pose(page)).cameraYaw - outward))
    .toBeGreaterThan(0.95);
  const after = await pose(page);
  expect(Math.cos(after.view - outward)).toBeGreaterThan(0.999);
  expect(distance(after, before)).toBeLessThan(0.03);
  expect(after.height).toBeCloseTo(before.height, 2);
  return after;
}

async function photographPlatform(page: Page) {
  await page.locator("#passportOpen").click();
  await page.getByLabel("搜索打卡点").fill(hallName);
  await page.locator("#campusPanel .cp-tickets .cp-ticket").filter({ hasText: hallName }).click();
  await page.getByRole("button", { name: "拍明信片", exact: true }).click();
  await expect(page.locator("#stampLens")).toBeVisible();
  await page.locator("#snapCard").click();
  await expect(page.locator("#campusPanel .cp-card img")).toHaveAttribute("alt", /化学报告厅/, {
    timeout: 16000,
  });
  await page.getByRole("button", { name: "关闭厦园同行", exact: true }).click();
}

async function capture(page: Page, info: TestInfo, name: string) {
  await page.screenshot({ path: info.outputPath(name + ".jpg"), scale: "css", quality: 90 });
}

test.use({ viewport: { width: 1360, height: 800 }, reducedMotion: "no-preference" });

test("09-A 从同安二走到化学报告厅长梯，登台回看并沿原阶返回", async ({ page }, info) => {
  test.setTimeout(150000);
  await seedSave(page, {
    ...new Game().snapshot(),
    player: tongAn,
    view: tongAn.yaw,
    pitch: -0.08,
  });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  const start = await pose(page);
  expect(distance(start, tongAn)).toBeLessThan(0.5);
  expect(start.ground).toBe(true);
  expect(await passportMarks(page)).toEqual([]);

  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(hallName);
  await page.locator(`#birdList button[data-key="${hallKey}"]`).click();
  await expect(page.locator("#birdName")).toHaveText(hallName);
  await expect(page.locator("#birdKind")).toContainText("楼外 · 仅外观");
  await expect(page.locator("#birdAlias")).toContainText("长梯");
  await page.getByRole("button", { name: "步行导航", exact: true }).click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 25000 });
  await expect(target).toContainText(hallName);
  expect(distance(await pose(page), start)).toBeLessThan(0.05);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await held(page, ["Shift", "w"], () =>
    expect(page.locator("#notice")).toHaveText("已抵达 · " + hallName, { timeout: 45000 }),
  );
  await expect(page.locator("#location")).toHaveText(hallName);
  await expect(page.locator("#destination")).toHaveText("化学报告厅 · 长梯通往室外平台 · 仅外观");
  await expect
    .poll(async () => Math.cos((await pose(page)).view + hallFrame.yaw))
    .toBeGreaterThan(0.995);
  const foot = await pose(page);
  expect(distance(foot, { x: hallFront.walk[0]!, z: hallFront.walk[1]! })).toBeLessThan(0.7);
  expect(distance(foot, start)).toBeGreaterThan(25);
  expect(foot.relocations).toBe(start.relocations);
  expect(await passportMarks(page)).toEqual([]);
  await capture(page, info, "hall-stair-foot");

  const climbing = await moveTo(page, ["Shift", "w"], "v", 6.9, false);
  expect(climbing).toMatchObject({ ground: true, boosted: true, steps: hallStairs.count });
  expect(climbing.speed).toBeGreaterThan(3);
  const stopped = await pose(page);
  expect(stopped).toMatchObject({ ground: true, speed: 0, steps: hallStairs.count });
  expect(stopped.height - foot.height).toBeGreaterThan(1);
  await moveTo(page, ["w"], "v", 1.2, false);
  const top = await pose(page);
  expect(top).toMatchObject({ ground: true, supported: true, steps: 0, speed: 0 });
  expect(top.height).toBeCloseTo(hallStairs.top, 2);
  expect(top.height - foot.height).toBeGreaterThan(3);
  await waitFrames(page, 300);
  expect(distance(await pose(page), top)).toBeLessThan(0.03);
  await expect(page.locator("#location")).toHaveText(hallName);
  expect(await passportMarks(page)).toEqual([]);

  await moveTo(page, ["d"], "u", hallStairs.width / 2 + 0.8, true);
  await moveTo(page, ["s"], "v", 1.95, true);
  await held(page, ["s"], () => waitFrames(page, 650));
  const edge = await pose(page);
  expect(edge.u).toBeGreaterThan(hallStairs.width / 2);
  expect(edge.v).toBeGreaterThan(2);
  expect(edge.v).toBeLessThan(hallStairs.landingFront);
  expect(edge.height).toBeCloseTo(top.height, 2);
  const outward = await lookDownstairs(page);
  await capture(page, info, "hall-platform-look-back");
  await photographPlatform(page);
  expect(await passportMarks(page)).toEqual([]);
  expect(distance(await pose(page), edge)).toBeLessThan(0.05);

  // The camera now faces the street, so D moves back toward the stair axis.
  await moveTo(page, ["d"], "u", 0.1, false);
  await waitFrames(page, 400);
  await capture(page, info, "hall-stair-look-down");
  const descending = await moveTo(page, ["w"], "v", 7.1, true);
  expect(descending).toMatchObject({ ground: true, steps: hallStairs.count });
  expect(descending.height).toBeLessThan(top.height - 1);
  await moveTo(page, ["w"], "v", 13.6, true);
  const returnFoot = await pose(page);
  expect(returnFoot).toMatchObject({
    ground: true,
    steps: 0,
    speed: 0,
    relocations: start.relocations,
  });
  expect(Math.abs(returnFoot.u)).toBeLessThan(0.8);
  expect(returnFoot.height).toBeLessThan(top.height - 3);
  expect(await passportMarks(page)).toEqual([]);
  await capture(page, info, "hall-return-to-court");
  await info.attach("chemistry-ascent-poses", {
    body: JSON.stringify({
      start,
      foot,
      climbing,
      stopped,
      top,
      edge,
      outward,
      descending,
      returnFoot,
    }),
    contentType: "application/json",
  });
});
