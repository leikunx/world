import { expect, test, type Page } from "@playwright/test";
import { distance, Game, type Point } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

const restroom = { key: "p390038", name: "芙蓉餐厅三楼公厕" };
const dining = { key: "b389962", name: "芙蓉餐厅", x: -256.8995, z: -103.287 };
const diningArrival = "已抵达 · " + dining.name;
const origins = [
  { name: "三楼小吃窗", x: -276.59, z: -167.33, yaw: -0.3491436, floor: 3, height: 24.29 },
  { name: "二楼折返平台", x: -262.94, z: -130.95, yaw: -3.4841436, floor: 2, height: 20.04 },
  { name: "餐厅外前场", x: -272.57, z: -104.22, yaw: 2.7844269, floor: 0, height: 13.05 },
] as const;

test.use({ viewport: { width: 1124, height: 662 }, reducedMotion: "no-preference" });

function pose(page: Page) {
  return page.evaluate(() => {
    const { game } = window;
    return {
      ...game.player,
      height: game.height,
      floor: game.footSupport?.floor ?? 0,
      walking: game.walkingOnGround,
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

function row(page: Page, key: string) {
  return page.locator(`#birdList button[data-key="${key}"]`);
}

async function assertRestroomCard(page: Page) {
  await expect(page.locator("#birdName")).toHaveText(restroom.name);
  await expect(page.locator("#birdKind")).toContainText("校图资料 · 三层入口待核");
  await expect(page.locator("#birdAlias")).toContainText("三层门位、可走路线和开放状态待核");
  const source = page.locator("#birdSource");
  await expect(source).toBeVisible();
  await expect(source).toHaveAttribute("href", "https://map.xmu.edu.cn/#/poi/detail/poi/390038");
  for (const id of ["birdWalk", "birdPoint", "birdScene", "birdMuseum"]) {
    await expect(page.locator(`#${id}`)).toBeHidden();
  }
}

type WalkSample = Point & {
  elapsed: number;
  floor: number;
  height: number;
  walking: boolean;
  relocations: number;
};

function recordRoute(page: Page) {
  return page.evaluate(
    (arrival) =>
      new Promise<WalkSample[]>((resolve) => {
        const samples: WalkSample[] = [];
        const started = performance.now();
        function sample(now: number) {
          const { game } = window;
          const floor = game.footSupport?.floor ?? 0;
          const elapsed = now - started;
          const previous = samples.at(-1);
          const arrived = document.getElementById("notice")?.textContent?.trim() === arrival;
          if (
            arrived ||
            !previous ||
            previous.floor !== floor ||
            elapsed - previous.elapsed >= 80
          ) {
            samples.push({
              x: game.player.x,
              z: game.player.z,
              elapsed,
              floor,
              height: game.height,
              walking: game.walkingOnGround,
              relocations: game.relocations,
            });
          }
          if (arrived || elapsed >= 55_000) resolve(samples);
          else requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      }),
    diningArrival,
  );
}

async function walkDownstairs(page: Page) {
  const before = await pose(page);
  await openDirectory(page);
  await page.locator("#birdSearch").fill(dining.name);
  await row(page, dining.key).click();
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 25_000 });
  await expect(target).toContainText(/芙蓉餐厅\s+·\s+步行\s+\d+\s*m/);
  expect(distance(await pose(page), before)).toBeLessThan(0.05);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");

  let samples: WalkSample[];
  const recording = recordRoute(page);
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#notice")).toHaveText(diningArrival, { timeout: 55_000 });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
    samples = await recording;
  }
  const transitions = samples.filter((point, i) => point.floor !== samples[i - 1]?.floor);
  expect(transitions.map(({ floor }) => floor)).toEqual([3, 2, 1, 0]);
  for (const [i, point] of samples.entries()) {
    expect(point).toMatchObject({ walking: true, relocations: before.relocations });
    const previous = samples[i - 1];
    if (previous) {
      const seconds = (point.elapsed - previous.elapsed) / 1000;
      expect(distance(point, previous)).toBeLessThan(0.75 + 11 * seconds);
    }
  }
  await page.waitForFunction(() => Math.abs(window.game.speed) < 0.05);
  const after = await pose(page);
  expect(after).toMatchObject({ walking: true, floor: 0, relocations: before.relocations });
  expect(before.height - after.height).toBeGreaterThan(8);
  expect(distance(after, dining)).toBeLessThan(2);
  return { before, after, transitions };
}

for (const origin of origins) {
  test(`C345 从${origin.name}查询只展示待核资料`, async ({ page }, info) => {
    test.setTimeout(origin.floor === 3 ? 165_000 : 85_000);
    await page.addInitScript(() => {
      localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    });
    const { x, z, yaw, floor, height } = origin;
    await seedSave(page, {
      ...new Game().snapshot(),
      player: { x, z, yaw },
      view: yaw,
      daylight: 0,
      walkLevel: floor || undefined,
    });
    await page.goto("/?prefetch=0&quality=high");
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
      timeout: 45_000,
    });
    await expect(page.locator("#onlineOpen")).toHaveText("单人", { timeout: 45_000 });
    const initial = await pose(page);
    expect(initial).toMatchObject({ floor, walking: true, marks: [] });
    expect(distance(initial, origin)).toBeLessThan(0.3);
    expect(Math.abs(initial.height - height)).toBeLessThan(0.5);

    await openDirectory(page);
    const search = page.locator("#birdSearch");
    await search.fill(restroom.name);
    await row(page, restroom.key).click();
    await assertRestroomCard(page);

    await page.getByRole("button", { name: "查看芙蓉餐厅", exact: true }).click();
    await expect(page.locator("#birdName")).toHaveText(dining.name);
    await expect(page.locator("#birdWalk")).toBeVisible();
    await expect(page.locator("#birdPoint")).toBeVisible();

    await search.fill(dining.name);
    await expect(row(page, dining.key)).toHaveCount(1);
    await expect(row(page, "p389982")).toHaveCount(0);
    await row(page, restroom.key).click();
    await assertRestroomCard(page);
    await page.locator("#birdExit").click();
    await expect(page.locator("#bird")).toBeHidden();
    await expect(page.locator("#target")).not.toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#destination")).not.toContainText(/公厕|卫生间/);
    await expect(page.locator("#notice")).not.toContainText(restroom.name);
    await expect(page.locator("#stampNow")).not.toContainText(restroom.name);
    const unchanged = await pose(page);
    expect(distance(unchanged, initial)).toBeLessThan(0.05);
    expect(Math.abs(unchanged.height - initial.height)).toBeLessThan(0.1);
    expect(unchanged).toMatchObject({
      floor,
      walking: true,
      relocations: initial.relocations,
      stampArrival: initial.stampArrival,
      marks: initial.marks,
    });

    const trace =
      floor === 3 ? await test.step("沿餐厅楼梯步行到楼外", () => walkDownstairs(page)) : undefined;
    await info.attach("C345-机位和楼层", {
      body: JSON.stringify({ initial, unchanged, trace }),
      contentType: "application/json",
    });
  });
}
