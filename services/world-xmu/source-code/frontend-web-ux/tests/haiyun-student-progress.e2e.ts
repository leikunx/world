import { expect, test, type Browser, type Page } from "@playwright/test";
import { distance, Game, type Point } from "../src/pages/home/game";
import { seedSave, stored } from "./local-progress";

const beforeDiscovery = [0, 1, 2, 3, 4, 6, 7, 16];
const afterDiscovery = [...beforeDiscovery, 17];
const studentName = "厦大学生公寓";
const discoveryText = "探索 9/20 · 已点亮" + studentName;
const staffRoad = { x: 887.27, z: -219.85, yaw: -18.22, view: 0.6292357564, pitch: -0.05 };
const northGate = { x: 900.73, z: -246.84, yaw: -18.39, view: -6.4507642436, pitch: -0.135 };
// Dataset 143, at the entrance on Zengcuoan North Road. The approach starts
// eight metres farther out on the gate axis, outside the discovery area.
const studentArrival = { x: 1184.855932, z: -369.0638555 };
const studentStreet = { x: 1192.567795954, z: -371.191566507, yaw: -1.84, pitch: -0.06 };
const viewport = { width: 1124, height: 662 };
const gameURL = "/?quality=balanced&prefetch=0";
const noticesKey = "xmu-test:haiyun-student-notices";

type Pose = Point & { yaw: number; view?: number; pitch?: number };
type Notice = { text: string; point: Point };

test.use({ viewport, reducedMotion: "no-preference" });

async function begin(page: Page, start: Pose, visited = beforeDiscovery) {
  await page.addInitScript((key) => {
    localStorage.setItem("siming.nickname.v1", "厦园同学");
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    sessionStorage.removeItem(key);
    new MutationObserver((records) => {
      for (const { target, addedNodes } of records) {
        if (!(target instanceof HTMLElement) || target.id !== "notice") continue;
        for (const node of addedNodes) {
          const text = node.textContent;
          if (!text?.includes("已点亮厦大学生公寓") || !window.game) continue;
          const notices = JSON.parse(sessionStorage.getItem(key) ?? "[]");
          const { x, z } = window.game.player;
          notices.push({ text, point: { x, z } });
          sessionStorage.setItem(key, JSON.stringify(notices));
        }
      }
    }).observe(document, { subtree: true, childList: true });
  }, noticesKey);
  const { x, z, yaw, view = yaw, pitch = 0 } = start;
  await seedSave(page, {
    ...new Game().snapshot(),
    player: { x, z, yaw },
    view,
    pitch,
    daylight: 0,
    visited: [...visited],
  });
  await page.goto(gameURL);
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  const restored = await pose(page);
  expect(distance(restored, start)).toBeLessThan(0.3);
  return restored;
}

function pose(page: Page) {
  return page.evaluate(() => {
    const game = window.game;
    return {
      ...game.player,
      view: game.view,
      relocations: game.relocations,
      visited: [...game.visited],
    };
  });
}

function notices(page: Page): Promise<Notice[]> {
  return page.evaluate((key) => JSON.parse(sessionStorage.getItem(key) ?? "[]"), noticesKey);
}

async function save(page: Page, visited: number[]) {
  await page.locator("#pause").click();
  const previous = (await stored(page))!.revision;
  await page.locator("#save").click();
  await expect(page.locator("#saveStatus")).toContainText("进度已保存到本机");
  const saved = (await stored(page))!;
  expect(saved.revision).toBeGreaterThan(previous);
  if (!saved.state) throw Error("Missing walking progress after saving");
  expect(saved.state.visited).toEqual(visited);
  await page.locator("#resume").click();
  return saved.state.player;
}

async function choose(page: Page, query: string, key: string) {
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await expect(page.locator("#bird")).toBeVisible();
  await page.locator("#birdSearch").fill(query);
  const row = page.locator(`#birdList button[data-key="${key}"]`);
  await expect(row).toHaveCount(1);
  await row.click();
  await expect(page.locator("#birdDetails")).toBeVisible();
}

async function expectNoDiscovery(page: Page) {
  await expect(page.locator("#count")).toHaveText("8 / 20");
  await expect(page.locator("#stampNow")).not.toContainText(studentName);
  expect((await pose(page)).visited).toEqual(beforeDiscovery);
  expect(await notices(page)).toEqual([]);
}

async function withFreshPage(
  browser: Browser,
  baseURL: string | undefined,
  run: (page: Page) => Promise<void>,
) {
  const context = await browser.newContext({ baseURL, viewport, reducedMotion: "no-preference" });
  try {
    await run(await context.newPage());
  } finally {
    await context.close();
  }
}

test("16 · 教工住宅二期转一圈及经过北区住宅门 348 不点亮学生公寓", async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.setTimeout(115000);
  const start = await begin(page, staffRoad);
  await expect(page.locator("#location")).toHaveText("海韵教工住宅二期");
  await expectNoDiscovery(page);

  await page.mouse.move(146, 340);
  await page.mouse.down();
  try {
    for (let quarter = 1; quarter <= 4; quarter++) {
      await page.mouse.move(146 + 209.5 * quarter, 340, { steps: 12 });
      const turned = await pose(page);
      expect(Math.abs(turned.view - start.view)).toBeCloseTo((quarter * Math.PI) / 2, 1);
      expect(distance(turned, start)).toBeLessThan(0.05);
      expect(turned.relocations).toBe(start.relocations);
      await expectNoDiscovery(page);
    }
  } finally {
    await page.mouse.up();
  }
  expect(distance(await save(page, beforeDiscovery), start)).toBeLessThan(0.05);
  await page.screenshot({ path: info.outputPath("16-staff-road-after-full-turn.png") });

  await withFreshPage(browser, baseURL, async (gatePage) => {
    const gateStart = await begin(gatePage, northGate);
    await expect(gatePage.locator("#location")).toHaveText(/海韵北区.*门/);
    await expectNoDiscovery(gatePage);
    // Replay the reviewer's approach through the open side of the iron gate.
    await gatePage.keyboard.down("w");
    try {
      await gatePage.waitForFunction(() => window.game.player.z < -251, undefined, {
        timeout: 12000,
      });
    } finally {
      await gatePage.keyboard.up("w");
    }
    await expect(gatePage.locator("#speed")).toHaveText("0");
    expect((await pose(gatePage)).relocations).toBe(gateStart.relocations);
    await expectNoDiscovery(gatePage);
    await gatePage.screenshot({ path: info.outputPath("16-north-gate-348.png") });
    await choose(gatePage, "海韵北区教工住宅", "haiyun-housing");
    await expect(gatePage.locator("#birdName")).toHaveText("海韵北区住宅");
    await gatePage.locator("#birdWalk").click();
    await expect(gatePage.locator("#bird")).toBeHidden({ timeout: 20000 });
    await expect(gatePage.locator("#notice")).toHaveText("已抵达 · 海韵北区住宅");
    await expectNoDiscovery(gatePage);
    expect(distance(await save(gatePage, beforeDiscovery), northGate)).toBeGreaterThan(50);
    await gatePage.screenshot({ path: info.outputPath("16-staff-housing-frontage.png") });
  });
});

test("16 · stop-17 导航至曾厝垵北路主入口外才点亮，v1 旧进度保留", async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.setTimeout(115000);
  const start = await begin(page, studentStreet);
  await expectNoDiscovery(page);
  await choose(page, studentName, "stop-17");
  await expect(page.locator("#birdName")).toHaveText("海韵学生公寓生活区");
  await page.screenshot({ path: info.outputPath("16-stop-17-directory.png") });

  const target = page.locator("#target");
  await page.locator("#birdPoint").click();
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 25000 });
  await expect(target).toContainText(/厦大学生公寓\s+·\s+步行\s+\d+\s*m/);
  await expectNoDiscovery(page);
  expect(distance(await pose(page), start)).toBeLessThan(0.05);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#notice")).toHaveText("已抵达 · " + studentName, { timeout: 15000 });
  } finally {
    await page.keyboard.up("w");
  }
  await expect(page.locator("#speed")).toHaveText("0");
  await expect(page.locator("#count")).toHaveText("9 / 20");
  await expect(page.locator("#destination")).toContainText("曾厝垵北路主入口外");
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
  const arrived = await pose(page);
  expect(arrived.relocations).toBe(start.relocations);
  expect(distance(arrived, studentArrival)).toBeLessThan(0.8);
  expect(distance(arrived, start)).toBeGreaterThan(6);
  expect(arrived.visited).toEqual(afterDiscovery);
  const recorded = await notices(page);
  expect(recorded).toHaveLength(1);
  expect(recorded[0]!.text).toBe(discoveryText);
  expect(distance(recorded[0]!.point, studentArrival)).toBeLessThan(4.5);
  await page.screenshot({ path: info.outputPath("16-stop-17-approach.png") });
  expect(distance(await save(page, afterDiscovery), studentArrival)).toBeLessThan(0.8);

  await withFreshPage(browser, baseURL, async (legacyPage) => {
    const restored = await begin(legacyPage, staffRoad, afterDiscovery);
    expect(restored.visited).toEqual(afterDiscovery);
    await expect(legacyPage.locator("#count")).toHaveText("9 / 20");
    await expect(legacyPage.locator("#location")).toHaveText("海韵教工住宅二期");
    expect(distance(await save(legacyPage, afterDiscovery), staffRoad)).toBeLessThan(0.3);
    expect(await notices(legacyPage)).toEqual([]);
  });
});
