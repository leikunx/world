import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadavg } from "node:os";
import assert from "node:assert/strict";
import { setTimeout as pause } from "node:timers/promises";

const [out, ...origins] = process.argv.slice(2);
assert(origins.length === 2 && origins.every((url) => /^http:\/\/127\.0\.0\.1:\d+$/.test(url)));
const save = (name, data) =>
  writeFileSync(join(out, name + ".json"), JSON.stringify(data, null, 2) + "\n", { flag: "wx" });
const ms = (value) => Math.round(100 * value) / 100;
const viewport = { width: 1024, height: 600 };
const browser = await chromium.launch({
  channel: "chrome",
  ignoreDefaultArgs: ["--disable-back-forward-cache"],
  args: ["--enable-gpu", "--ignore-gpu-blocklist", "--enable-precise-memory-info"],
});
const samples = [];
function meter(indoor) {
  // Record one sample per *drawn* animation frame. Never create a polling
  // animation loop in the page or advance the clock in a performance run.
  const meter = {
    started: 0,
    ready: 0,
    callbacks: 0,
    draws: 0,
    stamps: [],
    firstDraw: 0,
    visibility: [],
    lifecycle: [],
  };
  window.auditMeter = meter;
  const whenReady = new MutationObserver(() => {
    if (document.querySelector(indoor ? "#inside[data-ready=yes]" : "body[data-ready=yes]")) {
      meter.ready = performance.now();
      whenReady.disconnect();
    }
  });
  whenReady.observe(document, { childList: true, subtree: true, attributeFilter: ["data-ready"] });
  for (const name of ["freeze", "resume", "pagehide", "pageshow"]) {
    window.addEventListener(
      name,
      (e) => {
        if (e.isTrusted)
          meter.lifecycle.push([
            name,
            document.visibilityState,
            e.persisted ?? null,
            performance.now(),
          ]);
      },
      true,
    );
  }
  document.addEventListener(
    "visibilitychange",
    (event) =>
      event.isTrusted && meter.visibility.push([document.visibilityState, performance.now()]),
  );
  window.addEventListener(
    "keydown",
    (event) => {
      if (!meter.started && event.isTrusted) {
        meter.started = performance.now();
        meter.stamps.length = 0;
      }
    },
    true,
  );
  const next = window.requestAnimationFrame.bind(window);
  let current;
  window.requestAnimationFrame = (cb) =>
    next((time) => {
      meter.callbacks++;
      current = time;
      try {
        cb(time);
      } finally {
        current = undefined;
      }
    });
  const gl = WebGL2RenderingContext.prototype;
  for (const name of [
    "drawArrays",
    "drawElements",
    "drawArraysInstanced",
    "drawElementsInstanced",
  ]) {
    const draw = gl[name];
    gl[name] = function (...args) {
      if (!indoor || this.canvas.closest("#inside")) {
        meter.draws++;
        if (meter.started && current !== undefined && meter.stamps.at(-1) !== current) {
          if (!meter.firstDraw) meter.firstDraw = performance.now();
          meter.stamps.push(current);
        }
      }
      return draw.apply(this, args);
    };
  }
}
async function read(page) {
  return page.evaluate(() => {
    const { stamps, ...state } = window.auditMeter;
    const entries = performance
      .getEntriesByType("resource")
      .filter((a) => new URL(a.name).pathname.startsWith("/assets/"));
    return {
      ...state,
      frames: stamps.length,
      x: +document.body.dataset.x,
      z: +document.body.dataset.z,
      bytes: entries.reduce((t, r) => t + r.transferSize, 0),
      files: entries.length,
      heap: performance.memory?.usedJSHeapSize ?? null,
    };
  });
}
async function quiet(page, ms = 550) {
  let seen;
  for (let i = 0; i < 10; i++) {
    const before = await read(page);
    await pause(ms);
    const after = await read(page);
    seen = { draws: after.draws - before.draws, callbacks: after.callbacks - before.callbacks, ms };
    if (seen.draws === 0 && seen.callbacks === 0) return seen;
  }
  throw Error("Did not settle " + JSON.stringify(seen));
}
async function run(index, room = "") {
  const id = String(samples.length).padStart(2, "0") + "-" + index + "-" + (room || "gate");
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  let result = {
    id,
    index,
    room,
    version: browser.version(),
    viewport,
    started: new Date().toISOString(),
    load: loadavg(),
    errors: [],
  };
  const error = (e) => result.errors.push(String(e));
  page.on("pageerror", error);
  page.on("response", (res) => {
    if (res.status() >= 400) error([res.status(), res.url()]);
  });
  page.on("requestfailed", (req) => error([req.url(), req.failure()?.errorText]));
  page.on("console", (msg) => {
    if (msg.type() === "error") error(msg.location().url + " " + msg.text());
  });
  const ready = () =>
    page
      .locator(room ? "#inside[data-ready=yes]" : "body[data-ready=yes]")
      .waitFor({ state: "attached", timeout: 45000 });
  try {
    await page.addInitScript(meter, Boolean(room));
    const url =
      origins[index] + (room ? "/sky-view?prefetch=0#room=" + room : "/?place=gate&prefetch=0");
    const assets = () =>
      page.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .map((a) => [new URL(a.name).pathname, a.transferSize])
          .filter(([p]) => p.startsWith("/assets/")),
      );
    await page.goto(url);
    await ready();
    result.coldIdle = await quiet(page);
    result.cold = await read(page);
    assert(
      result.cold.ready > 0 &&
        result.cold.draws > 0 &&
        result.cold.bytes > 0 &&
        !result.cold.started,
    );
    result.requests = await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .map((a) => [new URL(a.name).pathname, a.startTime, a.transferSize]),
    );
    await page.screenshot({ path: join(out, id + "-cold.jpg"), quality: 85 });
    const key = room ? "ArrowRight" : "w";
    await page.keyboard.down(key);
    await pause(2450);
    await page.keyboard.up(key);
    result.stopIdle = await quiet(page);
    result.movement = await read(page);
    const motion = result.movement;
    result.times = await page.evaluate(() => window.auditMeter.stamps);
    const delta = result.times
      .slice(1)
      .map((v, k) => v - result.times[k])
      .sort((a, b) => a - b);
    assert(motion.started && motion.firstDraw >= motion.started && delta.length >= 10);
    const summary = {
      firstDrawMs: ms(motion.firstDraw - motion.started),
      intervals: delta.length,
      median: ms(delta[Math.ceil(delta.length / 2) - 1]),
      p95: ms(delta[Math.ceil(delta.length * 0.95) - 1]),
      longest: ms(delta.at(-1)),
    };
    if (!room) {
      summary.distance = ms(Math.hypot(motion.x - result.cold.x, motion.z - result.cold.z));
      assert(summary.distance > 0.5);
    } else {
      const pose = await page.evaluate(
        (key) => JSON.parse(sessionStorage.getItem(key)),
        "world-xmu-malaysia.v1.room." + room,
      );
      assert(pose?.id === room && Number.isFinite(pose.yaw));
      summary.yaw = pose.yaw;
    }
    result.summary = summary;
    await page.screenshot({ path: join(out, id + "-moved.jpg"), quality: 85 });
    // Playwright emulates focus even when another tab is foregrounded. A history
    // round trip observes real hidden/frozen/resumed states in the same document.
    const here = page.url();
    await page.goto(origins[1 - index] + "/runtime-cover");
    await pause(650);
    await page.evaluate(() => history.back());
    await page.waitForURL(here, { waitUntil: "commit", timeout: 12000 });
    await pause(360);
    result.resume = await read(page);
    const { lifecycle } = result.resume;
    assert.equal(result.resume.started, motion.started);
    assert(lifecycle.some(([name, , persisted]) => name === "pagehide" && persisted));
    assert(lifecycle.some(([name, , persisted]) => name === "pageshow" && persisted));
    assert.deepEqual(
      lifecycle
        .filter(([name]) => name === "freeze" || name === "resume")
        .map(([name, state]) => [name, state]),
      [
        ["freeze", "hidden"],
        ["resume", "hidden"],
      ],
    );
    const stays = result.resume.visibility.map(([v]) => v);
    assert(stays.includes("hidden") && stays.at(-1) === "visible", "Visibility trace " + stays);
    await page.keyboard.down(key);
    await pause(440);
    await page.keyboard.up(key);
    result.resumedIdle = await quiet(page);
    result.resumed = await read(page);
    assert(result.resumed.draws > result.resume.draws);
    // Movement consumes the place override and can also remove prefetch=0.
    // A reload there tests the save, and the original URL tests the same request set.
    const seen = new Set((await assets()).map(([path]) => path));
    result.restoredUrl = page.url();
    await page.reload();
    await ready();
    result.restoreIdle = await quiet(page);
    result.restore = await read(page);
    result.restoreAssets = await assets();
    assert.deepEqual(
      result.restoreAssets.filter(([path, bytes]) => bytes && seen.has(path)),
      [],
    );
    if (!room)
      assert(
        Math.hypot(result.restore.x - result.resumed.x, result.restore.z - result.resumed.z) < 0.05,
      );
    await page.goto("about:blank");
    await page.goto(url);
    await ready();
    result.warmIdle = await quiet(page);
    result.warm = await read(page);
    assert(result.warm.ready > 0 && result.warm.files > 0 && result.warm.draws > 0);
    result.warmAssets = await assets();
    assert(result.warm.bytes === 0, "Noncached client assets " + result.warm.bytes);
    assert.deepEqual([...result.errors], []);
    console.log(
      id,
      ms(result.cold.ready),
      result.cold.bytes,
      ms(result.warm.ready),
      result.warm.bytes,
      summary,
    );
    samples.push(result);
  } catch (e) {
    error(e);
    await page
      .screenshot({ path: join(out, id + "-error.jpg"), quality: 85, timeout: 3500 })
      .catch(() => {});
    throw e;
  } finally {
    save(id, result);
    await ctx.close();
  }
}
try {
  for (const index of [0, 1, 1, 0, 0, 1]) await run(index);
  // Keep shared spaces paired. Only the newer build has the final six
  // entries, so time those individually and do not report baseline deltas.
  for (const room of ["072", "151", "169", "172"]) {
    await run(0, room);
    await run(1, room);
  }
  for (const room of ["178", "191", "195", "197", "201", "204"]) await run(1, room);
  save(
    "series",
    samples.map(({ times, requests, ...r }) => r),
  );
} finally {
  await browser.close();
}
