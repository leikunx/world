import assert from "node:assert/strict";
import { exercise, scene, save, shot, keys } from "./browser.mjs";

const state = (p, attribute, value) =>
  p.locator("body[data-" + attribute + '="' + value + '"]').waitFor({ timeout: 35000 });
const reading = (p, value) =>
  p.waitForFunction((kmh) => document.getElementById("speed").textContent === String(kmh), value);
const equipment = (p) =>
  p.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map((e) => e.name.split("/").pop().split("-")[0])
      .filter((name) => ["cart", "coupe", "cockpit", "canopy"].includes(name)),
  );
async function takeoff(p) {
  await p.keyboard.press("f");
  await state(p, "mode", "fly");
  await p.waitForFunction(() =>
    document.getElementById("altimeter").innerText.includes("离地 84 米"),
  );
}
async function point(p, selector, relativeY = 0.5) {
  const box = await p.locator(selector).boundingBox();
  assert(box, selector);
  return { x: box.x + box.width / 2, y: box.y + box.height * relativeY };
}
async function noOverlap(p) {
  const errors = await p.evaluate(() => {
    const ids = [
      "pad",
      "fly",
      "climb",
      "descend",
      "sprint",
      "instruments",
      "view",
      "bearing",
      "altimeter",
      "car",
      "task",
    ];
    const rects = ids
      .map((id) => [id, document.getElementById(id).getBoundingClientRect()])
      .filter(([, r]) => r.width && r.height);
    const errors = [];
    for (const [i, [id, r]] of rects.entries()) {
      if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
        errors.push(id);
      for (const [id2, v] of rects.slice(i + 1))
        if (
          Math.min(r.bottom, v.bottom) > Math.max(r.top, v.top) + 1 &&
          Math.min(r.right, v.right) > Math.max(r.left, v.left) + 1
        )
          errors.push([id, id2]);
    }
    return errors;
  });
  assert.deepEqual(errors, []);
}
await exercise(async ({ open, base }) => {
  const p = await open();
  const local = new URL(base).hostname === "127.0.0.1";
  await p.goto("/?prefetch=0" + (local ? "&audit=1" : ""), { waitUntil: "commit" });
  await scene(p, "game");
  assert.deepEqual(await equipment(p), []);
  await p.keyboard.press("e");
  await state(p, "actor", "coupe");
  await p.waitForTimeout(1200);
  await shot(p, "coupe");
  assert.deepEqual(await equipment(p), ["coupe"]);
  const parked = await save(p);
  await p.mouse.move(630, 360);
  await p.mouse.down();
  await p.mouse.move(403, 380, { steps: 9 });
  await p.mouse.up();
  await p.waitForTimeout(300);
  assert.equal((await save(p)).yaw, parked.yaw, "Inspecting a parked car must not steer it");
  await shot(p, "profile");
  await p.keyboard.press("c");
  await p.keyboard.down("w");
  await p.waitForFunction(() => Number(document.getElementById("speed").textContent) >= 18);
  await p.keyboard.down("Space");
  await reading(p, 0);
  await p.keyboard.up("w");
  await p.keyboard.up("Space");
  assert((await save(p)).z < parked.z);
  await p.keyboard.press("v");
  await state(p, "camera", "first");
  await p.waitForFunction(
    () => performance.getEntriesByType("resource").some((e) => e.name.includes("/cockpit-")),
    null,
    { timeout: 35000 },
  );
  await p.waitForTimeout(380);
  await shot(p, "cockpit");
  await p.keyboard.press("e");
  await state(p, "mode", "walk");
  await takeoff(p);
  assert.deepEqual((await equipment(p)).sort(), ["cockpit", "coupe"]);
  const move = async (shift, expected) => {
    const before = await save(p);
    if (shift) await p.keyboard.down(shift);
    await p.keyboard.down("w");
    await reading(p, expected);
    await p.waitForTimeout(560);
    await p.keyboard.up("w");
    if (shift) await p.keyboard.up(shift);
    await reading(p, 0);
    const after = await save(p);
    return Math.hypot(before.x - after.x, before.z - after.z);
  };
  const normal = await move(null, 94),
    fast = await move("ShiftRight", 310);
  assert(normal > 4 && fast > normal * 1.8, JSON.stringify({ normal, fast }));
  console.log("First person, distances in metres with matched W holds", { normal, fast });
  await p.keyboard.down("Space");
  const rate = (value) =>
    p.waitForFunction(
      (text) => document.getElementById("sink").innerText === text,
      "上升 ↑ " + value + ".0 m/s",
    );
  await rate(17);
  await p.keyboard.down("ShiftLeft");
  await rate(60);
  await p.keyboard.up("ShiftLeft");
  await rate(17);
  await p.keyboard.up("Space");
  await p.keyboard.press("f");
  await state(p, "parachute", "open");
  await state(p, "camera", "third");
  await p.waitForTimeout(850);
  await shot(p, "first-reveal");
  await p.keyboard.press("f");
  await state(p, "camera", "first");
  await p.keyboard.press("v");
  await state(p, "camera", "third");
  await p.keyboard.down("w");
  await reading(p, 94);
  await p.keyboard.down("ShiftLeft");
  await reading(p, 310);
  await p.waitForTimeout(270);
  await shot(p, "boost");
  await p.keyboard.up("ShiftLeft");
  await reading(p, 94);
  await p.keyboard.up("w");
  await reading(p, 0);
  await p.keyboard.press("f");
  await state(p, "parachute", "open");
  await p.waitForTimeout(850);
  await shot(p, "canopy");
  const opened = await save(p);
  assert(opened.gliding);
  await keys(p, "d", 510);
  const right = await save(p);
  assert(right.x > opened.x + 0.2 && right.height < opened.height);
  await p.keyboard.press("h");
  await p.waitForSelector("dialog[open]");
  const paused = await save(p);
  await p.waitForTimeout(470);
  assert.deepEqual(await save(p), paused);
  await p.click("#close");
  await p.keyboard.press("v");
  await state(p, "parachute", "first");
  await p.keyboard.press("f");
  await state(p, "parachute", "off");
  assert.equal((await save(p)).mode, "fly");
  assert.equal((await save(p)).gliding, undefined);
  await p.keyboard.press("v");
  await state(p, "camera", "third");
  await p.keyboard.press("f");
  await state(p, "parachute", "open");
  await p.waitForTimeout(950);
  await p.click("#map");
  await scene(p, "sandbox");
  const onMap = await save(p);
  assert(onMap.gliding.open === 1 && onMap.gliding.sink > 4);
  await p.click("#resume");
  await scene(p, "game");
  await state(p, "parachute", "open");
  assert(await p.locator("#sink").evaluate((n) => parseFloat(n.textContent.split("↓")[1]) > 4));
  // Map navigation drops the loopback-only review flag. Restore it on the
  // fresh document without changing the production route.
  if (local) await p.goto("/?prefetch=0&audit=1", { waitUntil: "commit" });
  else await p.reload({ waitUntil: "commit" });
  await scene(p, "game");
  await state(p, "parachute", "open");
  await state(p, "mode", "walk");
  await state(p, "parachute", "off");
  await p.waitForTimeout(1400);
  await shot(p, "touchdown");
  const grounded = await save(p);
  assert.equal(grounded.mode, "walk");
  assert.equal(grounded.height, undefined);
  assert.equal(grounded.gliding, undefined);
  assert((await equipment(p)).includes("canopy"));
  if (local) {
    const resting = await p.evaluate(() => {
      const { scene, frames } = window.njuReview;
      return [scene.getObjectByName("Ram-air parachute").visible, frames.animating];
    });
    assert.deepEqual(resting, [false, false]);
  }
  await keys(p, "s", 400);
  assert((await save(p)).z > grounded.z + 0.25);
  console.log(
    "Coupe, braking, cockpit, Shift release, canopy, steering, pause, go-around, map, reload and touchdown passed",
  );
  await p.context().close();

  const phone = await open(true);
  await phone.goto("/?prefetch=0" + (local ? "&audit=1" : ""), { waitUntil: "commit" });
  await scene(phone, "game");
  await phone.tap("#car");
  await state(phone, "actor", "coupe");
  await phone.waitForTimeout(1050);
  await noOverlap(phone);
  await shot(phone, "portrait-car");
  await phone.tap("#view");
  await state(phone, "camera", "first");
  if (local) {
    for (const [width, height] of [
      [390, 844],
      [320, 640],
      [375, 667],
      [844, 390],
    ]) {
      await phone.setViewportSize({ width, height });
      await phone.waitForFunction(() => {
        const { scene, camera } = window.njuReview;
        return (
          camera.aspect === innerWidth / innerHeight &&
          scene.getObjectByName("Digital instrument cluster")?.parent.visible
        );
      });
      const collisions = await phone.evaluate(() => {
        const { scene, camera } = window.njuReview;
        const panel = scene.getObjectByName("Digital instrument cluster");
        const vertices = panel.geometry.attributes.position;
        const points = Array.from({ length: vertices.count }, (_, i) =>
          panel
            .localToWorld(panel.position.clone().fromBufferAttribute(vertices, i))
            .project(camera),
        );
        const x = points.map((p) => ((p.x + 1) * innerWidth) / 2),
          y = points.map((p) => ((1 - p.y) * innerHeight) / 2);
        const left = Math.min(...x),
          right = Math.max(...x),
          top = Math.min(...y),
          bottom = Math.max(...y);
        const conflicts = [];
        if (left < 0 || right > innerWidth || top < 0 || bottom > innerHeight)
          conflicts.push("offscreen");
        for (const id of ["altimeter", "pad", "brake", "car", "bike", "fly", "light"]) {
          const r = document.getElementById(id).getBoundingClientRect();
          if (
            Math.min(r.right, right) > Math.max(r.left, left) &&
            Math.min(r.bottom, bottom) > Math.max(r.top, top)
          )
            conflicts.push(id);
        }
        return conflicts;
      });
      assert.deepEqual(
        collisions,
        [],
        "Cockpit at " + width + "×" + height + ": " + collisions.join(", "),
      );
    }
    await phone.setViewportSize({ width: 390, height: 844 });
  }
  await phone.waitForFunction(
    () => performance.getEntriesByType("resource").some((e) => e.name.includes("/cockpit-")),
    null,
    { timeout: 35000 },
  );
  await phone.waitForTimeout(360);
  await shot(phone, "portrait-cockpit");
  await phone.tap("#view");
  await state(phone, "actor", "coupe");
  await phone.tap("#fly");
  await state(phone, "mode", "fly");
  await phone.waitForFunction(() =>
    document.getElementById("altimeter").innerText.includes("离地 84 米"),
  );
  await noOverlap(phone);
  if (process.env.NJU_ENGINE !== "webkit") {
    const cdp = await phone.context().newCDPSession(phone);
    const forward = { ...(await point(phone, "#pad", 0.15)), id: 1 },
      boost = { ...(await point(phone, "#sprint")), id: 2 };
    const touch = (type, ...touchPoints) =>
      cdp.send("Input.dispatchTouchEvent", { type: "touch" + type, touchPoints });
    await touch("Start", forward);
    await reading(phone, 94);
    await touch("Start", forward, boost);
    await reading(phone, 310);
    await shot(phone, "portrait-boost");
    await touch("End", boost);
    await reading(phone, 94);
    await touch("End");
    await reading(phone, 0);
    console.log("Held joystick plus independent accelerator, release and idle passed");
  }
  await phone.tap("#fly");
  await state(phone, "parachute", "open");
  await phone.waitForTimeout(950);
  await noOverlap(phone);
  await shot(phone, "portrait-canopy");
  await phone.setViewportSize({ width: 844, height: 390 });
  await phone.waitForTimeout(350);
  await noOverlap(phone);
  await shot(phone, "landscape-canopy");
  await phone.tap("#fly");
  await state(phone, "parachute", "off");
  await phone.setViewportSize({ width: 320, height: 640 });
  await phone.waitForTimeout(350);
  await noOverlap(phone);
  await phone.locator("#descend").tap();
  await phone.keyboard.down("q");
  await state(phone, "parachute", "open");
  await phone.keyboard.up("q");
  await state(phone, "mode", "walk");
  await state(phone, "parachute", "off");
  console.log("Mobile portrait, landscape, relaunch and low-altitude automatic chute passed");
});
