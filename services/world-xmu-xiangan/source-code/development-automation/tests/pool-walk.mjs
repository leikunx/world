import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { writeFileSync } from "node:fs";
const browser = await chromium.launch({
  channel: "msedge",
  args: [
    "--disable-background-networking",
    "--enable-unsafe-swiftshader",
    "--js-flags=--optimize-for-size",
  ],
});
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const key = "xmu-xiangan:route:v1";
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ x: 0, z: -452, yaw: 0, mode: "walk" }));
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
  await page.waitForFunction(() => window.xaReview.scene.getObjectByName("poolDetails"));
  assert.ok(
    await page.evaluate(() => {
      const pool = window.xaReview.scene.getObjectByName("poolDetails");
      return (
        !!pool.getObjectByName("PoolSign") && pool.getObjectByName("Pool_Truss").position.x === 10
      );
    }),
  );
  const start = await pose();
  assert.ok(Math.hypot(start[0] - 0, start[2] + 452) < 0.1);
  const poses = [start];
  for (const [label, z] of [
    ["road", -464],
    ["entry", -477],
    ["stairs", -488],
    ["landing", -490.4],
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
    assert.ok(Math.abs(point[0] - 0) < 0.3 && Math.abs(point[2] - z) < 1.5);
  }
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(() => window.xaReview.camera.position.z < -490.75, null, {
      timeout: 8000,
    });
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          let ticks = 0;
          const tick = () => (++ticks >= 12 ? resolve() : requestAnimationFrame(tick));
          tick();
        }),
    );
  } finally {
    await page.keyboard.up("w");
  }
  const closed = await pose();
  console.log("door", closed);
  assert.ok(closed[2] >= -491.06 && closed[2] < -490.75);
  assert.ok(closed[1] > 23.6 && closed[1] < 24.6);
  poses.push(closed);
  await page.waitForFunction(
    () => Math.abs(JSON.parse(localStorage.getItem("xmu-xiangan:route:v1")).z + 491) < 0.35,
    null,
    { timeout: 10000 },
  );
  writeFileSync(join(process.argv[2], "approach.json"), JSON.stringify({ poses, errors }));
  await page.reload();
  await ready();
  const restored = await pose();
  writeFileSync(join(process.argv[2], "walk.json"), JSON.stringify({ poses, restored, errors }));
  assert.ok(Math.hypot(restored[0] - poses.at(-1)[0], restored[2] - poses.at(-1)[2]) < 0.5);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
