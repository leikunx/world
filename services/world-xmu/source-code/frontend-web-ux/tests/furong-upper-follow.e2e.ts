import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { distance, Game } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

const archive = {
  query: "33613",
  key: "osm-560033613",
  name: "芙蓉坡地 · 转角窗墙外",
  stop: { x: -247.6, z: -176.3 },
  look: { x: -242.6, z: -174.1 },
};
const dorm = {
  query: "芙蓉13",
  key: "b389988",
  name: "芙蓉13",
  stop: { x: -236.14, z: -214.53 },
  look: { x: -239.7424477, z: -210.2804177 },
};
type Destination = typeof archive;
type Start = { x: number; z: number; yaw: number; view: number };

// Reviewer poses from 16-num13-start.json and 16-f13-start.json.
const windowApproach = { x: -202.26, z: -145.1, yaw: -14.19, view: 1.51643956 };
const southeastRetreat = { x: -243.93, z: -159.33, yaw: -14.43, view: 1.27424364 };

function observe(page: Page) {
  return page.evaluate(() => {
    const { game, walkCamera } = window;
    const player = game.player;
    const support = game.footSupport;
    const m = walkCamera.matrixWorld.elements;
    const destination = document.getElementById("destination")?.textContent ?? "";
    const notice = document.getElementById("notice")?.textContent?.trim() ?? "";
    const prompt = document.getElementById("stampNow") as HTMLButtonElement | null;
    const remaining = destination.match(/步行\s*(\d+(?:\.\d+)?)\s*m/);
    const aheadX = player.x + 0.38 * Math.sin(player.yaw);
    const aheadZ = player.z - 0.38 * Math.cos(player.yaw);
    return {
      ...player,
      view: game.view,
      eye: { x: walkCamera.position.x, z: walkCamera.position.z },
      cameraYaw: Math.atan2(-m[8]!, m[10]!),
      time: performance.now(),
      speed: game.speed,
      height: game.height,
      walking: game.walkingOnGround,
      underground: game.underground,
      support: support ? { floor: support.floor, y: support.y, treads: support.deck.count } : null,
      aheadClear: game.clearFootstep(aheadX, aheadZ),
      relocations: game.relocations,
      following: document.getElementById("target")?.getAttribute("aria-pressed") === "true",
      remaining: remaining ? Number(remaining[1]) : null,
      notice,
      stamp: prompt && !prompt.hidden ? prompt.textContent?.trim() || null : null,
    };
  });
}

type Pose = Awaited<ReturnType<typeof observe>>;

function passport(page: Page) {
  return page.evaluate(() => ({
    local: localStorage.getItem("siming.passport.v1"),
    visited: window.game.snapshot().visited,
  }));
}

async function begin(page: Page, { x, z, yaw, view }: Start) {
  await seedSave(page, {
    ...new Game().snapshot(),
    player: { x, z, yaw },
    view,
    pitch: -0.14,
    visited: [0, 1, 2, 3, 4, 6, 7, 16],
  });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0&quality=high");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  const start = await observe(page);
  expect(distance(start, { x, z })).toBeLessThan(0.3);
  expect(start).toMatchObject({ walking: true, underground: false });
}

async function selectRoute(page: Page, destination: Destination) {
  await page.locator("#pause").click();
  const followView = page.locator("#followView");
  if ((await followView.getAttribute("aria-pressed")) !== "true") await followView.click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(destination.query);
  const row = page.locator(`#birdList button[data-key="${destination.key}"]`);
  await expect(row).toHaveCount(1);
  await row.click();
  await expect(page.locator("#birdName")).toHaveText(destination.name);
  if (destination === archive) {
    await expect(page.locator("#birdAlias")).toContainText("楼名及入口待核");
    await expect(page.locator("#birdSource")).toHaveAttribute(
      "href",
      "https://www.openstreetmap.org/way/560033613",
    );
  } else {
    await expect(page.locator("#birdKind")).toContainText("门不通行");
  }
  await page.locator("#birdPoint").click();
  await expect(page.locator("#target")).toHaveAttribute("data-route", "ready", { timeout: 30000 });
  await expect(page.locator("#target")).toHaveAttribute("aria-pressed", "false");
}

async function turnBack(page: Page, from: Pose) {
  const diff = from.yaw + Math.PI - from.view;
  const radians = Math.atan2(Math.sin(diff), Math.cos(diff));
  const { width, height } = page.viewportSize()!;
  const x = Math.round(width * 0.5);
  const y = Math.round(height * 0.45);
  await page.mouse.move(x, y);
  await page.mouse.down();
  try {
    await page.mouse.move(x - Math.round(radians / 0.0075), y);
  } finally {
    await page.mouse.up();
  }
}

function stalledMs(samples: readonly Pose[]) {
  let stoppedAt = samples[0]!;
  let longest = 0;
  for (const pose of samples.slice(1)) {
    if (distance(stoppedAt, pose) > 0.2) stoppedAt = pose;
    else longest = Math.max(longest, pose.time - stoppedAt.time);
  }
  return longest;
}

async function follow(page: Page, destination: Destination, info: TestInfo) {
  const before = await observe(page);
  const beforePassport = await passport(page);
  await selectRoute(page, destination);
  expect(distance(await observe(page), before)).toBeLessThan(0.04);
  if (destination === archive) await expect(page.locator("#stampNow")).toBeHidden();
  await page.keyboard.press("g");
  await expect(page.locator("#target")).toHaveAttribute("aria-pressed", "true");

  const samples: Pose[] = [];
  const sample = async () => {
    const pose = await observe(page);
    samples.push(pose);
    return pose;
  };
  const arrived = destination === archive ? /已(?:抵达|到).*转角窗墙外/ : /已(?:抵达|到).*芙蓉13/;
  let reversed: Pose | undefined;
  let at: Pose;
  try {
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    if (destination === archive) {
      await expect
        .poll(
          async () => {
            const p = await sample();
            return p.following && p.speed > 0.5 && p.remaining !== null && p.remaining <= 33;
          },
          { timeout: 35000, intervals: [100] },
        )
        .toBe(true);
      const facing = samples.at(-1)!;
      await turnBack(page, facing);
      await expect
        .poll(
          async () => {
            reversed = await sample();
            return (
              reversed.following &&
              Math.cos(reversed.cameraYaw - reversed.yaw) < -0.45 &&
              distance(reversed, facing) > 0.75
            );
          },
          { timeout: 2500, intervals: [80] },
        )
        .toBe(true);
    }
    await expect
      .poll(async () => (await sample()).notice, {
        timeout: 35000,
        intervals: [120],
      })
      .toMatch(arrived);
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
    at = await observe(page);
    const index = samples.findIndex(({ remaining }) => remaining !== null && remaining <= 30);
    const last30 = index < 0 ? [] : [...samples.slice(index), at];
    await info.attach(destination.key + "-follow", {
      body: JSON.stringify({ before, reversed, at, last30, sampled: samples.length }, null, 2),
      contentType: "application/json",
    });
  }

  const tailStart = samples.findIndex(({ remaining }) => remaining !== null && remaining <= 30);
  expect(tailStart).toBeGreaterThanOrEqual(0);
  const tail = [...samples.slice(tailStart), at];
  expect(tail.length).toBeGreaterThan(3);
  expect(stalledMs(tail)).toBeLessThan(3300);
  expect(tail.every((p) => p.walking && !p.underground)).toBe(true);
  expect(at).toMatchObject({ relocations: before.relocations, support: null });
  expect(distance(at, destination.stop)).toBeLessThan(0.55);
  await expect(page.locator("#target")).not.toHaveAttribute("aria-pressed", "true");

  await expect
    .poll(
      async () => {
        const p = await observe(page);
        const expected = Math.atan2(destination.look.x - p.eye.x, p.eye.z - destination.look.z);
        return Math.cos(p.cameraYaw - expected);
      },
      { timeout: 7000 },
    )
    .toBeGreaterThan(0.965);
  if (destination === archive) {
    expect(samples.some((p) => /33613|转角窗墙外/.test(p.stamp ?? ""))).toBe(false);
    await expect(page.locator("#stampNow")).toBeHidden();
  }
  await expect(page.locator("#stampSuccess")).toBeHidden();
  expect(await passport(page)).toEqual(beforePassport);
  await page.screenshot({ path: info.outputPath(destination.key + "-arrival.jpg"), quality: 90 });
}

test.use({ viewport: { width: 1360, height: 800 }, reducedMotion: "no-preference" });

test("16-P364 从 33610 楼外反向环顾，沿末段到 33613 窗侧", async ({ page }, info) => {
  test.setTimeout(125000);
  await begin(page, windowApproach);
  await follow(page, archive, info);
});

test("16-083 从退开点走到芙蓉13门外，再反向环顾跟随至 P364", async ({ page }, info) => {
  test.setTimeout(185000);
  await begin(page, southeastRetreat);
  await follow(page, dorm, info);
  await follow(page, archive, info);
});
