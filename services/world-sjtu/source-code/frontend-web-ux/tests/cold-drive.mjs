import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { preview, visit, state } from "./site.mjs";
import { resolve } from "node:path";
// Match the Siming cold-start conditions. Include the document and count
// completed responses, not the full length of every in-flight request.
const { site, out, stop } = await preview();
assert(["127.0.0.1", "localhost"].includes(new URL(site).hostname));
const rounds = Number(process.argv[2] ?? 3);
assert(Number.isInteger(rounds) && rounds > 0 && rounds <= 10);
const all = [];
try {
  for (let i = 1; i <= rounds; i++)
    for (const mobile of [true, false]) {
      const b = await chromium.launch({ channel: process.env.CHROME_CHANNEL || "chrome" });
      try {
        const p = await b.newPage(
          mobile
            ? {
                viewport: { width: 390, height: 844 },
                deviceScaleFactor: 2,
                isMobile: true,
                hasTouch: true,
              }
            : { viewport: { width: 1280, height: 800 } },
        );
        const c = await p.context().newCDPSession(p);
        await c.send("Network.enable");
        await c.send("Network.setCacheDisabled", { cacheDisabled: true });
        await c.send("Network.emulateNetworkConditions", {
          offline: false,
          latency: 100,
          downloadThroughput: 500000,
          uploadThroughput: 125000,
          connectionType: "cellular4g",
        });
        const errors = [];
        p.on("pageerror", (e) => errors.push(e.message));
        p.on("console", (e) => {
          if (e.type() === "error") errors.push(e.text());
        });
        p.on("request", (r) => {
          if (new URL(r.url()).pathname === "/api/save") errors.push("save request");
        });
        await visit(p, site, "/", true);
        const before = await state(p);
        assert.equal(before.body.place, "gate");
        assert.equal(before.body.suit, "changfeng");
        if (mobile) await p.getByRole("button", { name: "驾驶", exact: true }).tap();
        else await p.keyboard.press("e");
        await p.waitForFunction(() => window.sjtuStats().mode === "car");
        const response = await p.evaluate(() => performance.now());
        if (mobile) {
          const box = await p.locator(".stick").boundingBox();
          const x = box.x + box.width / 2,
            y = box.y + box.height / 2;
          for (const [type, dy] of [
            ["touchStart", 0],
            ["touchMove", -52],
          ])
            await c.send("Input.dispatchTouchEvent", { type, touchPoints: [{ x, y: y + dy }] });
        } else await p.keyboard.down("w");
        const report = await p.evaluate(async () => {
          const mark = performance.getEntriesByName("sjtu-playable")[0].startTime;
          let last = performance.now(),
            start = last,
            actor = null,
            first = null,
            f = [];
          while (last - start < 3300) {
            await new Promise(requestAnimationFrame);
            const now = performance.now();
            if (!actor && document.body.dataset.actor === "coupe") actor = now;
            if (!first && window.sjtuStats().pace > 0.03) first = now;
            f.push(now - last);
            last = now;
          }
          f.sort((a, b) => a - b);
          const list = [
            ...performance.getEntriesByType("navigation"),
            ...performance.getEntriesByType("resource"),
          ].filter((x) => x.name.startsWith(location.origin));
          const total = (arr) => arr.reduce((s, x) => s + x.transferSize, 0);
          return {
            ready: mark,
            initial: total(list.filter((x) => x.responseEnd <= mark)),
            bytes: total(list),
            actor,
            first,
            p95: f[Math.floor(0.95 * (f.length - 1))],
            max: f.at(-1),
            fps: (1000 * f.length) / (last - start),
            early: list.filter((x) => x.responseEnd <= mark).map((x) => x.name.split("/").pop()),
          };
        });
        if (mobile) await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        else await p.keyboard.up("w");
        const s = await state(p);
        const waterfall = await p.evaluate(() =>
          performance
            .getEntriesByType("resource")
            .map((x) => [
              x.name.split("/").pop(),
              Math.round(x.startTime),
              Math.round(x.responseEnd),
              x.transferSize,
            ]),
        );
        const result = {
          mobile,
          i,
          response,
          waterfall,
          tier: s.body.tier,
          mode: s.mode,
          meters: Math.hypot(before.x - s.x, before.y - s.y),
          blocked: s.blocked,
          errors,
          ...report,
        };
        all.push(result);
        const { early, waterfall: list, ...summary } = result;
        console.log(JSON.stringify(summary));
        writeFileSync(resolve(out, "cold-drive.json"), JSON.stringify(all, null, 1));
      } finally {
        await b.close();
      }
    }
} finally {
  await stop();
}
// Retain all measured rounds before checking the slowest one.
for (const r of all) {
  assert.deepEqual(r.errors, []);
  assert.equal(r.mode, "car");
  assert(r.meters > 5 && r.first > 0 && r.actor > 0, "Car must be visible and moving");
  assert(r.ready < 2000 && r.response < 2400 && r.actor < 2400, "Cold start or car not ready");
  assert(r.p95 < 40, "Driving frame time");
  if (r.mobile) {
    assert.equal(r.tier, "mobile");
    assert(r.initial > 0 && r.initial < 610000, "Mobile startup transfer");
    assert(r.bytes < 1900000, "Mobile driving transfer");
  }
}
