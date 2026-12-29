import { expect, test, type Locator, type Page } from "@playwright/test";
import { walkFromScene } from "../src/pages/home/scene-guide";
import { streetScenes } from "../src/pages/home/street-scenes";
import { fromFront, marketRoad, pawStation, stalls, streetAt } from "../src/pages/home/street-plan";

const market = streetScenes[0]!;
const alley = streetScenes[1]!;
const portrait = { width: 390, height: 844 };
const landscape = { width: 844, height: 390 };
const wait = { timeout: 45000 };
const frame = (page: Page) =>
  page.evaluate(
    () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  );
const district = (page: Page, key: string) =>
  expect(page.locator("#world")).toHaveAttribute("data-street", key, wait);
const choose = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

function checkTouchTarget(action: Locator) {
  return action.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const conflicts = [
      ...document.querySelectorAll(
        "#stick, #pause, #actions button, #onlineDock button, #jump, #controls button",
      ),
    ].filter((e) => {
      if (!e.getClientRects().length || getComputedStyle(e).visibility === "hidden" || e === el)
        return false;
      const r = e.getBoundingClientRect();
      return (
        Math.min(r.right, box.right) - Math.max(r.left, box.left) > 1 &&
        Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top) > 1
      );
    });
    return [
      box.width >= 44 && box.height >= 44,
      box.x >= 0 && box.y >= 0 && box.right <= innerWidth && box.bottom <= innerHeight,
      el === document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2),
      ...conflicts.map((e) => e.id),
    ];
  });
}
async function arrive(page: Page, point: { x: number; z: number }, yaw: number) {
  expect(
    await page.evaluate(({ point, yaw }) => window.game.walkTo(point, yaw), { point, yaw }),
  ).toBe(true);
  await frame(page);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
  );
});
test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

for (const touch of [false, true]) {
  test.describe(touch ? "touch" : "desktop", () => {
    test.use(
      touch
        ? { viewport: portrait, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
        : { viewport: { width: 1440, height: 900 } },
    );
    test("公寓摊位 · 取消、点单、离开与转身", async ({ page }) => {
      test.setTimeout(90000);
      const press = (l: Locator) => (touch ? l.tap() : l.click());
      const action = page.locator("#streetAction");
      const meal = page.locator("#streetMeal");
      const open = () => (touch ? action.tap() : page.keyboard.press("e"));
      await page.goto("/?scene=apartment-market&angle=2&prefetch=0");
      await district(page, "market");
      await expect(page.locator("#sceneName")).toHaveText("手抓饼");
      await expect(action).toBeHidden();
      await press(choose(page, "在此步行"));
      await expect(action).toBeVisible();
      await expect(action).toContainText("点一份手抓饼");
      expect(await checkTouchTarget(action)).toEqual([true, true, true]);
      const start = await page.evaluate(() => ({ ...window.game.player }));
      await open();
      await expect(meal).toBeVisible();
      await expect(meal).toContainText("无需付款");
      await expect(action).toBeHidden();
      if (touch) await press(choose(page, "先逛逛"));
      else await page.keyboard.press("Escape");
      await expect(meal).toHaveCount(0);
      await expect(action).toBeVisible();
      if (touch) {
        await page.setViewportSize(landscape);
        await frame(page);
        expect(await checkTouchTarget(action)).toEqual([true, true, true]);
      }
      await open();
      await expect(meal).toBeVisible();
      expect(await meal.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
      await press(choose(page, "加个蛋"));
      await expect(meal.getByRole("heading")).toHaveText("手抓饼 · 加个蛋");
      await expect(meal.getByRole("status")).toContainText("趁热吃");
      await expect(meal.getByRole("button")).toHaveCount(1);
      await press(choose(page, "拿好，继续逛"));
      await expect(meal).toHaveCount(0);
      await expect(action).toBeVisible();
      const stable = await page.evaluate(() => ({ ...window.game.player }));
      expect(Math.hypot(start.x - stable.x, start.z - stable.z)).toBeLessThan(0.01);
      if (!touch) {
        await page.keyboard.down("w");
        try {
          await page.waitForFunction(
            (p) => Math.hypot(p.x - window.game.player.x, p.z - window.game.player.z) > 0.36,
            start,
            { timeout: 6000 },
          );
        } finally {
          await page.keyboard.up("w");
        }
      }
      for (const i of touch ? [1, 2] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
        const stall = stalls[i]!;
        await arrive(page, fromFront(stall, 0, 2), -stall.yaw);
        await expect(action).toContainText("点一份" + stall.menu[0]);
        if (i === 1 || i === 2) {
          await open();
          await press(choose(page, stall.menu[2]));
          await expect(meal.getByRole("heading")).toHaveText(stall.menu[0] + " · " + stall.menu[2]);
          await expect(meal.getByRole("status")).toContainText(stall.menu[3]);
          await press(choose(page, "拿好，继续逛"));
          await expect(meal).toHaveCount(0);
        }
      }
      await arrive(page, start, Math.PI - stalls[0]!.yaw);
      await expect(action).toBeHidden();
      await arrive(page, streetAt(marketRoad, 16, 1), -stalls[0]!.yaw);
      await expect(action).toBeHidden();
      await expect(meal).toHaveCount(0);
    });
    test("蓝墙 · 护猫计数、按键长按、往返和重入", async ({ page }) => {
      test.setTimeout(85000);
      const action = page.locator("#streetAction");
      const press = (l: Locator) => (touch ? l.tap() : l.click());
      await page.goto("/?scene=dingaozai&angle=2&prefetch=0");
      await district(page, "cats");
      await expect(page.locator("#sceneName")).toHaveText("按一下猫爪");
      await expect(action).toBeHidden();
      await press(choose(page, "在此步行"));
      await expect(action).toBeVisible();
      await expect(action).toContainText("按下护猫爪印");
      expect(await checkTouchTarget(action)).toEqual([true, true, true]);
      if (touch) await action.tap();
      else {
        await page.keyboard.down("e");
        await page.keyboard.down("e");
        await page.keyboard.up("e");
      }
      await expect(action).toContainText("本次 1");
      if (touch) {
        await page.setViewportSize(landscape);
        await frame(page);
        expect(await checkTouchTarget(action)).toEqual([true, true, true]);
      }
      await press(action);
      await expect(action).toContainText("本次 2");
      await expect(page.locator("#notice")).toContainText("第 2 次");
      await arrive(page, fromFront(pawStation, 0, 2.5), Math.PI - pawStation.yaw);
      await expect(action).toBeHidden();
      await arrive(page, fromFront(pawStation, 0, 2.5), -pawStation.yaw);
      await expect(action).toContainText("本次 2");
    });
  });
}

test.describe("移动浏览器工具栏", () => {
  test.use({ viewport: portrait, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  test("保留浏览器工具栏时护猫提示与操作互不遮挡", async ({ page }) => {
    test.setTimeout(90000);
    await page.goto("/?scene=dingaozai&angle=2&prefetch=0");
    await district(page, "cats");
    await choose(page, "在此步行").tap();
    const action = page.locator("#streetAction");
    const notice = page.locator("#notice");
    const overlaps = [];
    // Safari with the URL bar and tab strip expanded leaves only 280 CSS px
    // on an iPhone 14 in landscape. Exercise rotations and the full height too.
    for (const [width, height] of [
      [844, 280],
      [844, 390],
      [812, 275],
      [740, 320],
      [667, 276],
      [568, 260],
      [480, 320],
      [414, 344],
      [390, 430],
      [375, 320],
      [320, 568],
      [375, 600],
      [390, 664],
      [390, 844],
      [768, 1024],
    ] as const) {
      await page.setViewportSize({ width, height });
      await frame(page);
      const target = await checkTouchTarget(action);
      if (target.length !== 3 || !target.every((value) => value === true))
        overlaps.push({ width, height, target });
      await action.tap();
      await expect(notice).toBeVisible();
      await expect(notice).toContainText("轻声路过");
      const bad = await notice.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const conflicts = [];
        if (box.top < 0 || box.left < 0 || box.right > innerWidth || box.bottom > innerHeight)
          conflicts.push("outside viewport");
        for (const other of document.querySelectorAll(
          "#streetAction, #controls button, #onlineDock button, #stick, #actions button, #mapButton, #stampDock button",
        )) {
          if (!other.getClientRects().length || getComputedStyle(other).visibility === "hidden")
            continue;
          const r = other.getBoundingClientRect();
          const w = Math.min(r.right, box.right) - Math.max(r.left, box.left);
          const h = Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top);
          if (w > 1 && h > 1)
            conflicts.push([other.id, box.y, box.bottom, r.y, r.bottom, w, h].join("/"));
        }
        return conflicts;
      });
      if (bad.length) overlaps.push({ width, height, bad });
    }
    expect(overlaps).toEqual([]);
  });
});

test("大南门不下载街区细节，两地各加载一次，车辆优先", async ({ page }) => {
  test.setTimeout(95000);
  const downloads: string[] = [];
  page.on("request", (r) => {
    const file = new URL(r.url()).pathname.split("/").pop()!;
    const match = /^(street-visit|cat-lane|market-stalls)(?:-[\w-]+)?\.(ts|js|css)$/.exec(file);
    if (match) downloads.push(match[1] + (match[2] === "css" ? ".css" : ""));
  });
  await page.goto("/?prefetch=0");
  const world = page.locator("#world");
  const action = page.locator("#streetAction");
  await expect(world).toHaveAttribute("data-buildings", "ready", wait);
  await expect(page.locator("#hud")).toBeVisible();
  await frame(page);
  expect(downloads).toEqual([]);
  const spawn = await page.evaluate(() => ({ ...window.game.player }));
  for (let i = 0; i < 2; i++) {
    const [spot, yaw] = walkFromScene(market, 1);
    await arrive(page, spot, yaw);
    await district(page, "market");
    await expect(action).toContainText("手抓饼");
    expect(downloads.filter((f) => f === "market-stalls")).toHaveLength(1);
    expect(downloads.filter((f) => f === "cat-lane")).toHaveLength(i);
    const [at, facing] = walkFromScene(alley, 1);
    await arrive(page, at, facing);
    await district(page, "cats");
    await expect(action).toContainText("护猫");
    await page.keyboard.press("e");
    await expect(action).toContainText("本次 " + (i + 1));
    await arrive(page, spawn, spawn.yaw);
    await expect(action).toBeHidden();
    await expect(world).not.toHaveAttribute("data-street", /.+/);
  }
  expect(downloads.slice().sort()).toEqual([
    "cat-lane",
    "market-stalls",
    "street-visit",
    "street-visit.css",
  ]);
  await page.keyboard.press("e");
  await expect(world).toHaveAttribute("data-travel", "car");
  await expect(action).toBeHidden();
  await page.keyboard.press("e");
  await expect(world).toHaveAttribute("data-travel", "walk");
  const [spot, yaw] = walkFromScene(market, 1);
  await arrive(page, spot, yaw);
  await expect(action).toBeVisible();
  // Park on the street beside a customer. The car must take priority over ordering.
  const park = streetAt(marketRoad, stalls[0]!.along, -2.46);
  await page.evaluate((p) => {
    window.game.car = { ...p, yaw: p.yaw + Math.PI / 2 };
  }, park);
  await expect(action).toBeHidden();
  await page.keyboard.press("e");
  await expect(world).toHaveAttribute("data-travel", "car");
  await expect(page.locator("#streetMeal")).toHaveCount(0);
  await expect(action).toBeHidden();
});

test("演武路 · 从导览走上桥面再下到西村站", async ({ page }) => {
  test.setTimeout(70000);
  await page.goto("/?scene=dingaozai&angle=9&prefetch=0");
  await district(page, "cats");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", wait);
  await expect(page.locator("#sceneName")).toHaveText("从群贤上天桥");
  await choose(page, "在此步行").click();
  await expect(page.locator("#hud")).toBeVisible();
  const route = await page.evaluate(() => {
    const g = window.game;
    const first = g.relocations;
    const points = [
      [-1160.47, -421.71],
      [-1160.3, -423.2],
      [-1157.1, -451.2],
      [-1183.2, -453.3],
      [-1180.8, -473],
      [-1180.074, -478.956],
      [-1179.87, -480.69],
    ] as const;
    let deck = 0,
      step = 0;
    for (const [x, z] of points) {
      let steps = 0;
      while (Math.hypot(g.player.x - x, g.player.z - z) > 0.16 && ++steps < 560) {
        g.view = Math.atan2(x - g.player.x, g.player.z - z);
        const y = g.height;
        g.tick(1 / 60, 0, 1, true, false);
        step = Math.max(step, Math.abs(y - g.height));
        if (
          g.onBridge &&
          g.player.x < -1162 &&
          g.player.x > -1179 &&
          g.player.z < -448 &&
          g.player.z > -456
        )
          deck++;
      }
      if (steps >= 560) throw Error("失去步行连续性 " + JSON.stringify({ x, z, player: g.player }));
    }
    return {
      deck,
      step,
      resets: g.relocations - first,
      off: !g.onBridge,
      walking: g.walkingOnGround,
    };
  });
  expect(route.deck).toBeGreaterThan(90);
  expect(route.step).toBeLessThan(0.18);
  expect(route).toMatchObject({ resets: 0, walking: true, off: true });
  await frame(page);
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await expect(page.locator("#streetAction")).toBeHidden();
});
