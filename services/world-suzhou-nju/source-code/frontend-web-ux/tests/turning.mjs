import assert from "node:assert/strict";
import { key, save, scene } from "./browser.mjs";

// Look around without walking. The camera never needs a per-frame write,
// even with no mouseup event in pointer lock. A turn must still survive
// reload or a trip to the background before the sharper still frame.
export async function turning({ open, base }) {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  for (const locked of [false, true]) {
    const page = await open();
    await page.addInitScript(
      ({ key, locked }) => {
        localStorage.setItem("nju-suzhou:rate", locked ? "60" : "30");
        window.turnWrites = 0;
        window.mapDraws = 0;
        const drawImage = CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage = function (...args) {
          if (this.canvas.id === "radar") window.mapDraws++;
          return drawImage.apply(this, args);
        };
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (name, value) {
          if (name === key) window.turnWrites++;
          return set.call(this, name, value);
        };
      },
      { key, locked },
    );
    await page.goto("/?audit=1&prefetch=0&view=first");
    await scene(page, "game");
    await page.waitForLoadState("networkidle");
    const width = await page.locator("body>canvas").getAttribute("width");
    await page.waitForFunction(() => window.mapDraws > 0);
    const map = await page.evaluate(() => window.mapDraws);
    assert(map > 0, "The minimap must be visible before sampling");
    await page.mouse.move(510, 360);
    if (locked) {
      await page.mouse.click(510, 360);
      await page.waitForFunction(() => !!document.pointerLockElement);
    } else await page.mouse.down();
    const start = Date.now();
    await page.mouse.move(810, 432, { steps: 65 });
    if (!locked) await page.mouse.up();
    const elapsed = Date.now() - start;
    await page.waitForFunction(
      () => !window.njuReview.frames.moving && !window.njuReview.frames.animating,
    );
    await page.waitForTimeout(200);
    const camera = (p) =>
      p.evaluate(() => {
        const { camera, renderer } = window.njuReview;
        return {
          yaw: -camera.rotation.y,
          pitch: camera.rotation.x,
          width: String(renderer.domElement.width),
          writes: window.turnWrites,
          frame: renderer.info.render.frame,
        };
      });
    const idle = await camera(page);
    const pose = await save(page);
    assert.equal(
      await page.evaluate(() => window.mapDraws),
      map,
      "Keep the map when turning in place",
    );
    const direction = await page.evaluate(() => {
      const element = document.getElementById("heading");
      const matrix = new DOMMatrix(getComputedStyle(element).transform);
      return Math.atan2(matrix.b, matrix.a);
    });
    assert(Math.abs(direction - idle.yaw) < 0.011, "The current direction stays visible");
    assert(pose && Math.abs(pose.yaw) > 0.3 && Math.abs(pose.pitch) > 0.05);
    assert.equal(idle.width, width);
    assert.equal(idle.yaw, pose.yaw);
    assert.equal(idle.pitch, pose.pitch);
    assert(
      idle.writes > 0 && idle.writes <= 2 + Math.floor(elapsed / 1400),
      "Checkpoints only during a long gesture",
    );
    await page.waitForTimeout(350);
    assert.deepEqual(await camera(page), idle);
    if (locked) {
      // No release or high-quality frame between this motion and suspension.
      await page.mouse.move(830, 445);
      await page.evaluate(() =>
        window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })),
      );
      assert.notEqual((await save(page)).yaw, pose.yaw);
    }
    const expected = await save(page);
    await page.reload();
    await scene(page, "game");
    const back = await camera(page);
    assert.equal(back.yaw, expected.yaw);
    assert.equal(back.pitch, expected.pitch);
    await page.waitForFunction(() => window.mapDraws > 0);
    const beforeWalk = await page.evaluate(() => window.mapDraws);
    await page.keyboard.down("w");
    try {
      await page.waitForFunction((initial) => window.mapDraws > initial, beforeWalk, {
        timeout: 3500,
      });
    } finally {
      await page.keyboard.up("w");
    }
    console.log(
      locked ? "Locked pointer" : "Mouse drag",
      idle.writes,
      "writes over",
      elapsed,
      "ms, pose and resolution restored",
    );
    await page.context().close();
  }
}
