import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { distance, Game, type Point } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

const visited = [0, 1, 2, 3, 4, 6, 7, 16];
const northGate = { key: "g-north", name: "海韵北区住宅门" };
const westGate = {
  key: "g-apartments-west",
  name: "海韵学生公寓西门",
  stop: { x: 1108.489, z: -227.778 },
  look: { x: 1110.2, z: -229.6 },
};

// Saved poses from 17-approach-entry-look.json and 17-school.json.
const northStart = { x: 901, z: -250.56, yaw: -28.35, view: -16.383354524, pitch: 0 };
const schoolStart = { x: 1121.73, z: -285.12, yaw: -17.71, view: -0.69831230146, pitch: -0.13 };
const rackJam = { x: 1118.97, z: -277.89 };
type Start = Point & { yaw: number; view: number; pitch: number };

function observe(page: Page) {
  return page.evaluate(() => {
    const { game, walkCamera } = window;
    const matrix = walkCamera.matrixWorld.elements;
    const stamp = document.getElementById("stampNow");
    return {
      ...game.player,
      time: performance.now(),
      speed: game.speed,
      walking: game.walkingOnGround,
      underground: game.underground,
      relocations: game.relocations,
      eye: { x: walkCamera.position.x, z: walkCamera.position.z },
      cameraYaw: Math.atan2(-matrix[8]!, matrix[10]!),
      notice: document.getElementById("notice")?.textContent?.trim() ?? "",
      stamp: stamp && !stamp.hidden ? stamp.textContent?.trim() : undefined,
    };
  });
}

type Pose = Awaited<ReturnType<typeof observe>>;

function progress(page: Page) {
  return page.evaluate(() => ({
    passport: localStorage.getItem("siming.passport.v1"),
    visited: [...window.game.visited],
  }));
}

async function begin(page: Page, { x, z, yaw, view, pitch }: Start) {
  await seedSave(page, {
    ...new Game().snapshot(),
    player: { x, z, yaw },
    view,
    pitch,
    visited,
  });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0&quality=high");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  const start = await observe(page);
  expect(distance(start, { x, z })).toBeLessThan(0.3);
  expect(start).toMatchObject({ walking: true, underground: false });
  expect((await progress(page)).visited).toEqual(visited);
  if (distance(start, schoolStart) < 0.5)
    await expect(page.locator("#stampNow")).toHaveText("✦打卡 · 曾厝垵学生公寓教学楼");
  else await expect(page.locator("#stampNow")).toBeHidden();

  await page.locator("#pause").click();
  const followView = page.locator("#followView");
  if ((await followView.getAttribute("aria-pressed")) !== "true") await followView.click();
  await page.locator("#birdOpen").click();
  return start;
}

async function choose(page: Page, query: string, { key, name }: { key: string; name: string }) {
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(query);
  const result = page.locator(`#birdList button[data-key="${key}"]`);
  await expect(result).toHaveCount(1);
  await result.click();
  await expect(page.locator("#birdName")).toHaveText(name);
}

function longestStop(samples: readonly Pose[]) {
  let still = samples[0]!;
  let longest = 0;
  for (const pose of samples.slice(1)) {
    if (distance(still, pose) > 0.2) still = pose;
    else longest = Math.max(longest, pose.time - still.time);
  }
  return longest;
}

async function followWest(page: Page, info: TestInfo, start: Pose, query: string) {
  const before = await progress(page);
  await choose(page, query, westGate);
  await expect(page.locator("#birdKind")).toContainText("西门外");
  await expect(page.locator("#birdAlias")).toContainText("白色雨棚");
  await expect(page.locator("#birdAlias")).toContainText("自行车架");
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30000 });
  await expect(target).toHaveAttribute("aria-pressed", "false");
  const ready = await observe(page);
  expect(distance(ready, start)).toBeLessThan(0.05);
  expect(ready.relocations).toBe(start.relocations);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");

  const samples: Pose[] = [];
  let arrived: Pose;
  try {
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    await expect
      .poll(
        async () => {
          const pose = await observe(page);
          samples.push(pose);
          return pose.notice;
        },
        { timeout: 55000, intervals: [120] },
      )
      .toMatch(/已(?:抵达|到).*西门/);
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
    arrived = await observe(page);
    await info.attach("west-gate-walk", {
      body: JSON.stringify({ start, ready, arrived, samples }, null, 2),
      contentType: "application/json",
    });
  }

  expect(samples.length).toBeGreaterThan(3);
  expect(longestStop(samples)).toBeLessThan(3500);
  expect(
    [...samples, arrived].every(
      (pose) => pose.walking && !pose.underground && pose.relocations === start.relocations,
    ),
  ).toBe(true);
  expect(distance(arrived, westGate.stop)).toBeLessThan(1.2);
  await expect(target).not.toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
  await expect(page.locator("#speed")).toHaveText("0");
  await expect
    .poll(
      async () => {
        const { eye, cameraYaw } = await observe(page);
        const bearing = Math.atan2(westGate.look.x - eye.x, eye.z - westGate.look.z);
        return Math.cos(cameraYaw - bearing);
      },
      { timeout: 7000 },
    )
    .toBeGreaterThan(0.965);

  for (const pose of samples) {
    if (pose.stamp?.includes("学生公寓") || pose.stamp?.includes("北区")) {
      expect(pose.stamp).toBe("✦打卡 · 曾厝垵学生公寓教学楼");
      expect(distance(pose, schoolStart)).toBeLessThan(22);
    }
  }
  await expect(page.locator("#stampNow")).toBeHidden();
  await expect(page.locator("#stampSuccess")).toBeHidden();
  expect(await progress(page)).toEqual(before);
  await page.screenshot({ path: info.outputPath("347-west-gate.jpg"), quality: 90 });
  return samples;
}

test.use({ viewport: { width: 1360, height: 800 }, reducedMotion: "no-preference" });

test("17 · 从北区住宅门 348 步行至学生公寓西门 347", async ({ page }, info) => {
  test.setTimeout(150000);
  const start = await begin(page, northStart);
  await expect(page.locator("#location")).toHaveText(/海韵北区.*门/);
  await expect(page.locator("#location")).not.toContainText("学生公寓");
  await choose(page, "海韵北区门", northGate);
  await expect(page.locator("#birdKind")).toContainText(/教工住宅.*人行入口/);
  await expect(page.locator("#birdAlias")).toContainText(/红色.*入口.*牌/);
  await expect(page.locator("#birdAlias")).toContainText("黄色网格");
  await followWest(page, info, start, "学生公寓西门");
});

test("17 · 从教学楼 097 绕过自行车架步行至西门 347", async ({ page }, info) => {
  test.setTimeout(150000);
  const start = await begin(page, schoolStart);
  const samples = await followWest(page, info, start, "公寓西门");
  // The model route passes the rack on its east side before turning toward the gate.
  const alongside = samples.filter(({ z }) => Math.abs(z - rackJam.z) < 3);
  expect(alongside.length).toBeGreaterThan(0);
  expect(alongside.some(({ x }) => x > rackJam.x + 2.5)).toBe(true);
  expect(Math.min(...alongside.map((pose) => distance(pose, rackJam)))).toBeGreaterThan(2);
});
