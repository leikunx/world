import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game, type Point } from "../src/pages/home/game";
import {
  qinyeDiningKey,
  qinyeFrame,
  qinyeFront,
  qinyeKey,
  qinyeRestroomKey,
  qinyeStairKey,
  qinyeStairVisit,
} from "../src/pages/home/qinye-front";
import { qinyeFlight } from "../src/pages/home/qinye-landing";
import { seedSave } from "./local-progress";

const diningHall = "勤业餐厅";
const restroom = "勤业餐厅一楼公厕";
const restroomReference = "勤业餐厅楼外参考点";
const restroomHint = "一楼公厕的入口和可用情况待核";
const stair = "勤业餐厅外梯";
const furong3 = { x: -541.39, z: -376.91, yaw: 0.7065027, pitch: 0.025 };
const qinye4 = { x: -396.44, z: -456.79, yaw: 1.493339, pitch: 0.025 };
const [originX, originZ, frameYaw] = qinyeFrame;
const cos = Math.cos(frameYaw);
const sin = Math.sin(frameYaw);
const uphill = -Math.PI / 2 - frameYaw;
const downhill = uphill + Math.PI;
const modelBase = 13.25;
const point = ([x, z]: readonly [number, number]) => ({ x, z });
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z);
const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

async function pose(page: Page) {
  const reading = await page.evaluate(() => {
    const { game, walkCamera } = window;
    const matrix = walkCamera.matrixWorld.elements;
    return {
      ...game.player,
      height: game.height,
      ground: game.walkingOnGround,
      speed: game.speed,
      view: game.view,
      pitch: game.pitch,
      relocations: game.relocations,
      steps: game.footSupport?.deck.count ?? 0,
      platform: game.footSupport?.deck.platform === true,
      cameraYaw: Math.atan2(-matrix[8]!, matrix[10]!),
      cameraPitch: Math.asin(matrix[9]!),
      eye: { x: walkCamera.position.x, y: walkCamera.position.y, z: walkCamera.position.z },
    };
  });
  const dx = reading.x - originX;
  const dz = reading.z - originZ;
  return { ...reading, u: dx * cos - dz * sin, v: dx * sin + dz * cos };
}

type Pose = Awaited<ReturnType<typeof pose>>;

async function begin(page: Page, { x, z, yaw, pitch }: typeof furong3) {
  await seedSave(page, { ...new Game().snapshot(), player: { x, z, yaw }, view: yaw, pitch });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  const start = await pose(page);
  expect(distance(start, { x, z })).toBeLessThan(0.5);
  expect(start.ground).toBe(true);
  return start;
}

async function choose(page: Page, name: string, key: string | RegExp, access: string) {
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(name);
  const first = page.locator("#birdList button").first();
  await expect(first).toHaveAttribute("data-key", key);
  await first.click();
  await expect(page.locator("#birdName")).toHaveText(name);
  await expect(page.locator("#birdKind")).toContainText(access);
}

async function held(page: Page, keys: string[], action: () => Promise<unknown>) {
  for (const key of keys) await page.keyboard.down(key);
  try {
    await action();
  } finally {
    for (const key of [...keys].reverse()) await page.keyboard.up(key);
  }
  await page.waitForFunction(() => Math.abs(window.game.speed) < 0.05);
  return pose(page);
}

async function route(page: Page, start: Pose, button: string, notice: string) {
  const navigate = page.locator("#birdPoint");
  await expect(navigate).toHaveText(button);
  await navigate.click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 35000 });
  expect(distance(await pose(page), start)).toBeLessThan(0.05);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  const arrived = await held(page, ["Shift", "w"], () =>
    expect(page.locator("#notice")).toHaveText(notice, { timeout: 75000 }),
  );
  expect(distance(arrived, start)).toBeGreaterThan(25);
  expect(arrived).toMatchObject({ ground: true, relocations: start.relocations });
}

async function face(page: Page, visit: typeof qinyeFront) {
  await expect
    .poll(async () => {
      const p = await pose(page);
      return Math.abs(turn(p.view, bearing(p, point(visit.look))));
    })
    .toBeLessThan(0.07);
  await expect
    .poll(async () => Math.abs((await pose(page)).pitch - visit.pitch))
    .toBeLessThan(0.025);
}

async function screenshot(page: Page, info: TestInfo, name: string) {
  const path = info.outputPath(name + ".jpg");
  await page.screenshot({ path, scale: "css", quality: 93 });
  await info.attach(name, { path, contentType: "image/jpeg" });
}

function readings(info: TestInfo, data: unknown) {
  return info.attach("foot-and-camera-poses", {
    body: JSON.stringify(data),
    contentType: "application/json",
  });
}

// Measure the sign's lettering and the length of the outer stair in the same frame.
// The screenshot also lets us check the lettering and stair against other scene geometry.
const frontAnchors = [
  { id: "title-left", u: -3.2, y: 7.51, v: 16.5 },
  { id: "title-right", u: 3.2, y: 7.51, v: 16.5 },
  { id: "welcome-left", u: -2, y: 5.83, v: 16.5 },
  { id: "welcome-right", u: 2, y: 5.83, v: 16.5 },
  { id: "stair-top", u: 8.68, y: 4.7, v: 18.95 },
  { id: "stair-middle", u: 12.66, y: 2.74, v: 18.95 },
  { id: "stair-foot", u: 16.31, y: 0.9, v: 18.95 },
].map(({ id, u, y, v }) => ({
  id,
  x: originX + u * cos + v * sin,
  y: modelBase + y,
  z: originZ - u * sin + v * cos,
}));

function frontProjection(page: Page) {
  return page.evaluate((anchors) => {
    const camera = window.walkCamera;
    return anchors.map(({ id, x, y, z }) => {
      const projected = camera.position.clone().set(x, y, z).project(camera);
      return { id, x: projected.x, y: projected.y, z: projected.z };
    });
  }, frontAnchors);
}

async function recordFront(page: Page, info: TestInfo, start: Pose, name: string) {
  await face(page, qinyeFront);
  const front = await pose(page);
  expect(distance(front, point(qinyeFront.walk))).toBeLessThan(0.65);
  expect(front).toMatchObject({ ground: true, steps: 0, platform: false });
  const projection = await frontProjection(page);
  await screenshot(page, info, name);
  await readings(info, { start, front, projection });
  for (const { id, x, y, z } of projection) {
    expect(Math.max(Math.abs(x), Math.abs(y), Math.abs(z)), id).toBeLessThan(1);
  }
}

async function noAutomaticStamp(page: Page) {
  const passport = await page.evaluate(() => ({
    arrival: window.game.stampArrival,
    marks: JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}").marks ?? [],
  }));
  expect(passport.arrival).toBeUndefined();
  expect(passport.marks).toEqual([]);
}

async function walkAlongStair(page: Page, u: number, ascending: boolean) {
  return held(page, ["w"], () =>
    page.waitForFunction(
      ({ frame, u, ascending }) => {
        const [x, z, yaw] = frame;
        const p = window.game.player;
        const localU = (p.x - x) * Math.cos(yaw) - (p.z - z) * Math.sin(yaw);
        return ascending ? localU <= u : localU >= u;
      },
      { frame: qinyeFrame, u, ascending },
      { timeout: 14000 },
    ),
  );
}

async function look(page: Page, yaw: number, pitch: number) {
  const before = await pose(page);
  const dx = -Math.round(turn(before.view, yaw) / 0.0075);
  const dy = Math.round((pitch - before.pitch) / 0.005);
  await page.mouse.move(650, 390);
  await page.mouse.down();
  try {
    await page.mouse.move(650 + dx, 390 + dy, { steps: 8 });
  } finally {
    await page.mouse.up();
  }
  await expect.poll(async () => Math.abs(turn((await pose(page)).view, yaw))).toBeLessThan(0.02);
  await expect
    .poll(async () => Math.abs(turn((await pose(page)).cameraYaw, yaw)))
    .toBeLessThan(0.2);
  return pose(page);
}

test.use({ viewport: { width: 1360, height: 800 }, reducedMotion: "no-preference" });

for (const [name, seed] of [
  ["芙蓉3", furong3],
  ["勤业4", qinye4],
] as const) {
  test(`11-C 从${name}步行到勤业餐厅看清题字与右侧外梯`, async ({ page }, info) => {
    test.setTimeout(150000);
    const start = await begin(page, seed);
    await choose(
      page,
      diningHall,
      new RegExp(`^(?:${qinyeKey}|${qinyeDiningKey})$`),
      "餐厅正面 · 楼外",
    );
    await route(page, start, "步行导航", "已抵达 · " + diningHall);
    await expect(page.locator("#location")).toHaveText(diningHall);
    await recordFront(page, info, start, "dining-hall-front");
  });
}

test("11-C 搜索一楼公厕只导航到勤业餐厅楼外参考点", async ({ page }, info) => {
  test.setTimeout(150000);
  const start = await begin(page, furong3);
  await choose(page, restroom, qinyeRestroomKey, "餐厅楼外 · 公厕入口待核");
  await expect(page.locator("#birdAlias")).toContainText("公厕入口和可用情况待核");
  await expect(page.locator("#birdSource")).toHaveAttribute("href", /\/390036$/);
  await route(page, start, "导航到餐厅楼外", `已到${restroomReference} · ${restroomHint}`);
  await expect(page.locator("#location")).toHaveText(restroomReference);
  await expect(page.locator("#destination")).toContainText(restroomHint);
  await noAutomaticStamp(page);
  await recordFront(page, info, start, "restroom-exterior-reference");
  await expect(page.locator("#notice")).toBeHidden({ timeout: 7000 });
  await expect(page.locator("#destination")).toContainText(restroomHint);
});

test("11-C 导航找勤业餐厅外梯，走上室外平台并沿梯返回", async ({ page }, info) => {
  test.setTimeout(170000);
  const start = await begin(page, qinye4);
  await choose(page, stair, qinyeStairKey, "右侧外梯 · 室外平台");
  await route(page, start, "步行导航", "已抵达 · " + stair);
  await expect(page.locator("#location")).toHaveText(stair);
  await expect(page.locator("#destination")).toContainText("室外平台");
  await face(page, qinyeStairVisit);
  const foot = await pose(page);
  expect(distance(foot, point(qinyeStairVisit.walk))).toBeLessThan(0.65);
  expect(Math.abs(turn(foot.view, uphill))).toBeLessThan(0.075);
  await screenshot(page, info, "stair-foot");

  const climbing = await walkAlongStair(page, 12.4, true);
  expect(climbing).toMatchObject({
    ground: true,
    steps: qinyeFlight.count,
    relocations: start.relocations,
  });
  expect(climbing.height - foot.height).toBeGreaterThan(1);
  const landing = await walkAlongStair(page, 7.35, true);
  expect(landing).toMatchObject({
    ground: true,
    steps: 0,
    platform: true,
    relocations: start.relocations,
  });
  expect(landing.height).toBeCloseTo(17.31, 1);
  expect(landing.height - foot.height).toBeGreaterThan(3);
  expect(Math.abs(landing.v - qinyeFlight.depth)).toBeLessThan(0.7);

  const downView = await look(page, downhill, 0.15);
  expect(distance(downView, landing)).toBeLessThan(0.03);
  expect(downView.height).toBeCloseTo(landing.height, 2);
  expect(downView).toMatchObject({ ground: true, platform: true });
  await screenshot(page, info, "stair-platform-look-down");
  const descending = await walkAlongStair(page, 12.4, false);
  expect(descending).toMatchObject({
    ground: true,
    steps: qinyeFlight.count,
    relocations: start.relocations,
  });
  expect(landing.height - descending.height).toBeGreaterThan(1);
  const returned = await walkAlongStair(page, 19.5, false);
  expect(returned).toMatchObject({
    ground: true,
    steps: 0,
    platform: false,
    relocations: start.relocations,
  });
  expect(Math.abs(returned.v - qinyeFlight.depth)).toBeLessThan(0.7);
  expect(returned.height).toBeCloseTo(foot.height, 0);
  await noAutomaticStamp(page);
  await screenshot(page, info, "stair-return-to-ground");
  await readings(info, { start, foot, climbing, landing, downView, descending, returned });
});
