// Supplemental public passage checks. Use the initial save for the first
// position only. All subsequent steering, including turns, uses browser input.
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { writeFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { clientDigest } from "./client-digest.mjs";
import { loadSurvey, root as serviceRoot } from "./reality-contract.mjs";
import { savedView } from "./reality-camera.mjs";

async function launch() {
  const { createApp } = await import("../../../backend-service/index.ts");
  const { reviewDirectory } = await import("../../../sculta/tests/compare-dataset.mjs");
  const [source, dest, ids = ""] = process.argv.slice(2);
  const root = resolve(source),
    dir = reviewDirectory(dest);
  assert(!existsSync(dir), "Retain prior evidence, choose new output");
  const client = clientDigest(root);
  const service = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: await createApp(root) });
  console.log("READY", service.url.href, client);
  try {
    const helper = Bun.spawn(
      ["node", fileURLToPath(import.meta.url), "--walk", service.url.href, dir, client, ids],
      { stdout: "inherit", stderr: "inherit" },
    );
    const code = await helper.exited;
    assert.equal(clientDigest(root), client, "Client changed during walk");
    process.exitCode = code;
  } finally {
    service.stop(true);
  }
}
const heading = (a, b) => Math.atan2(b[0] - a[0], a[1] - b[1]);
const delta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

async function observe(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const world = document.querySelector("#world"),
      samples = [],
      events = [];
    const read = () => {
      const d = world.dataset;
      return [
        performance.now(),
        ...d.position.split(",").map(Number),
        Number(d.rise),
        Number(d.surface),
        Number(d.heading),
        d.mode,
        d.zones,
        d.location,
        document.visibilityState,
      ];
    };
    samples.push(read());
    const observer = new MutationObserver(() => samples.push(read()));
    observer.observe(world, {
      attributes: true,
      attributeFilter: ["data-position", "data-heading", "data-rise", "data-mode"],
    });
    for (const type of ["keydown", "keyup", "pointerdown", "pointerup"])
      document.addEventListener(
        type,
        (e) => {
          events.push([performance.now(), type, e.code ?? e.clientX, e.isTrusted]);
        },
        true,
      );
    globalThis.walkEvidence = { read, samples, events };
  });
}
async function readPlayer(page) {
  const [t, x, z, alt, rise, base, yaw, mode, zones] = await page.evaluate(() =>
    globalThis.walkEvidence.read(),
  );
  return { t, x, z, alt, rise, base, yaw, mode, zones, point: [x, z] };
}
async function face(page, target) {
  const { point, yaw } = await readPlayer(page);
  const angle = heading(point, target),
    dx = Math.round(delta(angle, yaw) / 0.0038);
  if (!dx) return;
  const middle = 640 - dx / 2;
  await page.mouse.move(middle, 364);
  await page.mouse.down();
  // Release a real drag even for a one-pixel correction. A simple click
  // would request pointer lock and change how relative motion is handled.
  if (Math.abs(dx) <= 4) await page.mouse.move(middle + 12, 364);
  await page.mouse.move(middle + dx, 364);
  await page.mouse.up();
  await page.waitForFunction(
    (a) => {
      const yaw = globalThis.walkEvidence.read()[6];
      return Math.abs(Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw))) < 0.004;
    },
    angle,
    { timeout: 2200 },
  );
}
async function reach(page, target) {
  for (let i = 0; i < 4; i++) {
    const visitor = await readPlayer(page);
    if (distance(visitor.point, target) <= 0.3) return visitor;
    await face(page, target);
    const before = await readPlayer(page);
    await page.keyboard.down("w");
    try {
      await page.evaluate(
        async ({ target, before }) => {
          const dist = ([x, z]) => Math.hypot(target[0] - x, target[1] - z);
          let closest = dist(before.point),
            last = performance.now();
          const end = last + (closest / 2 + 4) * 1000;
          while (performance.now() < end) {
            await new Promise(requestAnimationFrame);
            const [t, x, z, alt, , , , mode] = globalThis.walkEvidence.read();
            if (mode !== "walk" || alt !== 0) throw Error("离开步行状态");
            const now = dist([x, z]);
            if (now <= 0.215 || now > closest + 0.14 || t - last > 1000) break;
            if (now < closest - 0.015) {
              closest = now;
              last = t;
            }
          }
        },
        { target, before },
      );
    } finally {
      await page.keyboard.up("w");
    }
    await page.waitForTimeout(85);
    const current = await readPlayer(page);
    if (distance(current.point, target) <= 0.3) return current;
    if (distance(before.point, current.point) < 0.03) break;
  }
  throw Error("无法按步行路线到达 " + target.join(","));
}

async function walk(browser, origin, dir, route, reverse) {
  const path = [...route.路点];
  if (reverse) path.reverse();
  const id = route.编号 + (reverse ? "-back" : "-out");
  const pose = savedView({
    站位XZ米: path[0],
    朝向度: (heading(path[0], path[1]) * 180) / Math.PI,
    俯仰度: -4,
    飞行高度米: 0,
    楼层偏移米: 0,
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    locale: "zh-CN",
    storageState: {
      cookies: [],
      origins: [
        {
          origin: new URL(origin).origin,
          localStorage: [{ name: "world-changsha-mingde.walk.v1", value: JSON.stringify(pose) }],
        },
      ],
    },
  });
  const page = await context.newPage(),
    errors = [],
    stops = [];
  const shot = async (key) =>
    page.screenshot({ path: join(dir, id + "-" + key + ".jpg"), type: "jpeg", quality: 90 });
  const start = Date.now();
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 130)));
  page.on("response", (r) => {
    if (r.url().startsWith(origin) && !r.ok())
      errors.push(new URL(r.url()).pathname + " " + r.status());
  });
  try {
    await page.goto(origin + "?view=first&prefetch=0&time=day", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () => document.querySelector("#world[data-mode=walk]") && !document.getElementById("boot"),
      null,
      { timeout: 22000 },
    );
    await observe(page);
    await page.waitForTimeout(350);
    const first = await readPlayer(page);
    if (distance(path[0], first.point) > 0.015) throw Error("起点读档偏离 " + first.point);
    for (const [i, goal] of path.entries()) {
      const at = i === 0 ? first : await reach(page, goal);
      if (at.mode !== "walk" || at.alt !== 0 || distance(goal, at.point) > 0.3)
        throw Error("折点偏离 " + i);
      stops.push({ ...at, goal, error: distance(goal, at.point) });
      await shot(String(i).padStart(2, "0"));
      if (Date.now() - start > 1000 * route.超时秒) throw Error("超时");
    }
    await page.waitForTimeout(400);
    if (distance((await readPlayer(page)).point, stops.at(-1).point) > 0.01)
      throw Error("松键未停");
  } catch (e) {
    errors.push(String(e).slice(0, 200));
    await shot("failure").catch(() => {});
  }
  const evidence = await page
    .evaluate(() => {
      const { samples, events } = globalThis.walkEvidence ?? { samples: [], events: [] };
      return { samples, events };
    })
    .catch(() => ({ samples: [], events: [] }));
  await context.close();
  const { samples, events } = evidence;
  let max = 0,
    total = 0,
    prev;
  for (const row of samples) {
    const point = row.slice(1, 3);
    if (prev) {
      const m = distance(point, prev);
      max = Math.max(max, m);
      total += m;
    }
    if (row[3] || row[7] !== "walk" || row[10] !== "visible") {
      errors.push("非连续可见步行");
      break;
    }
    prev = point;
  }
  if (max > 0.7 || !samples.length) errors.push("步距异常");
  if (!events.every((v) => v[3]) || !events.some((v) => v[1] === "keydown" && v[2] === "KeyW"))
    errors.push("缺少浏览器输入");
  const record = {
    id,
    errors,
    stops,
    total,
    max,
    frames: samples.length,
    elapsed: Date.now() - start,
    ok: !errors.length && stops.length === path.length,
  };
  writeFileSync(join(dir, id + ".json.gz"), gzipSync(JSON.stringify({ record, ...evidence })), {
    flag: "wx",
  });
  writeFileSync(join(dir, id + ".json"), JSON.stringify(record, null, 2) + "\n", { flag: "wx" });
  return record;
}

// Follow the actual bends as a separate diagnosis. X08 crosses grass along
// the same axis and must still pass in both directions for certification.
function northBends() {
  const map = JSON.parse(
    readFileSync(join(serviceRoot, "not-code/resources/现状/书香路地图.json"), "utf8"),
  );
  return [470178252, 470178253].map((id) => {
    const way = map.线面.find((row) => row.要素 === id);
    assert.equal(way.标签.highway, "footway");
    return { 编号: "OSM" + id, 路点: way.折点XZ米, 超时秒: 59 };
  });
}

async function run() {
  const { chromium } = await import("@playwright/test");
  const [origin, dir, client, requested] = process.argv.slice(3);
  assert(/^http:\/\/127\.0\.0\.1:\d+\/$/.test(origin));
  const survey = loadSurvey(),
    results = [];
  const queue =
    requested === "north-bends"
      ? northBends()
      : [...survey.routes.values()].filter(
          (r) => r.编号.startsWith("X") && (!requested || requested.split(",").includes(r.编号)),
        );
  assert(queue.length);
  mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 90000 });
  const meta = {
    client,
    survey: survey.lock.根摘要,
    browser: browser.version(),
    started: new Date().toISOString(),
  };
  writeFileSync(join(dir, "run.json"), JSON.stringify(meta, null, 2) + "\n");
  try {
    for (const route of queue)
      for (const rev of [false, true]) {
        const r = await walk(browser, origin, dir, route, rev);
        results.push(r);
        console.log(new Date().toISOString(), r.id, r.ok, r.stops.length, r.max, r.errors);
      }
  } finally {
    await browser.close();
  }
  writeFileSync(join(dir, "summary.json"), JSON.stringify({ ...meta, results }, null, 2) + "\n");
  process.exitCode = Number(results.some((r) => !r.ok));
}
if (typeof Bun !== "undefined" && import.meta.main) await launch();
else if (process.argv[2] === "--walk") await run();
