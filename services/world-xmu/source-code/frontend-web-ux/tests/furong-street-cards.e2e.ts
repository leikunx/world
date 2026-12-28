import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { furongHomeVisit } from "../src/pages/home/furong-homes";
import { Game, type Point } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

type Exterior = { key: string; name: string; stand: Point; look: Point };

const passportKey = "siming.passport.v1";
const point = ([x, z]: [number, number]) => ({ x, z });
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const row = (page: Page, key: string) => page.locator(`#birdList button[data-key="${key}"]`);
const search = (page: Page) => page.getByRole("searchbox", { name: "搜索校园地点" });

const references = [
  {
    key: "p390933",
    name: "芙蓉6药店",
    queries: ["芙蓉6药店", "芙蓉6药店（药店）"],
    status: "楼外参考 · 药店入口待核",
    related: "查看芙蓉6楼外",
    building: furongHomeVisit("b389914")!,
  },
  {
    key: "p391221",
    name: "移动营业厅",
    queries: ["移动营业厅", "中国移动"],
    status: "附近参照 · 营业厅入口待核",
    related: "查看芙蓉5楼外参照",
    building: furongHomeVisit("b389897")!,
  },
];

const storefronts = [
  {
    key: "p391212",
    name: "电信营业厅",
    queries: ["电信营业厅", "中国电信"],
    stand: { x: -245.261, z: -112.372 },
    look: { x: -246.706, z: -116.38 },
  },
  {
    key: "场所-405",
    name: "芙蓉餐厅转角茶饮店",
    queries: ["芙蓉餐厅转角茶饮店", "转角茶饮店"],
    stand: { x: -237.792, z: -125.27 },
    look: { x: -240.878, z: -124.157 },
  },
];

async function enter(page: Page, start: Point & { yaw: number }) {
  await seedSave(page, { ...new Game().snapshot(), player: start, view: start.yaw, daylight: 0 });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#hud")).toBeVisible();
}

async function openMap(page: Page) {
  if (await page.locator("#bird").isVisible()) return;
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await expect(page.locator("#bird")).toBeVisible();
}

async function choose(page: Page, card: { key: string; name: string }, query: string) {
  await openMap(page);
  await search(page).fill(query);
  await expect(row(page, card.key)).toHaveCount(1);
  await row(page, card.key).click();
  await expect(page.locator("#birdName")).toHaveText(card.name);
}

function state(page: Page) {
  return page.evaluate(() => {
    const game = window.game;
    const { x, z } = game.player;
    return { x, z, relocations: game.relocations };
  });
}

function marks(page: Page) {
  return page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? "{}").marks ?? [],
    passportKey,
  );
}

async function exterior(page: Page, site: Exterior, info: TestInfo, historical = false) {
  const before = await state(page);
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30000 });
  await expect(target).toContainText(site.name);
  expect(await state(page)).toEqual(before);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(
      ({ x, z }) => Math.hypot(window.game.player.x - x, window.game.player.z - z) > 1,
      before,
      { timeout: 12000 },
    );
    await page.waitForFunction(
      ({ x, z }) =>
        Math.hypot(window.game.player.x - x, window.game.player.z - z) < 0.85 &&
        document.getElementById("target")?.getAttribute("aria-pressed") !== "true",
      site.stand,
      { timeout: 50000 },
    );
  } finally {
    await page.keyboard.up("w");
  }

  if (historical) {
    const notice = page.locator("#notice");
    await expect(notice).toContainText("历史门面");
    await expect(notice).toContainText(site.name);
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await expect(page.locator("#location")).toHaveText(site.name);
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
  const at = await page.evaluate(() => {
    const game = window.game;
    const { x, z } = game.player;
    return {
      x,
      z,
      floor: game.footSupport?.floor ?? 0,
      room: game.walks?.roomAt(x, z, game.height)?.code ?? null,
      blocked: game.solid(x, z, 0.3),
      relocations: game.relocations,
    };
  });
  expect(distance(at, site.stand), site.name).toBeLessThan(1);
  expect(at.floor).toBe(0);
  expect(at.room).toBeNull();
  expect(at.blocked).toBe(false);
  expect(at.relocations).toBe(before.relocations);
  await expect
    .poll(() =>
      page.evaluate(({ x, z }) => {
        const { game } = window;
        const bearing = Math.atan2(x - game.player.x, game.player.z - z);
        return Math.cos(game.view - bearing);
      }, site.look),
    )
    .toBeGreaterThan(0.999);
  await expect
    .poll(() =>
      page.evaluate(({ x, z }) => {
        const { walkCamera } = window;
        const dx = x - walkCamera.position.x;
        const dz = z - walkCamera.position.z;
        const m = walkCamera.matrixWorld.elements;
        return -(dx * m[8]! + dz * m[10]!) / Math.hypot(dx, dz);
      }, site.look),
    )
    .toBeGreaterThan(0.9);
  await page.screenshot({ path: info.outputPath(`${site.key}-exterior.png`) });
  return at;
}

test.use({ viewport: { width: 1124, height: 662 }, reducedMotion: "no-preference" });

test("15 street cards · pharmacy and mobile references stay distinct from their walkable buildings", async ({
  page,
}, info) => {
  test.setTimeout(145000);
  await enter(page, { x: -342.04, z: -87.32, yaw: -0.4 });
  const arrivals: Point[] = [];
  for (const card of references) {
    const before = await state(page);
    const book = await marks(page);
    for (const query of card.queries) {
      await choose(page, card, query);
      await expect(page.locator("#birdKind")).toContainText(card.status);
      const source = page.locator("#birdSource");
      await expect(source).toBeVisible();
      await expect(source).toHaveAttribute("href", new RegExp(`/poi/${card.key.slice(1)}$`));
      await expect(page.locator("#birdAlias")).toContainText("营业状态待核");
      await expect(page.locator("#birdWalk")).toBeHidden();
      await expect(page.locator("#birdPoint")).toBeHidden();
      await expect(page.locator("#birdScene")).toBeHidden();
      expect(await state(page)).toEqual(before);
      expect(await marks(page)).toEqual(book);
    }
    await page.screenshot({ path: info.outputPath(`${card.key}-card.png`) });
    const related = page.locator("#birdRelated");
    await expect(related).toHaveAccessibleName(card.related);
    await related.click();
    await expect(page.locator("#bird")).toBeVisible();
    await expect(page.locator("#birdName")).toHaveText(card.building.name);
    await expect(page.locator("#birdKind")).toContainText("宿舍 · 楼外连廊");
    expect(await state(page)).toEqual(before);
    expect(await marks(page)).toEqual(book);
    const building = {
      ...card.building,
      stand: point(card.building.walk),
      look: point(card.building.look),
    };
    arrivals.push(await exterior(page, building, info));
  }
  expect(distance(arrivals[0]!, arrivals[1]!)).toBeGreaterThan(4);
});

test("15 street cards · one Furong Canteen and two separately walkable historical storefronts", async ({
  page,
}, info) => {
  test.setTimeout(170000);
  await enter(page, { x: -280.45, z: -93.86, yaw: -0.15 });
  await openMap(page);
  for (const query of ["芙蓉餐厅", "芙蓉小吃"]) {
    await search(page).fill(query);
    await expect(row(page, "b389962")).toHaveCount(1);
    await expect(row(page, "p389982")).toHaveCount(0);
    const titles = await page
      .locator("#birdList button[data-key]")
      .evaluateAll((buttons) => buttons.map((button) => button.firstChild?.textContent?.trim()));
    expect(titles.filter((title) => title === "芙蓉餐厅")).toHaveLength(1);
  }
  await search(page).fill("芙蓉餐厅三楼公厕");
  await expect(row(page, "p390038")).toHaveCount(1);

  const arrivals: { point: Point; bearing: number }[] = [];
  for (const site of storefronts) {
    for (const query of site.queries) {
      await choose(page, site, query);
      await expect(page.locator("#birdKind")).toContainText("历史门面 · 仅外观");
      await expect(page.locator("#birdAlias")).toContainText(/待核/);
    }
    const book = await marks(page);
    const at = await exterior(page, site, info, true);
    expect(await marks(page)).toEqual(book);
    const bearing = await page.evaluate(() => window.game.view);
    arrivals.push({ point: at, bearing });
  }
  const [courtyard, corner] = arrivals;
  expect(distance(courtyard!.point, corner!.point)).toBeGreaterThan(10);
  expect(Math.abs(Math.sin(courtyard!.bearing - corner!.bearing))).toBeGreaterThan(0.8);
});
