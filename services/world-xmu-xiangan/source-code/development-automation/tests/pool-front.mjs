import { poolFit } from "./pool-camera.mjs";
import { chromium } from "@playwright/test";
import { join } from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const spec = JSON.parse(
  readFileSync(
    new URL(
      "../../../test/dataset/004-佘明培游泳馆/02-标准视图/01-正面/相机参数.json",
      import.meta.url,
    ),
  ),
);
const browser = await chromium.launch({
  channel: process.env.XIANGAN_HEADLESS_SHELL === "1" ? undefined : "msedge",
  args: [
    "--disable-background-networking",
    "--disable-extensions",
    "--disable-component-update",
    "--enable-unsafe-swiftshader",
    "--js-flags=--optimize-for-size",
  ],
});
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() =>
    localStorage.setItem(
      "xmu-xiangan:route:v1",
      JSON.stringify({ x: 0, z: -452, yaw: 0, mode: "walk" }),
    ),
  );
  await page.goto("http://127.0.0.1:3023/?view=first&prefetch=0&audit=1");
  await page.waitForFunction(
    () =>
      window.xaReview?.scene.getObjectByName("poolDetails") &&
      document.body.dataset.detail === "ready",
    null,
    { timeout: 90000 },
  );
  await page.screenshot({ path: join(process.argv[2], "walk.png") });
  const player = await page.evaluate(() => {
    const { scene, camera } = window.xaReview;
    const base = scene.getObjectByName("poolDetails").position;
    return {
      position: camera.position.toArray(), quaternion: camera.quaternion.toArray(),
      fov: camera.fov, aspect: camera.aspect, base: base.toArray(),
    };
  });
  const eye = [player.position[1] - player.base[1], player.position[2] - player.base[2]];
  assert.ok(Math.abs(player.position[0] - player.base[0]) < 0.01, "Player off doorway axis");
  assert.ok(Math.abs(eye[1] - 110) < 0.01, "Unexpected camera distance");
  const fit = poolFit(...eye);
  writeFileSync(join(process.argv[2], "diagnostic.json"), JSON.stringify({ player, eye, fit }, null, 2));
  const frames = {};
  for (const [name, adjust] of [
    ["player", null],
    ["front", null],
    ["diagnostic", fit],
  ]) {
    const result = await page.evaluate(
      ({ s, adjust, name }) => {
        const { scene, camera, renderer } = window.xaReview;
        const part = scene.getObjectByName("poolDetails");
        if (!part.getObjectByName("PoolSign")) throw Error("Pool sign missing");
        const c = camera.clone();
        // Retain the original D estimate in the dataset. Its Y is underground.
        if (name !== "player") {
          c.position.fromArray(s.位置);
          c.position.y = camera.position.y;
          c.lookAt(s.目标[0], part.position.y + 8, s.目标[2]);
          c.fov = s.垂直视野度;
        }
        if (adjust) {
          const { yaw, pitch, fov } = adjust;
          c.lookAt(
            c.position.x + Math.sin(yaw),
            c.position.y + Math.tan(pitch),
            c.position.z - Math.cos(yaw),
          );
          c.fov = fov;
        }
        const [w, h] = s.分辨率;
        c.aspect = w / h;
        c.updateProjectionMatrix();
        const size = renderer.getSize({ set: (x, y) => ({ x, y }) });
        const ratio = renderer.getPixelRatio();
        let png;
        try {
          renderer.setPixelRatio(1);
          renderer.setSize(w, h, false);
          renderer.render(scene, c);
          png = renderer.domElement.toDataURL();
        } finally {
          renderer.setSize(size.x, size.y, false);
          renderer.setPixelRatio(ratio);
        }
        return {
          pose: c.position.toArray(),
          base: part.position.toArray(),
          walk: camera.position.toArray(),
          quaternion: c.quaternion.toArray(), fov: c.fov, aspect: c.aspect, png,
        };
      },
      { s: spec, adjust, name },
    );
    const data = Buffer.from(result.png.split(",")[1], "base64");
    assert.equal(data.readUInt32BE(16), spec.分辨率[0]);
    assert.equal(data.readUInt32BE(20), spec.分辨率[1]);
    writeFileSync(join(process.argv[2], name + ".png"), data);
    assert.ok(result.pose[1] > result.base[1]);
    const { png, ...metadata } = result;
    frames[name] = metadata;
    if (name === "player") {
      assert.deepEqual(result.pose, player.position);
      assert.deepEqual(result.quaternion, player.quaternion);
      assert.equal(result.fov, player.fov);
      assert.equal(result.aspect, player.aspect);
    }
    console.log(result.base, result.walk, result.pose);
  }
  writeFileSync(join(process.argv[2], "frames.json"), JSON.stringify(frames, null, 2));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
