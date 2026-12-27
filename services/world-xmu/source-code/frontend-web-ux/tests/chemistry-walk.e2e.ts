import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game, type Point } from "../src/pages/home/game";
import { seedSave } from "./local-progress";
import { walkControls } from "./walk-controls";

// Exterior reference points from the R08 model survey, separate from the route data.
const lu = {
  key: "b382392",
  name: "卢嘉锡楼",
  frame: { x: -1115.85, z: -444.75, yaw: 3.1392 },
  glass: { x: -1115.844, z: -447.46 },
};
const start = { x: -1115.8415, z: -448.3, yaw: -3.1392 };
const porches = [
  {
    key: "b382394",
    name: "化学楼",
    stop: { x: -1041.286, z: -456.983 },
    glass: { x: -1041.249, z: -452.113 },
    frame: { x: -1041.244, z: -451.483, yaw: -3.134 },
  },
  {
    key: "b387933",
    name: "化学报告厅",
    stop: { x: -1036.999, z: -385.258 },
    glass: { x: -1053.033, z: -388.189 },
    frame: { x: -1052, z: -388, yaw: 1.39 },
  },
];

type Porch = (typeof porches)[number];
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const searchBox = (page: Page) => page.getByRole("searchbox", { name: "搜索校园地点" });
const row = (page: Page, key: string) => page.locator(`#birdList button[data-key="${key}"]`);

function pose(page: Page) {
  return page.evaluate(() => {
    const game = window.game;
    return {
      ...game.player,
      height: game.height,
      floor: game.footSupport?.floor ?? 0,
      ground: game.walkingOnGround,
      relocations: game.relocations,
    };
  });
}

function marks(page: Page) {
  return page.evaluate(() => {
    const passport = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return (passport.marks ?? []).map(({ site }: { site: string }) => site) as string[];
  });
}

async function openWalk(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
}

async function openDirectory(page: Page, query: string) {
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await searchBox(page).fill(query);
}

async function faceGlass(page: Page, glass: Point) {
  await page.waitForFunction(
    ({ x, z }) => {
      const { game, walkCamera } = window;
      const { player, view } = game;
      const playerBearing = Math.atan2(x - player.x, player.z - z);
      const { position, matrixWorld } = walkCamera;
      const cameraBearing = Math.atan2(x - position.x, position.z - z);
      const cameraYaw = Math.atan2(-matrixWorld.elements[8]!, matrixWorld.elements[10]!);
      return Math.cos(playerBearing - view) > 0.99 && Math.cos(cameraBearing - cameraYaw) > 0.96;
    },
    glass,
    { timeout: 6000 },
  );
}

async function walkToPorch(page: Page, porch: Porch) {
  const before = await pose(page);
  await openDirectory(page, "化院");
  const buildings = [lu, ...porches];
  for (const [index, building] of buildings.entries()) {
    const result = page.locator("#birdList button").nth(index);
    await expect(result).toHaveAttribute("data-key", building.key);
    await expect(result).toContainText(building.name);
  }

  await row(page, porch.key).click();
  await expect(page.locator("#birdName")).toHaveText(porch.name);
  await expect(page.locator("#birdKind")).toContainText("楼外 · 仅外观");
  const navigate = page.locator("#birdPoint");
  await expect(navigate).toHaveText("步行导航");
  await navigate.click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 25000 });
  await expect(target).toContainText(porch.name);
  await expect(target).toHaveAttribute("aria-pressed", "false");
  expect(distance(await pose(page), before)).toBeLessThan(0.03);
  expect((await pose(page)).relocations).toBe(before.relocations);

  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#notice")).toHaveText("已抵达 · " + porch.name, { timeout: 45000 });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await expect(page.locator("#location")).toHaveText(porch.name);
  await expect(page.locator("#destination")).toContainText("仅外观");
  await expect(target).toBeDisabled();
  await expect(page.locator("#center")).toHaveAccessibleName("面向" + porch.name);
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await faceGlass(page, porch.glass);

  const stop = await pose(page);
  expect(distance(stop, before)).toBeGreaterThan(25);
  expect(distance(stop, porch.stop)).toBeLessThan(0.65);
  expect(stop).toMatchObject({ floor: 0, ground: true, relocations: before.relocations });
  return stop;
}

async function inspectThreshold(page: Page, porch: Porch, info: TestInfo) {
  const stop = await pose(page);
  // Keep pressing after reaching the threshold to test the closed glass.
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(
      (frame) => {
        const { player } = window.game;
        const depth =
          (player.x - frame.x) * Math.sin(frame.yaw) + (player.z - frame.z) * Math.cos(frame.yaw);
        return depth < (frame.yaw === 1.39 ? -0.38 : 1.65);
      },
      porch.frame,
      { timeout: 12000 },
    );
    const contact = await pose(page);
    await page.waitForFunction(
      (at) => performance.now() - at >= 650,
      await page.evaluate(() => performance.now()),
    );
    expect(distance(contact, await pose(page))).toBeLessThan(0.75);
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  const near = await pose(page);
  const gap = distance(near, porch.glass);
  const { x, z, yaw } = porch.frame;
  const hall = porch.key === "b387933";
  const glassDepth = (porch.glass.x - x) * Math.sin(yaw) + (porch.glass.z - z) * Math.cos(yaw);
  expect((near.x - x) * Math.sin(yaw) + (near.z - z) * Math.cos(yaw)).toBeGreaterThan(
    hall ? glassDepth + 0.32 : 0.65,
  );
  if (hall) expect(near.height - stop.height).toBeGreaterThan(3.8);
  expect(gap).toBeLessThan(1.25);
  expect(near).toMatchObject({ floor: 0, ground: true, relocations: stop.relocations });
  await expect(page.locator("#location")).toHaveText(porch.name);
  await expect(page.locator("#destination")).toContainText("仅外观");
  await page.screenshot({ path: info.outputPath(porch.key + "-glass.jpg"), quality: 90 });

  const move = await walkControls(page, porch.frame, false);
  await move("s", hall ? 15.25 : 5.5);
  const retreated = await pose(page);
  expect(distance(retreated, near)).toBeGreaterThan(3.5);
  expect(distance(retreated, porch.stop)).toBeLessThan(0.9);
  expect(retreated).toMatchObject({ floor: 0, ground: true, relocations: stop.relocations });
  return { near, retreated };
}

async function passportCount(page: Page, count: number) {
  await page.locator("#passportOpen").click();
  await expect(page.getByRole("progressbar", { name: "收集进度" })).toHaveJSProperty(
    "value",
    count,
  );
  await page.getByRole("button", { name: "关闭厦园同行", exact: true }).click();
}

test.use({ viewport: { width: 1360, height: 800 }, reducedMotion: "no-preference" });

test("08-B 从卢嘉锡楼下短阶，步行到化学楼和化学报告厅的独立外门", async ({ page }, info) => {
  test.setTimeout(150000);
  await seedSave(page, { ...new Game().snapshot(), player: start, view: start.yaw, pitch: -0.02 });
  await openWalk(page);
  const atLu = await pose(page);
  expect(distance(atLu, start)).toBeLessThan(0.25);
  expect(atLu).toMatchObject({ floor: 0, ground: true });
  await expect(page.locator("#location")).toHaveText(lu.name);
  await expect(page.locator("#destination")).toContainText("楼外");
  await faceGlass(page, lu.glass);
  expect(await marks(page)).toEqual([]);

  const leaveLu = await walkControls(page, lu.frame, false);
  await leaveLu("s", 13.4);
  const below = await pose(page);
  expect(below.height).toBeLessThan(atLu.height - 0.35);
  expect(below).toMatchObject({ floor: 0, ground: true, relocations: atLu.relocations });

  const visits = [];
  const stamped: string[] = [];
  for (const porch of porches) {
    const stop = await walkToPorch(page, porch);
    expect(await marks(page)).toEqual(stamped);
    await page.screenshot({ path: info.outputPath(porch.key + "-arrival.jpg"), quality: 90 });
    const walk = await inspectThreshold(page, porch, info);
    visits.push({ building: porch.name, stop, ...walk });
    expect(await marks(page)).toEqual(stamped);
    await passportCount(page, stamped.length);
    const stamp = page.locator("#stampNow");
    await expect(stamp).toHaveAccessibleName("打卡 · " + porch.name);
    await stamp.click();
    await expect(page.locator("#stampSuccess")).toContainText(
      "你已成功打卡" + porch.name + " · 仅本机",
    );
    await expect(stamp).toHaveAccessibleName("已打卡 · " + porch.name);
    stamped.push(porch.key);
    expect(await marks(page)).toEqual(stamped);
  }
  await passportCount(page, 2);
  await info.attach("chemistry-walk-poses", {
    body: JSON.stringify({ atLu, below, visits }),
    contentType: "application/json",
  });
});

test("08-B 两个关键词只打开 Ea 咖啡历史资料，普通楼宇仍可导航", async ({ page }) => {
  test.setTimeout(80000);
  await openWalk(page);
  const before = await pose(page);
  await openDirectory(page, "化学楼");
  const selected = page.locator("#birdLabels .selected");
  const buildings = ["#birdWalk", "#birdPoint", "#birdStar"];
  await row(page, "b382394").click();
  await expect(selected).toHaveAttribute("data-key", "b382394");
  for (const id of buildings) await expect(page.locator(id)).toBeVisible();

  for (const query of ["Ea咖啡", "化学楼旁"]) {
    await searchBox(page).fill(query);
    const result = page.locator("#birdList").getByRole("button", { name: /^化学楼旁Ea咖啡/ });
    await expect(result).not.toHaveAttribute("data-key", /.+/);
    await result.click();
    await expect(page.locator("#birdName")).toHaveText("化学楼旁Ea咖啡");
    await expect(page.locator("#birdKind")).toHaveText("历史资料");
    await expect(page.locator("#birdAlias")).toContainText("2013 年厦大校团委文章");
    await expect(page.locator("#birdAlias")).toContainText("现址、入口及营业状态待核");
    await expect(page.locator("#birdSource")).toHaveAttribute(
      "href",
      "https://tw.xmu.edu.cn/info/1061/9265.htm",
    );
    await expect(selected).toHaveCount(0);
    for (const id of [...buildings, "#birdScene", "#birdMuseum"])
      await expect(page.locator(id)).toBeHidden();
  }

  await searchBox(page).fill("化学楼");
  await row(page, "b382394").click();
  await expect(page.locator("#birdName")).toHaveText("化学楼");
  await expect(selected).toHaveAttribute("data-key", "b382394");
  for (const id of buildings) await expect(page.locator(id)).toBeVisible();
  await page.locator("#birdExit").click();
  expect(await pose(page)).toEqual(before);
  expect(await marks(page)).toEqual([]);
});
