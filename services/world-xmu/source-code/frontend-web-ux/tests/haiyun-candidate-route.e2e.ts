import { expect, test, type Page } from "@playwright/test";
import { teachingGate } from "../src/pages/home/east-plan";
import { Game } from "../src/pages/home/game";
import { haiyun202Doors, haiyun202Seats } from "../src/pages/home/haiyun-classroom-seating";
import { haiyun } from "../src/pages/home/public-places";
import { seedSave } from "./local-progress";
import { walkControls } from "./walk-controls";

const station = { key: "p389913", name: "曾厝垵西路站" };
const gate = { key: "b392913", name: "海韵园校门" };
const school = { key: "b390021", name: "萨本栋楼 · 海韵教学楼" };
const stationPose = { x: 974.53, z: 460.88, yaw: 15.62 };
const oldGateArrival = { x: 964.9, z: 469.59 };
const gateArrival = { x: 957.78, z: 474.01 };
const schoolArrival = { x: 902.32, z: 456.45 };
const stairSign = { x: 903.477, z: 443.653 };
const classroom = { x: 908.82, z: 436.56 };
type Place = { key: string; name: string };
type Point = { x: number; z: number };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const rows = (page: Page) => page.locator("#birdList button");
const row = (page: Page, key: string) => page.locator(`#birdList button[data-key="${key}"]`);
const directory = (page: Page) => page.locator("#bird");

test.use({ viewport: { width: 1124, height: 662 }, reducedMotion: "no-preference" });

async function search(page: Page, query: string) {
  if (!(await directory(page).isVisible())) {
    await page.locator("#pause").click();
    await page.locator("#birdOpen").click();
    await expect(directory(page)).toBeVisible();
  }
  const toggle = page.locator("#birdDirectory");
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(query);
}

async function choose(page: Page, place: Place) {
  await expect(row(page, place.key)).toContainText(place.name);
  await row(page, place.key).click();
  await expect(page.locator("#birdName")).toHaveText(place.name);
}

function sample(page: Page) {
  return page.evaluate(() => {
    const game = window.game;
    return {
      player: { ...game.player },
      view: game.view,
      height: game.height,
      walking: game.walkingOnGround,
      seated: game.seated,
      floor: game.footSupport?.floor ?? 0,
      relocations: game.relocations,
      passport: localStorage.getItem("siming.passport.v1"),
    };
  });
}

async function walkRoute(
  page: Page,
  destination: string | RegExp,
  checkpoint?: () => Promise<void>,
) {
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 35_000 });
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("w");
  try {
    await checkpoint?.();
    await expect(page.locator("#notice")).toContainText(destination, { timeout: 50_000 });
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await expect(target).not.toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
}

async function follow(page: Page, query: string, place: Place, destination: RegExp) {
  await search(page, query);
  await choose(page, place);
  await page.locator("#birdPoint").click();
  await expect(directory(page)).toBeHidden();

  // The road stripe is 16 m out from the gate. The doorway is on its
  // origin line. Sample the player's feet while the normal route is running.
  const section = place.key === gate.key ? 16 : 0;
  let crossing: Point | undefined;
  await walkRoute(page, destination, async () => {
    const at = await page.waitForFunction(
      ({ gateFrame, section }) => {
        const { x, z } = window.game.player;
        const dx = x - gateFrame.x;
        const dz = z - gateFrame.z;
        const across = dx * Math.cos(gateFrame.yaw) - dz * Math.sin(gateFrame.yaw);
        const outward = dx * Math.sin(gateFrame.yaw) + dz * Math.cos(gateFrame.yaw);
        return Math.abs(outward - section) < 0.55 && Math.abs(across) < 3 && { x, z };
      },
      { gateFrame: teachingGate, section },
      { timeout: 25_000 },
    );
    crossing = (await at.jsonValue()) as Point;
    await at.dispose();
  });
  return { ...(await sample(page)), crossing };
}

async function alignToStair(page: Page) {
  const before = await sample(page);
  const difference = -haiyun.yaw - before.view;
  const turn = Math.atan2(Math.sin(difference), Math.cos(difference));
  const pixels = Math.round(-turn / 0.0075);
  if (Math.abs(pixels) >= 5) {
    // Turn the camera with the same click-and-drag control a player uses.
    await page.mouse.move(560, 315);
    await page.mouse.down();
    try {
      await page.mouse.move(560 + pixels, 315);
    } finally {
      await page.mouse.up();
    }
  }
  await expect
    .poll(async () => Math.cos((await sample(page)).view + haiyun.yaw))
    .toBeGreaterThan(0.999);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
});

test("21 · 校方楼名、括号别名与旧查询保留各自的目录目标", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/?prefetch=0&place=" + encodeURIComponent("思明鸟瞰"));
  await expect(directory(page)).toBeVisible({ timeout: 45_000 });
  for (const query of [
    "萨本栋楼",
    "萨本栋",
    "海韵园萨本栋楼",
    "海韵园 萨本栋楼",
    "海韵园萨本栋楼（海韵教学楼）",
    "海韵园 萨本栋楼 ( 海韵教学楼 )",
    "海韵园教学楼",
    "海韵教学楼",
    "（海韵教学楼）",
  ]) {
    await search(page, query);
    await expect(rows(page), query).toHaveCount(1);
    await choose(page, school);
    await expect(page.locator("#birdKind")).toContainText("两层教室");
    await expect(page.locator("#birdPoint")).toBeVisible();
  }

  await search(page, "海韵园");
  for (const key of [school.key, gate.key, "b390018"]) await expect(row(page, key)).toHaveCount(1);

  for (const [query, place] of [
    [station.name, station],
    [gate.name, gate],
    ["曾厝垵学生公寓教学楼", { key: "b390034", name: "曾厝垵学生公寓教学楼" }],
    ["智能制造学院", { key: "b382400", name: "亦玄馆" }],
  ] as const) {
    await search(page, query);
    await expect(row(page, school.key)).toHaveCount(0);
    await choose(page, place);
  }
  await search(page, "萨本栋微米纳米科学技术研究院");
  await expect(row(page, school.key)).toHaveCount(0);
});

test("21 · 从曾厝垵西路站步行到海韵 202，坐下后从连廊门离开", async ({ page }, info) => {
  test.setTimeout(210_000);
  await seedSave(page, {
    ...new Game().snapshot(),
    player: stationPose,
    view: stationPose.yaw,
  });
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 55_000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  const board = page.locator("#hail");
  await expect(board).toBeVisible({ timeout: 25_000 });
  await expect(board).toHaveText("曾厝垵西路 · 乘车");
  await expect(page.locator("#stampNow")).not.toContainText(gate.name);

  const start = await sample(page);
  expect(distance(start.player, stationPose)).toBeLessThan(0.3);
  expect(start).toMatchObject({ walking: true, floor: 0 });
  const challenge = page.locator("#haiyunClassWalk");
  const startChallenge = page.locator("#haiyunClassWalkStart");
  await expect(startChallenge).toBeVisible({ timeout: 25_000 });
  await expect(startChallenge).toHaveText("开始挑战");
  await startChallenge.click();
  await expect(challenge).toHaveAttribute("data-phase", "gate");

  const atGate = await follow(page, gate.name, gate, /已(?:抵达|到).*海韵园校门/);
  expect(distance(atGate.player, gateArrival)).toBeLessThan(1);
  expect(distance(atGate.player, oldGateArrival)).toBeGreaterThan(6);
  expect(atGate).toMatchObject({ walking: true, floor: 0, relocations: start.relocations });
  await expect(board).toBeHidden();
  // This meeting point is still 5.6 m outside the actual gate line.
  await expect(challenge).toHaveAttribute("data-phase", "gate");

  const entrance = await follow(
    page,
    "海韵园萨本栋楼（海韵教学楼）",
    school,
    /已(?:抵达|到).*海韵教学楼/,
  );
  await expect(challenge).toHaveAttribute("data-phase", "teaching");
  expect(distance(entrance.player, schoolArrival)).toBeLessThan(2);
  expect(entrance).toMatchObject({ walking: true, floor: 0, relocations: start.relocations });
  await expect
    .poll(
      async () => {
        const { player, view } = await sample(page);
        const bearing = Math.atan2(stairSign.x - player.x, player.z - stairSign.z);
        return Math.cos(view - bearing);
      },
      { timeout: 8000 },
    )
    .toBeGreaterThan(0.999);

  const walk = await walkControls(page, haiyun, false);
  const roomLabel = page.locator("#english");
  await walk("w", -1.65);
  await expect(roomLabel).toContainText("1 楼");
  await expect(challenge).toHaveAttribute("data-phase", "room");
  const first = await sample(page);
  expect(first.floor).toBe(1);
  await alignToStair(page);
  await walk("w", -11.45);
  await expect(roomLabel).toContainText("2 楼");
  const second = await sample(page);
  expect(second.floor).toBe(2);
  expect(second.height - first.height).toBeGreaterThan(3);
  await walk("d", 5);
  await expect(roomLabel).toContainText("202 教室");
  await expect(challenge).toHaveAttribute("data-phase", "seat");
  const inside = await sample(page);
  expect(distance(inside.player, classroom)).toBeLessThan(1.2);
  expect(inside).toMatchObject({
    walking: true,
    floor: 2,
    relocations: start.relocations,
    passport: start.passport,
  });

  const windowSeat = page.locator("#haiyun202SeatWindow");
  await expect(windowSeat).toHaveText("找靠窗座");
  await windowSeat.click();
  const { approach, seat } = haiyun202Seats.window;
  await walkRoute(page, approach.name);
  await expect(windowSeat).toHaveText("靠窗坐下");
  const bySeat = await sample(page);
  expect(distance(bySeat.player, approach)).toBeLessThanOrEqual(0.42);
  expect(bySeat).toMatchObject({
    walking: true,
    seated: false,
    floor: 2,
    relocations: start.relocations,
    passport: start.passport,
  });

  await windowSeat.click();
  await expect(challenge).toHaveAttribute("data-phase", "exit");
  const sitting = await sample(page);
  expect(distance(sitting.player, seat)).toBeLessThan(0.02);
  expect(sitting).toMatchObject({
    seated: true,
    relocations: start.relocations,
    passport: start.passport,
  });

  const stand = page.locator("#haiyun202Stand");
  await expect(stand).toHaveText("起身");
  await stand.click();
  const exit = page.locator("#haiyun202Exit");
  await expect(exit).toHaveText("从连廊门离开");
  const standing = await sample(page);
  expect(distance(standing.player, bySeat.player)).toBeLessThan(0.02);
  expect(standing).toMatchObject({
    seated: false,
    walking: true,
    floor: 2,
    relocations: start.relocations + 1,
    passport: start.passport,
  });

  await exit.click();
  const gallery = haiyun202Doors.gallery.outside;
  await walkRoute(page, gallery.name);
  await expect(challenge).toHaveAttribute("data-phase", "complete");
  const outside = await sample(page);
  expect(distance(outside.player, gallery)).toBeLessThan(0.45);
  expect(outside).toMatchObject({
    seated: false,
    walking: true,
    floor: 2,
    relocations: start.relocations + 1,
    passport: start.passport,
  });

  const recap = page.locator("#haiyunClassWalkStatus");
  await expect(recap).toBeVisible();
  for (const detail of [
    "挑战完成",
    station.name,
    gate.name,
    "由楼梯口进入 202",
    "靠窗座",
    "从连廊门离开",
  ]) {
    await expect(recap).toContainText(detail);
  }
  await page.locator("#haiyunClassWalkDismiss").click();
  await expect(challenge).toBeHidden();

  await info.attach("站台到202及连廊脚位", {
    body: JSON.stringify(
      { start, atGate, entrance, first, second, inside, bySeat, sitting, standing, outside },
      null,
      2,
    ),
    contentType: "application/json",
  });
});
