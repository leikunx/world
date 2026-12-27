import { test, expect, type Page } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { seedSave } from "./local-progress";
import approach from "../../../test/dataset/363-学生事务大厅/07-测试用例/楼外步行.json" with { type: "json" };

async function choose(page: Page, name: string) {
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.locator("#birdSearch").fill(name);
  await page.locator("#birdList button").first().click();
  await expect(page.locator("#birdName")).toContainText(name);
}

test.use({ viewport: { width: 1360, height: 800 } });
for (const frame of approach.机位) {
  test(
    frame.名称 + " · walk to the outside of Song’en without claiming an indoor arrival",
    async ({ page }, info) => {
      test.setTimeout(120000);
      const game = new Game();
      const [x, z] = frame.位置XZ米;
      const previous = frame.名称 === "楼后";
      game.player = { x: x!, z: z!, yaw: frame.朝向弧度 };
      game.view = frame.朝向弧度;
      await seedSave(page, game.snapshot());
      await page.addInitScript(
        (mark) => {
          localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
          if (mark)
            localStorage.setItem(
              "siming.passport.v1",
              JSON.stringify({ marks: [{ site: mark, at: 100000, together: false }] }),
            );
        },
        previous ? approach.所属楼宇 : "",
      );
      await page.goto("/?prefetch=0");
      await choose(page, "学生事务大厅");
      await expect(page.locator("#birdAlias")).toHaveText(/颂恩楼外.*室内暂未开放/);
      await page.screenshot({ path: info.outputPath("directory.png") });
      await page.locator("#birdPoint").click();
      const target = page.locator("#target");
      await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30000 });
      await expect(target).toHaveText(/学生事务大厅.*颂恩楼外.*步行/);
      await page.keyboard.press("g");
      await expect(target).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.down("Shift");
      await page.keyboard.down("w");
      try {
        await expect(page.locator("#notice")).toHaveText(/已到颂恩楼外.*室内暂未开放/, {
          timeout: 75000,
        });
      } finally {
        await page.keyboard.up("w");
        await page.keyboard.up("Shift");
      }
      await expect(page.locator("#location")).toHaveText("颂恩楼外");
      await expect(target).toHaveText(/学生事务大厅.*室内暂未开放/);
      await expect(page.locator("#stampNow")).toContainText(
        (previous ? "已打卡" : "打卡") + " · 颂恩楼",
      );
      await expect(page.locator("#stampSuccess")).toBeHidden();
      await expect(page.locator("#notice")).toBeHidden({ timeout: 7000 });
      await expect(target).toContainText("学生事务大厅");
      const p = await page.evaluate(() => window.game.player);
      expect(Math.hypot(p.x + 803.2, p.z + 350.6)).toBeLessThan(2);
      await page.screenshot({ path: info.outputPath("outside.png") });
      await page.locator("#passportOpen").click();
      const nearby = page.locator("#campusPanel .cp-ticket");
      await expect(nearby.filter({ hasText: "颂恩楼" }).first()).toBeVisible();
      await expect(nearby.filter({ hasText: "保欣丽英楼" }).first()).toBeVisible();
      await page.getByRole("button", { name: "关闭厦园同行" }).click();
      await expect(target).toContainText("去颂恩楼前庭");
      await target.click();
      await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30000 });
      await expect(target).toHaveText(/颂恩楼.*步行/);
      expect(await page.evaluate(() => window.game.player)).toEqual(p);
    },
  );
}

test("the directory separates outdoor stops, public classrooms and AED reference pins", async ({
  page,
}) => {
  await page.goto("/?prefetch=0");
  await choose(page, "祖营楼");
  await expect(page.locator("#birdKind")).toContainText("仅外观");
  await page.locator("#birdWalk").click();
  await expect(page.locator("#location")).toContainText("祖营楼");
  await expect(page.locator("#stampSuccess")).toContainText("祖营楼");
  await choose(page, "钟铭选楼");
  await expect(page.locator("#birdKind")).toContainText("两层教室");
  await page.locator("#birdWalk").click();
  await expect(page.locator("#stampSuccess")).toContainText("钟铭选楼");
  await choose(page, "AED");
  await expect(page.locator("#birdAlias")).toContainText("急救设备位置请查看厦大校图");
  await expect(page.locator("#birdPoint")).toBeHidden();
});

test("the numbered plaza route offers the tower after a reduced-motion walk and respects a manual view", async ({
  page,
}, info) => {
  test.setTimeout(110000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const g = new Game();
  g.player = { x: -739.32, z: -507.96, yaw: 1.97 };
  g.view = g.player.yaw;
  g.visited.add(0);
  await seedSave(page, g.snapshot());
  await page.goto("/");
  await page.locator("#pause").click();
  await page.locator("#places li").nth(6).locator("button").first().click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30000 });
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  const start = await page.evaluate(() => window.game.view);
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await expect(target).toContainText("可上正阶", { timeout: 70000 });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  expect(await page.evaluate(() => window.game.view)).toBeCloseTo(start, 3);
  await expect(page.locator("#center")).toHaveAccessibleName("面向颂恩楼");
  await page.keyboard.press("c");
  const position = await page.evaluate(() => ({ ...window.game.player, view: window.game.view }));
  expect(position.view).toBeCloseTo(Math.atan2(-750.7 - position.x, position.z + 334.8), 3);
  await page.screenshot({ path: info.outputPath("tower.png") });
  await page.mouse.move(640, 410);
  await page.mouse.down();
  await page.mouse.move(772, 410, { steps: 8 });
  await page.mouse.up();
  const manual = await page.evaluate(() => window.game.view);
  expect(Math.abs(manual - position.view)).toBeGreaterThan(0.1);
  await expect(page.locator("#notice")).toBeHidden();
  expect(await page.evaluate(() => window.game.view)).toBeCloseTo(manual, 3);
});
