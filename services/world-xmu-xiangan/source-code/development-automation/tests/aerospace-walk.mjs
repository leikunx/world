import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { writeFileSync } from "node:fs";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader", "--js-flags=--optimize-for-size"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const key = "xmu-xiangan:route:v1";
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ x: 62.5, z: -424, yaw: 0, mode: "walk" }));
  });
  await page.goto("http://127.0.0.1:3023/?view=first&prefetch=0&audit=1");
  const ready = () =>
    page.waitForFunction(
      () =>
        window.xaReview &&
        document.body.dataset.detail === "ready" &&
        document.body.dataset.mode === "walk",
      null,
      { timeout: 90000 },
    );
  await ready();
  const pose = () => page.evaluate(() => window.xaReview.camera.position.toArray());
  const start = await pose();
  assert.ok(Math.hypot(start[0] - 62.5, start[2] + 424) < 0.1);
  const poses = [start];
  for (const [label, z] of [
    ["seam", -433],
    ["crossing", -451],
    ["junction", -464],
    ["far", -476],
  ]) {
    await page.keyboard.down("w");
    try {
      await page.waitForFunction((t) => window.xaReview.camera.position.z <= t, z, {
        timeout: 45000,
      });
    } finally {
      await page.keyboard.up("w");
      await page.screenshot({ path: join(process.argv[2], label + ".png") });
    }
    const point = await pose();
    console.log(label, point);
    poses.push(point);
    assert.ok(Math.abs(point[0] - 62.5) < 0.3 && Math.abs(point[2] - z) < 1.5);
  }
  await page.waitForFunction(
    () => Math.abs(JSON.parse(localStorage.getItem("xmu-xiangan:route:v1")).z + 476) < 1.5,
    null,
    { timeout: 10000 },
  );
  await page.reload();
  await ready();
  const restored = await pose();
  writeFileSync(join(process.argv[2], "walk.json"), JSON.stringify({ poses, restored, errors }));
  assert.ok(Math.hypot(restored[0] - poses.at(-1)[0], restored[2] - poses.at(-1)[2]) < 0.5);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
