import { expect, test } from "@playwright/test";
import sharp from "sharp";

test("campus, street grid, massing, link restore and return to the east gate", async ({ page }) => {
  const seen: string[] = [];
  page.on("request", (r) => {
    if (/\/streets-.*\.js$/.test(r.url())) seen.push(r.url());
  });
  const world = page.locator("#world");
  await page.goto("/campus?mode=sandbox&prefetch=0");
  await expect(world).toHaveAttribute("data-district", "off");
  expect(seen).toHaveLength(0);
  await page.locator("#district").click();
  await expect(world).toHaveAttribute("data-district", "ready", { timeout: 15000 });
  await expect(page.locator("#count")).toContainText("周边");
  await page.locator("#plan").click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        Number(document.querySelector<HTMLElement>("#world")!.dataset.pose!.split(",")[4]),
      ),
    )
    .toBeCloseTo(Math.PI / 2, 3);
  const pose = await world.getAttribute("data-pose");
  await page.locator("#white").click();
  await expect(world).toHaveAttribute("data-model", "white");
  await expect(world).toHaveAttribute("data-district", "ready");
  await expect(world).toHaveAttribute("data-pose", pose!);
  expect(seen.length).toBeLessThanOrEqual(1);
  await page.locator("#browse").click();
  await page.locator("#search").fill("天心大道");
  await page.locator('[data-id="tianxin"]').click();
  await expect(page.locator("#name")).toHaveText("天心大道");
  await page.reload();
  await expect(world).toHaveAttribute("data-district", "ready");
  await expect(page.locator("#name")).toHaveText("天心大道");
  await page.locator("#enter").click();
  await expect(world).toHaveAttribute("data-mode", "walk");
  await expect(world).toHaveAttribute("data-district", "ready");
  const before = await world.getAttribute("data-position");
  await page.keyboard.down("w");
  await expect.poll(() => world.getAttribute("data-position")).not.toBe(before);
  await page.keyboard.up("w");
  await page.waitForTimeout(150);
  const saved = await world.getAttribute("data-position");
  await page.reload();
  await expect(world).toHaveAttribute("data-position", saved!);
  await page.getByRole("button", { name: "返回东门" }).click();
  await expect(page.locator("#place")).toHaveText("东门");
  await expect(page.locator("#progress")).toHaveText("0/10");
});

test("the walk and courtyard link lead to a usable covered passage", async ({ page }) => {
  await page.goto("/campus?mode=sandbox&place=clock");
  await page.locator("#gallery").click();
  await expect(page.locator("#world")).toHaveAttribute("data-position", "28.00,-38.25,0.00");
  await expect(page.locator("#place")).toHaveText("乐诚堂外廊");
});

test("the yellow hatching remains visible from Shuxiang Road after loading the district", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/?land=194,-34,-1.5708&view=first&time=day&prefetch=0");
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-district", "ready", { timeout: 15000 });
  await expect(world).toHaveAttribute("data-position", "194.00,-34.00,0.00");
  await expect(page.locator("#boot")).toHaveCount(0);
  // The near carriageway fills this band below the horizon and left of
  // the active controls. A white zebra alone should not satisfy the test.
  await expect
    .poll(async () => {
      const pixels = await sharp(await world.screenshot({ scale: "css" }))
        .extract({ left: 256, top: 512, width: 720, height: 65 })
        .removeAlpha()
        .raw()
        .toBuffer();
      let yellow = 0;
      for (let i = 0; i < pixels.length; i += 3) {
        const r = pixels[i]!,
          g = pixels[i + 1]!,
          b = pixels[i + 2]!;
        if (r >= 170 && g >= 110 && r - g > 20 && g - b > 42) yellow++;
      }
      return yellow / (pixels.length / 3);
    })
    .toBeGreaterThan(0.02);
});
