// World campus benchmark, adapted for Minhang's orthographic camera.
// The root bench supplies a loopback URL. Without one, --routes and --zoom
// start a preview with the service's customary routing and asset caching.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { tmpdir } from "node:os";
import { preview, capture } from "./site.mjs";

const args = process.argv.slice(2);
const url = args[0] && !args[0].startsWith("--") ? args.shift() : undefined;
const routes = args[0] === "--routes",
  zoom = args[0] === "--zoom";
assert(!process.env.SJTU_BASE_URL && (!args.length || (args.length === 1 && (routes || zoom))));
const local = url ? undefined : await preview();
const base = new URL(url ?? local.site);
const entries = [
  ["/sky-view", "whitebox"],
  ["/sky-view?mode=sandbox", "sandbox"],
];
const data = JSON.parse(readFileSync(new URL("../../../data/places.json", import.meta.url)));
const channel = process.env.CHROME_CHANNEL || "chrome";
const reports = [];

async function open(page, path) {
  const res = path
    ? await page.goto(new URL(path, base).href, { waitUntil: "commit" })
    : await page.reload({ waitUntil: "commit" });
  assert.equal(res.status(), 200);
  await page.waitForFunction(
    () =>
      document.body.dataset.ready === "1" &&
      !document.querySelector("#opening") &&
      performance.getEntriesByName("campus-interactive", "mark").length === 1,
  );
}

// Use ordinary site URLs and read back the camera that actually drew the canvas.
async function camera(page, mode, key = "", angle = 0) {
  const pose = await page.evaluate(() => {
    const canvas = document.querySelector("#viewer");
    return {
      active: canvas.dataset.model,
      place: document.body.dataset.place,
      view: canvas.dataset.view.split(",").map(Number),
      labels: [...document.querySelectorAll('.tabs [aria-pressed="true"]')].map((b) =>
        b.getAttribute("aria-label"),
      ),
      save: localStorage.getItem("world-sjtu:walk:v1"),
      visits: localStorage.getItem("world-sjtu:visits:v1"),
    };
  });
  assert.equal(pose.active, mode);
  assert.equal(pose.place, key);
  assert.deepEqual(pose.labels, [mode === "sandbox" ? "全景沙盘" : "建筑白模"]);
  assert.equal(pose.save, null);
  assert.equal(pose.visits, null);
  assert(pose.view.length === 6 && pose.view.every(Number.isFinite));
  if (key) {
    const p = data.find((row) => row[0] === key);
    const [x, y, z, yaw] = pose.view;
    assert(Math.hypot(x - p[3], y - p[4], z - p[5]) < 0.001, key);
    assert(Math.abs(yaw - p[9] - (angle * Math.PI) / 2) < 1e-6, key);
  }
  return pose.view;
}

async function checkRoutes() {
  const out =
    local?.out ?? process.env.SJTU_TEST_OUTPUT ?? mkdtempSync(resolve(tmpdir(), "minhang-atlas-"));
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ channel });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, locale: "zh-CN" });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url()]);
  });
  page.on("requestfailed", (r) => errors.push(r.url()));
  try {
    const cases = [
      ...entries,
      ["/sky-view?mode=whitebox", "whitebox"],
      ["/sky_view", "whitebox"],
      ["/campus", "sandbox"],
      ["/sky-view?mode=whitebox&topic=top", "whitebox"],
      ["/campus?mode=whitebox&gate=south", "whitebox", "south-gate"],
      ["/sky-view?mode=sandbox&place=dining3&angle=1", "sandbox", "dining3", 1],
      ["/campus?mode=sandbox&place=library&angle=2", "sandbox", "library", 2],
      ["/sky-view?mode=sandbox&place=lake&angle=3", "sandbox", "lake", 3],
      ...["w283403765", "w1416060691", "w130800152", "w539787342"].map((key) => [
        "/sky-view?mode=sandbox&place=" + key,
        "sandbox",
        key,
      ]),
    ];
    for (const [path, mode, key, angle] of cases) {
      let first;
      for (const reload of [false, true]) {
        await open(page, reload ? null : path);
        await page.waitForLoadState("networkidle");
        const view = await camera(page, mode, key, angle);
        const overhead = new URL(path, base).searchParams.get("topic") === "top";
        if (overhead) assert(view[3] === 0 && Math.abs(view[4] - Math.PI / 2) < 1e-6);
        else assert(view[4] < Math.PI / 2 - 0.01);
        assert.equal(page.url(), new URL(path, base).href);
        if (!reload) first = view;
        else {
          assert.deepEqual(view, first);
          const cache = await page.evaluate(
            () =>
              performance
                .getEntriesByType("resource")
                .filter(
                  (r) =>
                    new URL(r.name).pathname.startsWith("/assets/") &&
                    r.encodedBodySize &&
                    r.transferSize === 0,
                ).length,
          );
          assert(cache > 10, "Expected reusable assets when reloading " + path);
          if (key || overhead || entries.some(([name]) => name === path))
            await capture(page, out, "atlas-" + (overhead ? "top" : key || mode));
          console.log(path, mode, view.join(","), "reload", cache, "cache hits");
        }
      }
      assert.deepEqual(errors, []);
    }
  } finally {
    await browser.close();
  }
}

async function gesture(page, cdp, touch) {
  const initial = await page.evaluate(() => {
    const canvas = document.querySelector("#viewer"),
      box = canvas.getBoundingClientRect();
    const compass = document.querySelector("#north");
    const read = () => getComputedStyle(compass).getPropertyValue("--north");
    const first = read();
    const x = Math.round(box.x + box.width * 0.5);
    let y = Math.round(box.y + box.height * 0.52);
    while (y < box.bottom - 20 && document.elementFromPoint(x, y) !== canvas) y += 5;
    if (!first || document.elementFromPoint(x, y) !== canvas)
      throw Error("Map drag did not reach canvas");
    const sample = { frames: [], time: 0 };
    function measure(t) {
      if (!sample.time && read() !== first) sample.time = performance.now();
      if (sample.time) sample.frames.push(t);
      sample.id = requestAnimationFrame(measure);
    }
    sample.id = requestAnimationFrame(measure);
    window.endDrag = () => {
      cancelAnimationFrame(sample.id);
      return { ...sample, changed: read() !== first };
    };
    return { x, y, yaw: Number(canvas.dataset.view.split(",")[3]) };
  });
  const { x, y } = initial;
  const finger = (type, position) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x: position, y, id: 1 }],
    });
  if (touch) await finger("touchStart", x);
  else {
    await page.mouse.move(x, y);
    await page.mouse.down();
  }
  try {
    for (let i = 1; i <= 92; i++) {
      const u = x + Math.round(Math.sin(i / 13) * Math.min(140, x * 0.66));
      if (touch) await finger("touchMove", u);
      else await page.mouse.move(u, y);
    }
  } finally {
    if (touch) await finger("touchEnd", 0);
    else await page.mouse.up();
  }
  const m = await page.evaluate(() => ({
    ...window.endDrag(),
    yaw: Number(document.querySelector("#viewer").dataset.view.split(",")[3]),
  }));
  const dt = m.frames
    .slice(1)
    .map((n, i) => n - m.frames[i])
    .sort((a, b) => a - b);
  return {
    entered: Math.round(m.time),
    frames: m.frames.length,
    gesture: m.changed && m.yaw !== initial.yaw,
    p95: +(dt[Math.ceil(dt.length * 0.95) - 1] || 0).toFixed(2),
    max: +(dt.at(-1) || 0).toFixed(2),
  };
}

async function zoomOnce(page, touch) {
  // The ruler is hidden on phones. Measure the orthographic span itself.
  const { x, y, width } = await page.evaluate(() => {
    const btn = document.querySelector('.zoomer [aria-label="放大"]');
    const rect = btn.getBoundingClientRect(),
      x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2;
    if (devicePixelRatio !== 2 || !btn.contains(document.elementFromPoint(x, y)))
      throw Error("Zoom button unavailable");
    return { x, y, width: Number(document.querySelector("#viewer").dataset.view.split(",")[5]) };
  });
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await page.waitForFunction(
    (before) => Number(document.querySelector("#viewer").dataset.view.split(",")[5]) < before,
    width,
    { timeout: 4500 },
  );
  return page.evaluate(async (before) => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    return {
      zoom: Math.round(performance.now()),
      before,
      after: Number(document.querySelector("#viewer").dataset.view.split(",")[5]),
    };
  }, width);
}

async function sample(touch, path, mode) {
  const browser = await chromium.launch({ channel });
  try {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      isMobile: touch,
      hasTouch: touch,
      deviceScaleFactor: touch || zoom ? 2 : 1,
      locale: "zh-CN",
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 100,
      downloadThroughput: 500000,
      uploadThroughput: 125000,
      connectionType: "cellular4g",
    });
    const problems = [];
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") problems.push(m.text());
    });
    page.on("response", (r) => {
      if (r.status() >= 400) problems.push([r.status(), r.url()]);
    });
    page.on("requestfailed", (r) => problems.push(r.url()));
    page.on("request", (r) => {
      const p = new URL(r.url()).pathname;
      if (
        /^\/(api|_telemetry)\//.test(p) ||
        /\/(walk|rig|gltf|floor|changfeng|coupe|radar|paths|gallery|tour|walkways|egret|lanyu)-/.test(
          p,
        ) ||
        (mode === "whitebox" && /\/(planting|canopy|light|item)-/.test(p))
      )
        problems.push(p);
    });
    await open(page, path);
    await camera(page, mode);
    const start = await page.evaluate(() => {
      const t = performance.getEntriesByName("campus-interactive")[0].startTime;
      const first = [
        ...performance.getEntriesByType("navigation"),
        ...performance.getEntriesByType("resource"),
      ].filter((r) => r.responseEnd <= t && new URL(r.name).origin === location.origin);
      const canvas = document.querySelector("#viewer");
      return {
        ready: Math.round(t),
        initial: first.reduce((a, b) => a + b.transferSize, 0),
        initialEncoded: first.reduce((a, b) => a + b.encodedBodySize, 0),
        visible: canvas.width > 250 && canvas.height > 250,
      };
    });
    const movement = zoom ? await zoomOnce(page, touch) : await gesture(page, cdp, touch);
    // bench.ts compares resources at the last input, excluding the entry document.
    const bytes = await page.evaluate(() =>
      performance.getEntriesByType("resource").reduce((n, r) => n + r.transferSize, 0),
    );
    await page.waitForLoadState("networkidle");
    const settledWithDocument = await page.evaluate(() =>
      [...performance.getEntriesByType("navigation"), ...performance.getEntriesByType("resource")]
        .filter((r) => new URL(r.name).origin === location.origin)
        .reduce((n, r) => n + r.transferSize, 0),
    );
    return {
      device: touch ? "touch" : "desktop",
      path,
      mode,
      ...start,
      ...movement,
      bytes,
      settledWithDocument,
      problems,
    };
  } finally {
    await browser.close();
  }
}

try {
  assert(
    base.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname) &&
      !base.username &&
      !base.password,
  );
  if (routes) await checkRoutes();
  else {
    for (const touch of [false, true])
      for (const [path, mode] of entries)
        if (!zoom || mode === "sandbox") reports.push(await sample(touch, path, mode));
    console.log(JSON.stringify(reports));
    for (const r of reports) {
      assert.deepEqual(r.problems, [], r.path);
      assert(r.visible && r.initial > 0 && r.ready > 0 && r.initialEncoded > 0);
      assert(r.settledWithDocument >= r.initial && r.settledWithDocument >= r.bytes);
      if (zoom)
        assert(r.zoom < 2000 && Math.abs(r.after / r.before - 0.72) < 1e-6, JSON.stringify(r));
      else {
        assert(r.gesture && r.frames >= 45 && r.entered >= r.ready, JSON.stringify(r));
        assert(
          r.ready < 2000 &&
            r.entered < 2400 &&
            r.p95 < 40 &&
            r.initial < 610000 &&
            r.bytes < 1900000,
          JSON.stringify(r),
        );
      }
    }
  }
} finally {
  await local?.stop();
}
