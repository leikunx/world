import { expect, test, type Page } from "@playwright/test";
import { Game, type Point } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

const shengnuo = { key: "b389839", name: "材料学院 · 圣诺楼" };
const lingfeng = { key: "b389842", name: "凌峰楼", x: -696.22, z: -682.36 };
const arrival = { x: -656.79, z: -690.56 };
const plaque = { x: -656.33, z: -691.56 };
const handles = { x: -662.65, z: -693.56 };
const towardsDoors = Math.atan2(handles.x - plaque.x, plaque.z - handles.z);

async function start(page: Page, point: Point, yaw: number, neighborStamped = false) {
  const game = new Game();
  game.player = { ...point, yaw };
  game.view = yaw;
  await seedSave(page, game.snapshot());
  await page.addInitScript(
    ({ neighborStamped, site }) => {
      localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
      if (neighborStamped && !localStorage.getItem("siming.passport.v1")) {
        const marks = [{ site, at: Date.now(), together: false }];
        localStorage.setItem("siming.passport.v1", JSON.stringify({ marks }));
      }
    },
    { neighborStamped, site: lingfeng.key },
  );
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
}

const stampedSites = (page: Page) =>
  page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    const marks: { site: string }[] = data.marks ?? [];
    return marks.map(({ site }) => site).sort();
  });

const stamp = (page: Page) => page.locator("#stampNow");
const passport = (page: Page) => page.locator("#campusPanel");
const nearby = (page: Page, name: string) =>
  passport(page).locator("section > .cp-ticket").filter({ hasText: name });

async function atShengnuo(page: Page, marked = false) {
  await expect(page.locator("#location")).toHaveText(shengnuo.name);
  await expect(page.locator("#destination")).toContainText("仅外观");
  await expect(stamp(page)).toHaveAccessibleName(marked ? /^已打卡 · .*圣诺/ : /^打卡 · .*圣诺/);
}

async function standAt(page: Page, point: Point) {
  const landed = await page.evaluate(
    ({ point, yaw }) => {
      const game = window.game;
      if (!game.walkTo(point, yaw)) return Infinity;
      return Math.hypot(game.player.x - point.x, game.player.z - point.z);
    },
    { point, yaw: towardsDoors },
  );
  expect(landed).toBeLessThan(0.5);
}

test("walk from 凌峰楼 to the 圣诺楼 forecourt and select either building's stamp", async ({
  page,
}) => {
  test.setTimeout(100000);
  await start(page, { x: lingfeng.x, z: lingfeng.z }, 0.383);
  await expect(page.locator("#location")).toContainText("凌峰楼");
  const before = await page.evaluate(() => ({
    car: window.game.car,
    relocations: window.game.relocations,
  }));
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  for (const query of ["材料学院", "圣诺楼", "圣诺有色金属研究院大楼"]) {
    await page.locator("#birdSearch").fill(query);
    const result = page.locator("#birdList button").first();
    await expect(result).toContainText("圣诺");
    await result.click();
    await expect(page.locator("#birdName")).toContainText("圣诺");
  }
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 25000 });
  await expect(target).toContainText("圣诺");
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#notice")).toContainText(/已(?:抵达|到).*圣诺/, {
      timeout: 38000,
    });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  const after = await page.evaluate(() => ({
    player: window.game.player,
    car: window.game.car,
    relocations: window.game.relocations,
  }));
  expect(after.car).toEqual(before.car);
  expect(after.relocations).toBe(before.relocations);
  expect(Math.hypot(after.player.x - arrival.x, after.player.z - arrival.z)).toBeLessThan(3);
  await atShengnuo(page);

  for (const point of [plaque, handles]) {
    await standAt(page, point);
    await atShengnuo(page);
  }
  expect(await stampedSites(page)).toEqual([]);
  await stamp(page).click();
  await expect.poll(() => stampedSites(page)).toEqual([shengnuo.key]);
  await atShengnuo(page, true);

  await page.locator("#passportOpen").click();
  await expect(nearby(page, "国光2")).toBeVisible();
  const option = nearby(page, lingfeng.name);
  await expect(option).toBeVisible();
  await option.click();
  await expect(passport(page)).toHaveAttribute("data-section", "site");
  await expect(passport(page).getByText(lingfeng.name, { exact: true })).toBeVisible();
  await passport(page).getByRole("button", { name: "点击打卡", exact: true }).click();
  await expect.poll(() => stampedSites(page)).toEqual([shengnuo.key, lingfeng.key]);
});

test.describe("narrow touchscreen", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 375, height: 664 } });

  test("walk from the plaque to the glass doors with a neighboring stamp already collected", async ({
    page,
  }) => {
    test.setTimeout(80000);
    await start(page, plaque, towardsDoors, true);
    const startAt = await page.evaluate(() => window.game.player);
    expect(Math.hypot(startAt.x - plaque.x, startAt.z - plaque.z)).toBeLessThan(0.5);
    await atShengnuo(page);
    expect(await stampedSites(page)).toEqual([lingfeng.key]);

    const stick = (await page.locator("#stick").boundingBox())!;
    const finger = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 };
    const cdp = await page.context().newCDPSession(page);
    try {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [finger] });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ ...finger, y: finger.y - 37 }],
      });
      await page.waitForFunction(
        ({ x, z }) => Math.hypot(window.game.player.x - x, window.game.player.z - z) < 0.8,
        handles,
        { timeout: 20000 },
      );
    } finally {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await cdp.detach();
    }
    await page.waitForFunction(() => window.game.speed === 0);
    const stoppedAt = await page.evaluate(() => window.game.player);
    expect(Math.hypot(stoppedAt.x - handles.x, stoppedAt.z - handles.z)).toBeLessThan(1);
    await atShengnuo(page);
    await expect(stamp(page)).toBeInViewport({ ratio: 1 });
    await stamp(page).tap();
    await expect.poll(() => stampedSites(page)).toEqual([shengnuo.key, lingfeng.key]);
    await atShengnuo(page, true);

    await page.locator("#passportOpen").tap();
    await expect(nearby(page, "圣诺")).toBeVisible();
    await nearby(page, lingfeng.name).tap();
    await expect(passport(page).getByText(lingfeng.name, { exact: true })).toBeVisible();
    await expect(passport(page).getByText(/首次打卡/)).toBeVisible();
  });
});
