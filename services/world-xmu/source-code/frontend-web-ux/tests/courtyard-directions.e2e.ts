import { expect, test, type Locator, type Page } from "@playwright/test";
import { Game, type Point } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

const northGate = { x: -577.61, z: -549.55, yaw: 3.44 };
const westGap = { x: -621.15, z: -525.65 };
const serviceExterior = { x: -610.57, z: -518.13 };
const dananGates = [
  ["大南北巷北侧石门楼", "幼儿园前街", { x: -569.94, z: -656.76, yaw: 1.97 }],
  ["大南北巷南侧石门楼", "住宅小路", { x: -584.9, z: -621.77, yaw: 1.98 }],
] as const;

async function startAtNorthGate(page: Page) {
  const game = new Game();
  game.player = { ...northGate };
  game.view = northGate.yaw;
  await seedSave(page, game.snapshot());
  await page.goto("/?prefetch=0");
}

async function choose(page: Page, query: string, key: string, touch = false) {
  const press = async (locator: Locator) => {
    if (touch) await locator.tap();
    else await locator.click();
  };
  if (!(await page.locator("#bird").isVisible())) {
    await press(page.locator("#pause"));
    await press(page.locator("#birdOpen"));
  }
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(query);
  await press(page.locator(`#birdList button[data-key="${key}"]`));
}

const currentPlayer = (page: Page) => page.evaluate(() => window.game.player);
const stampSites = (page: Page) =>
  page.evaluate(() => {
    const marks: { site: string }[] =
      JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}").marks ?? [];
    return marks.map((mark) => mark.site);
  });

async function expectGate(page: Page, name: string, direction: string) {
  await expect(page.locator("#location")).toHaveText(name, { timeout: 30000 });
  await expect(page.locator("#destination")).toContainText("游戏内闭门");
  await expect(page.locator("#destination")).toContainText(direction);
  await expect(page.locator("#stampNow")).toHaveAttribute("hidden", "");
}

async function expectNear(page: Page, point: Point, margin: number) {
  await expect
    .poll(async () => {
      const p = await currentPlayer(page);
      return Math.hypot(p.x - point.x, p.z - point.z);
    })
    .toBeLessThan(margin);
}

async function followThroughWestGap(page: Page, arrival: RegExp) {
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30000 });
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(
      (gap) => Math.hypot(window.game.player.x - gap.x, window.game.player.z - gap.z) < 1.35,
      westGap,
      { timeout: 35000 },
    );
    await expect(page.locator("#notice")).toHaveText(arrival, { timeout: 35000 });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
}

test("closed courtyard gates identify the street side and the service route uses the west gap both ways", async ({
  page,
}) => {
  test.setTimeout(150000);
  await startAtNorthGate(page);
  const marks = await stampSites(page);
  await expectGate(page, "丰庭园区北院门", "栏杆缺口");

  await choose(page, "便民", "b390917");
  await expect(page.locator("#birdName")).toHaveText("丰庭片区便民服务站");
  await expect(page.locator("#birdKind")).toContainText("服务站入口待核");
  await expect(page.locator("#birdAlias")).toHaveText(
    /丰庭物业服务处（丰庭4-107室）.*西侧通道.*北院两扇门关闭/,
  );
  await expect(page.locator("#birdSource")).toHaveAttribute("href", /\/285522\.htm$/);
  await page.getByRole("button", { name: "导航到丰庭4楼外", exact: true }).click();
  await followThroughWestGap(page, /已到丰庭4楼外参考点.*服务站入口待核/);
  await expect(page.locator("#location")).toHaveText("丰庭4楼外参考点");
  await expect(page.locator("#destination")).toContainText("服务站入口待核");
  await expectNear(page, serviceExterior, 0.65);
  expect(await stampSites(page)).toEqual(marks);

  await choose(page, "丰庭北院小门", "courtyard-377");
  await expect(page.locator("#birdKind")).toContainText("游戏内闭门");
  await page.getByRole("button", { name: "步行导航", exact: true }).click();
  await followThroughWestGap(page, /已抵达.*丰庭园区北院小门/);
  await expectGate(page, "丰庭园区北院小门", "栏杆缺口");
  expect(await stampSites(page)).toEqual(marks);

  for (const [name, direction, pose] of dananGates) {
    // Stage a street-side pose without a selected directory destination.
    expect(await page.evaluate((p) => window.game.walkTo(p, p.yaw), pose)).toBe(true);
    await expectNear(page, pose, 0.65);
    await expectGate(page, name, direction);
    expect(await stampSites(page)).toEqual(marks);
  }
});

test.describe("touch courtyard directory", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("a reference-only service has no travel actions and Fengting offers both outside actions", async ({
    page,
  }) => {
    test.setTimeout(85000);
    await startAtNorthGate(page);
    const marks = await stampSites(page);
    await expectGate(page, "丰庭园区北院门", "栏杆缺口");
    await choose(page, "芙蓉片区便民服务站", "b389895", true);
    await expect(page.locator("#birdName")).toHaveText("芙蓉片区便民服务站");
    await expect(page.locator("#birdAlias")).toHaveText(/芙蓉10安防岗亭.*游戏内未还原服务点/);
    await expect(page.locator("#birdWalk")).toBeHidden();
    await expect(page.locator("#birdPoint")).toBeHidden();
    await expect(page.getByRole("link", { name: /后勤集团住宿指南/ })).toBeVisible();

    await choose(page, "便民", "b390917", true);
    await page.getByRole("button", { name: "导航到丰庭4楼外", exact: true }).tap();
    const target = page.locator("#target");
    await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30000 });
    await target.tap();
    await expect(target).toHaveAttribute("aria-pressed", "true");
    await expectNear(page, northGate, 0.65);

    await choose(page, "便民", "b390917", true);
    await page.getByRole("button", { name: "在丰庭4楼外步行", exact: true }).tap();
    await expect(page.locator("#location")).toHaveText("丰庭4楼外参考点", { timeout: 20000 });
    await expect(page.locator("#destination")).toContainText("服务站入口待核");
    await expectNear(page, serviceExterior, 0.25);
    expect(await stampSites(page)).toEqual(marks);
  });
});
