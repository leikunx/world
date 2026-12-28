import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { Game, type Point } from "../src/pages/home/game";
import { haiyunEastStop } from "../src/pages/home/haiyun-east-stops";
import { seedSave } from "./local-progress";

// R22 recorded this position beside the north windows of E06. Its old stamp
// prompt appeared here, although the three public-facing stairways are south.
const start = { x: 1156.18, z: 384.09, yaw: 23.2 };
const visits = [
  {
    id: "E06",
    key: "seaside-E06",
    title: "窄巷北口 · 横楼外",
    reviewer: { x: 1154.81, z: 401.69 },
  },
  {
    id: "E07",
    key: "seaside-E07",
    title: "窄巷南口 · 西侧长楼外",
    reviewer: { x: 1153.22, z: 454.54 },
  },
  {
    id: "E08",
    key: "seaside-E08",
    title: "窄巷南口 · 东侧长楼外",
    reviewer: { x: 1166.96, z: 459.72 },
  },
] as const;
type Visit = (typeof visits)[number];
const activate = (locator: Locator, touch: boolean) => (touch ? locator.tap() : locator.click());
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

function observe(page: Page, door?: Point) {
  return page.evaluate((target) => {
    const { game, walkCamera: camera } = window;
    const forward = camera.getWorldDirection(camera.position.clone());
    const dx = target ? target.x - camera.position.x : 0;
    const dz = target ? target.z - camera.position.z : 0;
    const scale = Math.hypot(dx, dz) * Math.hypot(forward.x, forward.z);
    return {
      ...game.player,
      height: game.height,
      view: game.view,
      pitch: game.pitch,
      walking: game.walkingOnGround,
      relocations: game.relocations,
      alignment: scale ? (dx * forward.x + dz * forward.z) / scale : 0,
    };
  }, door);
}

function passportSites(page: Page) {
  return page.evaluate(() => {
    const passport = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return ((passport.marks ?? []) as { site: string }[]).map(({ site }) => site).sort();
  });
}

function capture(page: Page, info: TestInfo, name: string) {
  return page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 92, scale: "css" });
}

async function chooseDirectory(page: Page, touch: boolean, visit: Visit, info: TestInfo) {
  await activate(page.locator("#pause"), touch);
  await activate(page.locator("#birdOpen"), touch);
  await expect(page.locator("#bird")).toBeVisible();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(visit.id);
  const row = page.locator(`#birdList button[data-key="${visit.key}"]`);
  await expect(row).toContainText(visit.title);
  await activate(row, touch);
  await expect(page.locator("#birdName")).toHaveText(visit.title);
  await capture(page, info, visit.id + "-directory");
  await activate(page.locator("#birdPoint"), touch);
  await expect(page.locator("#bird")).toBeHidden();
}

async function choosePassport(page: Page, touch: boolean, visit: Visit, info: TestInfo) {
  await activate(page.locator("#passportOpen"), touch);
  const panel = page.locator("#campusPanel");
  await panel.getByRole("searchbox", { name: "搜索打卡点" }).fill(visit.id);
  const row = panel.locator(".cp-ticket").filter({ hasText: visit.title });
  await expect(row).toHaveCount(1);
  await activate(row, touch);
  const walk = panel.getByRole("button", { name: "步行导航", exact: true });
  await expect(panel.getByText(visit.title, { exact: true })).toBeVisible();
  await expect(walk).toBeVisible();
  await expect(panel.getByRole("button", { name: /传送并打卡|点击打卡/ })).toHaveCount(0);
  await capture(page, info, visit.id + "-passport");
  await activate(walk, touch);
  await expect(panel).toBeHidden();
}

async function walkTo(page: Page, touch: boolean, title: string) {
  const guide = page.locator("#target");
  await expect(guide).toHaveAttribute("data-route", "ready", { timeout: 35_000 });
  await expect(guide).toContainText(title);
  await activate(guide, touch);
  await expect(guide).toHaveAttribute("aria-pressed", "true");
  const arrival = () =>
    expect(page.locator("#notice")).toContainText("已到" + title + " · ", { timeout: 55_000 });
  if (touch) {
    const stick = page.locator("#stick");
    await expect(stick).toBeVisible();
    const box = (await stick.boundingBox())!;
    const finger = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
    const session = await page.context().newCDPSession(page);
    try {
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [finger] });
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
    await page.keyboard.down("w");
    try {
      await arrival();
    } finally {
      await page.keyboard.up("w");
    }
  }
  await expect(guide).toHaveAttribute("data-route", "");
  await page.waitForFunction(() => window.game.speed === 0);
}

for (const touch of [false, true]) {
  test.describe(touch ? "竖屏触控" : "桌面键盘", () => {
    test.use({
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1124, height: 662 },
    });

    test("22 · E06 至 E07、E08 逐个走到正面踏步并手动打卡", async ({ page }, info) => {
      test.setTimeout(170_000);
      const poses: Record<string, Awaited<ReturnType<typeof observe>>> = {};
      try {
        await seedSave(page, {
          ...new Game().snapshot(),
          player: start,
          view: -9.31487438829883,
          pitch: -0.125,
        });
        await page.addInitScript(() =>
          localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
        );
        await page.goto("/?prefetch=0&quality=" + (touch ? "mobile" : "balanced"));
        await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
          timeout: 55_000,
        });
        await expect(page.locator("#onlineOpen")).toHaveText("单人");
        const stamp = page.locator("#stampNow");
        const rear = await observe(page);
        poses.rear = rear;
        expect(distance(rear, start)).toBeLessThan(0.3);
        expect(rear.walking).toBe(true);
        await expect(stamp).toBeHidden();
        expect(await passportSites(page)).toEqual([]);
        await capture(page, info, "E06-rear-no-stamp");

        let previous = rear;
        const marks: string[] = [];
        for (const visit of visits) {
          if (visit.id === "E07") await choosePassport(page, touch, visit, info);
          else await chooseDirectory(page, touch, visit, info);
          expect(distance(await observe(page), previous)).toBeLessThan(0.3);
          expect(await passportSites(page)).toEqual(marks);

          await walkTo(page, touch, visit.title);
          const stop = haiyunEastStop(visit.key)!;
          await expect
            .poll(async () => (await observe(page, stop.door)).alignment)
            .toBeGreaterThan(0.78);
          const arrived = await observe(page, stop.door);
          poses[visit.id] = arrived;
          expect(arrived).toMatchObject({ walking: true, relocations: rear.relocations });
          expect(distance(arrived, previous)).toBeGreaterThan(6);
          expect(distance(arrived, stop.walk)).toBeLessThan(0.8);
          expect(distance(arrived, visit.reviewer)).toBeLessThan(4);
          const depth =
            (arrived.x - stop.door.x) * Math.sin(stop.yaw) +
            (arrived.z - stop.door.z) * Math.cos(stop.yaw);
          expect(depth).toBeGreaterThan(stop.front);
          await expect(stamp).toHaveAccessibleName("打卡 · " + visit.title);
          expect(await passportSites(page)).toEqual(marks);
          await capture(page, info, visit.id + "-front");

          await activate(stamp, touch);
          marks.push(visit.key);
          await expect.poll(() => passportSites(page)).toEqual(marks);
          await expect(stamp).toHaveAccessibleName("已打卡 · " + visit.title);
          previous = arrived;
        }
      } finally {
        await info.attach("east-visit-poses", {
          body: JSON.stringify(poses, null, 2),
          contentType: "application/json",
        });
      }
    });
  });
}
