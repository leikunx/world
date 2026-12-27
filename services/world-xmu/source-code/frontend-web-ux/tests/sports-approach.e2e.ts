import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game, type Point } from "../src/pages/home/game";
import type { Front } from "../src/pages/home/public-places";
import { seedSave } from "./local-progress";
import { walkControls } from "./walk-controls";

// Measured game stair axes, independent of the directory and guide data.
const gym = {
  key: "b380564",
  query: "明培馆",
  name: "明培体育馆",
  alias: /明培(?:体育)?馆/,
  access: "馆外 · 右侧楼梯",
  frame: { x: -1140, z: -234, yaw: -0.42 },
  start: { u: 8.5, v: 32 },
  stop: { u: 14.4, v: 29.4 },
};
const pool = {
  key: "b380561",
  query: "王清明游泳馆",
  name: "王清明游泳馆",
  alias: /王清明游泳馆/,
  access: "馆外 · 入口短阶",
  frame: { x: -1240, z: -150, yaw: Math.PI / 2 - 0.54 },
  start: { u: -6.2, v: 22.6 },
  stop: { u: 0, v: 20.4 },
};

type Site = typeof gym;
const angle = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

function point({ x, z, yaw }: Front, { u, v }: { u: number; v: number }) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: x + u * c + v * s, z: z - u * s + v * c };
}

function pose(page: Page, frame: Front) {
  return page.evaluate(({ x, z, yaw }) => {
    const { game, walkCamera } = window;
    const { player, footSupport } = game;
    const m = walkCamera.matrixWorld.elements;
    return {
      ...player,
      u: (player.x - x) * Math.cos(yaw) - (player.z - z) * Math.sin(yaw),
      v: (player.x - x) * Math.sin(yaw) + (player.z - z) * Math.cos(yaw),
      height: game.height,
      support: footSupport?.deck.count ?? null,
      floor: footSupport?.floor ?? 0,
      ground: game.walkingOnGround,
      view: game.view,
      pitch: game.pitch,
      relocations: game.relocations,
      camera: {
        eye: walkCamera.position.toArray(),
        yaw: Math.atan2(-m[8]!, m[10]!),
        pitch: Math.atan2(m[9]!, Math.hypot(m[8]!, m[10]!)),
      },
    };
  }, frame);
}

type Pose = Awaited<ReturnType<typeof pose>>;

async function followFromForecourt(page: Page, site: Site) {
  const from = point(site.frame, site.start);
  const stop = point(site.frame, site.stop);
  const yaw = Math.atan2(stop.x - from.x, from.z - stop.z);
  const game = new Game();
  await seedSave(page, { ...game.snapshot(), player: { ...from, yaw }, view: yaw, pitch: 0.025 });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  const before = await pose(page, site.frame);
  expect(gap(before, from)).toBeLessThan(0.03);
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(site.query);
  await page.locator(`#birdList button[data-key="${site.key}"]`).click();
  await expect(page.locator("#birdName")).toContainText(site.alias);
  await expect(page.locator("#birdKind")).toContainText(site.access);
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready");
  expect(gap(await pose(page, site.frame), before)).toBeLessThan(0.03);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#notice")).toHaveText(
      new RegExp("^已抵达 · " + site.alias.source + "$"),
      { timeout: 25000 },
    );
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await expect(page.locator("#location")).toHaveText(site.name);
  await expect
    .poll(async () => Math.abs(angle((await pose(page, site.frame)).view, -site.frame.yaw)))
    .toBeLessThan(0.1);
  const arrived = await pose(page, site.frame);
  expect(gap(arrived, before)).toBeGreaterThan(5.5);
  expect(gap(arrived, stop)).toBeLessThan(0.6);
  expect(arrived).toMatchObject({
    ground: true,
    floor: 0,
    support: null,
    relocations: before.relocations,
  });
  expect(Math.abs(angle(arrived.camera.yaw, -site.frame.yaw))).toBeLessThan(0.2);
  expect(arrived.pitch).toBeLessThan(-0.1);
  return { before, arrived, move: await walkControls(page, site.frame, false) };
}

async function lookDownFlight(page: Page, at: Pose) {
  const outward = Math.PI - gym.frame.yaw;
  const dx = Math.round(-angle(outward, at.view) / 0.0075);
  const dy = Math.round((0.18 - at.pitch) / 0.005);
  await page.mouse.move(650, 350);
  await page.mouse.down();
  try {
    await page.mouse.move(650 + dx, 350 + dy, { steps: 9 });
  } finally {
    await page.mouse.up();
  }
  await expect.poll(async () => (await pose(page, gym.frame)).camera.pitch).toBeGreaterThan(0.1);
  const faced = await pose(page, gym.frame);
  expect(gap(faced, at)).toBeLessThan(0.03);
  expect(Math.abs(angle(faced.view, outward))).toBeLessThan(0.02);
  expect(Math.abs(angle(faced.camera.yaw, outward))).toBeLessThan(0.2);
  return faced;
}

async function capture(page: Page, info: TestInfo, name: string) {
  await page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 93, scale: "css" });
}

async function attach(info: TestInfo, data: Record<string, unknown>) {
  await info.attach("sports-approach-poses", {
    body: JSON.stringify(data),
    contentType: "application/json",
  });
}

test.use({ viewport: { width: 1360, height: 800 }, reducedMotion: "no-preference" });

test("明培体育馆 · 引导到右阶、登台回看并下行", async ({ page }, info) => {
  test.setTimeout(105000);
  const { before, arrived, move } = await followFromForecourt(page, gym);
  await capture(page, info, "mingpei-right-stair-arrival");
  await move("w", 23.8);
  const lower = await pose(page, gym.frame);
  expect(lower.height).toBeGreaterThan(arrived.height + 0.8);
  expect(lower.support).toBe(12);
  expect(Math.abs(lower.u - 14.4)).toBeLessThan(0.85);
  await expect(page.locator("#location")).toHaveText(gym.name);
  await move("w", 18.15);
  const upper = await pose(page, gym.frame);
  expect(upper.height).toBeGreaterThan(arrived.height + 4.45);
  expect(upper).toMatchObject({
    support: 0,
    floor: 0,
    ground: true,
    relocations: before.relocations,
  });
  await expect(page.locator("#location")).toHaveText(gym.name);

  const outlook = await lookDownFlight(page, upper);
  const steps = await page.evaluate(
    (points) => {
      const { game, walkCamera } = window;
      return points.map(({ x, z }) => {
        const tread = game.walks?.sample(x, z);
        if (!tread) return null;
        return walkCamera.position
          .clone()
          .set(x, tread.y + 0.02, z)
          .project(walkCamera)
          .toArray();
      });
    },
    [19.2, 22.9, 26.16].map((v) => point(gym.frame, { u: 14.4, v })),
  );
  for (const tread of steps) {
    expect(tread).not.toBeNull();
    expect(Math.max(Math.abs(tread![0]!), Math.abs(tread![1]!))).toBeLessThan(0.94);
    expect(Math.abs(tread![2]!)).toBeLessThan(1);
  }
  await capture(page, info, "mingpei-upper-outlook");
  const outward = await walkControls(page, { ...gym.frame, yaw: gym.frame.yaw + Math.PI }, false);
  await outward("w", -21.6);
  const descending = await pose(page, gym.frame);
  expect(descending.height).toBeLessThan(upper.height - 0.9);
  expect(descending).toMatchObject({
    support: 12,
    floor: 0,
    ground: true,
    relocations: before.relocations,
  });
  await expect(page.locator("#location")).toHaveText(gym.name);
  await capture(page, info, "mingpei-descending");
  await attach(info, { before, arrived, lower, upper, outlook, steps, descending });
});

test("王清明游泳馆 · 沿中轴登短阶、止于玻璃并回到外场", async ({ page }, info) => {
  test.setTimeout(105000);
  const { before, arrived, move } = await followFromForecourt(page, pool);
  await capture(page, info, "pool-axis-arrival");
  await move("w", 15.1);
  const stair = await pose(page, pool.frame);
  expect(stair).toMatchObject({
    support: 7,
    floor: 0,
    ground: true,
    relocations: before.relocations,
  });
  expect(stair.height).toBeGreaterThan(arrived.height + 0.2);
  expect(stair.height).toBeLessThan(arrived.height + 0.8);
  expect(Math.abs(stair.u)).toBeLessThan(0.85);
  await expect(page.locator("#location")).toHaveText(pool.name);
  await capture(page, info, "pool-short-stair");

  await move("w", 12.65);
  await page.keyboard.down("w");
  try {
    await expect.poll(async () => (await pose(page, pool.frame)).v).toBeLessThan(12.52);
    await page.waitForFunction(() => window.game.speed === 0);
  } finally {
    await page.keyboard.up("w");
  }
  const glass = await pose(page, pool.frame);
  expect(glass.v).toBeGreaterThan(12.39);
  expect(glass.height - arrived.height).toBeCloseTo(0.91, 1);
  expect(glass).toMatchObject({
    support: 0,
    floor: 0,
    ground: true,
    relocations: before.relocations,
  });
  await expect(page.locator("#location")).toHaveText(pool.name);
  await capture(page, info, "pool-closed-glass");

  await move("s", 19.9);
  const returned = await pose(page, pool.frame);
  expect(returned.height).toBeCloseTo(arrived.height, 2);
  expect(returned).toMatchObject({
    support: null,
    floor: 0,
    ground: true,
    relocations: before.relocations,
  });
  await expect(page.locator("#location")).toHaveText(pool.name);
  await capture(page, info, "pool-forecourt-return");
  await attach(info, { before, arrived, stair, glass, returned });
});
