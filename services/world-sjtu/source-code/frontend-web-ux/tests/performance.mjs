// Keep trace recordings, profiles and content snapshots out of the checkout.
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { preview, visit, settle, state, action, capture } from "./site.mjs";
const { site, out, stop } = await preview();
assert(["127.0.0.1", "localhost"].includes(new URL(site).hostname));
const b = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  headless: process.env.SJTU_HEADED !== "1",
});
const system = await b.newBrowserCDPSession();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const cpu = async () => {
  const r = await system.send("SystemInfo.getProcessInfo");
  return new Map(r.processInfo.map((p) => [p.id, p.cpuTime]));
};
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const collect = async (p) =>
  p.evaluate(() => {
    const r = performance.getEntriesByType("resource");
    const sum = (list) => list.reduce((n, e) => n + e.transferSize, 0);
    const t = performance
      .getEntriesByType("mark")
      .find((e) => ["sjtu-playable", "campus-interactive"].includes(e.name)).startTime;
    return {
      ready: Math.round(t),
      count: r.length,
      transfer: sum(r),
      before: sum(r.filter((e) => e.startTime < t)),
      bytesToReady: sum(r.filter((e) => e.responseEnd <= t)),
      cached: r.filter((e) => e.transferSize === 0 && e.decodedBodySize > 0).length,
      requests: r.map((e) => [e.name.split("/").pop(), +e.startTime.toFixed(1), e.transferSize]),
    };
  });
const summary = ({ requests, ...rest }) => rest;
const profiles = process.argv.slice(2);
async function run(id, path, touch = false) {
  const map = path.startsWith("/sky-view");
  const context = await b.newContext(
    touch
      ? {
          viewport: { width: 390, height: 844 },
          isMobile: true,
          hasTouch: true,
          deviceScaleFactor: 2,
        }
      : { viewport: { width: 1280, height: 800 } },
  );
  const p = await context.newPage();
  const cd = await context.newCDPSession(p);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const metrics = async () =>
    Object.fromEntries(
      (await cd.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]),
    );
  await cd.send("Performance.enable");
  await p.addInitScript(() => performance.setResourceTimingBufferSize(3000));
  const measureIdle = async (ms) => {
    const a = await cpu();
    const from = await metrics();
    const start = performance.now();
    await sleep(ms);
    const to = await metrics(),
      c = await cpu();
    const dt = performance.now() - start;
    const total = [...c].filter(([i]) => a.has(i)).reduce((s, [i, t]) => s + t - a.get(i), 0);
    return {
      ms: Math.round(dt),
      cpuPercent: +((100000 * total) / dt).toFixed(2),
      browserTaskMs: Math.round(1000 * (to.TaskDuration - from.TaskDuration)),
      heap: to.JSHeapUsedSize,
      layouts: to.LayoutCount - from.LayoutCount,
    };
  };
  const sample = async (ms) =>
    p.evaluate(async (ms) => {
      const original = window.requestAnimationFrame;
      const times = [];
      let count = 0;
      const observer = new MutationObserver((changes) => {
        count += changes.length;
      });
      observer.observe(document.body, {
        childList: true,
        attributes: true,
        subtree: true,
        characterData: true,
      });
      window.requestAnimationFrame = (fn) =>
        original.call(window, (t) => {
          if (times.at(-1) !== t) times.push(t);
          fn(t);
        });
      performance.mark("sample-start");
      await new Promise((resolve) => setTimeout(resolve, ms));
      const duration =
        performance.now() - performance.getEntriesByName("sample-start").at(-1).startTime;
      window.requestAnimationFrame = original;
      observer.disconnect();
      const gaps = times
        .slice(1)
        .map((v, i) => v - times[i])
        .sort((a, b) => a - b);
      return {
        ms: Math.round(duration),
        frames: times.length,
        rate: +((1000 * times.length) / duration).toFixed(1),
        p95: gaps.length ? +gaps[Math.ceil(gaps.length * 0.95) - 1].toFixed(2) : null,
        max: gaps.length ? +gaps.at(-1).toFixed(2) : null,
        mutations: count,
        hidden: document.hidden,
      };
    }, ms);
  try {
    await visit(p, site, path);
    const entry = await state(p);
    if (map) {
      await p.mouse.move(537, 361);
      await p.mouse.down();
      await p.mouse.move(619, 315, { steps: 3 });
      await p.mouse.up();
      await p.waitForFunction((a) => window.sjtuStats().camera !== a, entry.camera);
    } else {
      await p.keyboard.down("w");
      await p.waitForFunction(() => window.sjtuStats().pace > 0.045);
      await p.keyboard.up("w");
    }
    const first = Math.round(await p.evaluate(() => performance.now()));
    await settle(p);
    if (!map && entry.third) await p.waitForFunction(() => document.body.dataset.actor !== "none");
    await sleep(900);
    const cold = await collect(p);
    const initial = await state(p);
    console.log(id, "first movement ms", first, "cold", summary(cold));
    const idle = await sample(1250);
    const task = await measureIdle(1700);
    assert(!idle.hidden && idle.frames === 0);
    if (map) await p.mouse.down();
    else await p.keyboard.down("w");
    // Optional CDP trace in a separate measured run. Never ship timing data.
    const trace = process.env.SJTU_TRACE === "1";
    if (trace) {
      await cd.send("Tracing.start", {
        categories:
          "devtools.timeline,disabled-by-default-devtools.timeline,v8,blink.user_timing,disabled-by-default-v8.cpu_profiler",
        transferMode: "ReturnAsStream",
      });
    }
    const recording = sample(2900);
    if (map)
      for (let t = 0, start = performance.now(); performance.now() - start < 2895; t++) {
        await p.mouse.move(619 + 95 * Math.sin(0.096 * t), 315 + 32 * Math.sin(0.073 * t));
        await sleep(13);
      }
    const moving = await recording;
    if (map) await p.mouse.up();
    else await p.keyboard.up("w");
    if (trace) {
      const done = new Promise((resolve) => cd.once("Tracing.tracingComplete", resolve));
      await cd.send("Tracing.end");
      const { stream: handle } = await done;
      const chunks = [];
      try {
        for (;;) {
          const { data, base64Encoded, eof } = await cd.send("IO.read", { handle });
          chunks.push(Buffer.from(data, base64Encoded ? "base64" : "utf8"));
          if (eof) break;
        }
        writeFileSync(resolve(out, id + ".trace.json"), Buffer.concat(chunks));
      } finally {
        await cd.send("IO.close", { handle });
      }
    }
    await settle(p);
    await sleep(870);
    const after = await state(p);
    const stopIdle = await sample(1150);
    assert(moving.frames > 12 && !moving.hidden);
    assert.equal(stopIdle.frames, 0);
    assert.deepEqual(after.pixels, initial.pixels);
    if (map) assert.notEqual(after.camera, initial.camera);
    else assert(dist(initial, after) > 2);
    if (!map) {
      await action(p, "打开地图");
      await p.waitForSelector("dialog[open] canvas");
      await sleep(550);
      assert.equal((await sample(930)).frames, 0);
      await action(p, "关闭");
      assert(!cold.requests.some(([name]) => /^(paths|gallery|walkways|atlas)-/.test(name)));
    } else
      assert(
        !cold.requests.some(([name]) => /^(walk|floor|paths|gallery|walkways)-|\.glb$/.test(name)),
      );
    // The separate background.mjs uses a real second tab, without focus emulation.
    const returned = await state(p);
    if (map) await action(p, "放大");
    else {
      await p.keyboard.down("s");
      await sleep(380);
      await p.keyboard.up("s");
    }
    await sleep(840);
    const second = await state(p);
    if (map) assert.notEqual(second.camera, returned.camera);
    else assert(dist(second, returned) > 0.25);
    await capture(p, out, id + "-return");
    await p.goto("about:blank");
    await visit(p, site, path);
    await settle(p);
    await sleep(970);
    const restored = await state(p);
    if (!map) assert(dist(second, restored) < 0.02);
    const warm = await collect(p);
    assert(warm.cached > 5);
    const record = {
      id,
      first,
      cold,
      warm,
      idle,
      task,
      moving,
      stopIdle,
      pixels: after.pixels,
      bytes: after.bytes,
      motion: map ? null : dist(initial, after),
      errors,
    };
    writeFileSync(resolve(out, id + ".json"), JSON.stringify(record, null, 2));
    console.log(JSON.stringify({ ...record, cold: summary(cold), warm: summary(warm) }));
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}
async function network() {
  const shots = [];
  for (const policy of ["disabled", "data-saver", "slow", "regular"]) {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    if (policy === "data-saver" || policy === "slow")
      await p.addInitScript((which) => {
        const c = new EventTarget();
        Object.assign(c, {
          effectiveType: which === "slow" ? "3g" : "4g",
          saveData: which === "data-saver",
        });
        Object.defineProperty(navigator, "connection", { value: c });
      }, policy);
    const requests = [];
    p.on("request", (r) => {
      const url = new URL(r.url());
      if (url.pathname.startsWith("/assets/")) requests.push(url.pathname);
    });
    await visit(p, site, "/?pov=first", policy !== "disabled");
    await settle(p);
    await sleep(1550);
    const early = [...requests];
    assert.equal(new Set(early).size, early.length, "duplicate download");
    assert(
      !early.some((r) =>
        /\/(walkways|paths|gallery|player|changfeng|egret|lanyu|coupe|bicycle|sound|atlas)-/.test(
          r,
        ),
      ),
    );
    await p.keyboard.press("v");
    await p.waitForFunction(() => document.body.dataset.actor === "changfeng");
    await action(p, "校园导览");
    await p.waitForSelector("dialog.tours");
    assert(
      requests.some((r) => /\/changfeng-/.test(r)) && requests.some((r) => /\/walkways-/.test(r)),
    );
    assert.equal(new Set(requests).size, requests.length, "duplicate optional request");
    const cells = early.filter((r) => r.includes("/cell-")).sort();
    shots.push({ policy, early, requests, cells });
    console.log(
      policy,
      "initial / after explicit actions",
      early.length,
      requests.length,
      "cell parts",
      cells.length,
    );
    await p.close();
  }
  writeFileSync(resolve(out, "prefetch.json"), JSON.stringify(shots, null, 2));
  assert.deepEqual(shots[1].cells, shots[0].cells);
  assert.deepEqual(shots[2].cells, shots[0].cells);
  assert(shots[3].cells.length > shots[0].cells.length);
}
try {
  console.log("Timing", b.version(), site, out);
  for (const t of [
    ["walk", "/?pov=first"],
    ["third", "/"],
    ["whitebox", "/sky-view"],
    ["sandbox", "/sky-view?mode=sandbox"],
    ["touch", "/", true],
  ]) {
    if (!profiles.length || profiles.includes(t[0])) await run(...t);
  }
  if (!profiles.length || profiles.includes("network")) await network();
} finally {
  await b.close();
  await stop();
}
