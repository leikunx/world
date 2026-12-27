import { expect, test, type Page } from "@playwright/test";
import { Game, type Point } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

const start = { x: -446.37, z: -67.97, yaw: -1.9 };
const search = (page: Page) => page.locator("#birdSearch");
const location = (page: Page) => page.locator("#location");
const notice = (page: Page) => page.locator("#notice");

async function enter(page: Page) {
  const game = new Game();
  game.player = { ...start };
  game.view = start.yaw;
  await seedSave(page, game.snapshot());
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?quality=balanced&prefetch=0");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#hud")).toBeVisible();
}

async function choose(page: Page, query: string, key: string) {
  if (!(await page.locator("#bird").isVisible())) {
    await page.locator("#pause").click();
    await page.locator("#birdOpen").click();
  }
  await search(page).fill(query);
  await page.locator(`#birdList button[data-key="${key}"]`).first().click();
  await expect(page.locator("#birdDetails")).toBeVisible();
}

function pose(page: Page) {
  return page.evaluate(() => {
    const { x, z } = window.game.player;
    return { x, z, view: window.game.view, relocations: window.game.relocations };
  });
}

function marks(page: Page) {
  return page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return (saved.marks ?? []) as unknown[];
  });
}

async function atGround(page: Page, point: Point, tolerance = 0.65) {
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
  const player = await pose(page);
  expect(Math.hypot(player.x - point.x, player.z - point.z)).toBeLessThan(tolerance);
  expect(await page.evaluate(() => window.game.footSupport?.floor ?? 0)).toBe(0);
  return player;
}

async function stand(page: Page, point: Point, yaw: number, pitch: number) {
  const placed = await page.evaluate(
    ({ point, yaw, pitch }) => window.game.walkTo(point, yaw, pitch),
    { point, yaw, pitch },
  );
  expect(placed).toBe(true);
  await page.waitForFunction(() => window.game.speed === 0);
  await page.evaluate(
    () =>
      new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  );
  return atGround(page, point, 0.5);
}

function faces(view: number, x: number, z: number, target: Point) {
  return Math.cos(view - Math.atan2(target.x - x, z - target.z));
}

test("13-E 南光驿站只展示史料，公厕保持独立楼外参考", async ({ page }) => {
  test.setTimeout(90000);
  await enter(page);
  const before = await pose(page);
  await choose(page, "南光快递驿站", "p389945");
  await expect(page.locator("#birdName")).toHaveText("南光鸟箱驿站");
  await expect(page.locator("#birdKind")).toContainText(/历史位置.*柜体未核/);
  await expect(page.locator("#birdKind")).not.toContainText("直线");
  await expect(page.locator("#birdAlias")).toContainText(
    /2024-08-22.*南光餐厅旁.*现行服务状态待核/,
  );
  await expect(page.locator("#birdSource")).toHaveAttribute("href", /190731\.htm$/);
  await expect(page.locator("#birdWalk")).toBeHidden();
  await expect(page.locator("#birdPoint")).toBeHidden();
  await expect(page.locator("#birdScene")).toBeHidden();
  expect(await pose(page)).toEqual(before);

  const oldMarks = await marks(page);
  await choose(page, "南光公厕", "p389973");
  await expect(page.locator("#birdName")).toHaveText("南光公厕");
  await expect(page.locator("#birdSource")).toHaveAttribute(
    "href",
    /^https:\/\/map\.xmu\.edu\.cn\//,
  );
  await expect(page.locator("#birdAlias")).toContainText(
    /南光六外侧路口.*实际公厕入口和可用情况待核/,
  );
  await expect(page.locator("#birdPoint")).toHaveText("导航到南光六外侧路口");
  await expect(page.locator("#birdWalk")).toHaveText("在南光六外侧路口步行");
  await page.locator("#birdWalk").click();
  await expect(notice(page)).toHaveText(/已到南光六外侧路口.*入口和可用情况待核/);
  await expect(location(page)).toHaveText("南光六外侧路口");
  await atGround(page, { x: -434.7, z: -68.6 });
  await expect(page.locator("#stampNow")).toBeHidden();
  expect(await page.evaluate(() => window.game.stampArrival)).toBeUndefined();
  expect(await marks(page)).toEqual(oldMarks);
});

test("13-F 成智旧闻归属于成智楼，两栋编号建筑仍可查楼外记录", async ({ page }) => {
  test.setTimeout(110000);
  await enter(page);
  const oldMarks = await marks(page);
  await choose(page, "成智咖啡厅", "b382432");
  await expect(page.locator("#birdName")).toHaveText("成智咖啡厅");
  await expect(page.locator("#birdAlias")).toContainText(
    /2012-03-13.*成智咖啡厅启用.*营业状态待核/,
  );
  await expect(page.locator("#birdSource")).toHaveAttribute("href", /6983\.htm$/);
  await expect(page.locator("#birdPoint")).toHaveText("导航到成智楼外");
  await page.getByRole("button", { name: "在成智楼外步行", exact: true }).click();
  await expect(notice(page)).toHaveText(/已到成智楼外参考点.*入口.*营业状态待核/);
  await expect(location(page)).toContainText("成智楼");
  await atGround(page, { x: -526.9, z: 103.1 });
  await expect(page.locator("#stampNow")).toBeHidden();
  expect(await marks(page)).toEqual(oldMarks);

  await choose(page, "成智楼", "b382432");
  await expect(page.locator("#birdName")).toHaveText("成智楼");
  await expect(page.locator("#birdSource")).toHaveAttribute("href", /\/382432$/);
  await page.locator("#birdWalk").click();
  await expect(location(page)).toHaveText("成智楼");
  await atGround(page, { x: -553.17, z: 118.4 });

  for (const { id, key, point, clue } of [
    { id: "06953", key: "osm-155906953", point: { x: -419.7, z: 24.5 }, clue: "高墙基" },
    { id: "70674", key: "osm-152570674", point: { x: -483.4, z: 42.1 }, clue: "高挡墙" },
  ]) {
    await choose(page, id, key);
    const label = "思明建筑 · " + id;
    const savedMarks = await marks(page);
    await expect(page.locator("#birdName")).toHaveText(label);
    await expect(page.locator("#birdKind")).toContainText(/楼外记录.*楼名待核/);
    await expect(page.locator("#birdAlias")).toContainText(clue);
    await expect(page.locator("#birdPoint")).toBeVisible();
    await page.locator("#birdWalk").click();
    await expect(location(page)).toHaveText(label);
    await atGround(page, point);
    await expect(page.locator("#stampNow")).not.toContainText(id);
    expect(await page.evaluate(() => window.game.stampArrival)).toBeUndefined();
    expect(await marks(page)).toEqual(savedMarks);
  }
});

test("13-E 风雨球场与蔡清洁楼从道路走到各自的楼外停步点", async ({ page }) => {
  test.setTimeout(140000);
  await enter(page);
  for (const { name, key, from, to, look, access, hint } of [
    {
      name: "风雨球场",
      key: "b382448",
      from: { x: -446.37, z: -67.97 },
      to: { x: -461.8757, z: -57.114 },
      look: { x: -459.09, z: -49.06 },
      access: "楼外参观",
      hint: "沿石阶可到三扇绿色拱门前",
    },
    {
      name: "蔡清洁楼",
      key: "b382446",
      from: { x: -513.91, z: -9.09 },
      to: { x: -526.6, z: -8.9 },
      look: { x: -526.6, z: 1.7 },
      access: "实地入口待核",
      hint: "实地入口和服务窗口待核",
    },
  ]) {
    const initial = await stand(page, from, -1.55, 0.03);
    await choose(page, name, key);
    await expect(page.locator("#birdName")).toHaveText(name);
    await expect(page.locator("#birdKind")).toContainText(access);
    await expect(page.locator("#birdAlias")).toContainText(hint);
    await page.locator("#birdPoint").click();
    const route = page.locator("#target");
    await expect(route).toHaveAttribute("data-route", "ready", { timeout: 25000 });
    expect((await pose(page)).relocations).toBe(initial.relocations);
    await page.keyboard.press("g");
    await expect(route).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.down("w");
    try {
      await expect(notice(page)).toContainText(new RegExp("(已到|已抵达).*" + name), {
        timeout: 32000,
      });
    } finally {
      await page.keyboard.up("w");
    }
    await page.waitForFunction(() => window.game.speed === 0);
    await expect(location(page)).toHaveText(name);
    const player = await atGround(page, to, 1.8);
    expect(player.relocations).toBe(initial.relocations);
    expect(faces(player.view, player.x, player.z, look)).toBeGreaterThan(0.9);
  }
});

test("13-G 广场名称止于铺地，斜坡站定和更换路线仍显示所在地", async ({ page }) => {
  test.setTimeout(90000);
  await enter(page);
  for (const [x, z, yaw, pitch, label] of [
    [-502.65, -90.99, 11.09, 0.06, "三家村广场"],
    [-506.18, -167.77, -2.3, 0.03, "芙蓉湖"],
    [-513.91, -9.09, -1.99, 0.03, "思明校区"],
    [-594.82, -59.6, 1.67, 0.03, "思明校区"],
    [-518.13, 49.54, 1.6, 0.03, "思明校区"],
    [-523.72, 101.02, 0.95, 0.03, "思明校区"],
    [-489.05, -100.43, 7.85, 0.11, "三家村广场"],
    [-493.5, -112.9, 0.6, 0.06, "思明校区"],
  ] as const) {
    await stand(page, { x, z }, yaw, pitch);
    await expect(location(page), `HUD at (${x}, ${z})`).toHaveText(label);
  }

  const hill = { x: -451.19, z: 48.97 };
  await stand(page, hill, 0.6, 0.06);
  await expect(location(page)).toHaveText("思明校区");
  const still = await pose(page);
  await choose(page, "黄宜弘楼", "b382438");
  await page.locator("#birdPoint").click();
  await expect(page.locator("#target")).toContainText("黄宜弘楼");
  expect(await pose(page)).toEqual(still);
  await expect(location(page)).toHaveText("思明校区");
});
