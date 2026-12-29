import { expect, test, type Page } from "@playwright/test";
import { saveKey } from "../src/pages/home/persistence";
import { stored } from "./local-progress";

// Keep a full byte comparison in memory. A failure should disclose the changed
// revision, not a player's saved state or multiplayer identifier.
function bytes(page: Page) {
  return page.evaluate((key) => localStorage.getItem(key), saveKey);
}

async function originalSave(page: Page) {
  await page.goto("/?prefetch=0");
  await expect(page.locator("#onlineOpen.connected")).toHaveText("1 在线", { timeout: 25000 });
  for (const driving of [true, false]) {
    await page.keyboard.press("e");
    await expect.poll(async () => (await stored(page))?.state?.driving).toBe(driving);
  }
  const revision = (await stored(page))!.revision;
  const original = await bytes(page);
  expect(revision).toBeGreaterThan(0);
  expect(original !== null).toBe(true);
  return { revision, original };
}

for (const failure of ["module", "503 to solo"] as const) {
  test(`unconfirmed page cannot replace the active player's save after ${failure}`, async ({
    page: owner,
    context,
    baseURL,
  }) => {
    test.setTimeout(80000);
    if (!baseURL || new URL(baseURL).hostname !== "127.0.0.1") throw Error("Local test only");
    const uploads: string[] = [];
    context.on("request", (request) => {
      if (new URL(request.url()).pathname === "/api/save") uploads.push(request.method());
    });
    const { revision, original } = await originalSave(owner);
    const other = await context.newPage();
    let blocked = 0;
    let sockets = 0;
    other.on("websocket", (ws) => {
      if (new URL(ws.url()).pathname === "/api/campus/live") sockets++;
    });
    try {
      if (failure === "module") {
        await other.route(
          (u) => u.pathname.endsWith("/pages/home/campus-life.ts"),
          (route) => {
            blocked++;
            return route.abort("failed");
          },
        );
      } else {
        await other.route(
          (u) => u.pathname === "/api/campus/session",
          (route) => {
            blocked++;
            return route.fulfill({ status: 503, headers: { "Retry-After": "30" } });
          },
        );
      }
      await other.goto("/?prefetch=0");
      await expect(other.locator("#hud")).toBeVisible({ timeout: 25000 });
      await expect.poll(() => blocked).toBeGreaterThan(0);
      if (failure === "module") {
        await expect(other.locator("#notice")).toContainText("仍可漫游");
      } else {
        await other.locator("#onlineOpen").click();
        const panel = other.locator("#campusPanel");
        await expect(panel).toBeVisible();
        const solo = panel.getByRole("button", { name: "切换单人", exact: true });
        if ((await solo.isVisible()) && (await solo.isEnabled())) {
          await solo.click();
        }
        if (await panel.isVisible())
          await panel.getByRole("button", { name: "关闭厦园同行", exact: true }).click();
      }
      // Do not assume that opening the panel grants the second page a seat.
      // Check both the visible control and the actual automatic write after E.
      expect.soft(await other.locator("#save").isDisabled(), "save must stay locked").toBe(true);
      await other.keyboard.press("e");
      await expect(other.locator("#vehicle")).toBeVisible();
      await other.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
      expect
        .soft((await bytes(other)) === original, "other page changed the walking save")
        .toBe(true);
      expect.soft((await stored(owner))?.revision).toBe(revision);
      expect.soft((await bytes(owner)) === original, "owner saw a foreign write").toBe(true);
      expect.soft(await owner.locator("#save").isEnabled()).toBe(true);
    } finally {
      await other.close();
    }
    await owner.bringToFront();
    await expect(owner.locator("#onlineOpen.connected")).toHaveText("1 在线");
    expect.soft(sockets).toBe(0);
    expect
      .soft((await bytes(owner)) === original, "closing the other page must preserve bytes")
      .toBe(true);
    await expect.soft(owner.locator("#save")).toBeEnabled();
    const beforeKey = (await stored(owner))!.revision;
    await owner.keyboard.press("e");
    await expect.soft.poll(async () => (await stored(owner))?.revision).toBeGreaterThan(beforeKey);
    expect.soft((await stored(owner))?.state?.driving).toBe(true);
    expect(uploads).toEqual([]);
  });
}
