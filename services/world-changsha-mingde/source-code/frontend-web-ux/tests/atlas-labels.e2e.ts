import { test, expect } from "@playwright/test";

for (const density of [1, 2]) {
  test.describe("atlas at " + density + " device pixels per CSS pixel", () => {
    test.use({ deviceScaleFactor: density, reducedMotion: "reduce" });
    test("arrival labels stay on physical pixels while keeping the shared camera", async ({
      page,
    }) => {
      await page.goto("/sky-view");
      await expect(page.locator("#world")).toHaveAttribute("data-district", "ready", {
        timeout: 16000,
      });
      await expect(page.locator("#world")).toHaveAttribute(
        "data-pose",
        "79.83258,0,-43.53431,2.15196,0.47407,245.0464",
      );
      const bounds = await page.locator("#markers button:visible").evaluateAll((pins) =>
        pins.map((pin) => {
          const { x, y } = pin.getBoundingClientRect();
          return [x * devicePixelRatio, y * devicePixelRatio];
        }),
      );
      expect(bounds.length).toBeGreaterThanOrEqual(4);
      for (const coord of bounds.flat()) expect(coord).toBeCloseTo(Math.round(coord), 4);
    });
  });
}
