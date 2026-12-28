import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { distance, Game } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

type Place = { key: string; name: string };
type Point = { x: number; z: number };
type Foot = Point & { prompt: string; walking: boolean };

const park = { key: "software", name: "厦门软件园一期" };
const westGate = { key: "software-park-west-gate", name: "厦门软件园一期西门" };
const arcade = { key: "software-park-west-arcade", name: "软件园西侧低楼门廊" };
const station = { key: "p389913", name: "曾厝垵西路站" };
const restaurant = "海韵园餐厅";
const stationPose = { x: 975.099, z: 460.594, yaw: 15.62 };
const gateFoot = { x: 990.398, z: 473.498 };
const coveredCorner = { x: 1018.429, z: 422.336 };
const wrongOffers = /曾厝垵西路站|海韵园校门|海韵园餐厅|厦门软件园一期|软件园西侧低楼门廊/;

const directory = (page: Page) => page.locator("#bird");
const rows = (page: Page) => page.locator("#birdList button");
const row = (page: Page, key: string) => page.locator(`#birdList button[data-key="${key}"]`);
const stamp = (page: Page) => page.locator("#stampNow");

test.use({ viewport: { width: 1124, height: 662 }, reducedMotion: "no-preference" });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
});

async function search(page: Page, query: string) {
  if (!(await directory(page).isVisible())) {
    await page.locator("#pause").click();
    await page.locator("#birdOpen").click();
    await expect(directory(page)).toBeVisible();
  }
  const toggle = page.locator("#birdDirectory");
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(query);
}

async function choose(page: Page, place: Place) {
  await row(page, place.key).click();
  await expect(page.locator("#birdName")).toHaveText(place.name);
}

test("22 · 软件园西门、低楼门廊和三处餐厅可分别查找", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/?prefetch=0&place=" + encodeURIComponent("思明鸟瞰"));
  await expect(directory(page)).toBeVisible({ timeout: 45_000 });

  for (const query of ["345", park.name, "厦门软件园", "软件园"]) {
    await search(page, query);
    await choose(page, park);
    await expect(page.locator("#birdKind")).toContainText("从西门步行");
    await expect(page.locator("#birdWalk")).toBeVisible();
  }

  for (const query of [restaurant, "海韵餐厅", "408"]) {
    await search(page, query);
    const result = rows(page).filter({ hasText: /^海韵园餐厅/ });
    await expect(result).toHaveCount(1);
    await expect(row(page, "b390040")).toHaveCount(0);
    await expect(row(page, "b390043")).toHaveCount(0);
    await result.click();
    await expect(page.locator("#birdName")).toHaveText(restaurant);
    await expect(page.locator("#birdKind")).toContainText("入口待核");
    await expect(page.locator("#birdAlias")).toContainText("海韵北路软件园一期");
    const source = page.locator("#birdSource");
    await expect(source).toBeVisible();
    await expect(source).toHaveAttribute("href", "https://hqjt.xmu.edu.cn/info/1023/273572.htm");
    for (const id of ["birdWalk", "birdPoint", "birdScene", "birdMuseum", "birdStar"]) {
      await expect(page.locator("#" + id)).toBeHidden();
    }
    await expect(page.locator("#birdLabels").getByText(restaurant, { exact: true })).toHaveCount(0);
  }

  const related = page.locator("#birdRelated");
  await expect(related).toHaveText("看软件园西门");
  await related.click();
  await expect(page.locator("#birdName")).toHaveText(westGate.name);
  await expect(page.locator("#birdWalk")).toBeVisible();
  await expect(related).toHaveText("看园区低楼门廊");
  await related.click();
  await expect(page.locator("#birdName")).toHaveText(arcade.name);
  await expect(page.locator("#birdKind")).toContainText("有顶门廊");
  await expect(page.locator("#birdWalk")).toBeVisible();
  await search(page, "软件园西侧柱廊");
  await choose(page, arcade);

  for (const [query, place] of [
    ["海韵一期餐厅", { key: "b390040", name: "曾厝垵学生公寓1期食堂" }],
    ["海韵二期餐厅", { key: "b390043", name: "曾厝垵学生公寓2期食堂" }],
  ] as const) {
    await search(page, query);
    await expect(rows(page).filter({ hasText: /^海韵园餐厅/ })).toHaveCount(0);
    await choose(page, place);
    await expect(page.locator("#birdWalk")).toBeVisible();
  }
});

function observe(page: Page) {
  return page.evaluate(() => {
    const { game } = window;
    return {
      player: { ...game.player },
      walking: game.walkingOnGround,
      relocations: game.relocations,
      passport: localStorage.getItem("siming.passport.v1"),
    };
  });
}

async function walkTo(page: Page, place: Place, info: TestInfo) {
  await search(page, place.name);
  await choose(page, place);
  await page.locator("#birdPoint").click();
  await expect(directory(page)).toBeHidden();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30_000 });
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");

  // A stationary check can miss the prompt reported while running under the gate.
  const trace = await page.evaluateHandle(() => {
    const feet: Foot[] = [];
    const button = document.querySelector<HTMLButtonElement>("#stampNow")!;
    let frame = 0;
    function record() {
      const { x, z } = window.game.player;
      const walking = window.game.walkingOnGround;
      const prompt = button.hidden ? "" : (button.textContent?.trim() ?? "");
      const last = feet.at(-1);
      if (last?.x !== x || last.z !== z || last.prompt !== prompt || last.walking !== walking) {
        feet.push({ x, z, walking, prompt });
      }
      frame = requestAnimationFrame(record);
    }
    record();
    return () => {
      cancelAnimationFrame(frame);
      return feet;
    };
  });
  let feet: Foot[];
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#notice")).toContainText(
      new RegExp("已(?:抵达|到).*" + place.name),
      { timeout: 55_000 },
    );
  } finally {
    await page.keyboard.up("w");
    feet = await trace.evaluate((finish) => finish());
    await trace.dispose();
    await info.attach(place.key + "-脚位", {
      body: JSON.stringify(feet),
      contentType: "application/json",
    });
  }
  await expect(target).not.toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  expect(feet.length).toBeGreaterThan(1);
  expect(feet.find(({ walking }) => !walking)).toBeUndefined();
  return { ...(await observe(page)), feet };
}

// The two pillars of the existing gate frame stand at this modeled threshold.
function atPortal({ x, z }: Point) {
  const dx = x - 987.9;
  const dz = z - 477.9;
  const yaw = -Math.PI / 2 - 0.11;
  return {
    side: dx * Math.sin(yaw) + dz * Math.cos(yaw),
    across: dx * Math.cos(yaw) - dz * Math.sin(yaw),
  };
}

function expectNoOldOffer(feet: Foot[]) {
  const atGate = feet.filter((foot) => {
    const { side, across } = atPortal(foot);
    return Math.abs(side) <= 9 && Math.abs(across) <= 5.5;
  });
  expect(atGate.length).toBeGreaterThan(0);
  expect(atGate.filter(({ prompt }) => wrongOffers.test(prompt))).toEqual([]);
}

function expectGateCrossing(feet: Foot[], entering: boolean) {
  const positions = feet.map(atPortal);
  const direction = entering ? 1 : -1;
  const crossed = positions.some(({ side, across }, index) => {
    const before = positions[index - 1];
    if (!before || before.side * direction <= 0 || side * direction > 0) return false;
    const t = before.side / (before.side - side);
    return Math.abs(before.across + (across - before.across) * t) <= 5.5;
  });
  expect(crossed, entering ? "进园穿过西门" : "回站穿过西门").toBe(true);
}

test("22 · 从曾厝垵西路站走过软件园西门，进低楼门廊再折返", async ({ page }, info) => {
  test.setTimeout(220_000);
  await seedSave(page, { ...new Game().snapshot(), player: stationPose, view: stationPose.yaw });
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 55_000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  await expect(page.locator("#hail")).toBeVisible({ timeout: 25_000 });
  await expect(page.locator("#hail")).toHaveText("曾厝垵西路 · 乘车");
  await expect(stamp(page)).toContainText("打卡 · 曾厝垵西路站", { timeout: 20_000 });
  await expect(stamp(page)).toBeVisible();
  const start = await observe(page);
  expect(distance(start.player, stationPose)).toBeLessThan(0.3);

  const gate = await walkTo(page, westGate, info);
  expect(distance(gate.player, gateFoot)).toBeLessThan(0.75);
  expectGateCrossing(gate.feet, true);
  expectNoOldOffer(gate.feet);
  await expect(stamp(page)).not.toContainText(wrongOffers);

  const corner = await walkTo(page, arcade, info);
  expect(distance(corner.player, coveredCorner)).toBeLessThan(0.75);
  await expect(stamp(page)).not.toContainText(wrongOffers);

  const returned = await walkTo(page, station, info);
  expectGateCrossing(returned.feet, false);
  expectNoOldOffer(returned.feet);
  expect(distance(returned.player, stationPose)).toBeLessThan(0.45);
  await expect(stamp(page)).toContainText("打卡 · 曾厝垵西路站");
  await expect(stamp(page)).toBeVisible();
  for (const visit of [gate, corner, returned]) {
    expect(visit).toMatchObject({
      walking: true,
      relocations: start.relocations,
      passport: start.passport,
    });
  }
});
