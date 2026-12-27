import { expect, test } from "@playwright/test";
import { schools } from "../src/pages/home/public-places";
import { walkControls } from "./walk-controls";

const school = schools.find(({ key }) => key === "b382417")!;
const center = 2 + (school.width / 2 - 2.22) / 4;
const map = "/?place=" + encodeURIComponent("思明鸟瞰") + "&site=" + school.key;

for (const touch of [false, true]) {
  test.describe(touch ? "touch" : "keyboard", () => {
    test.describe.configure({ timeout: 130000 });
    if (touch) test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

    test("202 classroom exercise is optional, local to the lectern and gives two price results", async ({
      page,
    }, info) => {
      const requests: string[] = [];
      page.on("request", (request) => {
        const url = request.url();
        if (/\/classroom-exercise\.(ts|css)(\?|$)/.test(url)) requests.push(url);
      });
      const activate = (locator: ReturnType<typeof page.locator>) =>
        touch ? locator.tap() : locator.click();
      await page.goto(map + "&quality=mobile");
      await expect(page.locator("#birdName")).toContainText("钟铭选楼");
      await activate(page.locator("#birdWalk"));
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 50000,
      });
      const move = await walkControls(page, school, touch);
      const prompt = page.getByRole("button", { name: "讲台练习 · 试调价" });
      const dialog = page.getByRole("dialog", { name: "给食堂套餐试调价" });
      await expect(prompt).toBeHidden();
      await move("w", -1.65);
      await move("w", -11.25);
      await expect(prompt).toBeHidden();
      await move("a", -3.2);
      await expect(page.locator("#english")).toContainText("202 教室");
      await expect(page.locator("#destination")).toContainText("黑板旁通楼梯");
      await expect(prompt).toBeHidden();
      await move("a", -center);
      await expect(prompt).toBeVisible();
      expect(requests).toEqual([]);
      const before = await page.evaluate(() => window.game.player);
      if (touch) await activate(prompt);
      else await page.keyboard.press("e");
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("button", { name: "12", exact: true })).toBeFocused();
      expect(requests.some((url) => url.includes("classroom-exercise.ts"))).toBe(true);
      const point = dialog.locator("#demandPoint");
      const status = dialog.getByRole("status");
      const pointCoordinates = () =>
        point.evaluate((el) => {
          const t = new DOMMatrix(getComputedStyle(el).transform);
          return [t.m41, t.m42];
        });
      await activate(dialog.getByRole("button", { name: "8", exact: true }));
      await expect(status).toHaveText("8 模拟单位 · 预计 84 份/天，比 12 单位时多 24 份。");
      await expect.poll(pointCoordinates).toEqual([272.6, 107.76]);
      await activate(dialog.getByRole("button", { name: "16", exact: true }));
      await expect(status).toHaveText("16 模拟单位 · 预计 36 份/天，比 8 单位时少 48 份。");
      await expect.poll(pointCoordinates).toEqual([145.4, 57.52]);
      await expect(dialog.getByRole("button", { name: "16", exact: true })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await page.screenshot({ path: info.outputPath("demand-exercise.png") });
      if (touch) await activate(dialog.getByRole("button", { name: "继续参观" }));
      else await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(prompt).toBeFocused();
      await expect(page.locator("#menu")).toBeHidden();
      expect(await page.evaluate(() => window.game.player)).toEqual(before);
      await move("d", center);
      await expect(page.locator("#english")).toContainText("203 教室");
      await expect(prompt).toBeHidden();
      if (!touch) await page.keyboard.press("e");
      await expect(dialog).toBeHidden();
      await move("a", 0);
      await move("s", 1.6);
      await expect(page.locator("#destination")).toContainText("中间上楼");
      await move("s", school.approach);
      expect(await page.evaluate(() => window.game.footSupport)).toBeUndefined();
    });
  });
}
