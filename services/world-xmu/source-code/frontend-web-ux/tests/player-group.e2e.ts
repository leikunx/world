import { expect, test, type Page } from "@playwright/test";

// Never put the live invitation in a browser fixture.
const sample = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAYAAAAGAAQAAAACMvIgSAAAAKUlEQVR4nO3BAQEAAAABINNNN0SVBgAAAAAAAAAAAAAAAAAAAAAA4MoACysAgcCIwnsAAAAASUVORK5CYII=",
  "base64",
);
async function invitation(page: Page) {
  const requests: string[] = [];
  const state = { available: true, ttl: 300000 };
  await page.route("**/api/player-group", (route) => {
    const method = route.request().method();
    requests.push(method);
    return route.fulfill(
      state.available
        ? {
            status: 200,
            contentType: "image/png",
            headers: {
              "X-Group-Expires": String(Date.now() + state.ttl),
              "X-Group-TTL": String(state.ttl),
              "Cache-Control": "no-store",
            },
            body: method === "GET" ? sample : undefined,
          }
        : { status: 204 },
    );
  });
  await page.goto("/?prefetch=0");
  await expect(page.locator("#hud")).toBeVisible({ timeout: 30000 });
  return { state, requests };
}
for (const touch of [false, true]) {
  test.describe(touch ? "touch group" : "desktop group", () => {
    test.use({
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1366, height: 768 },
    });
    test("feedback shows the QR directly, enlargement preserves the draft and pause returns to the menu", async ({
      page,
    }) => {
      test.setTimeout(65000);
      const { requests, state } = await invitation(page);
      expect(requests).toEqual([]);
      const click = (sel: string) => (touch ? page.locator(sel).tap() : page.locator(sel).click());
      await click("#reportIssue");
      await expect(page.locator("#issueMessage")).toBeVisible();
      await page.locator("#issueMessage").fill("希望增加夜间漫游");
      const inline = page.locator("#issueGroup img");
      await expect(inline).toBeVisible();
      expect(requests).toEqual(["GET"]);
      for (const [width, height] of touch
        ? ([
            [390, 844],
            [320, 568],
            [568, 320],
            [844, 390],
            [390, 844],
          ] as const)
        : ([[1366, 768]] as const)) {
        await page.setViewportSize({ width, height });
        await expect(inline).toBeInViewport({ ratio: 0.99 });
        await expect(page.locator("#issueSubmit")).toBeInViewport();
        expect(
          await page.locator("#feedback").evaluate((e) => e.scrollWidth <= e.clientWidth),
        ).toBe(true);
      }
      await click("#issueGroup");
      const group = page.locator("#playerGroup");
      await expect(group).toContainText("厦大漫游-AI游戏玩家共创");
      await expect(group.locator("img")).toBeInViewport({ ratio: 0.99 });
      const saving = page.waitForEvent("download");
      await click("#saveGroupCode");
      const saved = await saving;
      expect(saved.suggestedFilename()).toMatch(/\.png$/);
      await click("#closePlayerGroup");
      await expect(page.locator("#issueMessage")).toHaveValue("希望增加夜间漫游");
      await click("#issueClose");
      await click("#pause");
      await click("#playerGroupOpen");
      await expect(group.locator("img")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(group).not.toBeVisible();
      await expect(page.locator("#menu")).toBeVisible();
      await click("#resume");
      state.ttl = 1300;
      await click("#reportIssue");
      await expect(inline).toBeVisible();
      await click("#issueGroup");
      await expect(group.locator("img")).toBeVisible();
      await expect(inline).toBeHidden({ timeout: 5000 });
      await expect(group.getByRole("status")).toContainText("暂时不可用");
      await expect(page.locator("#saveGroupCode")).not.toHaveAttribute("href", /.+/);
      await click("#closePlayerGroup");
      await expect(page.locator("#issueMessage")).toHaveValue("希望增加夜间漫游");
      state.available = false;
      await click("#issueClose");
      await click("#pause");
      await expect(page.locator("#playerGroupOpen")).toBeHidden();
      await click("#resume");
      await click("#reportIssue");
      await expect(page.locator("#issueMessage")).toBeEditable();
      await expect(inline).toBeHidden();
      expect(await page.pageErrors()).toEqual([]);
    });
  });
}

test("invite after twenty active seconds excludes pauses and does not stop play or repeat after refresh", async ({
  page,
}) => {
  test.setTimeout(85000);
  const { requests } = await invitation(page);
  const reminder = page.locator("#groupPrompt");
  await page.locator("#pause").click();
  await expect(page.locator("#menu")).toBeVisible();
  await page.waitForTimeout(4000);
  await page.locator("#resume").click();
  const resumed = await page.evaluate(() => performance.now());
  await page.waitForTimeout(17000);
  await expect(reminder).toBeHidden();
  await expect(reminder).toBeVisible({ timeout: 7500 });
  expect((await page.evaluate(() => performance.now())) - resumed).toBeGreaterThan(18500);
  expect(requests).not.toContain("GET");
  await expect(reminder).toContainText("玩家共创群");
  expect(
    await reminder.evaluate((node) => {
      const r = node.getBoundingClientRect();
      return Array.from(document.querySelectorAll("#hud button, #stick, #vehicle"))
        .filter((b) => {
          if (node.contains(b) || !b.checkVisibility()) return false;
          const q = b.getBoundingClientRect();
          return (
            q.width > 0 &&
            q.height > 0 &&
            q.left < r.right &&
            q.right > r.left &&
            q.top < r.bottom &&
            q.bottom > r.top
          );
        })
        .map((b) => b.id);
    }),
  ).toEqual([]);
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.keyboard.down("w");
  await expect(page.locator("#world")).toHaveAttribute("data-pose", /Walk|Run/);
  await page.keyboard.up("w");
  await page.locator("#groupJoin").click();
  await expect(page.locator("#playerGroup img")).toBeVisible();
  await page.locator("#closePlayerGroup").click();
  await expect(reminder).toBeHidden();
  await page.reload();
  await expect(page.locator("#hud")).toBeVisible();
  await page.waitForTimeout(21000);
  await expect(reminder).toBeHidden();
  expect(await page.pageErrors()).toEqual([]);
});

test.describe("compact invitation controls", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 375, height: 320 } });
  test("the prompt, feedback and travel buttons remain tappable at short heights", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await invitation(page);
    const prompt = page.locator("#groupPrompt");
    await expect(prompt).toBeVisible({ timeout: 26500 });
    for (const [width, height] of [
      [320, 265],
      [320, 360],
      [390, 288],
      [480, 255],
      [568, 320],
      [626, 352],
      [844, 390],
      [390, 844],
      [375, 320],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expect(page.locator("#groupDismiss")).toBeInViewport({ ratio: 0.99 });
      await expect(page.locator("#groupJoin")).toBeInViewport({ ratio: 0.99 });
      const blocked = await page.evaluate(() => {
        const ids = [
          "reportIssue",
          "pause",
          "bike",
          "flight",
          "groupJoin",
          "groupDismiss",
          "onlineOpen",
          "passportOpen",
        ];
        return ids.filter((id) => {
          const rect = document.getElementById(id)!.getBoundingClientRect();
          return !document
            .elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
            ?.closest("#" + id);
        });
      });
      expect(blocked, width + "×" + height).toEqual([]);
    }
    await page.locator("#groupJoin").tap();
    await expect(page.locator("#playerGroup img")).toBeVisible();
    await page.locator("#closePlayerGroup").tap();
    await page.locator("#flight").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-travel", "jet");
    expect(await page.pageErrors()).toEqual([]);
  });
});
