import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { haiyunWingForKey } from "../src/pages/home/haiyun-wings";
import { seedSave } from "./local-progress";

type Point = { x: number; z: number };
type Entrance = NonNullable<ReturnType<typeof haiyunWingForKey>>;
const courts = [
  {
    number: 8,
    legacy: 28,
    north: "haiyun-8",
    south: "hy-27",
    source: { x: 1217.57, z: -392.89, yaw: -30.51, view: -6.408629257576267, pitch: -0.075 },
    outside: "铁栏外",
    touch: false,
  },
  {
    number: 7,
    legacy: 4,
    north: "haiyun-7",
    south: "hy-3",
    source: { x: 1197.28, z: -453.17, yaw: -27.22, view: -0.5891709862028752, pitch: -0.14 },
    outside: "背侧道路",
    touch: true,
  },
] as const;

const result = (page: Page, key: string) => page.locator(`#birdList button[data-key="${key}"]`);
const activate = (button: Locator, touch: boolean) => (touch ? button.tap() : button.click());

function marks(page: Page) {
  return page.evaluate(() => {
    const passport = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return ((passport.marks ?? []) as { site: string }[]).map(({ site }) => site).sort();
  });
}

function observe(page: Page, door?: Point) {
  return page.evaluate((target) => {
    const { game, walkCamera: camera } = window;
    const { x, z, yaw } = game.player;
    const forward = camera.getWorldDirection(camera.position.clone());
    const dx = target ? target.x - camera.position.x : 0;
    const dz = target ? target.z - camera.position.z : 0;
    const length = Math.hypot(forward.x, forward.z) * Math.hypot(dx, dz);
    return {
      x,
      z,
      yaw,
      view: game.view,
      pitch: game.pitch,
      camera: camera.position.toArray(),
      direction: forward.toArray(),
      alignment: length > 0 ? (forward.x * dx + forward.z * dz) / length : 0,
      relocations: game.relocations,
      walking: game.walkingOnGround,
      floor: game.footSupport?.floor ?? 0,
    };
  }, door);
}

type Pose = Awaited<ReturnType<typeof observe>>;

async function ready(page: Page) {
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 55000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  await page.waitForFunction(() => window.game.speed === 0);
}

async function openDirectory(page: Page, touch: boolean) {
  await activate(page.locator("#pause"), touch);
  await activate(page.locator("#birdOpen"), touch);
  await expect(page.locator("#bird")).toBeVisible();
  return page.getByRole("searchbox", { name: "搜索校园地点" });
}

async function follow(page: Page, touch: boolean, entrance: Entrance) {
  await activate(page.locator("#birdPoint"), touch);
  const guide = page.locator("#target");
  await expect(guide).toHaveAttribute("data-route", "ready", { timeout: 35000 });
  await expect(guide).toContainText(entrance.name);
  await activate(guide, touch);
  await expect(guide).toHaveAttribute("aria-pressed", "true");
  const arrival = () =>
    expect(page.locator("#notice")).toContainText("已抵达 · " + entrance.name, { timeout: 40000 });
  if (touch) {
    const session = await page.context().newCDPSession(page);
    const stick = page.locator("#stick");
    await expect(stick).toBeVisible();
    const box = (await stick.boundingBox())!;
    const finger = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [finger] });
    try {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ ...finger, y: finger.y - box.width * 0.42 }],
      });
      await arrival();
    } finally {
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await session.detach();
    }
  } else {
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    try {
      await arrival();
    } finally {
      await page.keyboard.up("w");
      await page.keyboard.up("Shift");
    }
  }
  await expect(guide).toHaveAttribute("data-route", "");
  await page.waitForFunction(() => window.game.speed === 0);
}

async function turn(page: Page, touch: boolean) {
  const { width, height } = page.viewportSize()!;
  const start = { x: Math.round(width * 0.28), y: Math.round(height * 0.48), id: 1 };
  const end = { ...start, x: start.x + 132 };
  if (touch) {
    const session = await page.context().newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] });
    try {
      await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [end] });
    } finally {
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await session.detach();
    }
  } else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    try {
      await page.mouse.move(end.x, end.y, { steps: 8 });
    } finally {
      await page.mouse.up();
    }
  }
}

function capture(page: Page, info: TestInfo, name: string) {
  return page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 92, scale: "css" });
}

async function checkDoor(
  page: Page,
  info: TestInfo,
  touch: boolean,
  entrance: Entrance,
  samples: Record<string, Pose>,
) {
  const { key, approach, door } = entrance;
  const look = page.locator("#haiyun-door-view");
  await expect(look).toHaveAccessibleName("看入口");
  await expect(look).toHaveAttribute("data-entrance", key);
  await expect(look).toBeVisible();
  const arrival = await observe(page, door);
  expect(Math.hypot(arrival.x - approach.x, arrival.z - approach.z)).toBeLessThan(1.3);
  expect(arrival).toMatchObject({ floor: 0, walking: true });
  samples[key + "-arrival"] = arrival;

  await turn(page, touch);
  const free = await observe(page, door);
  expect(Math.cos(free.view - arrival.view)).toBeLessThan(0.9);
  // Use a second free-look gesture if the first happened to face the door.
  if (free.alignment > 0.86) await turn(page, touch);
  const before = await observe(page, door);
  expect(before.alignment).toBeLessThan(0.9);
  await expect(look).toBeVisible();
  await activate(look, touch);
  await expect.poll(async () => (await observe(page, door)).alignment).toBeGreaterThan(0.91);
  const facing = await observe(page, door);
  expect(facing).toMatchObject({ x: arrival.x, z: arrival.z, relocations: arrival.relocations });
  expect(Math.cos(facing.view - before.view)).toBeLessThan(0.96);
  samples[key + "-facing"] = facing;
  await capture(page, info, key + "-door");

  await turn(page, touch);
  const after = await observe(page, door);
  expect(Math.cos(after.view - facing.view)).toBeLessThan(0.9);
  expect(after).toMatchObject({ x: arrival.x, z: arrival.z, relocations: arrival.relocations });
  samples[key + "-manual"] = after;
}

test("20 · 8 号楼两翼中间保持自由视角且不提供楼门打卡", async ({ page }, info) => {
  test.setTimeout(65000);
  const north = haiyunWingForKey("haiyun-8")!.approach;
  const south = haiyunWingForKey("hy-27")!.approach;
  const player = { x: (north.x + south.x) / 2, z: (north.z + south.z) / 2, yaw: 0.75 };
  await seedSave(page, { ...new Game().snapshot(), player, view: player.yaw, pitch: -0.075 });
  await page.addInitScript(() =>
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
  );
  await page.goto("/?prefetch=0&quality=balanced");
  await ready(page);
  const pose = await observe(page);
  expect(pose).toMatchObject({ walking: true, view: player.yaw });
  expect(Math.hypot(pose.x - player.x, pose.z - player.z)).toBeLessThan(0.3);
  await expect(page.locator("#stampNow")).toBeHidden();
  await expect(page.locator("#haiyun-door-view")).toBeHidden();
  expect(await marks(page)).toEqual([]);
  await capture(page, info, "between-wings");
});

for (const court of courts) {
  const { number, legacy, north, south, source, outside, touch } = court;
  const name = `海韵学生公寓${number}号楼`;
  test.describe(touch ? "触屏" : "桌面", () => {
    test.use(
      touch
        ? { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } }
        : { viewport: { width: 1124, height: 662 } },
    );

    test(`20 · 从${outside}查 ${number} 号楼，跟随进院并看两翼入口`, async ({ page }, info) => {
      test.setTimeout(140000);
      const samples: Record<string, Pose> = {};
      try {
        const { view, pitch, ...player } = source;
        await seedSave(page, { ...new Game().snapshot(), player, view, pitch });
        await page.addInitScript(() =>
          localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
        );
        await page.goto("/?prefetch=0&quality=balanced");
        await ready(page);
        samples.outside = await observe(page);
        expect(Math.hypot(samples.outside.x - source.x, samples.outside.z - source.z)).toBeLessThan(
          0.3,
        );
        await expect(page.locator("#stampNow")).toBeHidden();
        await expect(page.locator("#haiyun-door-view")).toBeHidden();
        expect(await marks(page)).toEqual([]);
        await capture(page, info, "outside");

        const search = await openDirectory(page, touch);
        await search.fill(name);
        await expect(result(page, north)).toContainText(name + " · 北翼");
        await expect(result(page, south)).toContainText(name + " · 南翼");
        await activate(result(page, north), touch);
        await expect(page.locator("#birdName")).toHaveText(name + " · 北翼");
        await expect(page.locator("#birdKind")).toContainText("楼外会合");
        await expect(page.locator("#birdAlias")).toContainText("宿舍门关闭");
        const northEntrance = haiyunWingForKey(north)!;
        await follow(page, touch, northEntrance);
        await checkDoor(page, info, touch, northEntrance, samples);
        expect(samples[north + "-arrival"]!.relocations).toBe(samples.outside.relocations);

        await openDirectory(page, touch);
        await search.fill(`打卡 · 海韵公寓${number}号楼 · 侧翼 ${legacy}`);
        await expect(result(page, north)).toHaveCount(0);
        await activate(result(page, south), touch);
        await expect(page.locator("#birdName")).toHaveText(name + " · 南翼");
        await expect(page.locator("#birdKind")).toContainText("楼外会合");
        await expect(page.locator("#birdRelated")).toHaveAccessibleName("查看北翼楼外会合点");
        await activate(page.locator("#birdWalk"), touch);
        await expect(page.locator("#bird")).toBeHidden({ timeout: 40000 });
        await ready(page);
        await checkDoor(page, info, touch, haiyunWingForKey(south)!, samples);
        const a = samples[north + "-facing"]!;
        const b = samples[south + "-facing"]!;
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2);
        expect(Math.cos(a.view - b.view)).toBeLessThan(-0.7);
        expect(await marks(page)).toEqual([]);
      } finally {
        await info.attach("poses", {
          body: JSON.stringify(samples, null, 2),
          contentType: "application/json",
        });
      }
    });
  });
}
