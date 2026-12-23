import { expect, test } from "@playwright/test";
import { campusPlaces } from "../src/pages/home/campus-index";
import { Game } from "../src/pages/home/game";
import { residenceLines } from "../src/pages/home/residence-lines";
import { seedSave } from "./local-progress";

test("丰庭院门会挡住行人，存档重载后仍可导航到楼前", async ({ page }, info) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const [, , door] = residenceLines.find(([name, kind]) => name === "丰庭东院" && kind === "gate")!;
  const [a, b] = door[0]!,
    [u, v] = door[1]!;
  const yaw = Math.atan2(v - b, u - a);
  const x = (a + u) / 2,
    z = (b + v) / 2;
  const start = { x: x - Math.sin(yaw) * 6, z: z + Math.cos(yaw) * 6, yaw };
  await seedSave(page, {
    ...new Game().snapshot(),
    player: start,
    view: yaw,
    pitch: -0.06,
    visited: [2],
  });
  await page.goto("/?quality=balanced");
  const ready = async () => {
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
      timeout: 30000,
    });
    await expect(page.locator("#hud")).toBeVisible();
  };
  await ready();
  await page.screenshot({ path: info.outputPath("courtyard.png") });
  const distance = () =>
    page.evaluate(
      ({ x, z, yaw }) => {
        const p = window.game.player;
        return (x - p.x) * Math.sin(yaw) - (z - p.z) * Math.cos(yaw);
      },
      { x, z, yaw },
    );
  expect(await distance()).toBeCloseTo(6, 2);
  await page.keyboard.down("w");
  try {
    await expect.poll(distance).toBeLessThan(0.9);
    await page.waitForTimeout(470);
    expect(await distance()).toBeGreaterThan(0.54);
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await page.locator("#mapButton").click();
  await expect(page.locator("#atlas")).toBeVisible();
  const before = await page.evaluate(() => window.game.snapshot());
  expect(before.visited).toContain(2);
  await page.locator("#save").click();
  await expect(page.locator("#saveStatus")).toContainText("进度已保存");
  await page.reload();
  await ready();
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(before);
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.locator("#birdSearch").fill("丰庭2");
  await page.locator("#birdList button").first().click();
  await page.locator("#birdPoint").click();
  await expect(page.locator("#target")).toHaveAttribute("data-route", "ready", { timeout: 15000 });
  await expect(page.locator("#target")).toContainText("丰庭2");
  expect(errors).toEqual([]);
});

test("all directory approaches clear the rendered walls, including the facilities beside the new dorms", async ({
  page,
}) => {
  const homes = campusPlaces.filter((p) => p.kind === "居住");
  expect(homes).toHaveLength(218);
  await page.goto("/?place=" + encodeURIComponent("思明鸟瞰") + "&site=haiyun-6");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 30000,
  });
  await expect(page.locator("#birdName")).toContainText("海韵学生公寓6号楼");
  await page.locator("#birdWalk").click();
  await expect(page.locator("#hud")).toBeVisible();
  const blocked = await page.evaluate(
    (places) => places.filter(({ x, z }) => window.game.solid(x, z, 0.72)).map((p) => p.key),
    campusPlaces.map(({ key, walk }) => ({ key, x: walk[0]!, z: walk[1]! })),
  );
  expect(blocked).toEqual([]);
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.locator("#birdSearch").fill("海韵学生公寓6号楼");
  await page.locator("#birdList [data-key=p1585153]").click();
  // Medical equipment stays an approximate exterior visit only. Test the
  // route to the numbered building, without offering real emergency guidance.
  await expect(page.locator("#birdPoint")).toBeHidden();
  await page.getByRole("button", { name: "在楼外步行" }).click();
  await expect(page.locator("#hud")).toBeVisible();
  const position = await page.evaluate(() => window.game.player);
  const outside = campusPlaces.find((p) => p.key === "p1585153")!;
  expect([position.x, position.z]).toEqual(outside.walk);
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.locator("#birdSearch").fill("海韵6");
  await page.locator("#birdList [data-key=haiyun-6]").click();
  await page.locator("#birdPoint").click();
  await expect(page.locator("#target")).toHaveAttribute("data-route", "ready", { timeout: 15000 });
  await expect(page.locator("#target")).toContainText("海韵学生公寓6号楼");
});
