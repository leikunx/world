// Run against a privately served copy of the actual built game. Read back
// the matrices submitted to WebGL, never the layout's requested camera.
import assert from "node:assert/strict";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { serveSnapshot } from "./server.mjs";
import { fileHash } from "./verify-journeys.mjs";
import contract from "./contract.json" with { type: "json" };
import { decode, closePose } from "./room-trace.mjs";
const root = fileURLToPath(new URL("../../../../", import.meta.url));
// Several places can share a view. Photograph it once at the registered
// station, before taking a step. Rotations never count as new stations.
const histories = contract.history.map((name) =>
  JSON.parse(readFileSync(join(root, "test/dataset", name), "utf8")),
);
assert.equal(histories.at(-1).版本, contract.version);
const extraViews = new Map();
for (const location of histories.flatMap((r) => Object.values(r.补证))) {
  for (const [name, v] of Object.entries(location.取景)) {
    if (extraViews.has(name)) {
      const { 相机: prior, ...first } = extraViews.get(name);
      const { 相机: current, ...next } = v;
      assert.deepEqual(first, next, name);
    } else extraViews.set(name, v);
  }
}
const [out, folder, list, ...ids] = process.argv.slice(2);
assert(out && folder && list && relative(root, resolve(out)).startsWith(".."));
const dist = resolve(folder);
const tasks = JSON.parse(readFileSync(list, "utf8")).filter(
  (t) => !ids.length || ids.includes(t.id),
);
assert(tasks.length && (!ids.length || ids.length === tasks.length));
const write = (name, x) => writeFileSync(join(out, name), JSON.stringify(x) + "\n", { flag: "wx" });
mkdirSync(out);
const { server, origin } = await serveSnapshot(dist);
const viewport = { width: 960, height: 540 };
const html = fileHash(join(dist, "index.html")),
  map = fileHash(join(dist, "sandbox.html"));
const delta = (d) => Math.atan2(Math.sin(d), Math.cos(d));
const distance = (s, [x, z]) => Math.hypot(s.x - x, s.z - z);
const results = [];
let browser;
function observe() {
  const known = new WeakMap();
  const programs = new WeakMap();
  const data = { frames: 0, offscreenDraws: 0 };
  window.observedScene = data;
  const gl = WebGL2RenderingContext.prototype;
  const locate = gl.getUniformLocation,
    upload = gl.uniformMatrix4fv;
  gl.getUniformLocation = function (program, name) {
    const location = locate.call(this, program, name);
    if (
      location &&
      this.canvas.closest?.("#inside") &&
      (name === "viewMatrix" || name === "projectionMatrix")
    ) {
      if (!programs.has(program)) programs.set(program, {});
      known.set(location, { name, uniforms: programs.get(program) });
    }
    return location;
  };
  gl.uniformMatrix4fv = function (location, transpose, array, ...rest) {
    const tracked = known.get(location);
    if (tracked) {
      const mat = Array.from(array).slice(rest[0] || 0, (rest[0] || 0) + 16);
      if (transpose) throw new Error("Unexpected transpose");
      tracked.uniforms[tracked.name] = mat;
    }
    return upload.call(this, location, transpose, array, ...rest);
  };
  // The main program can reuse its camera without another uniform upload.
  // Sample the room geometry at the on-screen draw, after any mirror passes.
  for (const key of ["drawElementsInstanced", "drawArraysInstanced"]) {
    const draw = gl[key];
    gl[key] = function (...args) {
      const camera = programs.get(this.getParameter(this.CURRENT_PROGRAM));
      if (camera?.viewMatrix && camera.projectionMatrix) {
        if (this.getParameter(this.DRAW_FRAMEBUFFER_BINDING) === null) {
          data.viewMatrix = camera.viewMatrix;
          data.projectionMatrix = camera.projectionMatrix;
          data.size = [this.drawingBufferWidth, this.drawingBufferHeight];
          data.dpr = window.devicePixelRatio;
          data.frames++;
        } else data.offscreenDraws++;
      }
      return draw.apply(this, args);
    };
  }
}
// A dated photograph has its own lens centre. Reproduce it by loading a
// valid room pose through the game's normal save restoration in a fresh
// test context. Never use this optical check to infer access or passage.
// The ordinary walk finishes first, including pixel-identical reload.
async function photograph(task, key, view) {
  const { id } = task;
  const pose = view.定点实拍.站位;
  assert(view.场景 === id && key.startsWith(id + "-"));
  assert(/^[0-9]{3}-[a-z0-9-]+$/.test(key));
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, serviceWorkers: "block" });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 400));
  });
  page.on("requestfailed", (r) => errors.push(r.url()));
  page.on("response", (r) => {
    if (r.status() >= 400 || new URL(r.url()).origin !== origin) errors.push(r.url());
  });
  try {
    await page.addInitScript(observe);
    await page.addInitScript(
      ({ id, pose, site }) => {
        if (location.origin === site && location.hash === "#room=" + id)
          sessionStorage.setItem(
            "world-xmu-malaysia.v1.room." + id,
            JSON.stringify({ id, ...pose }),
          );
      },
      { id, pose, site: origin },
    );
    await page.clock.install({ time: new Date("2026-12-24T06:00:00Z") });
    await page.goto(origin + "/sky-view?prefetch=0#room=" + id, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('#inside[data-room="' + id + '"][data-ready=yes] canvas', {
      timeout: 45000,
    });
    assert.equal(await page.locator("#inside-title").textContent(), task.name);
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(new Date(now + 5500));
    await page.addStyleTag({ content: "#inside > :not(canvas){visibility:hidden!important}" });
    await page.clock.fastForward(96);
    const measurement = await page.evaluate(() => window.observedScene);
    const height = task.walkingEyeHeight ?? task.eyeHeight;
    const actual = decode(measurement.viewMatrix, height);
    assert(closePose(actual, pose, 0.0001), JSON.stringify({ key, pose, actual }));
    assert.deepEqual(measurement.size, [viewport.width, viewport.height]);
    assert(measurement.frames > 0 && measurement.dpr === 1);
    const path = join(out, key + ".png");
    await page.screenshot({ path, timeout: 30000 });
    assert.deepEqual(errors, []);
    return { key, id, photo: view.实拍, height, measurement, sha256: fileHash(path) };
  } finally {
    await page.close();
  }
}

async function run(task, route = "") {
  assert(!route || /^[a-z]+$/.test(route));
  const prefix = route ? task.id + "-" + route : task.id;
  const { id, stations, eyeHeight } = task;
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, serviceWorkers: "block" });
  const errors = [],
    shots = [],
    trace = [],
    inputs = [],
    legs = [];
  const trial = { id, task, errors, shots, trace, inputs, legs };
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 600));
  });
  page.on("requestfailed", (r) => errors.push(r.url()));
  page.on("response", (r) => {
    if (r.status() >= 400 || new URL(r.url()).origin !== origin) errors.push(r.url());
  });
  await page.addInitScript(observe);
  await page.clock.install({ time: new Date("2026-12-24T06:00:00Z") });
  const ready = async () => {
    await page.waitForSelector('#inside[data-room="' + id + '"][data-ready=yes] canvas', {
      timeout: 45000,
    });
    assert.equal(await page.locator("#inside-title").textContent(), task.name);
    assert.equal(await page.evaluate(() => location.hash), "#room=" + id);
  };
  const read = async () => page.evaluate(() => window.observedScene);
  let ms = 0,
    pos,
    phase = task.walkingEyeHeight ? "arrival" : "reference",
    hud;
  async function show(showHud) {
    if (showHud && hud) {
      await hud.evaluate((e) => e.remove());
      hud = undefined;
    }
    if (!showHud && !hud)
      hud = await page.addStyleTag({
        content: "#inside > :not(canvas){visibility:hidden!important}",
      });
  }
  async function tick(step = 96) {
    await page.clock.fastForward(step);
    ms += step;
    const data = await read();
    pos = decode(
      data.viewMatrix,
      phase === "reference" ? eyeHeight : (task.walkingEyeHeight ?? eyeHeight),
    );
    trace.push([ms, phase, data.viewMatrix]);
    return pos;
  }
  async function snap(label) {
    const key = prefix + "-" + label;
    const file = join(out, key + ".png");
    await page.screenshot({ path: file, timeout: 30000 });
    shots.push({ key, sha256: fileHash(file), ms, measurement: await read() });
  }
  async function turnTo(yaw, pitch = pos.pitch) {
    const dx = -delta(yaw - pos.yaw) / 0.0045,
      dy = -(pitch - pos.pitch) / 0.0045;
    if (Math.abs(dx) < 0.58 && Math.abs(dy) < 0.58) return;
    const n = Math.ceil(Math.max(Math.abs(dx) / 680, Math.abs(dy) / 280));
    for (let i = 0; i < n; i++) {
      const x = 480 - dx / (2 * n),
        y = 270 - dy / (2 * n);
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx / n, y + dy / n);
      await page.mouse.up();
      inputs.push([ms, "drag", dx / n, dy / n]);
      await tick();
    }
    assert(
      Math.abs(delta(pos.yaw - yaw)) < 0.012 && Math.abs(pos.pitch - pitch) < 0.012,
      "Turn failed",
    );
  }
  async function segment(to, stop) {
    const from = pos,
      begin = trace.length - 1;
    const far = distance(pos, to);
    let still = 0;
    assert(far > 0.025);
    await turnTo(Math.atan2(pos.x - to[0], pos.z - to[1]), -0.17);
    await page.keyboard.down("w");
    inputs.push([ms, "down", "w"]);
    for (let count = 0; count < Math.ceil(far / 0.17) + 12; count++) {
      const before = pos;
      const left = distance(pos, to);
      if (!stop && left < 0.025) break;
      await tick(stop ? 96 : Math.max(16, Math.min(96, Math.round((1000 * left) / 1.85))));
      if (Math.hypot(pos.x - before.x, pos.z - before.z) < 0.0001) still++;
      else still = 0;
      if (still >= 3) break;
    }
    await page.keyboard.up("w");
    inputs.push([ms, "up", "w"]);
    await tick();
    const error = distance(pos, to);
    const goal = stop ? still >= 3 && error > 0.14 && error < 1.1 : error < 0.075;
    legs.push({ phase, begin, end: trace.length - 1, to, stop, error, still });
    assert(goal, JSON.stringify({ id, phase, from, to, pos, stop, error, still }));
  }
  try {
    await page.goto(origin + "/sky-view?prefetch=0#room=" + id, { waitUntil: "domcontentloaded" });
    await ready();
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(new Date(now + 5500));
    await tick();
    await snap("ui");
    if (task.walkStart) {
      assert(closePose(pos, task.walkStart, 0.0001));
      if (stations.length) {
        phase = "reference";
        const btn = page.locator(".inside-camera");
        const box = await btn.boundingBox();
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await tick();
        assert.equal(await btn.getAttribute("aria-pressed"), "true");
      }
    }
    const viewpoints = route
      ? [stations[0]]
      : stations.length
        ? stations
        : [{ ...task.walkStart, photo: "local" }];
    for (const [i, s] of viewpoints.entries()) {
      if (i) {
        await show(true);
        const bb = await page.locator(".inside-next").boundingBox();
        await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
        await tick();
      }
      await show(false);
      assert(closePose(pos, s, 0.0001), JSON.stringify({ id, pos, s }));
      await snap(s.photo);
      if (route) continue;
      // Fixed spot checks of features outside the original frame.
      if (s.photo === "VT189") {
        await turnTo(-1.864, -0.197);
        await snap("sofa");
      }
      if (s.photo === "VT190") {
        await turnTo(-1.285, -0.417);
        await snap("bath");
        await turnTo(0.862, -0.119);
        await snap("shower");
      }
      if (s.photo === "VT191" || s.photo === "VT195") {
        await turnTo(s.photo === "VT191" ? -1.455 : 1.66, -0.315);
        await snap("cafe");
      }
      if (s.photo === "VT221") {
        await turnTo(0.233, -0.035);
        await snap("mirror");
      }
      if (!i) {
        for (const [side, name] of [
          [1, "right"],
          [2, "back"],
          [3, "left"],
        ]) {
          await turnTo(s.yaw - (side * Math.PI) / 2, -Math.PI / 20);
          await snap(name);
        }
      }
      if (i === viewpoints.length - 1) {
        // On the same tripod, look up for fixtures above the main crop.
        // These details are not independent camera positions or extra points.
        const upper = {
          186: [0, 0.69],
          187: [0.388, 0.56],
          191: [0, 0.69],
          189: [0, 0.71],
          195: [Math.PI / 2, 0.43],
          197: [0, 0.61],
          199: [Math.PI, 0.32],
          200: [0.78, 0.6],
          204: [0, 0.34],
          206: [0, 0.56],
          208: [0, 0.37],
        }[id];
        if (upper) {
          await turnTo(viewpoints[0].yaw + upper[0], upper[1]);
          await snap("above");
        }
      }
      // Take supplemental turns after every original shot at this
      // station. Small drag rounding errors must not alter a replayed
      // left, right, back or upward inspection of the previous build.
      if (s.photo === "VT015") {
        await turnTo(s.yaw - (154 * Math.PI) / 180, (-4 * Math.PI) / 180);
        await snap("copy-row");
      }
      if (s.photo === "VT008" || s.photo === "VT047") {
        const upper = s.photo === "VT047";
        await turnTo(
          s.yaw - (upper ? (78 * Math.PI) / 180 : 0),
          ((upper ? 50 : 30) * Math.PI) / 180,
        );
        await snap("oculus");
      }
      for (const [name, view] of extraViews) {
        if (view.定点实拍 || id !== view.场景 || view.实拍 !== s.photo) continue;
        const yaw = s.yaw + ((view.原取景[0] - view.方位) * Math.PI) / 180;
        await turnTo(yaw, (-view.俯角 * Math.PI) / 180);
        await snap(name.slice(id.length + 1));
      }
      // Same optical centre as the original shot. The light recess
      // and the wall-mounted unit are partly above the horizon crop.
      if (s.photo === "VT179" || s.photo === "VT217") {
        await turnTo(s.yaw, s.photo === "VT179" ? 0.596 : 0.243);
        await snap("frieze");
      }
      if (s.photo === "VT217") {
        await turnTo(s.yaw + 0.81, 0.49);
        await snap("window-unit");
      }
      if (s.photo === "VT201") {
        // Inspect the cylindrical piers on the two returns of the lobby.
        for (const [name, angle] of [
          ["pier-left", -117],
          ["pier-right", 114],
        ]) {
          await turnTo(s.yaw + ((30.57 - angle) * Math.PI) / 180, -0.05);
          await snap(name);
        }
      }
      if (s.photo === "VT213") {
        await turnTo(s.yaw + (110 * Math.PI) / 180, Math.PI / 180);
        await snap("records");
      }
      if (s.photo === "VT020") {
        await turnTo(s.yaw + Math.PI / 2, 0.614);
        await snap("ceiling");
      }
    }
    await page.keyboard.press("r");
    if (task.walkingEyeHeight) phase = "reset";
    await tick();
    const initial = task.walkStart ?? stations[0];
    if (task.walkStart && stations.length)
      assert.equal(await page.locator(".inside-camera").getAttribute("aria-pressed"), "false");
    assert(closePose(pos, initial, 0.0001));
    phase = "start";
    await tick();
    await snap(phase);
    trial.start = trace.length - 1;
    for (const [i, [name, ...points]] of task.walk.entries()) {
      phase = "out-" + i;
      const checkpoints = [];
      for (const [j, pt] of points.entries()) {
        checkpoints.unshift([pos.x, pos.z]);
        await segment(pt, j === points.length - 1);
        // A person entering the help desk needs to see all queue lanes.
        // Photograph them from the turning point while the player is there.
        if (id === "071" && i >= 3 && j === 0) {
          const yaw = [Math.PI, -2.63, 2.32][i - 3];
          if (yaw !== undefined) {
            await turnTo(yaw, -0.109);
            await snap("approach-" + i);
          }
        }
        // At the last turn, look toward the public face of each
        // cabinet or recessed entrance before the close collision shot.
        if (
          ((["079", "080", "081", "082"].includes(id) && i >= 3) ||
            (id === "085" && i >= 3) ||
            (id === "086" && i >= 2)) &&
          j === points.length - 2
        ) {
          const [x, z] = points[j + 1];
          await turnTo(Math.atan2(pos.x - x, pos.z - z), -0.19);
          await snap("approach-" + i);
        }
        if (
          ((id === "061" && i === 5) ||
            (id === "064" && (i === 2 || i === 3 || i === 5)) ||
            (id === "065" && i === 2) ||
            (id === "088" && i >= 3) ||
            (id === "090" && i >= 2)) &&
          j === points.length - 2
        ) {
          const [x, z] = points[j + 1];
          await turnTo(Math.atan2(pos.x - x, pos.z - z), -0.085);
          await snap("approach-" + i);
        }
        if ((id === "083" || id === "084") && i === 3 && j === 0) {
          await turnTo(Math.atan2(pos.x - points[1][0], pos.z - points[1][1]), -0.116);
          await snap("approach-" + i);
        }
        if (route && j === points.length - 2) {
          const [x, z] = points[j + 1];
          await turnTo(Math.atan2(pos.x - x, pos.z - z), -0.061);
          await snap("approach-" + i);
        }
        if (id === "196" && name === "经长凳外侧走近档案办公室门牌再返回" && j === 1) {
          await turnTo(Math.PI / 2, 0.077);
          await snap("approach-" + i);
        }
        if (id === "151" && i >= 4 && j === points.length - 2) {
          await turnTo(0, -0.033);
          await snap("approach-" + i);
        }
        if (id === "204" && name === "越过等候区到另一侧窗口" && j === 1) {
          await turnTo(-0.639, -0.057);
          await snap("queue");
        }
      }
      // Read the request to close the door while stopped at the two
      // places where its text is visible in the university photographs.
      if ((id === "080" || id === "081") && i === 3) await turnTo(pos.yaw + 0.213, -0.055);
      else await turnTo(pos.yaw, -0.62);
      await snap(phase);
      phase = "back-" + i;
      const first = checkpoints[0];
      await turnTo(Math.atan2(pos.x - first[0], pos.z - first[1]), -0.103);
      await snap(phase);
      for (const p of checkpoints) await segment(p, false);
      assert(distance(pos, [initial.x, initial.z]) < 0.08, name);
    }
    phase = "end";
    await turnTo(initial.yaw + 0.31, -0.157);
    await tick();
    trial.end = trace.length - 1;
    await snap("end");
    const saved = await page.evaluate(
      (k) => JSON.parse(sessionStorage.getItem(k)),
      "world-xmu-malaysia.v1.room." + id,
    );
    assert(saved && closePose(pos, saved, 0.0001), "Save failed");
    trial.saved = saved;
    const previous = pos;
    await page.reload({ waitUntil: "domcontentloaded", timeout: 45000 });
    await ready();
    hud = undefined;
    await show(false);
    phase = "reload";
    await tick();
    await snap("reload");
    assert(closePose(previous, pos, 0.0001), "Reload changed pose");
    assert.equal(shots.at(-2).sha256, shots.at(-1).sha256, "Reload changed pixels");
    assert.equal(
      await page.evaluate(() => localStorage.getItem("world-xmu-malaysia.v1.position")),
      null,
    );
    await show(true);
    await page.keyboard.press("Escape");
    await tickAfterClose();
    await page.locator("#inside").waitFor({ state: "detached", timeout: 2600 });
    assert(await page.locator("#campus-floors").isVisible());
    assert.equal(await page.evaluate(() => location.hash), "");
    assert.deepEqual(errors, []);
    trial.ok = true;
    console.log(id, task.name, shots.length, "frames", legs.length, "legs", ms, "ms");
    async function tickAfterClose() {
      await page.clock.fastForward(128);
    }
  } catch (error) {
    await page.screenshot({ path: join(out, prefix + "-failed.png") }).catch(() => {});
    errors.push(error.message);
    console.error(id, errors);
  } finally {
    await page.close();
    write("walk-" + prefix + ".json", trial);
  }
  return { id, sha256: fileHash(join(out, "walk-" + prefix + ".json")), ok: !!trial.ok };
}
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-gpu", "--ignore-gpu-blocklist"],
  });
  for (const t of tasks) {
    const result = await run(t);
    if (t.excursions && result.ok) {
      result.excursions = {};
      for (const [tag, walk] of Object.entries(t.excursions)) {
        const trip = await run({ ...t, walk }, tag);
        result.excursions[tag] = trip.sha256;
        if (!trip.ok) result.ok = false;
      }
    }
    if (result.ok) {
      for (const [key, view] of extraViews) {
        if (!view.定点实拍 || view.场景 !== t.id) continue;
        const shot = await photograph(t, key, view);
        (result.stills ??= []).push(shot);
      }
    }
    results.push(result);
  }
  write("rooms.json", {
    time: new Date().toISOString(),
    browser: browser.version(),
    viewport,
    dataset: contract.sha256,
    html,
    map,
    results,
  });
  assert(
    results.every((x) => x.ok),
    "Check room traces",
  );
} finally {
  await browser?.close();
  server.closeAllConnections();
  server.close();
}
