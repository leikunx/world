import { expect, test, type Page } from "@playwright/test";

async function ready(page: Page) {
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 16000 });
}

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
