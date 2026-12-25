import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { serveWalkSnapshot } from "./server.mjs";
import { activities } from "./activities.mjs";
import contract from "./contract.json" with { type: "json" };

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const [output, folder, ...only] = process.argv.slice(2);
assert(output && folder, "Provide a fresh, private report directory and built client");
const dist = resolve(folder);
const dir = resolve(output);
assert(relative(root, dir).startsWith(".."), "Output belongs outside the service");
const actions = only[0] === "--actions";
if (actions) only.shift();
const courses = actions
  ? activities(root)
  : JSON.parse(await readFile(join(root, "test/dataset/路线.json"), "utf8"));
const selected = courses.filter((c) => only.length === 0 || only.includes(c.编号));
assert(selected.length && (!only.length || selected.length === only.length));
const hash = (b) => createHash("sha256").update(b).digest("hex");
const html = hash(await readFile(join(dist, "index.html")));
await mkdir(dir);
const { server, origin } = await serveWalkSnapshot(dist);
const angular = (d) => Math.atan2(Math.sin(d), Math.cos(d));
const length = (p, [x, z]) => Math.hypot(p.x - x, p.z - z);
const viewport = { width: 1024, height: 600 };
let browser;
const reports = [];
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-gpu", "--ignore-gpu-blocklist"],
  });
  for (const course of selected) {
    const page = await browser.newPage({
      viewport,
      deviceScaleFactor: 1,
      serviceWorkers: "block",
      reducedMotion: "no-preference",
    });
    const errors = [],
      steps = [],
      photos = [];
    const result = {
      id: course.编号,
      core: course.核心,
      steps,
      photos,
      errors,
      controls: course.路段.some((s) => s.key) ? "WASD, R, pointer drag" : "W, R, pointer drag",
      continuous: false,
    };
    const date = new Date("2026-12-24T06:00:00.000Z");
    await page.clock.install({ time: date });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text().slice(0, 200));
    });
    page.on("requestfailed", (r) => errors.push([r.url(), r.failure()]));
    page.on("response", (r) => {
      if (r.status() >= 400 || new URL(r.url()).origin !== origin) errors.push(r.url());
    });
    const state = () =>
      page.evaluate(() => {
        if (document.pointerLockElement) throw Error("Unexpected pointer lock during drag");
        const { x, y, z, yaw, door, pitch, ride, panel, perspective } = document.body.dataset;
        return {
          x: +x,
          y: +y,
          z: +z,
          yaw: +yaw,
          pitch: +pitch,
          door: +door,
          ride,
          panel,
          perspective,
          location: document.querySelector("#location")?.textContent,
          atDoor: !document.querySelector("#open-door").hidden,
        };
      });
    const ready = () => page.waitForSelector("body[data-ready=yes]", { timeout: 90000 });
    const shot = async (tag) => {
      const filename = course.编号 + "-" + tag + ".jpg";
      const frame = await page.screenshot({
        path: join(dir, filename),
        quality: 87,
        type: "jpeg",
        timeout: 60000,
      });
      photos.push({ tag, sha256: hash(frame), state: await state() });
    };
    let position,
      elapsed = 0,
      leg = "";
    const trace = [];
    async function tick(ms = 120) {
      await page.clock.fastForward(ms);
      elapsed += ms;
      position = await state();
      assert(
        position.ride === "walk" && position.panel === "walk" && position.perspective === "first",
      );
      trace.push([elapsed, position.x, position.y, position.z, position.yaw, position.door]);
    }
    async function face(target, offset = 0) {
      const delta = angular(
        Math.atan2(position.x - target[0], position.z - target[1]) + offset - position.yaw,
      );
      // Shorter than six pixels counts as a click and enters pointer lock.
      if (Math.abs(delta) < 0.017) return;
      const dx = -delta / 0.00272;
      const count = Math.ceil(Math.abs(dx) / 680);
      for (let i = 0; i < count; i++) {
        const left = 512 - dx / count / 2;
        await page.mouse.move(left, 300);
        await page.mouse.down();
        await page.mouse.move(left + dx / count, 300);
        await page.mouse.up();
      }
    }
    async function tiltTo(pitch) {
      const dy = (position.pitch - pitch) / 0.00272;
      assert(Math.abs(dy) < 240);
      await page.mouse.move(512, 300);
      await page.mouse.down();
      await page.mouse.move(512, 300 + dy);
      await page.mouse.up();
      await tick();
      assert(Math.abs(position.pitch - pitch) < 0.006);
    }
    const start = course.停靠点XZ[0];
    try {
      const first = course.路段[0].控制点XZ[1];
      const yaw = Math.atan2(start[0] - first[0], start[1] - first[1]);
      await page.goto(
        origin + "/?x=" + start[0] + "&z=" + start[1] + "&yaw=" + yaw + "&pitch=-.05&prefetch=0",
        { waitUntil: "domcontentloaded", timeout: 90000 },
      );
      await ready();
      const now = await page.evaluate(() => Date.now());
      await page.clock.pauseAt(new Date(now + 3000));
      await tick();
      assert(length(position, start) <= 0.45, "Invalid start " + JSON.stringify(position));
      await shot("start");
      for (const back of course.单次 ? [false] : [false, true]) {
        const then = elapsed;
        for (const segment of back ? [...course.路段].reverse() : course.路段) {
          leg = segment.编号 + (back ? "-back" : "-out");
          const targets = back ? [...segment.控制点XZ].reverse() : segment.控制点XZ;
          const begin = trace.length;
          if (actions && Math.abs(position.pitch + 0.05) > 0.006) await tiltTo(-0.05);
          let stalled = 0;
          for (const target of targets.slice(1)) {
            const key = segment.key ?? "w";
            const offset = { w: 0, s: Math.PI, a: -Math.PI / 2, d: Math.PI / 2 }[key];
            await face(target, offset);
            await page.keyboard.down(key);
            await tick();
            while (segment.contact || length(position, target) > (actions ? 0.29 : 0.4)) {
              if (segment.contact && stalled >= 5) break;
              if (position.atDoor) {
                await page.keyboard.press("r");
                await tick();
              }
              const old = position;
              const remaining = length(position, target);
              if (segment.contact && remaining <= 0.9) {
                // Approach the barrier along the planned normal. Continuing at an
                // oblique angle after contact makes the player slide along a net.
                // Only the mouse aim changes. Keep the contact point and all
                // lateral, forward, stall and withdrawal checks unchanged.
                const [from] = targets;
                await face(
                  [position.x + target[0] - from[0], position.z + target[1] - from[1]],
                  offset,
                );
              } else await face(target, offset);
              // Capture every tread on the two approaches. The steps on the
              // central flight are only 46 cm deep.
              const climbing = course.编号 === "walk-035" || course.编号 === "walk-036";
              await tick(climbing && !segment.contact ? 48 : remaining < 1.2 ? 90 : 145);
              stalled = length(position, [old.x, old.z]) < 0.015 ? stalled + 1 : 0;
              if (stalled > 30) throw Error("stalled at " + JSON.stringify({ position, target }));
              assert(elapsed - then < course.单向超时秒 * 1000, "route timeout");
            }
            await page.keyboard.up(key);
            for (let i = 0; i < 4; i++) await tick();
          }
          if (segment.look) {
            await face(segment.look);
            if (segment.pitch !== undefined) await tiltTo(segment.pitch);
            await tick();
            await tick();
          }
          const drift = length(position, targets.at(-1));
          if (segment.contact) {
            const a = targets[0],
              b = targets[1],
              dx = b[0] - a[0],
              dz = b[1] - a[1];
            const approach =
              ((b[0] - position.x) * dx + (b[1] - position.z) * dz) / Math.hypot(dx, dz);
            // Body radius .34 plus half the tube, tape, or support width.
            assert(
              approach >= 0.315 && approach <= 0.535 && drift <= 0.59,
              leg +
                " missed " +
                segment.contact +
                " " +
                JSON.stringify({ position, approach, drift }),
            );
          } else assert(drift <= 0.45, "stop " + drift + " " + JSON.stringify(position));
          await shot(leg);
          if (segment.location) {
            const label = page.locator("#location");
            assert(await label.isVisible(), leg + " missing location");
            assert.equal(await label.textContent(), segment.location, leg);
          }
          steps.push({ leg, begin, end: trace.length - 1, drift, contact: segment.contact });
          console.log(leg, "arrived", drift.toFixed(3), elapsed);
        }
      }
      const terminal = position;
      await page.keyboard.press("m");
      await tickMap(page);
      await page.clock.resume();
      // The panel opens before its dynamic imports and models finish.
      // Do not interrupt that work with the save/restore navigation.
      await page.waitForSelector('body[data-panel="map"][data-map-ready="yes"]', {
        timeout: 45000,
      });
      await page.waitForLoadState("networkidle", { timeout: 30000 });
      await shot("map");
      await page.goto(origin + "/?prefetch=0", { waitUntil: "domcontentloaded", timeout: 90000 });
      await ready();
      position = await state();
      assert(length(position, [terminal.x, terminal.z]) <= 0.45, "resume missed");
      result.restored = position;
      await shot("resume");
      assert.deepEqual(errors, []);
      result.continuous = true;
    } catch (e) {
      for (const key of "wasd") await page.keyboard.up(key).catch(() => {});
      result.failure = { leg, error: String(e), position };
      console.error("failed", course.编号, leg, e.message, position, errors.slice(0, 3));
      await shot("failed").catch(() => {});
    } finally {
      await writeFile(join(dir, course.编号 + ".json"), JSON.stringify({ ...result, trace }));
      reports.push(result);
      await page.close();
    }
  }
  await writeFile(
    join(dir, "journeys.json"),
    JSON.stringify(
      {
        dataset: contract.sha256,
        html,
        browser: browser.version(),
        viewport,
        clock: "Playwright keyboard replay, time in simulated ms, no performance data",
        reports,
      },
      null,
      2,
    ) + "\n",
  );
  if (reports.some((r) => !r.continuous)) process.exitCode = 1;
} finally {
  await browser?.close();
  await server.close();
}
async function tickMap(page) {
  for (let i = 0; i < 12; i++) {
    await page.clock.fastForward(120);
    if ((await page.locator("body").getAttribute("data-panel")) === "map") return;
  }
  throw Error("map not ready");
}
