import { expect, test } from "@playwright/test";

test("find the grocery in both district views, enter, restore inside, and walk out", async ({
  page,
}) => {
  test.setTimeout(50000);
  const world = page.locator("#world");
  const position = () => world.evaluate((c) => Number(c.dataset.position!.split(",")[0]));
  await page.goto("/campus?view=district&prefetch=0");
  await expect(world).toHaveAttribute("data-district", "ready", { timeout: 15000 });
  await page.locator("#browse").click();
  await page.locator("#search").fill("生鲜超市");
  await page.locator('[data-id="market"]').click();
  await expect(page.locator("#name")).toHaveText("豹子岭生鲜超市");
  await page.locator("#color").click();
  await expect(world).toHaveAttribute("data-model", "sandbox", { timeout: 15000 });
  await expect(world).toHaveAttribute("data-place", "market");
  await page.locator("#enter").click();
  await expect(world).toHaveAttribute("data-mode", "walk", { timeout: 15000 });
  await expect(page.locator("#place")).toHaveText("豹子岭生鲜超市");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await expect.poll(position, { timeout: 11000 }).toBeLessThan(-195);
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  await page.keyboard.press("f");
  await expect(world).toHaveAttribute("data-mode", "walk");
  await page.reload();
  await expect(world).toHaveAttribute("data-mode", "walk", { timeout: 15000 });
  expect(await position()).toBeLessThan(-195);
  await page.keyboard.down("Shift");
  await page.keyboard.down("s");
  try {
    await expect.poll(position, { timeout: 11000 }).toBeGreaterThan(-181);
  } finally {
    await page.keyboard.up("s");
    await page.keyboard.up("Shift");
  }
  await expect(page.locator("#progress")).toHaveText("0/10");
});
