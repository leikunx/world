import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { distance, Game } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

const dining = {
  key: "b390040",
  name: "曾厝垵学生公寓1期食堂",
  x: 1084.25,
  z: -336.5,
  entrance: { x: 1084.25, z: -340 },
};
const origins = [
  { name: "琴凳前", x: 1083.02, z: -288.18, yaw: 0, query: dining.name },
  { name: "专架旁", x: 1091.6, z: -278.25, yaw: 11.760465, query: dining.name },
  {
    name: "靠窗桌起身处",
    x: 1087.9418548,
    z: -272.9554272,
    yaw: 0,
    query: "海韵一期餐厅",
  },
];
const doorZ = -270.5;
const exitHint = /南侧正门出馆.*出门接续/;

function observe(page: Page) {
  return page.evaluate(() => {
    const { game } = window;
    const target = document.getElementById("target")!;
    return {
      ...game.player,
      time: performance.now(),
      view: game.view,
      speed: game.speed,
      walking: game.walkingOnGround,
      underground: game.underground,
      relocations: game.relocations,
      route: target.dataset.route,
      following: target.getAttribute("aria-pressed") === "true",
      destination: document.getElementById("destination")!.textContent ?? "",
      hint: document.getElementById("routeNote")!.textContent ?? "",
      notice: document.getElementById("notice")!.textContent ?? "",
    };
  });
}

type Sample = Awaited<ReturnType<typeof observe>>;

function progress(page: Page) {
  return page.evaluate(() => ({
    visited: [...window.game.visited],
    passport: localStorage.getItem("siming.passport.v1"),
  }));
}

function screenshot(page: Page, info: TestInfo, name: string) {
  return page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 90, scale: "css" });
}

async function selectDining(page: Page, query: string) {
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  const directory = page.locator("#birdDirectory");
  if ((await directory.getAttribute("aria-expanded")) !== "true") await directory.click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(query);
  const list = page.locator("#birdList");
  const result = list.locator(`button[data-key="${dining.key}"]`);
  await expect(result).toHaveCount(1, { timeout: 15000 });
  await expect(list.locator('button[data-key="p389991"]')).toHaveCount(0);
  await result.click();
  await expect(page.locator("#birdName")).toHaveText(dining.name);
  await page.getByRole("button", { name: "步行导航", exact: true }).click();
}

test.use({ viewport: { width: 1124, height: 662 }, reducedMotion: "no-preference" });

for (const origin of origins) {
  const name = `19 · 从分馆${origin.name}经南侧正门步行到一期食堂右侧入口`;
  test(name, async ({ page }, info) => {
    test.setTimeout(135000);
    const { x, z, yaw } = origin;
    await seedSave(page, { ...new Game().snapshot(), player: { x, z, yaw }, view: yaw });
    await page.addInitScript(() =>
      localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
    );
    await page.goto("/?prefetch=0&quality=balanced");
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
      timeout: 55000,
    });
    await expect(page.locator("#onlineOpen")).toHaveText("单人");
    const start = await observe(page);
    expect(distance(start, origin)).toBeLessThan(0.3);
    expect(start).toMatchObject({ walking: true, underground: false });
    const before = await progress(page);
    const target = page.locator("#target");
    const samples: Sample[] = [];
    let end: Sample | undefined;
    try {
      await selectDining(page, origin.query);
      await expect(target).toHaveAttribute("data-route", "ready", { timeout: 35000 });
      await expect(target).toBeVisible();
      await expect(target).toContainText(exitHint);
      await expect(page.locator("#bearing")).toBeVisible();
      await screenshot(page, info, "01-library-exit-guide");

      await page.keyboard.press("g");
      await expect(target).toHaveAttribute("aria-pressed", "true");
      samples.push(await observe(page));
      expect(distance(samples[0]!, start)).toBeLessThan(0.05);
      try {
        await page.keyboard.down("w");
        await expect
          .poll(
            async () => {
              const sample = await observe(page);
              samples.push(sample);
              return sample.notice;
            },
            { timeout: 65000, intervals: [85] },
          )
          .toContain("已抵达 · " + dining.name);
      } finally {
        await page.keyboard.up("w");
      }
      await page.waitForFunction(() => Math.abs(window.game.speed) < 0.01);
      await expect(target).not.toHaveAttribute("aria-pressed", "true");
      await expect(target).toContainText(/右侧入口.*拱窗下进一楼/);
      await expect(page.locator("#center")).toHaveAccessibleName("面向" + dining.name);
      await expect
        .poll(async () => {
          const { x, z, view } = await observe(page);
          const bearing = Math.atan2(dining.entrance.x - x, z - dining.entrance.z);
          return Math.cos(bearing - view);
        })
        .toBeGreaterThan(0.998);
      end = await observe(page);
      expect(distance(end, dining)).toBeLessThan(0.55);
      await screenshot(page, info, "02-dining-right-door");

      const crossing = samples.findIndex((sample, i) => i > 0 && sample.z >= doorZ);
      expect(crossing, "the player crossed the south doorway").toBeGreaterThan(0);
      const inside = samples[crossing - 1]!;
      const outside = samples[crossing]!;
      const fraction = (doorZ - inside.z) / (outside.z - inside.z);
      const thresholdX = inside.x + (outside.x - inside.x) * fraction;
      expect(Math.abs(thresholdX - 1084)).toBeLessThanOrEqual(1);
      const outdoor = samples
        .slice(crossing)
        .find(
          (sample) =>
            sample.following &&
            sample.route === "ready" &&
            sample.destination.includes(dining.name) &&
            sample.destination.includes("步行") &&
            !exitHint.test(sample.destination + " " + sample.hint),
        );
      expect(outdoor, "the same walking guide continued outdoors").toBeDefined();
      const interruption = samples
        .slice(0, -1)
        .find((sample) => sample.route !== "ready" || !sample.following);
      expect(interruption, "following stayed active until arrival").toBeUndefined();
      for (const sample of [...samples, end]) {
        expect(sample).toMatchObject({
          walking: true,
          underground: false,
          relocations: start.relocations,
        });
      }
      await expect(page.locator("#stampSuccess")).toBeHidden();
      expect(await progress(page)).toEqual(before);
    } finally {
      await info.attach("library-to-dining-path", {
        body: JSON.stringify({ origin, start, samples, end }, null, 2),
        contentType: "application/json",
      });
    }
  });
}
