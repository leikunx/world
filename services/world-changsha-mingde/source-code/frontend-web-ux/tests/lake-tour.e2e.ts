import { expect, test, type Page } from "@playwright/test";

async function ready(page: Page) {
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 16000 });
}

test("the north pond study draws the actual reflection once it is ready, then sleeps", async ({
  page,
}) => {
  await page.addInitScript(() => {
    // Count actual cleared targets, not shader compilation or an empty canvas.
    const gl = WebGL2RenderingContext.prototype;
    const clear = gl.clear;
    gl.clear = function (bits) {
      if (this.canvas === document.getElementById("world")) {
        const [, , w, h] = this.getParameter(this.VIEWPORT);
        if (w === h && (w === 512 || w === 256) && this.getParameter(this.FRAMEBUFFER_BINDING))
          performance.mark("pond-reflection");
        if (!this.getParameter(this.FRAMEBUFFER_BINDING)) performance.mark("pond-screen");
      }
      clear.call(this, bits);
    };
  });
  await page.goto("/?study=grove&prefetch=0");
  await ready(page);
  const mirrors = () => page.evaluate(() => performance.getEntriesByName("pond-reflection").length);
  await expect.poll(mirrors, { timeout: 8000 }).toBeGreaterThan(0);
  const idle = await page.evaluate(async () => {
    const frames = () => performance.getEntriesByName("pond-screen").length;
    await new Promise(requestAnimationFrame);
    const before = frames();
    for (let i = 0; i < 10; i++) await new Promise(requestAnimationFrame);
    return frames() - before;
  });
  expect(idle).toBe(0);
  const previous = await mirrors();
  await page.getByRole("button", { name: "放大细看" }).click();
  await expect(page.getByRole("button", { name: "还原全景" })).toBeVisible();
  expect(await mirrors()).toBe(previous);
});

test("look out across the north pond from the bridge and keep the street after reloading", async ({
  page,
}) => {
  const world = page.locator("#world");
  const streets: string[] = [];
  page.on("request", (r) => {
    if (/\/streets-.*\.js$/.test(r.url())) streets.push(r.url());
  });
  await page.goto("/?place=lake&view=first&prefetch=0");
  await ready(page);
  await expect(world).toHaveAttribute("data-district", "off");
  expect(streets).toHaveLength(0);
  await page.keyboard.down("ArrowRight");
  try {
    await page.waitForFunction(
      () => Number(document.getElementById("world")!.dataset.heading) > -0.2,
    );
  } finally {
    await page.keyboard.up("ArrowRight");
  }
  await expect(world).toHaveAttribute("data-district", "ready", { timeout: 8000 });
  expect(streets).toHaveLength(1);
  await page.reload();
  await ready(page);
  await expect(world).toHaveAttribute("data-district", "ready");
});

test.describe("lakeside approach", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  for (const ramp of [false, true])
    test(
      "walk from the bridge by " + (ramp ? "ramp" : "steps") + " then reload in the gallery",
      async ({ page }) => {
        test.setTimeout(65000);
        const requests: string[] = [];
        page.on("request", (r) => {
          const path = new URL(r.url()).pathname;
          if (/\/(lake-tour|covered-tour|dining-interior)-[\w-]{8}\.js$/.test(path))
            requests.push(path);
        });
        const place = ramp ? "lake-ramp" : "lake-walk";
        await page.goto("/?place=gate&prefetch=0");
        await ready(page);
        await page.locator("#map").tap();
        await page.locator('.stations [data-id="lake"]').tap();
        const link = page.getByRole("link", { name: ramp ? "过桥走坡道" : "过桥走石阶" });
        await expect(link).toHaveAttribute("href", "/?place=" + place);
        expect(requests).toEqual([]);
        const selection = ramp ? "chengde" : "lake";
        await page.goto("/sky-view?prefetch=0&place=" + selection);
        await ready(page);
        const door = page.locator("#hallDoor");
        await expect(door).toHaveAttribute("href", "/?place=" + place);
        await expect(door).toBeInViewport();
        expect(requests).toEqual([]);
        await door.tap();
        await ready(page);
        const world = page.locator("#world");
        await expect(world).toHaveAttribute("data-mode", "guided");
        await expect(page.locator("#target")).toContainText("成德楼南翼");
        await expect(page.locator("#place")).toHaveText("太白桥", { timeout: 8000 });
        await expect(page.locator("#place")).toHaveText("楚辞亭", { timeout: 20000 });
        await expect(page.locator("#place")).toHaveText(ramp ? "成德楼坡道" : "成德楼石阶", {
          timeout: 14000,
        });
        await expect(world).toHaveAttribute("data-mode", "walk", { timeout: 32000 });
        await expect(world).toHaveAttribute("data-position", "104.90,-127.45,0.00");
        expect(requests).toHaveLength(1);
        expect(requests[0]).toContain("/lake-tour-");
        await page.reload();
        await ready(page);
        await expect(world).toHaveAttribute("data-position", "104.90,-127.45,0.00");
        await expect(world).toHaveAttribute("data-mode", "walk");
        expect(requests).toHaveLength(1);
      },
    );
});
