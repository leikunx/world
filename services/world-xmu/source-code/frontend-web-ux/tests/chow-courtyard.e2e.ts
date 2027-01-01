import { expect, test, type Page } from "@playwright/test";
import { Matrix4, Vector3 } from "three";
import { collegeFrames } from "../src/pages/home/college-scenes";
import { economicsFront } from "../src/pages/home/economics-front";
import { Game, distance, type Point } from "../src/pages/home/game";
import { qunxianGateApproach } from "../src/pages/home/qunxian-passage";
import { terrainHeight } from "../src/pages/home/relief";
import { seedSave } from "./local-progress";

const chow = "邹至庄经济研究院";
const chowKey = "chow-institute";
// Stand 0.8 m behind the recorded reading spot to retain the whole sign on phones.
const chowStop = { x: -1053.08, z: -548.62 };
const library = { x: -772.570567, z: -460.527344 };
const libraryReference = "图书馆楼外参考点";
const gate = qunxianGateApproach.inside;
const yixuan = { x: -991.7, z: -479.6, yaw: 0.1974 };
const starts = [
  { name: "群贤校门", player: { ...gate.point, yaw: gate.awayYaw } },
  { name: "亦玄馆", player: yixuan },
  { name: "图书馆", player: { ...library, yaw: -1.198170334 } },
];

test.use({ viewport: { width: 1124, height: 662 }, reducedMotion: "no-preference" });

function pose(page: Page) {
  return page.evaluate(() => {
    const g = window.game;
    const { x, z } = g.player;
    return { x, z, view: g.view, walking: g.walkingOnGround, relocations: g.relocations };
  });
}

function marks(page: Page) {
  return page.evaluate(
    () => JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}").marks ?? [],
  );
}

async function startWalk(page: Page, player: Point & { yaw: number }) {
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
  const at = await pose(page);
  expect(distance(at, player)).toBeLessThan(0.35);
  expect(at.walking).toBe(true);
}

async function browse(page: Page, query: string) {
  if (!(await page.locator("#bird").isVisible())) {
    await page.locator("#pause").click();
    await page.locator("#birdOpen").click();
  }
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(query);
  return page.locator("#birdList button").first();
}

async function select(page: Page, query: string, title: string | RegExp, key?: string) {
  const result = await browse(page, query);
  if (key) await expect(result).toHaveAttribute("data-key", key);
  await result.click();
  await expect(page.locator("#birdName")).toHaveText(title);
  return result;
}

async function follow(page: Page, goal: Point, destination: string) {
  const before = await pose(page);
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30_000 });
  await expect(target).toHaveAttribute("aria-pressed", "false");
  await expect(target).toContainText(/步行\s+\d+\s*m/);
  await expect(page.locator("#destination")).toContainText(destination);
  expect(distance(await pose(page), before)).toBeLessThan(0.03);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");

  // G faces the route once. Measure automatic turns only while walking.
  const guidedStart = await pose(page);
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#notice")).toContainText(
      new RegExp("^(?:已到|已抵达).*" + destination),
      { timeout: 90_000 },
    );
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  await page.waitForFunction(() => Math.abs(window.game.speed) < 0.05);
  const after = await pose(page);
  expect(after).toMatchObject({ walking: true, relocations: before.relocations });
  expect(distance(after, before)).toBeGreaterThan(25);
  expect(distance(after, goal)).toBeLessThan(0.65);
  return { guidedStart, after };
}

async function signView(page: Page) {
  const [x, z] = collegeFrames.chow;
  // Model plane painted by economics-chow-title in college-economics.ts.
  const sign = { x, y: terrainHeight(x, z) + 4.94, z: z + 3.39 };
  const { view, projection, width, height } = await page.evaluate(() => {
    const camera = window.walkCamera;
    return {
      view: camera.matrixWorldInverse.toArray(),
      projection: camera.projectionMatrix.toArray(),
      width: innerWidth,
      height: innerHeight,
    };
  });
  const matrix = new Matrix4().fromArray(projection).multiply(new Matrix4().fromArray(view));
  const corners = [-1, 1].flatMap((u) =>
    [-1, 1].map((v) =>
      new Vector3(sign.x + u * 2.825, sign.y + v * 0.405, sign.z).applyMatrix4(matrix),
    ),
  );
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  return {
    inFrame: corners.every(
      ({ x, y, z }) => Math.abs(x) < 0.9 && Math.abs(y) < 0.88 && Math.abs(z) < 1,
    ),
    readableWidth: ((Math.max(...xs) - Math.min(...xs)) * width) / 2 >= 115,
    readableHeight: ((Math.max(...ys) - Math.min(...ys)) * height) / 2 >= 10,
  };
}

for (const start of starts) {
  test(`从${start.name}关闭跟随转镜步行，能读到研究院英文牌`, async ({ page }, info) => {
    test.setTimeout(180_000);
    await startWalk(page, start.player);
    await page.locator("#pause").click();
    const turn = page.locator("#followView");
    if ((await turn.getAttribute("aria-pressed")) === "true") await turn.click();
    await expect(turn).toHaveAttribute("aria-pressed", "false");
    await page.locator("#resume").click();

    await select(page, "邹至庄", chow, chowKey);
    const details = page.locator("#birdDetails");
    await expect(details).toContainText("内院");
    await expect(details).toContainText("CHOW INSTITUTE");
    await expect(details).toContainText(/楼外|外观/);
    const { guidedStart, after } = await follow(page, chowStop, chow);
    const turnDuringWalk = after.view - guidedStart.view;
    expect(Math.abs(Math.atan2(Math.sin(turnDuringWalk), Math.cos(turnDuringWalk)))).toBeLessThan(
      0.04,
    );
    await expect(page.locator("#location")).toContainText(chow);
    await expect(page.locator("#destination")).toContainText("CHOW INSTITUTE");
    await expect(page.locator("#center")).toHaveAttribute(
      "aria-label",
      /(?:面向|看).*(?:研究院|英文牌|招牌)/,
    );
    await page.keyboard.press("c");
    await expect
      .poll(() => signView(page))
      .toEqual({
        inFrame: true,
        readableWidth: true,
        readableHeight: true,
      });
    const aimed = await pose(page);
    expect(distance(aimed, after)).toBeLessThan(0.03);
    expect(aimed.relocations).toBe(after.relocations);
    await page.screenshot({ path: info.outputPath("chow-institute.jpg"), quality: 93 });
    await page.locator("#pause").click();
    await expect(turn).toHaveAttribute("aria-pressed", "false");
  });
}

test("经济学院三拱前场、研究院内院与三味咖啡楼外参考分别检索", async ({ page }, info) => {
  test.setTimeout(85_000);
  await startWalk(page, starts[1]!.player);
  await select(page, "经济学院", /经济楼|经济学院/, "b382397");
  await expect(page.locator("#birdDetails")).toContainText("三拱");
  await page.locator("#birdWalk").click();
  await expect(page.locator("#location")).toContainText(/经济楼|经济学院/);
  const front = await pose(page);
  expect(
    Math.hypot(front.x - economicsFront.walk[0], front.z - economicsFront.walk[1]),
  ).toBeLessThan(1);
  expect(Math.hypot(front.x - chowStop.x, front.z - chowStop.z)).toBeGreaterThan(40);
  await page.screenshot({ path: info.outputPath("economics-portico.jpg"), quality: 93 });

  await select(page, "三味咖啡屋", "经济楼三味咖啡屋", "b382397");
  await expect(page.locator("#birdKind")).toContainText("经济楼外参考点");
  await expect(page.locator("#birdAlias")).toContainText("入口未核定");
  await expect(page.locator("#birdWalk")).toContainText("楼外");
  await expect(page.locator("#birdPoint")).toHaveText("导航到楼外");
  await expect(page.locator("#birdScene")).toBeHidden();
  await select(page, chow, chow, chowKey);
  await expect(page.locator("#birdDetails")).toContainText("CHOW INSTITUTE");
});

test("映雪咖啡保留历史资料，映雪一是独立教学楼", async ({ page }, info) => {
  test.setTimeout(75_000);
  await startWalk(page, starts[2]!.player);
  const history = await select(page, "映雪咖啡", "管理学院映雪咖啡厅");
  expect(await history.getAttribute("data-key")).toBeNull();
  const details = page.locator("#birdDetails");
  await expect(details).toContainText("入口待核");
  await expect(details).toContainText("保欣丽英楼（嘉庚一）二楼");
  await expect(details).toContainText("营业状态待核");
  for (const href of [
    "https://zzb.xmu.edu.cn/info/1061/17321.htm",
    "https://sm.xmu.edu.cn/info/1049/43514.htm",
  ]) {
    await expect(details.locator(`a[href="${href}"]`)).toBeVisible();
  }
  for (const selector of ["#birdWalk", "#birdPoint", "#birdScene", "#birdMuseum", "#birdStar"]) {
    await expect(page.locator(selector)).toBeHidden();
  }
  await page.screenshot({ path: info.outputPath("yingxue-coffee-history.jpg"), quality: 92 });

  await select(page, "映雪一", /映雪一/, "b382377");
  await expect(details).not.toContainText("管理学院映雪咖啡厅");
});

test("凤凰花咖啡只引导到图书馆楼外", async ({ page }, info) => {
  test.setTimeout(180_000);
  await startWalk(page, { x: -1053.27, z: -547.74, yaw: -1.3955 });
  const before = await marks(page);
  await select(page, "图书馆凤凰花咖啡屋", "图书馆", "b382413");
  await expect(page.locator("#birdAlias")).toContainText("入口未核定");
  await expect(page.locator("#birdPoint")).toHaveText("导航到楼外");
  await follow(page, library, libraryReference);
  await expect(page.locator("#location")).toHaveText(libraryReference);
  await expect(page.locator("#destination")).toHaveText(
    libraryReference + " · 图书馆凤凰花咖啡屋暂未还原",
  );
  expect(await marks(page)).toEqual(before);
  await page.screenshot({ path: info.outputPath("library-exterior.jpg"), quality: 92 });
});
