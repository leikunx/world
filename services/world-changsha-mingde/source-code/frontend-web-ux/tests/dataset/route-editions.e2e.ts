import { expect, test, type Page } from "@playwright/test";

async function chooseWalk(page: Page) {
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 20000 });
  await page.locator("#map").click();
  await page.locator("#buildings").click();
  await page.locator(".visit-trails summary").click();
  const panel = page.locator(".visit-trails");
  const version = panel.getByLabel("选择路线版本");
  const select = panel.getByLabel("选择校园路线");
  await expect(version).toBeVisible({ timeout: 3500 });
  await expect(select.locator("option")).toHaveCount(24);
  return {
    panel,
    version,
    select,
    go: panel.getByRole("link", { name: "从起点出发" }),
    back: panel.getByRole("link", { name: "反向走" }),
  };
}

for (const [name, width, height, touch] of [
  ["desktop", 1180, 690, false],
  ["portrait", 320, 640, true],
] as const)
  test.describe(name + " route editions", () => {
    test.use({
      viewport: { width, height },
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: "reduce",
    });
    test("choose the historic west side, reverse it, then visit the same route in the original model", async ({
      page,
    }) => {
      test.setTimeout(65000);
      await page.goto("/?place=gate&view=first&prefetch=0");
      const menu = await chooseWalk(page);
      await expect(menu.version).toHaveValue("");
      await expect(menu.select).toHaveValue("R20");
      await menu.select.selectOption("R01");
      await expect(menu.panel.locator("p")).toContainText("沿花池外侧");
      const court = menu.panel.getByRole("link", { name: "北院绕行", exact: true });
      await expect(court).toHaveAttribute("href", "/?route=N014&view=first");
      await expect(menu.panel.getByRole("link", { name: "北院返程", exact: true })).toHaveAttribute(
        "href",
        "/?route=N014&view=first&reverse=1",
      );
      await menu.version.selectOption("ground8");
      await expect(court).toBeHidden();
      await expect(menu.panel.locator("p")).not.toContainText("沿花池外侧");
      await expect(menu.back).toHaveAttribute("href", "/?route=R01&view=first&ground=8&reverse=1");
      await menu.select.selectOption("R08");
      for (const [period, landmark] of [
        ["plan", "主席台"],
        ["memory", "主席台"],
        ["", "主席台"],
        ["2012", "西直道树带"],
      ] as const) {
        await menu.version.selectOption(period);
        await expect(menu.select).toHaveValue("R08");
        await expect(menu.panel.locator("p")).toContainText(landmark);
        await expect(menu.select.locator("option:checked")).toContainText(
          period === "2012" ? "西侧树带" : "看台",
        );
        const suffix = period ? "&edition=" + period : "";
        await expect(menu.go).toHaveAttribute("href", "/?route=R08&view=first" + suffix);
        await expect(menu.back).toHaveAttribute(
          "href",
          "/?route=R08&view=first" + suffix + "&reverse=1",
        );
        expect(await menu.panel.evaluate((n) => n.scrollWidth - n.clientWidth)).toBeLessThanOrEqual(
          1,
        );
      }
      const world = page.locator("#world");
      await menu.back.click();
      await expect(world).toHaveAttribute("data-mode", "guided", { timeout: 20000 });
      await expect(page).toHaveURL(/edition=2012/);
      await page.locator("#guide").click();
      await expect(world).toHaveAttribute("data-mode", "walk");
      const reopened = await chooseWalk(page);
      await expect(reopened.version).toHaveValue("2012");
      await expect(reopened.select).toHaveValue("R08");
      await reopened.version.selectOption("plan");
      await expect(reopened.panel.locator("p")).toContainText("主席台");
      await reopened.go.click();
      await expect(world).toHaveAttribute("data-mode", "guided", { timeout: 20000 });
      await expect(page).toHaveURL(/edition=plan/);
      await expect(world).toHaveAttribute("data-camera", "first");
      await page.locator("#guide").click();
      const original = await chooseWalk(page);
      await expect(original.version).toHaveValue("plan");
      await expect(original.select).toHaveValue("R08");
      await original.select.selectOption("R12");
      await expect(original.back).toHaveAttribute(
        "href",
        "/?route=R12&view=first&edition=plan&reverse=1",
      );
    });
  });
