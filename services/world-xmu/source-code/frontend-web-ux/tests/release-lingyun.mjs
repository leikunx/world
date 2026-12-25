import assert from "node:assert/strict";
import { expect } from "@playwright/test";

export function liningChecks(origin) {
  const lining = (paths) => paths.filter((url) => url.includes("/lingyun-finish-"));
  return [
    async function returnToLingyun(page, requests) {
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "connection", {
          value: Object.assign(new EventTarget(), { effectiveType: "3g", saveData: true }),
          configurable: true,
        });
      });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Network.enable");
      const codes = new Map(),
        events = [];
      cdp.on("Network.responseReceivedExtraInfo", (e) => codes.set(e.requestId, e.statusCode));
      cdp.on("Network.responseReceived", (e) => {
        if (e.response.url.includes("/lingyun-finish-")) events.push(e);
      });
      let cold;
      for (const visit of [1, 2]) {
        const world = page.locator("#world");
        await page.goto(new URL("/?scene=shangxian-bars", origin).href);
        await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 60000 });
        assert.equal(lining(requests).length, visit - 1);
        const picker = page.locator("#placeStudy");
        if (visit === 1) await page.context().setOffline(true);
        try {
          await picker.selectOption("scene-lingyun-tunnel");
          if (visit === 1) {
            await expect(page.locator("#caption")).toContainText("凌云隧道");
            assert.equal(lining(requests).length, 0);
          }
        } finally {
          if (visit === 1) await page.context().setOffline(false);
        }
        await expect(world).toHaveAttribute("data-lingyun-lining", "ready", { timeout: 30000 });
        await picker.selectOption("scene-shangxian-bars");
        await picker.selectOption("scene-lingyun-tunnel");
        await expect(page.locator("#caption")).toContainText("凌云隧道");
        assert.equal(lining(requests).length, visit);
        const sizes = await page.evaluate(() =>
          performance
            .getEntriesByType("resource")
            .filter((e) => e.name.includes("/lingyun-finish-"))
            .map((e) => [e.transferSize, e.encodedBodySize]),
        );
        assert.equal(events.length, visit);
        const { requestId, response } = events.at(-1);
        // Chrome can expose a revalidated module as 304 or 200. Playwright
        // rejects body() for all 3xx, even when Chrome used the cached source.
        const data = await cdp.send("Network.getResponseBody", { requestId });
        const body = Buffer.from(data.body, data.base64Encoded ? "base64" : "utf8");
        const status = codes.get(requestId);
        const summary = { visit, sizes, status, bytes: body.length, cache: response.fromDiskCache };
        console.log("Lingyun module", summary);
        assert.equal(sizes.length, 1);
        assert(body.length > 0 && body.length < 100000);
        if (visit === 1) {
          assert.equal(status, 200);
          assert(sizes[0][0] > 300);
          cold = body;
        } else {
          // A validating 304 can have zero encoded bytes in Resource Timing.
          // Also require the cached body itself and a live shader on screen.
          assert(
            status === 304 || response.fromDiskCache || sizes[0][0] === 0,
            JSON.stringify(summary),
          );
          assert(sizes[0][0] <= 300);
          assert.deepEqual(body, cold);
        }
        if (visit === 1) await page.goto("about:blank");
      }
    },
  ];
}
