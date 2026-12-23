import assert from "node:assert/strict";
import { exercise, drag, keys, info, scene, save } from "./browser.mjs";

// Only the loopback preview exposes the renderer for diagnosis.
const snapshot = (p) =>
  p.evaluate(() => {
    const { camera, renderer, frames } = window.njuReview;
    const { frame, calls, triangles } = renderer.info.render;
    const { width, height } = renderer.domElement;
    return {
      frame,
      calls,
      triangles,
      width,
      height,
      vis: document.visibilityState,
      moving: frames.moving,
      animating: frames.animating,
      eye: camera.position.toArray(),
      textures: renderer.info.memory.textures,
      geometries: renderer.info.memory.geometries,
    };
  });
async function still(page, label, delay = 1000) {
  await page.waitForTimeout(delay);
  const first = await snapshot(page);
  assert(first.frame > 0 && first.calls > 0 && first.triangles > 1000, label + " must be visible");
  assert(!first.moving && !first.animating, label + " must settle");
  const callbacks = await page.evaluate(async () => {
    const original = window.requestAnimationFrame;
    let count = 0;
    window.requestAnimationFrame = (cb) => {
      count++;
      return original.call(window, cb);
    };
    try {
      await new Promise((r) => setTimeout(r, 850));
      return count;
    } finally {
      window.requestAnimationFrame = original;
    }
  });
  assert.equal(callbacks, 0, label + " scheduled a frame at rest");
  assert.deepEqual(await snapshot(page), first, label + " changed at rest");
  console.log(
    label,
    first.vis,
    first.frame,
    first.width,
    first.height,
    first.calls,
    first.triangles,
  );
  return first;
}
const fetched = (p) =>
  p.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((r) => r.name.includes("/assets/"))
      .map((r) => r.name),
  );
await exercise(async ({ base, open }) => {
  assert(new URL(base).hostname === "127.0.0.1", "Use a local preview");
  const p = await open();
  await p.goto("/?audit=1&prefetch=0");
  await scene(p, "game");
  await p.waitForLoadState("networkidle");
  const start = await still(p, "walk idle", 2000);
  await p.keyboard.down("w");
  await p.waitForTimeout(600);
  const motion = await snapshot(p);
  assert(motion.moving && motion.width < start.width && motion.eye[2] < start.eye[2] - 1);
  await p.keyboard.up("w");
  const end = await still(p, "walk released", 1800);
  assert.equal(start.width, end.width);
  await p.keyboard.press("h");
  await p.waitForSelector("dialog[open]");
  await still(p, "help");
  await p.click("#close");
  for (const view of ["first", "third"]) {
    await p.keyboard.press("v");
    await p.waitForSelector('body[data-camera="' + view + '"]');
    await still(p, view, 1350);
  }
  const saved = await save(p);
  // Exercise the lifecycle handlers even when a browser driver forces
  // foreground visibility. A real tab switch is checked separately.
  await p.keyboard.down("w");
  await p.waitForTimeout(500);
  await p.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })),
  );
  await still(p, "pagehide handler", 450);
  const stopped = await save(p);
  assert(stopped.z < saved.z);
  await p.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
  );
  await p.keyboard.up("w");
  const returned = await still(p, "pageshow handler", 1650);
  assert.equal(returned.width, start.width);
  assert.deepEqual(await save(p), stopped);
  await keys(p, "w", 500);
  await still(p, "second walk", 1800);
  assert((await save(p)).z < stopped.z - 1);
  const beforeMap = await save(p);
  await p.click("#map");
  await scene(p, "sandbox");
  await p.waitForLoadState("networkidle");
  await still(p, "map opened");
  const session = await p.context().newCDPSession(p);
  let warm;
  for (let i = 1; i <= 10; i++) {
    const name = i % 2 ? "whitebox" : "sandbox";
    await p.click("#" + name);
    await scene(p, name);
    await p.waitForTimeout(260);
    if (i === 2 || i === 10) {
      const { geometries, textures } = await still(p, "switch " + i);
      await session.send("HeapProfiler.collectGarbage");
      const { jsEventListeners } = await session.send("Memory.getDOMCounters");
      const status = { geometries, textures, network: (await fetched(p)).length, jsEventListeners };
      if (!warm) warm = status;
      else
        assert.deepEqual(status, warm, "Warm mode switches should reuse listeners and resources");
    }
  }
  for (const name of ["sandbox", "whitebox"]) {
    await p.click("#" + name);
    await scene(p, name);
    for (let k = 0; k < 2; k++) {
      await drag(p);
      const map = await still(p, name + " drag " + (k + 1), 500);
      assert.equal(map.width, start.width);
    }
    const before = await info(p);
    // After a drag or a tab switch the pointer may be over a place name.
    // The first wheel gesture there must still zoom the underlying map.
    await p.locator("#markers button:visible:not(#me)").first().hover();
    await p.mouse.wheel(0, -156);
    await still(p, name + " wheel");
    assert.notEqual((await info(p)).scale, before.scale);
  }
  await p.click("#resume");
  await scene(p, "game");
  await still(p, "restored walk", 1500);
  assert.deepEqual(await save(p), beforeMap);
  await p.context().close();
});
