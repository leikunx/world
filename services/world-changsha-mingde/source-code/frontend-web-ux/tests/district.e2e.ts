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

// Keep the original opposite-lane check for the undated layout. In the
// surveyed edition, e67c69a8099b shows the box only west of the bollards.
for (const edition of ["plan", "current"]) {
  test(`Shuxiang Road yellow hatching after loading the district (${edition})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    const suffix = edition === "plan" ? "&edition=plan" : "";
    await page.goto("/?land=194,-34,-1.5708&view=first&time=day&prefetch=0" + suffix);
    const world = page.locator("#world");
    await expect(world).toHaveAttribute("data-district", "ready", { timeout: 15000 });
    await expect(world).toHaveAttribute("data-position", "194.00,-34.00,0.00");
    await expect(page.locator("#boot")).toHaveCount(0);
    await expect
      .poll(async () => {
        const screenshot = await world.screenshot({ scale: "css" });
        const yellowFraction = async (top: number, height: number) => {
          const pixels = await sharp(screenshot)
            .extract({ left: 256, top, width: 720, height })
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
        };
        const opposite = await yellowFraction(512, 65);
        if (edition === "plan") return opposite;
        // Sample the school lane below the yellow pedestrian barriers. Require
        // both conditions in the same frame, so a second box fails the test.
        const school = await yellowFraction(408, 38);
        return opposite < 0.002 ? school : 0;
      })
      .toBeGreaterThan(0.02);
  });
}
