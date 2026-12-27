import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { Game, type Point } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

const yifuExterior = { x: -625.8391, z: -405.3545 };
const yifuCanopy = { x: -631.6613, z: -407.9266 };
const keliExterior = { x: -627.7428, z: -465.0361 };
const jingxianExterior = { x: -521.6626, z: -469.201 };

async function seedStreet(page: Page, player: Game["player"]) {
  const game = new Game();
  game.player = { ...player };
  game.view = player.yaw;
  await seedSave(page, game.snapshot());
  await page.goto("/?prefetch=0");
}

const press = (control: Locator, touch: boolean) => (touch ? control.tap() : control.click());

async function choose(page: Page, query: string, key: string, touch = false) {
  if (!(await page.locator("#bird").isVisible())) {
    await press(page.locator("#pause"), touch);
    await press(page.locator("#birdOpen"), touch);
  }
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(query);
  await press(page.locator(`#birdList button[data-key="${key}"]`), touch);
}

function pose(page: Page) {
  return page.evaluate(() => {
    const { x, z } = window.game.player;
    return { x, z, relocations: window.game.relocations };
  });
}

function stamps(page: Page) {
  return page.evaluate(() => {
    const marks: { site: string }[] =
      JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}").marks ?? [];
    return marks.map((mark) => mark.site);
  });
}

async function expectExterior(page: Page, name: string, point: Point) {
  await expect(page.locator("#location")).toHaveText(name, { timeout: 16000 });
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
  const player = await pose(page);
  expect(Math.hypot(player.x - point.x, player.z - point.z)).toBeLessThan(0.65);
}

async function keyboardForward(page: Page, arrive: () => Promise<void>) {
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await arrive();
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
}

async function joystickForward(page: Page, arrive: () => Promise<void>) {
  const stick = page.locator("#stick");
  await expect(stick).toBeVisible();
  const box = (await stick.boundingBox())!;
  const x = Math.ceil(box.x + box.width / 2) + 0.5;
  const y = Math.ceil(box.y + box.height / 2) + 0.5;
  const session = await page.context().newCDPSession(page);
  try {
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y, id: 1 }],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: y - box.width * 0.38, id: 1 }],
    });
    await arrive();
  } finally {
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await session.detach();
  }
}

async function follow(page: Page, name: string, arrival: RegExp, touch = false) {
  const before = await pose(page);
  await press(page.locator("#birdPoint"), touch);
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 25000 });
  await expect(target).toContainText(name);
  expect(await pose(page)).toEqual(before);
  if (touch) await target.tap();
  else await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  const arrived = () => expect(page.locator("#notice")).toHaveText(arrival, { timeout: 35000 });
  if (touch) await joystickForward(page, arrived);
  else await keyboardForward(page, arrived);
  await page.waitForFunction(() => window.game.speed === 0);
  expect((await pose(page)).relocations).toBe(before.relocations);
}

async function faceYifuCanopy(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(({ x, z }) => {
        const { player, view } = window.game;
        const bearing = Math.atan2(x - player.x, player.z - z);
        return Math.cos(view - bearing);
      }, yifuCanopy),
    )
    .toBeGreaterThan(0.98);
}

function photo(page: Page, info: TestInfo, name: string) {
  return page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 90, scale: "css" });
}

async function expectShopCard(page: Page, name: string, id: string) {
  await expect(page.locator("#birdName")).toHaveText(name);
  await expect(page.locator("#birdKind")).toHaveText(/楼外参考.*入口待核/);
  await expect(page.locator("#birdAlias")).toContainText("店面未还原");
  await expect(page.locator("#birdSource")).toHaveAttribute("href", new RegExp("/" + id + "$"));
}

test("Yifu's front sign is on the building arrival and a washroom search ends outdoors", async ({
  page,
}, info) => {
  test.setTimeout(85000);
  await seedStreet(page, { x: -636.71, z: -504.18, yaw: 2.7 });
  await choose(page, "逸夫楼", "b382466");
  await expect(page.locator("#birdName")).toHaveText("逸夫楼");
  await follow(page, "逸夫楼", /已抵达.*逸夫楼/);
  await expectExterior(page, "逸夫楼", yifuExterior);
  await faceYifuCanopy(page);
  await photo(page, info, "yifu-building-arrival");

  const savedStamps = await stamps(page);
  await choose(page, "逸夫楼洗手间", "p389974");
  await expect(page.locator("#birdName")).toHaveText("逸夫楼洗手间");
  await expect(page.locator("#birdKind")).toContainText("仅到逸夫楼外");
  await expect(page.locator("#birdAlias")).toContainText("室内位置未还原");
  await expect(page.locator("#birdSource")).toHaveAttribute("href", /\/389974$/);
  await expect(page.locator("#birdPoint")).toHaveText("导航到逸夫楼外");
  await page.getByRole("button", { name: "在逸夫楼外步行", exact: true }).click();
  await expect(page.locator("#notice")).toHaveText(/已到逸夫楼外.*室内位置未还原/);
  await expectExterior(page, "逸夫楼", yifuExterior);
  await expect(page.locator("#destination")).toContainText("洗手间室内位置未还原");
  await faceYifuCanopy(page);
  await photo(page, info, "yifu-washroom-exterior");
  expect(await stamps(page)).toEqual(savedStamps);

  await page.keyboard.down("s");
  try {
    await page.waitForFunction(
      (start) => {
        const p = window.game.player;
        return Math.hypot(p.x - start.x, p.z - start.z) > 5.5;
      },
      yifuExterior,
      { timeout: 10000 },
    );
  } finally {
    await page.keyboard.up("s");
  }
  await expect(page.locator("#destination")).not.toContainText("洗手间室内位置未还原");
  await expect(page.locator("#location")).not.toContainText("洗手间");

  await choose(page, "AED（逸夫楼大堂入口右侧）", "p422817");
  await expect(page.locator("#birdAlias")).toHaveText(
    "游戏仅标示附近楼宇，急救设备位置请查看厦大校图和现场标识。",
  );
  await expect(page.locator("#birdPoint")).toBeHidden();
  await expect(page.locator("#birdWalk")).toHaveText("在楼外步行");
  await choose(page, "逸夫楼咖啡厅", "b382466");
  await expect(page.locator("#birdAlias")).toHaveText(/逸夫楼咖啡厅.*待核.*大堂外参考点/);
});

test("the Keli supermarket and souvenir shop keep their records and share only the outside approach", async ({
  page,
}, info) => {
  test.setTimeout(70000);
  await seedStreet(page, { x: -581.21, z: -450.23, yaw: 0.074 });
  const savedStamps = await stamps(page);
  await choose(page, "克立楼买水", "p394528");
  await expectShopCard(page, "克立楼超市", "394528");
  await expect(page.locator("#birdAlias")).toHaveText(/可进店的超市.*芙蓉5超市.*芙蓉6超市/);
  await expect(page.locator("#birdPoint")).toHaveText("导航到克立楼外");
  await follow(page, "克立楼超市", /已到克立楼外参考点.*超市店面未还原.*入口待核/);
  await expectExterior(page, "克立楼", keliExterior);
  await expect(page.locator("#destination")).toHaveText(/超市店面未还原.*去芙蓉5超市.*可进店/);
  await expect(page.locator("#target")).toHaveAttribute("data-route", "next");
  const here = await pose(page);
  await page.locator("#target").click();
  await expect(page.locator("#target")).toContainText("芙蓉5超市");
  await expect(page.locator("#target")).toHaveAttribute("data-route", "ready", { timeout: 25000 });
  expect(await pose(page)).toEqual(here);
  expect(await stamps(page)).toEqual(savedStamps);

  await choose(page, "克立楼文创", "p394529");
  await expectShopCard(page, "校园文创产品店（克立楼）", "394529");
  await page.getByRole("button", { name: "在克立楼外步行", exact: true }).click();
  await expect(page.locator("#notice")).toHaveText(/已到克立楼外参考点.*文创店.*入口待核/);
  await expectExterior(page, "克立楼", keliExterior);
  await expect(page.locator("#destination")).toHaveText(/文创店.*入口待核/);
  expect(await stamps(page)).toEqual(savedStamps);

  await choose(page, "克立楼", "b382480");
  await expect(page.locator("#birdName")).toHaveText("克立楼");
  await expect(page.locator("#birdSource")).toHaveAttribute("href", /\/382480$/);
  await page.locator("#birdWalk").click();
  await expect(page.locator("#notice")).toHaveText(/已抵达.*克立楼/);
  await expectExterior(page, "克立楼", keliExterior);
  await expect(page.locator("#destination")).not.toContainText("入口待核");
  await photo(page, info, "keli-building-arrival");
});

test.describe("touch facility directory", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("the Jingxian bookshop search leads to the host exterior by touch", async ({ page }) => {
    test.setTimeout(65000);
    await seedStreet(page, { x: -525.99, z: -442.35, yaw: 4.295 });
    const savedStamps = await stamps(page);
    await choose(page, "敬贤二书店", "p394533", true);
    await expectShopCard(page, "南强书苑（敬贤二）", "394533");
    await expect(page.locator("#birdPoint")).toHaveText("导航到敬贤2楼外");
    await follow(page, "南强书苑", /已到敬贤2楼外参考点.*南强书苑店面未还原.*入口待核/, true);
    await expectExterior(page, "敬贤2", jingxianExterior);
    await expect(page.locator("#destination")).toContainText("入口待核");
    expect(await stamps(page)).toEqual(savedStamps);
  });
});
