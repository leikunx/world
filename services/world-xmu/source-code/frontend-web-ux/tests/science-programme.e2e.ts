import { expect, test, type Page } from "@playwright/test";
import { science, southStair } from "../src/pages/home/science-plan";
import { walkControls } from "./walk-controls";

const entrances = [
  {
    touch: false,
    tour: "科学艺术中心",
    frame: science,
    porch: 46,
    label: "西门告示",
    name: "科学艺术中心 · 西门廊",
    access: "从西广场登大阶",
  },
  {
    touch: true,
    tour: "科学艺术中心 · 二楼侧梯",
    frame: southStair,
    porch: 32.52,
    label: "南门告示",
    name: "科学艺术中心 · 南门廊",
    access: "从芙蓉路登南梯",
  },
] as const;

function pose(page: Page) {
  return page.evaluate(() => {
    const { player, height, view, pitch, seated } = window.game;
    return { ...player, height, view, pitch, seated };
  });
}

for (const entrance of entrances) {
  test.describe(entrance.name, () => {
    if (entrance.touch)
      test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

    test("read the virtual programme and return to the same landing", async ({ page }) => {
      test.setTimeout(120000);
      const errors: string[] = [];
      const recordings: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("request", (request) => {
        if (/\/assets\/rec-[a-z]+-/.test(request.url())) recordings.push(request.url());
      });
      await page.goto("/?quality=balanced&place=" + encodeURIComponent(entrance.tour));
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 45000,
      });
      const visit = page.locator("#visitSite");
      if (entrance.touch) await visit.tap();
      else await visit.click();
      const prompt = page.locator("#scienceProgrammeOpen");
      const dialog = page.getByRole("dialog", { name: "科艺中心活动告示" });
      await expect(prompt).toBeHidden();
      const floor = (await pose(page)).height;
      const move = await walkControls(page, entrance.frame, entrance.touch);
      await move("w", entrance.porch);
      await expect(prompt).toBeVisible();
      await expect(prompt).toContainText(entrance.label);
      await expect(page.locator("#scienceProgramme")).toHaveCount(0);
      const before = await pose(page);
      expect(before.height).toBeGreaterThan(floor + 3.3);
      expect(before.seated).toBe(false);
      if (entrance.touch) await prompt.tap();
      else await page.keyboard.press("e");
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText(entrance.name);
      await expect(dialog).toContainText(entrance.access);
      await expect(dialog).toContainText("游戏内科艺中心剧场未开放");
      await expect(dialog).toContainText("虚拟节目单");
      await expect(dialog).toContainText("现实活动请以学校公告为准");
      await expect(dialog).toContainText("李成义·张治华音乐厅");
      await expect(dialog.getByRole("listitem")).toHaveCount(3);
      const close = dialog.getByRole("button", { name: "返回门廊" });
      await expect(close).toBeInViewport();
      expect(await pose(page)).toEqual(before);
      if (entrance.touch) await close.tap();
      else await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(prompt).toBeFocused();
      expect(await pose(page)).toEqual(before);
      // Open before the player has finished braking. Resuming a stopped
      // visit must not replay the last stride into a door or down a stair.
      await prompt.evaluate((button) => {
        window.game.speed = 9;
        (button as HTMLButtonElement).click();
      });
      await expect(dialog).toBeVisible();
      expect(await page.evaluate(() => window.game.speed)).toBe(0);
      await close.click();
      await expect(dialog).toBeHidden();
      expect(await pose(page)).toEqual(before);
      await move("s", entrance.frame.start);
      await expect(prompt).toBeHidden();
      expect(recordings).toEqual([]);
      expect(errors).toEqual([]);
    });
  });
}
