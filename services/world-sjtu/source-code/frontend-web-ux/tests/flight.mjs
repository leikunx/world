// R08. Follow the five control points with real mouse and keyboard input.
// No scripted pose, tour, route fetch or teleport is involved.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { preview, visit, state, settle, capture } from "./site.mjs";
const { site, out, stop } = await preview();
assert(["localhost", "127.0.0.1"].includes(new URL(site).hostname));
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || "chrome" });
const points = [
  ["gate", -353.34, -592.33],
  ["lake", -458.46, -230.08],
  ["library", 231.49, 348.37],
  ["dining3", -143.28, 403.48],
  ["stadium", -93.8, -282.71],
];
const difference = (t) => Math.atan2(Math.sin(t), Math.cos(t));
const range = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rows = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [],
    requests = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("request", (r) => requests.push(new URL(r.url()).pathname));
  await visit(page, site, "/");
  await settle(page);
  await page.waitForFunction(() => document.body.dataset.actor === "changfeng");
  const launch = await state(page);
  assert.equal(launch.body.place, "gate");
  await page.keyboard.press("f");
  await page.waitForFunction(() => window.sjtuStats().altitude > 55);
  await page.keyboard.down("Shift");
  await page.keyboard.down("Space");
  await page.waitForFunction(() => window.sjtuStats().altitude >= 162);
  await page.keyboard.up("Space");
  await page.keyboard.up("Shift");
  await page.mouse.move(640, 560);
  await page.mouse.down();
  await page.mouse.move(640, 386);
  await page.mouse.up();
  await settle(page);
  const height = (await state(page)).altitude;
  assert(height >= 160 && height < 178);
  for (const back of [false, true]) {
    const path = back ? [...points].reverse() : points;
    const origin = await state(page);
    for (const [id, x, y] of path.slice(1)) {
      const prev = await state(page);
      const yaw = Math.atan2(x - prev.x, y - prev.y);
      const dx = -difference(yaw - prev.yaw) / 0.0045;
      if (Math.abs(dx) > 4) {
        await page.mouse.move(640 - dx / 2, 371);
        await page.mouse.down();
        await page.mouse.move(640 + dx / 2, 371);
        await page.mouse.up();
      }
      assert(Math.abs(difference(yaw - (await state(page)).yaw)) < 0.006);
      await page.keyboard.down("Shift");
      await page.keyboard.down("w");
      try {
        await page.waitForFunction(() => document.body.dataset.animation === "Glide");
        await page.waitForFunction(
          ({ x, y, yaw }) => {
            const s = window.sjtuStats();
            return (x - s.x) * Math.sin(yaw) + (y - s.y) * Math.cos(yaw) < 0.85;
          },
          { x, y, yaw },
          { timeout: 33000 },
        );
      } finally {
        await page.keyboard.up("w");
        await page.keyboard.up("Shift");
      }
      await page.waitForFunction(
        () => window.sjtuStats().speed === 0 && document.body.dataset.animation === "Hover",
      );
      await settle(page);
      const now = await state(page);
      const log = {
        back,
        id,
        x: now.x,
        y: now.y,
        error: range(now, { x, y }),
        height: now.altitude,
        mode: now.mode,
        pace: now.pace,
        actor: now.body.actor,
      };
      console.log(JSON.stringify(log));
      rows.push(log);
      assert(log.error < 7 && Math.abs(log.height - height) < 0.01);
      assert.equal(log.actor, "changfeng");
      assert.equal(now.body.skin, "霜刃");
      assert.equal(log.mode, "fly");
      assert(Math.abs(range(prev, now) - (now.pace - prev.pace)) < 0.08);
      assert(!now.tour && !now.route && !now.blocked);
      await capture(page, out, (back ? "return-" : "out-") + id);
    }
    const landed = await state(page);
    assert(landed.pace - origin.pace > 2250 && landed.pace - origin.pace < 2450);
    console.log("R08", back ? "return" : "outbound", landed.pace - origin.pace);
    if (!back) {
      await page.reload({ waitUntil: "commit" });
      await settle(page);
      await page.waitForFunction(() => document.body.dataset.actor === "changfeng");
      const restored = await state(page);
      assert.equal(restored.mode, "fly");
      assert(range(restored, landed) < 0.02 && Math.abs(restored.altitude - height) < 0.01);
    }
  }
  await page.keyboard.press("1");
  await page.waitForFunction(() => window.sjtuStats().mode === "walk");
  await settle(page);
  const home = await state(page);
  assert(range(home, launch) < 7 && home.feet >= 0 && home.feet < 1);
  assert.equal(home.body.place, "gate");
  await page.reload({ waitUntil: "commit" });
  await settle(page);
  await page.waitForFunction(() => document.body.dataset.actor === "changfeng");
  const restored = await state(page);
  assert.equal(restored.mode, "walk");
  assert(range(restored, home) < 0.02);
  assert(!requests.some((r) => /\/(?:paths|tour|walkways|network)-/.test(r)));
  assert.deepEqual(errors, []);
  console.log("Landed at gate, save restored", home.x, home.y);
} finally {
  writeFileSync(resolve(out, "flight.json"), JSON.stringify(rows, null, 2));
  await browser.close();
  await stop();
}
