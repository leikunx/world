import { expect, test } from "@playwright/test";

// The short layout hides the suffix. Check the ink of the number rather than
// the bounding box of the surrounding label or just the center of the button.
const sizes = [
  [640, 361],
  [640, 360],
  [640, 359],
  [568, 320],
  [520, 360],
  [519, 360],
  [400, 301],
  [400, 300],
  [399, 300],
  [375, 320],
  [320, 320],
  [320, 568],
  [844, 390],
  [390, 844],
] as const;

test.use({ isMobile: true, hasTouch: true, viewport: { width: 640, height: 360 } });
test("the online digit is visible and opens the player list across short screen breakpoints", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(100000);
  if (!baseURL || new URL(baseURL).hostname !== "127.0.0.1") throw Error("Local test only");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.name));
  await page.goto("/?prefetch=0");
  const button = page.locator("#onlineOpen.connected");
  await expect(button).toHaveText("1 在线", { timeout: 30000 });
  const panel = page.locator(".cp-total");
  for (const [width, height] of sizes) {
    await test.step(width + " × " + height, async () => {
      await page.setViewportSize({ width, height });
      await expect(button).toBeVisible();
      await expect(button).toHaveAccessibleName(/1 在线/);
      await expect(button).toHaveText(/1/, { useInnerText: true });
      const hit = await button.evaluate(async (el) => {
        await new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        );
        const label = el.querySelector("span")!;
        const digit = label.firstChild;
        if (!(digit instanceof Text) || digit.data.trim() !== "1")
          throw Error("Expected one displayed digit");
        const range = document.createRange();
        range.selectNodeContents(digit);
        const mark = range.getBoundingClientRect();
        const box = el.getBoundingClientRect();
        const chat = document.querySelector("#chatOpen")!.getBoundingClientRect();
        const x = mark.left + mark.width / 2,
          y = mark.top + mark.height / 2;
        const canTap = (x: number, y: number) => el.contains(document.elementFromPoint(x, y));
        return {
          x,
          y,
          viewport: [innerWidth, innerHeight],
          drawn:
            mark.width > 0 && mark.height > 0 && getComputedStyle(label).visibility === "visible",
          fits:
            mark.left >= box.left &&
            mark.right <= box.right &&
            mark.top >= box.top &&
            mark.bottom <= box.bottom,
          separate: box.right <= chat.left + 0.01,
          onScreen:
            box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight,
          wide: box.width >= 36,
          digit: canTap(x, y),
          surface: [0.2, 0.5, 0.8].every((dx) =>
            [0.25, 0.5, 0.75].every((dy) =>
              canTap(box.x + dx * box.width, box.y + dy * box.height),
            ),
          ),
        };
      });
      expect(hit).toMatchObject({
        viewport: [width, height],
        drawn: true,
        fits: true,
        separate: true,
        onScreen: true,
        wide: true,
        digit: true,
        surface: true,
      });
      await page.touchscreen.tap(hit.x, hit.y);
      await expect(panel).toHaveText("1 人在线");
      await page.getByRole("button", { name: "关闭厦园同行", exact: true }).tap();
      await expect(panel).toBeHidden();
    });
  }
  expect(errors).toEqual([]);
});
