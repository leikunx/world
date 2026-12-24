import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { preview, visit } from "./site.mjs";
const { out, site, stop } = await preview();
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1160, height: 725 } });
  if (site.startsWith("https:"))
    await p.addInitScript(() => Object.defineProperty(navigator, "doNotTrack", { value: "1" }));
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await visit(p, site, "/");
  const go = async (right) => p.getByRole("button", { name: right, exact: true }).first().click();
  await go("校园导览");
  await go("出发");
  await p.locator(".tour:not([hidden])").waitFor();
  await go("调整步速");
  for (const rev of [false, true]) {
    if (rev) await p.getByText("原路返回", { exact: true }).click();
    await p.waitForFunction((r) => window.sjtuStats().tour?.rev === r, rev);
    const t = Date.now();
    let state,
      step = 0,
      last,
      range = 0,
      next = 0;
    while (Date.now() - t < 155000) {
      state = await p.evaluate(() => {
        const { tour, x, y, yaw, pace, feet, blocked, failed, scale } = window.sjtuStats();
        return { tour, x, y, yaw, pace, feet, blocked, failed, scale };
      });
      assert(state.tour);
      assert.equal(state.blocked, false);
      assert(state.feet >= 0 && state.feet < 0.9);
      if (last) {
        const delta = Math.hypot(state.x - last.x, state.y - last.y);
        assert(delta < 17, "transport discontinuity");
        range += delta;
      }
      if (Date.now() > next || state.tour.holding) {
        console.log(
          rev ? "in" : "out",
          ((Date.now() - t) / 1000).toFixed(2),
          JSON.stringify(state),
        );
        next = Date.now() + 6500;
        await p.screenshot({
          type: "jpeg",
          quality: 86,
          path: resolve(out, "r01-" + (rev ? "in" : "out") + "-" + step++ + ".jpg"),
        });
      }
      if (state.tour.holding) break;
      last = state;
      await p.waitForTimeout(320);
    }
    assert(state.tour.complete);
    assert(state.pace > 290 && state.pace < 300);
    assert(range > 265);
    const [x, y] = rev ? [-353.34, -592.33] : [-448, -371];
    assert(Math.hypot(state.x - x, state.y - y) < 0.01);
    assert(!state.failed.length);
    console.log("R01", rev ? "return" : "outbound", "pass", range.toFixed(1), "m observed");
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  await stop();
}
