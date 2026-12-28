import { test, expect } from "@playwright/test";
import { campusPlaces, walkStart } from "../src/pages/home/campus-index";

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]) {
  test.describe("校图与室外入口 " + viewport.width, () => {
    test.use({ viewport, hasTouch: viewport.width < 600, isMobile: viewport.width < 600 });
    test("区分旧站和候车处，转向保持两个位置，步行仍抵达站台", async ({ page }) => {
      const station = campusPlaces.find((p) => p.key === "p389912")!;
      await page.goto("/?place=思明鸟瞰&site=" + station.key);
      const survey = page.locator("#birdLabels .selected");
      const start = page.locator("#birdArrival");
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready");
      await expect(survey).toContainText("旧址");
      await expect(start).toHaveText("候车点");
      await expect(page.locator("#birdAlias")).toContainText("珍珠湾");
      for (const control of ["#birdNorth", "#birdRotate", "#birdRotate"]) {
        await page.locator(control).click();
        await expect(survey).toBeInViewport({ ratio: 1 });
        await expect(start).toBeInViewport({ ratio: 1 });
        const a = (await survey.boundingBox())!,
          b = (await start.boundingBox())!;
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(80);
      }
      await page.locator("#birdWalk").click();
      await expect(page.locator("#location")).toHaveText(station.name);
      const player = await page.evaluate(() => window.game.player);
      expect(player.x).toBeCloseTo(walkStart(station).x, 1);
      expect(player.z).toBeCloseTo(walkStart(station).z, 1);
    });
    test("偏移的校图地标有入口标记，取消和切换时不残留", async ({ page }) => {
      await page.goto("/?place=思明鸟瞰&site=b377588");
      const start = page.locator("#birdArrival");
      await expect(start).toHaveText("步行起点");
      await expect(start).toBeVisible();
      await page.locator("#birdClear").click();
      await expect(start).toBeHidden();
      for (const [key, visible] of [
        ["b392911", true],
        ["b390040", true],
        ["b389900", false],
      ] as const) {
        await page.locator("#birdDirectory").click();
        const list = page.locator("#birdList");
        if (key === "b390040")
          await expect(list.locator('[data-key="p389991"], [data-key="b390040"]')).toHaveCount(1);
        await list.locator('[data-key="' + key + '"]').click();
        await expect(start).toBeVisible({ visible });
        if (visible) await expect(page.locator("#birdLabels .selected")).toContainText("校图");
        if (key === "b390040") {
          await expect(page.locator("#birdName")).toHaveText("曾厝垵学生公寓1期食堂");
          const origin = page.locator("#birdSourceMore");
          await expect(origin).toContainText("海韵一期餐厅");
          await expect(origin).toHaveAttribute(
            "href",
            "https://map.xmu.edu.cn/#/poi/detail/poi/389991",
          );
        }
      }
    });
  });
}

test("窄横屏转向后，校图位置与步行落点不被信息卡和工具栏挡住", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("/?place=思明鸟瞰");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready");
  for (const key of ["b389839", "b392911", "p389932", "p389912"]) {
    await page.locator("#birdDirectory").click();
    await page.locator('#birdList [data-key="' + key + '"]').click();
    for (const action of ["#birdNorth", "#birdRotate", "#birdRotate", "#birdRotate"]) {
      await page.locator(action).click();
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const rect = (selector: string) =>
                document.querySelector(selector)!.getBoundingClientRect();
              const overlap = (a: DOMRect, b: DOMRect) =>
                a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom;
              const pair = [rect("#birdArrival"), rect("#birdLabels .selected")];
              return (
                pair.every(
                  (p) =>
                    p.width > 0 &&
                    p.left > 0 &&
                    p.right < innerWidth &&
                    p.top > 0 &&
                    p.bottom < innerHeight &&
                    ["#birdDetails", ".birdFind", ".birdTools"].every(
                      (selector) => !overlap(p, rect(selector)),
                    ),
                ) && !overlap(pair[0]!, pair[1]!)
              );
            }),
          { message: key + " " + action },
        )
        .toBe(true);
    }
  }
});
