import { expect, test } from "@playwright/test";

test("the written question and diagram remain readable on every board panel", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/?place=classroom&wing=lecheng-north&floor=5&view=first&prefetch=0");
  const activity = page.getByRole("button", { name: "查看板书" });
  await expect(activity).toBeVisible({ timeout: 16000 });
  await activity.click();
  const sheet = page.getByRole("dialog", { name: "折半查找" });
  const problem = "在有序数组中，怎样快速找到 18？";
  const series = "3、6、8、12、16、18、24";
  await sheet.locator("summary").click();
  const notes = sheet.locator(".course-notes");
  await expect(notes).toHaveText(/下标 0 至 6/);
  await expect(notes).toContainText(series);
  await expect(notes).toContainText("下标 5 的 18");
  for (const caption of ["课件", "左板", "整板", "右板"]) {
    const tab = sheet.getByRole("button", { name: caption, exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-pressed", "true");
    await expect(sheet.locator(".course-line")).toHaveText(problem);
    const label = await sheet.getByRole("img").getAttribute("aria-label");
    expect(label).toContain(problem);
    if (caption === "课件" || caption === "整板") expect(label).toContain(series);
    expect(await sheet.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await page.keyboard.press("ArrowRight");
  await expect(sheet.getByRole("button", { name: "整板" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(activity).toBeVisible();
  await activity.click();
  const view = await sheet.getByRole("button", { name: "返回教室" }).evaluate((button) => {
    // An input can arrive before the browser dispatches the dialog's close event.
    if (!(button instanceof HTMLButtonElement)) throw Error("Missing close button");
    button.click();
    document.getElementById("viewpoint")!.click();
    return document.getElementById("world")!.dataset.view;
  });
  expect(view).toBe("third");
  await expect(sheet).toHaveCount(0);
});

test("switching rooms retires the previous board before the next frame", async ({ page }) => {
  await page.goto("/?place=classroom&wing=lecheng-north&floor=2&room=2&view=first&prefetch=0");
  const board = page.getByRole("button", { name: "查看板书" });
  await expect(board).toBeVisible({ timeout: 16000 });
  await page.locator("#map").click();
  await page.locator("#buildings").click();
  await page.getByLabel("选择本层课题").selectOption({ label: "思想政治 · 市场价格与供求" });
  // Check synchronously. Waiting for a locator here can let a repaint mask a stale action.
  const retired = await page.locator("#visit-room").evaluate((button) => {
    if (!(button instanceof HTMLButtonElement)) throw Error("Missing classroom button");
    button.click();
    return document.getElementById("activity")!.hidden;
  });
  expect(retired).toBe(true);
  await board.click();
  await expect(page.getByRole("dialog", { name: "市场价格与供求" })).toBeVisible();
});
