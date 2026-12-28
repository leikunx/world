import { expect, test, type Page } from "@playwright/test";
import { distance, Game } from "../src/pages/home/game";
import { borePoint, boreStation } from "../src/pages/home/mural-space";
import { tunnelFloor } from "../src/pages/home/relief";
import { seedSave } from "./local-progress";

const logistics = {
  key: "b390010",
  query: "后勤综合楼",
  name: "后勤综合楼",
  label: "西口上盖 · 楼门待核",
  hint: "上楼路线与办事入口待核",
  source: "https://map.xmu.edu.cn/#/detail/fireBound/390010",
};
const archive = "芙蓉隧道惜夕湾咖啡屋";
const services = /后勤综合楼|芙蓉隧道公厕|惜夕湾/;
const sides = [
  {
    side: "西",
    key: "p389976",
    start: { x: -207.2, z: -107.01, yaw: 0.08880082 },
    stop: { x: -208.476, z: -116.203 },
  },
  {
    side: "东",
    key: "p389978",
    start: { x: 835.32, z: -175.01, yaw: -0.32326424 },
    stop: { x: 820.227, z: -186.423 },
  },
] as const;

test.use({ viewport: { width: 1124, height: 662 }, reducedMotion: "no-preference" });

function state(page: Page) {
  return page.evaluate(() => {
    const { game } = window;
    return {
      ...game.player,
      height: game.height,
      view: game.view,
      walking: game.walkingOnGround,
      underground: game.underground,
      relocations: game.relocations,
      stampArrival: game.stampArrival,
      marks: JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}").marks ?? [],
    };
  });
}

async function openDirectory(page: Page) {
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await expect(page.locator("#bird")).toBeVisible();
}

async function noVisitActions(page: Page) {
  for (const id of ["birdWalk", "birdPoint", "birdScene", "birdMuseum"]) {
    await expect(page.locator(`#${id}`)).toBeHidden();
  }
}

async function checkReference(page: Page, card: typeof logistics) {
  await page.locator("#birdSearch").fill(card.query);
  await page.locator(`#birdList button[data-key="${card.key}"]`).click();
  await expect(page.locator("#birdName")).toHaveText(card.name);
  await expect(page.locator("#birdKind")).toContainText(card.label);
  await expect(page.locator("#birdAlias")).toContainText(card.hint);
  await expect(page.locator("#birdSource")).toBeVisible();
  await expect(page.locator("#birdSource")).toHaveAttribute("href", card.source);
  await noVisitActions(page);
}

async function checkHistory(page: Page) {
  for (const query of ["惜夕湾", archive]) {
    await page.locator("#birdSearch").fill(query);
    await page.locator("#birdList button").filter({ hasText: archive }).click();
    await expect(page.locator("#birdName")).toHaveText(archive);
    await expect(page.locator("#birdKind")).toHaveText("隧道支线旧址 · 位置待核");
    await expect(page.locator("#birdAlias")).toContainText("支线入口待核");
    await expect(page.locator("#birdAlias")).toContainText("已成往事");
    await expect(page.locator("#birdSourceMore")).toHaveAttribute(
      "href",
      "https://archt.xmu.edu.cn/info/1161/12533.htm",
    );
    const source = page.locator("#birdSource");
    await expect(source).toBeVisible();
    await expect(source).toHaveAttribute("href", "https://tw.xmu.edu.cn/info/1061/9265.htm");
    await noVisitActions(page);
    await expect(page.locator("#birdRelated")).toBeHidden();
    await expect(page.locator("#birdStar")).toBeHidden();
    await expect(page.locator("#birdLabels").getByText(archive, { exact: true })).toHaveCount(0);
  }
}

async function selectPortal(page: Page, portal: string) {
  const related = page.locator("#birdRelated");
  await expect(related).toHaveText("查看" + portal);
  await related.click();
  await expect(page.locator("#birdName")).toHaveText(portal);
  await expect(page.locator("#birdWalk")).toBeVisible();
  await expect(page.locator("#birdPoint")).toBeVisible();
}

async function noFalseVisit(page: Page) {
  await expect(page.locator("#notice")).not.toContainText(services);
  await expect(page.locator("#destination")).not.toContainText(services);
  await expect(page.locator("#stampNow")).not.toContainText(services);
  expect(await state(page)).toMatchObject({ marks: [], stampArrival: undefined });
}

async function walkForward(page: Page, until: () => Promise<unknown>) {
  await page.keyboard.down("w");
  try {
    await until();
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => Math.abs(window.game.speed) < 0.05);
}

for (const { side, key, start, stop } of sides) {
  const portal = `芙蓉隧道${side}口`;
  test(`16 · ${side}口设施资料与洞口步行导航各自独立`, async ({ page }, info) => {
    test.setTimeout(115_000);
    await page.addInitScript(() => {
      localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    });
    await seedSave(page, { ...new Game().snapshot(), player: start, view: start.yaw });
    await page.goto("/?prefetch=0&quality=high");
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
      timeout: 45_000,
    });
    await expect(page.locator("#onlineOpen")).toHaveText("单人", { timeout: 45_000 });
    const initial = await state(page);
    expect(distance(initial, start)).toBeLessThan(0.3);
    expect(initial).toMatchObject({ walking: true, underground: false, marks: [] });
    await noFalseVisit(page);

    await openDirectory(page);
    if (side === "西") {
      await checkReference(page, logistics);
      await selectPortal(page, portal);
      await checkHistory(page);
    }
    await checkReference(page, {
      key,
      query: `芙蓉隧道${side}口公厕`,
      name: `芙蓉隧道公厕 · ${side}`,
      label: `${side}口附近 · 公厕入口待核`,
      hint: "公厕门位、可走路线与开放状态待核",
      source: "https://map.xmu.edu.cn/#/poi/detail/poi/" + key.slice(1),
    });
    await selectPortal(page, portal);
    const selected = await state(page);
    expect(distance(selected, initial)).toBeLessThan(0.05);
    expect(selected).toMatchObject({ relocations: initial.relocations, marks: [] });

    await page.locator("#birdPoint").click();
    const target = page.locator("#target");
    await expect(target).toHaveAttribute("data-route", "ready", { timeout: 25_000 });
    await expect(target).toContainText(portal);
    await expect(target).toContainText(/步行\s+\d+\s*m/);
    expect(distance(await state(page), initial)).toBeLessThan(0.05);
    await page.keyboard.press("g");
    await expect(target).toHaveAttribute("aria-pressed", "true");
    await walkForward(page, () =>
      expect(page.locator("#notice")).toHaveText("已抵达 · " + portal, { timeout: 25_000 }),
    );
    const gate = await state(page);
    expect(distance(gate, stop)).toBeLessThan(2);
    expect(distance(gate, initial)).toBeGreaterThan(6);
    expect(gate).toMatchObject({
      walking: true,
      underground: false,
      relocations: initial.relocations,
    });
    await noFalseVisit(page);

    if (side === "西") {
      const [entranceX, , entranceZ] = borePoint(0, 0, 0);
      const inward = Math.atan2(entranceX - gate.x, gate.z - entranceZ);
      expect(Math.cos(gate.view - inward)).toBeGreaterThan(0.99);
      const [insideX] = borePoint(17.45, 0, 0);
      await walkForward(page, () =>
        page.waitForFunction((x) => window.game.player.x >= x, insideX, { timeout: 25_000 }),
      );
      const inside = await state(page);
      expect(Math.abs(boreStation(inside.x, inside.z) - 18)).toBeLessThan(1.4);
      expect(inside.height).toBeCloseTo(tunnelFloor, 2);
      expect(inside).toMatchObject({
        walking: true,
        underground: true,
        relocations: initial.relocations,
      });
      await noFalseVisit(page);
      await openDirectory(page);
      await checkReference(page, logistics);
      await page.locator("#birdExit").click();
      await expect(page.locator("#bird")).toBeHidden();
      await noFalseVisit(page);
      const returned = await state(page);
      expect(distance(returned, inside)).toBeLessThan(0.05);
      expect(returned).toMatchObject({ underground: true, relocations: initial.relocations });
      await info.attach("west-bore-pose", {
        body: JSON.stringify({ initial, gate, inside, returned }),
        contentType: "application/json",
      });
    }
  });
}
