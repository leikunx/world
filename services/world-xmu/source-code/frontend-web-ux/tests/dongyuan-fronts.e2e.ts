import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Matrix4, Vector3 } from "three";
import { Game, distance, type Point } from "../src/pages/home/game";
import { huaqiaoRoofs } from "../src/pages/home/huaqiao";
import { frameAt } from "../src/pages/home/lot-kit";
import { terrainHeight } from "../src/pages/home/relief";
import { seedSave } from "./local-progress";

type Start = Point & { yaw: number };

const street = { x: -357.53, z: -355.33, yaw: -3.03685 };
const besideNet = { x: -385.57, z: -238.33, yaw: -0.45119 };
const complexWall = { x: -327.54, z: -232.53, yaw: 0.47826 };
const oldUnicom = { x: -317.46, z: -208.24, yaw: 2.75878 };
const oldNumbered = { x: -317.61, z: -204.06, yaw: 3.12515 };
const home = {
  key: "b393354",
  stop: { x: -357.73, z: -285.65 },
  look: { x: -357, z: -293.18 },
};
const complex = {
  key: "b389971",
  // Clear the tree on the centre line while still facing the north porch.
  stop: { x: -307.57, z: -253.24 },
  look: { x: -306.48, z: -246.79 },
};
const unicom = {
  key: "p391222",
  stop: { x: -326.6, z: -211.3 },
  look: { x: -314.8, z: -211.2 },
  reference: "东苑路矮挡墙北端参考点",
  limitation: "联通营业厅门面、入口及现行营业状态待核",
};
const numbered = {
  key: "osm-560033616",
  name: "东苑路 · 矮挡墙窗列外",
  stop: { x: -323, z: -202 },
  look: { x: -311.9, z: -206.1 },
};
const dining = {
  key: "b389965",
  stop: { x: -282.26, z: -178.59 },
  look: { x: -284, z: -183.55 },
};

test.use({ viewport: { width: 1124, height: 662 }, reducedMotion: "no-preference" });

function observe(page: Page) {
  return page.evaluate(() => {
    const { game, walkCamera } = window;
    const { x, z } = game.player;
    const matrix = walkCamera.matrixWorld.elements;
    return {
      x,
      z,
      floor: game.footSupport?.floor ?? 0,
      walking: game.walkingOnGround,
      relocations: game.relocations,
      heroVisible: !game.firstPerson && !game.closeCamera,
      camera: {
        x: walkCamera.position.x,
        z: walkCamera.position.z,
        yaw: Math.atan2(-matrix[8]!, matrix[10]!),
      },
    };
  });
}

function passport(page: Page) {
  return page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return ((saved.marks ?? []) as { site: string }[]).map(({ site }) => site).sort();
  });
}

async function begin(page: Page, player: Start) {
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  const game = new Game();
  game.character = "qingxian";
  await seedSave(page, { ...game.snapshot(), player, view: player.yaw, daylight: 0 });
  await page.goto("/?prefetch=0&quality=high");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45_000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人", { timeout: 45_000 });
  const start = await observe(page);
  expect(start.walking).toBe(true);
  expect(distance(start, player)).toBeLessThan(0.5);
  return passport(page);
}

async function select(page: Page, query: string, key: string, title: string | RegExp) {
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(query);
  const row = page.locator("#birdList button").first();
  await expect(row).toHaveAttribute("data-key", key);
  await row.click();
  await expect(page.locator("#birdName")).toHaveText(title);
}

async function follow(page: Page, planned: string, arrival: string | RegExp) {
  const before = await observe(page);
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30_000 });
  await expect(target).toContainText(/步行\s+\d+\s*m/);
  await expect(page.locator("#destination")).toContainText(planned);
  expect(distance(await observe(page), before)).toBeLessThan(0.03);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("Shift");
  try {
    await page.keyboard.down("w");
    await expect(page.locator("#notice")).toHaveText(arrival, { timeout: 65_000 });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  await page.waitForFunction(() => Math.abs(window.game.speed) < 0.05);
  const end = await observe(page);
  expect(end).toMatchObject({ floor: 0, walking: true, relocations: before.relocations });
  expect(distance(before, end)).toBeGreaterThan(3);
  return end;
}

async function lookAt(page: Page, gaze: Point) {
  await expect
    .poll(
      async () => {
        const { camera, heroVisible } = await observe(page);
        const bearing = Math.atan2(gaze.x - camera.x, camera.z - gaze.z);
        const delta = camera.yaw - bearing;
        return heroVisible ? Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) : Infinity;
      },
      { timeout: 8_000 },
    )
    .toBeLessThan(0.25);
}

async function capture(page: Page, info: TestInfo, name: string) {
  await page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 93 });
  await info.attach(name + "-pose", {
    body: JSON.stringify(await observe(page)),
    contentType: "application/json",
  });
}

async function huaqiaoSign(page: Page) {
  // Front of the stair bay in huaqiao.ts, including the offset of its sign.
  const [x, z, yaw, , depth] = huaqiaoRoofs[2]!;
  const plate = frameAt(x, z, yaw);
  const base = terrainHeight(...frameAt(-353.7, -302.2, yaw)(-0.2, 8.3)) + 0.118;
  const { view, projection, width, height } = await page.evaluate(() => ({
    view: window.walkCamera.matrixWorldInverse.toArray(),
    projection: window.walkCamera.projectionMatrix.toArray(),
    width: innerWidth,
    height: innerHeight,
  }));
  const matrix = new Matrix4().fromArray(projection).multiply(new Matrix4().fromArray(view));
  const corners = [-1.88, 1.88].flatMap((offset) => {
    const [xx, zz] = plate(-0.13 + offset, depth / 2 + 1.386);
    return [3.145, 3.835].map((yy) => new Vector3(xx, base + yy, zz).applyMatrix4(matrix));
  });
  const xs = corners.map((corner) => corner.x);
  const ys = corners.map((corner) => corner.y);
  return {
    inFrame: corners.every(
      ({ x, y, z }) => Math.abs(x) < 0.95 && Math.abs(y) < 0.92 && Math.abs(z) < 1,
    ),
    wide: ((Math.max(...xs) - Math.min(...xs)) * width) / 2 >= 80,
    tall: ((Math.max(...ys) - Math.min(...ys)) * height) / 2 >= 12,
  };
}

test("149 从凌云街侧走到华侨之家，抵达便能看到金字门楣", async ({ page }, info) => {
  test.setTimeout(170_000);
  const marks = await begin(page, street);
  await select(page, "华侨之家", home.key, "华侨之家");
  const end = await follow(page, "华侨之家", /^已(?:抵达|到).*华侨之家/);
  expect(distance(end, home.stop)).toBeLessThan(0.65);
  await expect(page.locator("#location")).toContainText("华侨之家");
  await expect(page.locator("#destination")).toContainText(/金字|门楣/);
  await lookAt(page, home.look);
  await expect.poll(() => huaqiaoSign(page)).toEqual({ inFrame: true, wide: true, tall: true });
  await expect(page.locator("#stampNow")).toHaveAccessibleName("打卡 · 华侨之家");
  expect(await passport(page)).toEqual(marks);
  await capture(page, info, "149-huaqiao-gold-sign");
});

test("082 从球网边走到综合楼楼外，镜头离开旧墙基", async ({ page }, info) => {
  test.setTimeout(170_000);
  const marks = await begin(page, besideNet);
  await expect(page.locator("#location")).toContainText("东苑球场");
  await select(page, "综合楼", complex.key, /综合楼/);
  await expect(page.locator("#birdDetails")).toContainText("北侧雨棚");
  const end = await follow(page, "综合楼", /^已(?:抵达|到).*综合楼/);
  expect(distance(end, complex.stop)).toBeLessThan(0.65);
  expect(distance(end, complexWall)).toBeGreaterThan(4);
  await expect(page.locator("#location")).toContainText("综合楼");
  await expect(page.locator("#destination")).toContainText("北侧雨棚");
  await lookAt(page, complex.look);
  await expect(page.locator("#stampNow")).toHaveAccessibleName("打卡 · 综合楼");
  expect(await passport(page)).toEqual(marks);
  await capture(page, info, "082-complex-exterior");
});

test("359 联通校图资料只导航到矮挡墙参考点，不借用餐厅印章", async ({ page }, info) => {
  test.setTimeout(165_000);
  const marks = await begin(page, complexWall);
  await select(page, "联通营业厅", unicom.key, "联通营业厅 · 入口待核");
  await expect(page.locator("#birdKind")).toContainText("周边服务资料");
  await expect(page.locator("#birdAlias")).toContainText(unicom.limitation);
  await expect(page.locator("#birdSource")).toHaveText(/2026 年厦大校图/);
  await expect(page.locator("#birdSource")).toHaveAttribute(
    "href",
    "https://map.xmu.edu.cn/#/home?campus=377507",
  );
  await expect(page.locator("#birdPoint")).toHaveText("导航到矮挡墙北端");
  await expect(page.locator("#birdScene")).toBeHidden();
  const arrival = unicom.reference + " · " + unicom.limitation;
  const end = await follow(page, unicom.reference, "已到" + arrival);
  expect(distance(end, unicom.stop)).toBeLessThan(0.65);
  await expect(page.locator("#location")).toContainText(unicom.reference);
  await expect(page.locator("#destination")).toHaveText(arrival);
  await lookAt(page, unicom.look);
  await expect(page.locator("#stampNow")).toBeHidden();
  expect(await passport(page)).toEqual(marks);
  await capture(page, info, "359-unicom-reference");
});

test("P365 用旧编号仍找到矮挡墙窗列外，位置独立于联通", async ({ page }, info) => {
  test.setTimeout(165_000);
  const marks = await begin(page, oldUnicom);
  await select(page, "33616", numbered.key, numbered.name);
  await expect(page.locator("#birdDetails")).toContainText("楼名及入口待核");
  const end = await follow(page, numbered.name, /^已(?:抵达|到).*矮挡墙窗列外/);
  expect(distance(end, numbered.stop)).toBeLessThan(0.65);
  expect(distance(end, unicom.stop)).toBeGreaterThan(6);
  await expect(page.locator("#location")).toContainText("矮挡墙窗列外");
  await expect(page.locator("#destination")).toContainText("楼名及入口待核");
  await lookAt(page, numbered.look);
  await expect(page.locator("#stampNow")).toBeHidden();
  expect(await passport(page)).toEqual(marks);
  await capture(page, info, "365-numbered-building");
});

test("081 由旧 33616 脚点走到东苑餐厅独立的楼外位置", async ({ page }, info) => {
  test.setTimeout(165_000);
  const marks = await begin(page, oldNumbered);
  await select(page, "东苑餐厅", dining.key, /东苑餐厅/);
  await expect(page.locator("#birdDetails")).toContainText("楼外参考");
  await expect(page.locator("#birdDetails")).toContainText(/入口.*待核/);
  const end = await follow(page, "东苑餐厅", /^已(?:抵达|到).*东苑餐厅/);
  expect(distance(end, dining.stop)).toBeLessThan(0.65);
  expect(distance(end, unicom.stop)).toBeGreaterThan(6);
  expect(distance(end, numbered.stop)).toBeGreaterThan(6);
  await expect(page.locator("#location")).toContainText("东苑餐厅");
  await expect(page.locator("#destination")).toContainText(/入口.*待核/);
  await lookAt(page, dining.look);
  await expect(
    page.locator("#stampNow:visible").filter({ hasNotText: /打卡 · 东苑餐厅$/ }),
  ).toHaveCount(0);
  expect(await passport(page)).toEqual(marks);
  await capture(page, info, "081-dongyuan-dining-exterior");
});
