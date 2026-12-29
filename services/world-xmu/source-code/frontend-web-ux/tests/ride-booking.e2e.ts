import { expect, test } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

for (const [platform, line, target, touch] of [
  ["zeng", "52", "厦大学生公寓", false],
  ["flats", "D520", "曾厝垵西路", true],
] as const) {
  test.describe(line + " 预约下车", () => {
    if (touch) test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } });

    test("中途停靠保留本站手动下车，提示预约站且不会提前离车", async ({ page }) => {
      test.setTimeout(265000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const act = (id: string) => (touch ? page.locator(id).tap() : page.locator(id).click());
      const hint = page.locator("#rideHint");
      const bell = page.locator("#rideBell");
      const select = page.locator("#rideDestination");
      const panel = page.locator("#passenger");
      await page.goto("/");
      await expect(page.locator("#hud")).toBeVisible({ timeout: 18000 });
      await act("#pause");
      await act("#busOpen");
      await page.locator("#busPlatform").selectOption(platform, { timeout: 16000 });
      await page
        .locator("#busLine")
        .selectOption({ label: line === "D520" ? "D520 · 定制" : line }, { timeout: 5000 });
      await act("#busRide");
      await act("#rideStart");
      await expect(page.locator("#rideNumber")).toHaveText(line, { timeout: 20000 });
      if (!touch) {
        await page.keyboard.press("e");
        await expect(hint).toContainText("已按铃");
        await page.keyboard.press("e");
        await expect(bell).toHaveText("下站下车");
      }
      await act("#rideBoard");
      await select.selectOption({ index: 3 });
      await select.selectOption({ index: 0 });
      await expect(page.locator("#rideSkip")).toContainText("快进一站");
      await select.selectOption({ index: 2 });
      await expect(page.locator("#rideSkip")).toContainText(target);
      await act("#rideResume");
      await expect(hint).toHaveText("将在" + target + "下车");
      // Advance with normal game time, so this exercises the intermediate stop.
      await expect(page.locator("#rideStatus")).toHaveText("已到站", { timeout: 142000 });
      await expect(page.locator("#rideName")).toHaveText("西边社");
      await expect(bell).toHaveText("下车");
      await expect(bell).not.toHaveAttribute("aria-pressed", "true");
      await expect(hint).toHaveText("下站" + target + "自动下车", { timeout: 1800 });
      expect(
        await hint.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.height > 0;
        }),
      ).toBe(true);
      await expect(panel).toBeVisible();
      await expect(page.locator("#rideStatus")).toHaveText("下站下车", { timeout: 22000 });
      await expect(page.locator("#rideName")).toHaveText(target);
      await expect(bell).toHaveText("取消下车");
      await expect(hint).not.toContainText("已按铃");
      await act("#rideBoard");
      await expect(select.locator("option:checked")).toContainText(target);
      await act("#rideSkip");
      await expect(panel).toBeHidden({ timeout: 24000 });
      await expect(page.locator("#hail")).toHaveText(target + " · 乘车");
      await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
      expect(errors).toEqual([]);
    });
  });
}

// The 202 walk can be started beside the public stop. Closing a ticket or
// being refused in the lane must not have the effect of actually taking a bus.
for (const mode of ["下一班", "已到站", "占道", "触屏"] as const) {
  test.describe("202 步行挑战与乘车 · " + mode, () => {
    const touch = mode === "触屏";
    if (touch) test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    test("确认前看清影响，关票或被拒可继续，乘车返回后可重新开始", async ({ page }) => {
      test.setTimeout(105000);
      const player =
        mode === "占道"
          ? { x: 974.321056849332, z: 459.1389645182878, yaw: Math.PI / 4 }
          : { x: 974.53, z: 460.88, yaw: 15.62 };
      const act = (id: string) => (touch ? page.locator(id).tap() : page.locator(id).click());
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      const world = page.locator("#world");
      const challenge = page.locator("#haiyunClassWalk");
      const status = page.locator("#haiyunClassWalkStatus");
      const ticket = page.locator("#rideTicket[open] #rideMessage");
      const select = page.locator("#rideRoute");
      const line = "52　往厦大学生公寓";
      const active = async () => {
        await expect(challenge).toHaveAttribute("data-phase", "gate");
        await expect(status).toContainText("走斑马线");
        await expect(page.locator("#haiyunClassWalkCancel")).toBeVisible();
      };
      const open = async () => {
        await act("#hail");
        await select.selectOption({ label: line });
        await expect(page.locator("#rideTicket .rideLine b").last()).toHaveText("西边社");
      };
      await seedSave(page, { ...new Game().snapshot(), player, view: player.yaw });
      await page.goto("/?prefetch=0");
      await expect(world).toHaveAttribute("data-transit", "ready", { timeout: 35000 });
      await expect(page.locator("#haiyunClassWalkStart")).toBeVisible({ timeout: 20000 });
      await open();
      await expect(ticket).not.toContainText("步行挑战");
      await act("#rideBack");
      await act("#haiyunClassWalkStart");
      await active();
      await open();
      await expect(ticket).toContainText("上车会结束本次 202 步行挑战");
      await expect(ticket).toContainText("返回可继续步行");
      await act("#rideBack");
      await active();
      if (mode === "已到站") {
        // Observe an unmodified clock. Do not dispatch a coach to the stop.
        await page.waitForFunction(
          () =>
            window.game.crowd?.fleet?.buses.some(
              (b) =>
                b.track.line.number === "52" &&
                !b.away &&
                b.wait > 1 &&
                b.speed === 0 &&
                b.track.calls[b.next - 1]?.id === "zeng",
            ),
          null,
          { timeout: 60000 },
        );
      }
      await open();
      await expect(ticket).toContainText("上车会结束本次 202 步行挑战");
      await expect(page.locator("#rideStart")).toHaveText(
        mode === "已到站" ? "上车" : "乘坐下一班",
      );
      await act("#rideStart");
      if (mode === "占道") {
        await expect(ticket).toContainText("请先离开公交车道");
        await act("#rideBack");
        await active();
      } else {
        await expect(world).toHaveAttribute("data-travel", "bus", { timeout: 18000 });
        await expect(page.locator("#rideNumber")).toHaveText("52");
        await expect(page.locator("#rideName")).toHaveText("西边社");
        await act("#rideBoard");
        await expect(page.locator("#ridePause p")).toContainText("202 步行挑战需重新开始");
        await act("#rideReturn");
        await expect(world).toHaveAttribute("data-travel", "walk");
        await expect(status).toContainText("挑战结束");
        await act("#haiyunClassWalkStart");
        await active();
      }
      await act("#haiyunClassWalkCancel");
      await open();
      await expect(ticket).not.toContainText("步行挑战");
      await act("#rideBack");
      expect(errors).toEqual([]);
    });
  });
}
