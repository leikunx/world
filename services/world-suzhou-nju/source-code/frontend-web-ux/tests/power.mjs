import assert from "node:assert/strict";
import { exercise, drag, keys, info, scene, save } from "./browser.mjs";
import { turning } from "./turning.mjs";
import { graphicsRecovery } from "./graphics-recovery.mjs";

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

// A queued frame can predate the event that wakes a sleeping scene.
async function earlierFrame(page) {
  await page.evaluate(() => {
    const request = window.requestAnimationFrame;
    window.requestAnimationFrame = (cb) => {
      window.requestAnimationFrame = request;
      return request.call(window, (now) => cb(now - 100));
    };
  });
}

// Hold the next paint until after release. This makes a short, real press
// deterministic on 30 and 60 fps displays without a busy wait or fake clock.
async function briefMovement(open, touch) {
  const page = await open(touch);
  await page.goto("/?audit=1&view=first&prefetch=0");
  await scene(page, "game");
  await page.waitForLoadState("networkidle");
  const device = touch ? "joystick" : "keyboard";
  const session = touch && (await page.context().newCDPSession(page));
  const pad = await page.locator("#pad").boundingBox();
  await still(page, device + " ready", 450);
  for (const action of touch ? ["cancel", "tap"] : ["cancel", "tap", "sprint"]) {
    const before = await snapshot(page);
    const interrupted = action === "cancel";
    await page.evaluate(() => {
      const frames = [];
      const request = window.requestAnimationFrame;
      window.requestAnimationFrame = (cb) => frames.push(cb);
      window.resumePaint = () => {
        window.requestAnimationFrame = request;
        delete window.resumePaint;
        for (const cb of frames) window.requestAnimationFrame(cb);
      };
    });
    try {
      if (touch) {
        await session.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ x: pad.x + pad.width / 2, y: pad.y + pad.height * 0.18 }],
        });
        await page.waitForTimeout(24);
        await session.send("Input.dispatchTouchEvent", {
          type: interrupted ? "touchCancel" : "touchEnd",
          touchPoints: [],
        });
      } else if (action === "sprint") {
        await page.keyboard.down("Shift");
        await page.keyboard.press("w", { delay: 24 });
        const first = await save(page);
        assert(first.z < before.eye[2]);
        await page.keyboard.press("w", { delay: 24 });
        assert((await save(page)).z < first.z, "Lost second press before paint");
        await page.keyboard.up("Shift");
      } else {
        await page.keyboard.down("w");
        await page.waitForTimeout(24);
        if (interrupted) await page.evaluate(() => window.dispatchEvent(new Event("blur")));
        await page.keyboard.up("w");
      }
      assert.equal((await snapshot(page)).frame, before.frame, "No extra draw inside release");
    } finally {
      await page.evaluate(() => window.resumePaint());
    }
    await page.waitForTimeout(440);
    const after = await snapshot(page);
    const moved = before.eye[2] - after.eye[2];
    assert.equal(after.width, before.width);
    assert(!after.moving && !after.animating);
    if (interrupted) {
      assert.equal(moved, 0, "Interrupted input must not be replayed");
    } else {
      const limit = touch ? 0.641 : action === "sprint" ? 1.281 : 0.401;
      assert(moved > 0 && moved <= limit, device + " missed or repeated tap");
      assert.equal(after.eye[2], (await save(page)).z);
      assert(after.frame > before.frame);
    }
  }
  console.log(device, "brief movement saved, cancellation stayed still");
  await page.context().close();
}

async function stopAtShore(open) {
  const page = await open();
  await page.goto("/?audit=1&place=s09&view=third&prefetch=0");
  await scene(page, "game");
  await page.waitForLoadState("networkidle");
  const start = await snapshot(page);
  await page.keyboard.down("w");
  try {
    await page.waitForSelector('body[data-animation="Run"]');
    await page.waitForSelector('body[data-animation="Idle"]', { timeout: 4000 });
    const stopped = await still(page, "shoreline with forward held", 950);
    assert.equal(stopped.width, start.width);
    const { z } = await save(page);
    assert(z > 360 && z < 362, "stopped at the water's edge");
  } finally {
    await page.keyboard.up("w");
  }
  const atShore = await save(page);
  await keys(page, "s", 480);
  await still(page, "stepped back from the pond", 1200);
  assert((await save(page)).z > atShore.z + 1);
  await page.context().close();
}

// Do not rely on key repeat or another joystick movement to wake the scene.
// Changes must be visible before the key or joystick is released.
async function heldFromRest(open, mode) {
  const flying = mode === "fly";
  const page = await open(!flying);
  await page.goto("/?audit=1&view=first&prefetch=0");
  await scene(page, "game");
  await page.click("#" + mode);
  await page.waitForSelector('body[data-mode="' + mode + '"]');
  await page.waitForLoadState("networkidle");
  const before = await still(page, mode + " before input", flying ? 2600 : 900);
  if (flying) {
    await earlierFrame(page);
    await page.keyboard.down("Space");
    try {
      await page.waitForFunction((y) => window.njuReview.camera.position.y > y + 1, before.eye[1], {
        timeout: 3000,
      });
    } finally {
      await page.keyboard.up("Space");
    }
  } else {
    const session = await page.context().newCDPSession(page);
    const pad = await page.locator("#pad").boundingBox();
    assert(pad);
    await earlierFrame(page);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: pad.x + pad.width / 2, y: pad.y + pad.height * 0.18 }],
    });
    try {
      await page.waitForFunction(
        (z) => window.njuReview.camera.position.z < z - 0.3,
        before.eye[2],
        {
          timeout: 3000,
        },
      );
    } finally {
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
  }
  const after = await still(page, mode + " after release", 2100);
  assert.deepEqual([after.width, after.height], [before.width, before.height]);
  assert.notDeepEqual(before.eye, after.eye);
  if (!flying) {
    const visible = (name) =>
      page.evaluate((name) => !!window.njuReview.scene.getObjectByName(name)?.visible, name);
    assert(await visible("Sport cockpit"));
    assert(!(await visible("Electric sports coupe")));
    assert(!(await visible("南大苏州 · 校园观光车")));
    await page.keyboard.press("v");
    await page.waitForSelector('body[data-actor="coupe"]');
    assert(!(await visible("Sport cockpit")));
    const wheelBatches = () =>
      page.evaluate(() => {
        const car = window.njuReview.scene.getObjectByName("Electric sports coupe");
        return ["Sport tires", "Sport rims and rotors", "Sport calipers"].map((name) => {
          const mesh = car.getObjectByName(name);
          if (!mesh.isInstancedMesh || mesh.count !== 4) throw Error(name);
          return Array.from(mesh.instanceMatrix.array);
        });
      });
    const beforeDrive = await wheelBatches();
    await keys(page, "w", 500);
    await still(page, "parked sports coupe", 1400);
    const afterDrive = await wheelBatches();
    assert.deepEqual(afterDrive[0], afterDrive[1], "Tires and rims turn together");
    assert.deepEqual(beforeDrive[2], afterDrive[2], "Brake calipers stay on the axle");
    for (let offset = 0; offset < 64; offset += 16)
      assert.notDeepEqual(
        beforeDrive[0].slice(offset, offset + 16),
        afterDrive[0].slice(offset, offset + 16),
      );
    console.log("Four rolling tires, rotors and fixed calipers in three batches");
    await page.keyboard.press("e");
    await page.keyboard.press("j");
    await page.getByRole("button", { name: "乘观光车", exact: true }).click();
    await page.waitForSelector('body[data-actor="cart"]');
    await page.waitForSelector("#depart:visible", { timeout: 15000 });
    assert(!(await visible("Electric sports coupe")));
    assert.equal(await page.innerText("#modeName"), "观光车");
    const wheels = await page.evaluate(() => {
      const cart = window.njuReview.scene.getObjectByName("南大苏州 · 校园观光车");
      const groups = cart.children.filter((o) => o.isGroup);
      const parts = groups.flatMap((wheel) => wheel.children);
      return {
        spin: groups.map((wheel) => wheel.rotation.x),
        meshes: parts.length,
        geometries: new Set(parts.map((part) => part.geometry)).size,
        materials: new Set(parts.map((part) => part.material)).size,
      };
    });
    assert.equal(wheels.spin.length, 4);
    assert(wheels.spin.every((angle) => angle === wheels.spin[0] && Math.abs(angle) > 0));
    assert.equal(wheels.meshes, 8);
    assert.equal(wheels.geometries, 2);
    assert.equal(wheels.materials, 2);
    console.log("Four rolling wheels share two geometries and two materials");
  }
  await page.context().close();
}

// Release the mouse outside the page during a drag. The first hover on
// return should leave the camera still. The following real drag must work.
async function interruptOrbit(page, session, reason) {
  const before = await snapshot(page);
  await page.mouse.move(540, 375);
  await page.mouse.down();
  try {
    await page.mouse.move(665, 387, { steps: 12 });
    await page.waitForFunction(
      (frame) => window.njuReview.renderer.info.render.frame > frame,
      before.frame,
    );
    await page.evaluate((reason) => {
      if (reason === "blur") window.dispatchEvent(new FocusEvent("blur"));
      else {
        window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
        window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      }
    }, reason);
    const restored = await still(page, "Interrupted map drag · " + reason, 450);
    assert.notDeepEqual(restored.eye, before.eye);
    assert.equal(restored.width, before.width);
    // Skip the normal mouseup in this document, as on a real tab switch.
    await session.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      button: "none",
      buttons: 0,
      x: 745,
      y: 420,
    });
    await page.waitForTimeout(330);
    assert.deepEqual(await snapshot(page), restored, reason + " left a stale map gesture");
  } finally {
    await page.mouse.up();
  }
}

// A marker that remains visible must keep its button even if an earlier
// label goes behind a panel. This also preserves the keyboard target.
async function dragWithMarkers(page, mode) {
  await page.evaluate(() => {
    const root = document.getElementById("markers");
    const visible = () =>
      new Map(
        Array.from(root.querySelectorAll("button:not([hidden]):not(#me)"), (b) => [
          b.textContent,
          b,
        ]),
      );
    let previous = visible();
    const changes = { retained: 0, replaced: 0, entered: 0 };
    const observer = new MutationObserver(() => {
      const current = visible();
      for (const [name, node] of current) {
        if (!previous.has(name)) changes.entered++;
        else if (previous.get(name) !== node) changes.replaced++;
        else changes.retained++;
      }
      previous = current;
    });
    observer.observe(root, { childList: true, attributes: true, subtree: true });
    window.markerChanges = () => {
      observer.disconnect();
      return changes;
    };
  });
  await drag(page);
  const changes = await page.evaluate(() => {
    const report = window.markerChanges();
    delete window.markerChanges;
    return report;
  });
  assert(changes.retained > 0, "Expected visible place labels while turning");
  assert.equal(changes.replaced, 0, mode + " reassigned visible labels");
  console.log("Stable map buttons", mode, changes);
}

// Wheel or trackpad inertia can continue after reaching a zoom limit.
// The last clear frame should survive until a real change in viewpoint.
async function zoomLimit(page, name, direction) {
  const camera = direction < 0 ? "25,1496.84375,903,-8,6.84375,-2" : "-355,76,658,-376,8,525";
  await page.goto("/sky_view?mode=" + name + "&audit=1&prefetch=0&camera=" + camera);
  await scene(page, name);
  await page.waitForLoadState("networkidle");
  const start = await snapshot(page);
  const { width, height } = page.viewportSize();
  await page.mouse.move(Math.round(width * 0.615), Math.round(height * 0.478));
  const scroll = async (count, delta) => {
    for (let i = 0; i < count; i++) await page.mouse.wheel(0, delta);
    await page.waitForTimeout(400);
    await page.waitForLoadState("networkidle");
  };
  await scroll(36, direction * 620);
  const stop = await snapshot(page);
  const distance = (a, b) => Math.hypot(...a.eye.map((v, i) => v - b.eye[i]));
  assert(distance(start, stop) > 100 && stop.frame > start.frame);
  assert.equal(stop.width, start.width);
  await scroll(12, direction * 240);
  const unchanged = await snapshot(page);
  assert(distance(stop, unchanged) < 1e-6);
  assert.equal(unchanged.frame, stop.frame, "Scrolling past a zoom limit redrew the map");
  await scroll(1, -direction * 125);
  const reverse = await snapshot(page);
  assert(distance(stop, reverse) > 0.1 && reverse.frame > stop.frame);
  assert.equal(reverse.width, start.width);
  console.log(name, direction < 0 ? "near" : "far", "zoom limit stable, reverse zoom responsive");
}

// A repeated width or height write clears WebGL even at the same resolution.
// Exercise a change large enough to affect the pixel ratio as well as the size.
async function verifyResize(page) {
  const initial = page.viewportSize();
  const paused = await page.evaluate(() => {
    const { renderer } = window.njuReview;
    const observer = new MutationObserver((changes) =>
      window.resizeWrites.push(...changes.map((change) => change.attributeName)),
    );
    window.resizeWrites = [];
    window.resizeObserver = observer;
    observer.observe(renderer.domElement, { attributeFilter: ["width", "height"] });
    for (let i = 0; i < 5; i++) window.dispatchEvent(new Event("resize"));
    return renderer.info.render.frame;
  });
  await page.waitForTimeout(250);
  assert.deepEqual(await page.evaluate(() => window.resizeWrites), []);
  assert.equal((await snapshot(page)).frame, paused);
  for (const viewport of [{ width: 1840, height: 1120 }, initial]) {
    await page.setViewportSize(viewport);
    await page.waitForFunction(({ width, height }) => {
      const { camera, renderer } = window.njuReview;
      const ratio = renderer.getPixelRatio();
      const canvas = renderer.domElement;
      return (
        canvas.width === Math.floor(width * ratio) &&
        canvas.height === Math.floor(height * ratio) &&
        canvas.clientWidth === width &&
        canvas.clientHeight === height &&
        camera.aspect === width / height &&
        window.resizeWrites.length > 0
      );
    }, viewport);
    const writes = await page.evaluate(() => window.resizeWrites.splice(0));
    assert.deepEqual(writes.sort(), ["height", "width"]);
  }
  await page.evaluate(() => {
    window.resizeObserver.disconnect();
    delete window.resizeObserver;
    delete window.resizeWrites;
  });
  console.log("Resize updated the canvas once per changed viewport");
}

await exercise(async ({ base, open }) => {
  assert(new URL(base).hostname === "127.0.0.1", "Use a local preview");
  const p = await open();
  await p.goto("/?audit=1&prefetch=0");
  await scene(p, "game");
  await p.waitForLoadState("networkidle");
  const start = await still(p, "walk idle", 2000);
  await verifyResize(p);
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
    const standing = await still(p, view, 1350);
    if (view === "first") {
      await earlierFrame(p);
      await p.keyboard.press("Space");
      await p.waitForFunction(
        (y) => window.njuReview.camera.position.y > y + 0.8,
        standing.eye[1],
        { timeout: 3000 },
      );
      const landed = await still(p, "landed", 1400);
      assert.deepEqual(landed.eye, standing.eye);
      assert.equal(landed.width, standing.width);
    }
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
    await interruptOrbit(p, session, name === "sandbox" ? "pagehide" : "blur");
    for (let k = 0; k < 2; k++) {
      await dragWithMarkers(p, name);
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
  await briefMovement(open, false);
  await briefMovement(open, true);
  await heldFromRest(open, "fly");
  await heldFromRest(open, "car");
  await stopAtShore(open);

  const map = await open();
  for (const mode of ["whitebox", "sandbox"]) {
    for (const sign of [-1, 1]) await zoomLimit(map, mode, sign);
  }
  await map.context().close();
});

// Terrain detail is tied to the current camera, including after lazy loads.
// Visiting distant districts must not turn a wide view into a street scene.
await exercise(async ({ open, base }) => {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  for (const touch of [false, true]) {
    const page = await open(touch);
    const read = async () => {
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(300);
      return page.evaluate(() => {
        const { model, renderer } = window.njuReview;
        const detail = model.children.filter((m) => m.name.startsWith("detail-"));
        const surface = model.children.filter(
          (m) =>
            m.visible && (m.name.startsWith("ground-") || /^base-(?:[0-9]|1[0-5])$/.test(m.name)),
        );
        return {
          resident: detail.length,
          close: detail.filter((m) => m.visible).length,
          surface: surface.map((m) => m.name).sort(),
          triangles: renderer.info.render.triangles,
        };
      });
    };
    await page.goto("/sky_view?mode=sandbox&audit=1&prefetch=0");
    await scene(page, "sandbox");
    const wide = await read();
    assert.equal(wide.surface.length, 16);
    const views = page.locator("nav button");
    const limit = touch ? 7 : 14;
    for (const i of [1, 2, 3, 5, 8, 10, 11]) {
      await views.nth(i).click();
      const stop = await read();
      assert.equal(stop.surface.length, 16);
      assert(stop.resident <= limit, "Evict old details when a new tile finishes loading");
      if (i === 1) {
        assert(stop.close > 0);
        assert(stop.surface.some((name) => name.startsWith("ground-")));
      }
    }
    await views.first().click();
    const back = await read();
    assert.deepEqual(back.surface, wide.surface);
    assert.equal(back.triangles, wide.triangles);
    assert.equal(back.close, 0);
    const before = await fetched(page);
    await views.nth(1).click();
    const revisit = await read();
    assert(revisit.close > 0 && revisit.resident <= limit);
    assert.deepEqual(await fetched(page), before);
    assert.equal(await save(page), null);
    console.log(
      touch ? "Touch" : "Desktop",
      "revisited",
      back.triangles,
      "triangles",
      revisit.resident,
      "detail tiles",
    );
    await page.context().close();
  }
});

// The static tiles use world-space boxes, including the expanded crowns of
// instanced trees. Rotate within one frozen scene so the only difference
// between the two WebGL draws is which tiles reach the GPU.
await exercise(async ({ open, base }) => {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  for (const touch of [false, true]) {
    const page = await open(touch);
    await page.goto("/?place=43&audit=1&prefetch=0");
    await scene(page, "game");
    await page.waitForLoadState("networkidle");
    const totals = await page.evaluate(() => {
      const { model, scene, camera, renderer } = window.njuReview;
      const eye = camera.clone();
      const tiles = model.children.filter((m) => m.frustumCulled && m.visible);
      let skippedFaces = 0,
        skippedTrees = 0;
      for (const tile of tiles) {
        tile.onBeforeRender = () => {
          const g = tile.geometry;
          if (g.attributes.tree) skippedTrees += g.attributes.tree.count - g.instanceCount;
          if (tile.name.startsWith("detail-") && Number.isFinite(g.drawRange.count))
            skippedFaces += (g.index.count - g.drawRange.count) / 3;
        };
      }
      const gl = renderer.getContext();
      const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
      const reference = new Uint8Array(width * height * 4);
      const result = new Uint8Array(reference.length);
      function draw(cull, pixels) {
        for (const tile of tiles) tile.frustumCulled = cull;
        renderer.render(scene, eye);
        for (const { geometry: g } of tiles) {
          if (g.drawRange.start !== 0 || g.drawRange.count !== Infinity)
            throw Error("Clipped faces leaked into the next view");
          if (g.attributes.tree && g.instanceCount !== g.attributes.tree.count)
            throw Error("Clipped trees leaked into the next view");
        }
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        if (gl.getError() !== gl.NO_ERROR) throw Error("Could not read the campus frame");
        return renderer.info.render.triangles;
      }
      let full = 0,
        visible = 0;
      for (let k = 0; k < 4; k++) {
        eye.rotation.y = camera.rotation.y + (k * Math.PI) / 2;
        full += draw(false, reference);
        visible += draw(true, result);
        for (let i = 0; i < result.length; i++)
          if (reference[i] !== result[i]) throw Error("Tile missing from view " + k);
      }
      renderer.render(scene, camera);
      return { full, visible, skippedFaces, skippedTrees };
    });
    assert(totals.visible > 0 && totals.visible < totals.full);
    assert(totals.skippedFaces > 0, "Partly visible districts trim hidden triangles");
    assert(totals.skippedTrees > 0, "Partly visible plantings trim hidden trees");
    console.log(touch ? "Touch" : "Desktop", "identical campus pixels", totals);
    await page.context().close();
  }
});

await exercise(turning);
await exercise(graphicsRecovery);
