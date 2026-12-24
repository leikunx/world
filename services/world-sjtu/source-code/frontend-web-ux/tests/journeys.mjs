// Long local checks, with real input and a fresh profile per route. The
// application never receives our fixtures. Its diagnostics are read-only.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { appendFileSync, readFileSync } from "node:fs";
import { action, preview, visit, settle, state, capture } from "./site.mjs";
import { drive } from "./driving-loop.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const places = read("../../../data/places.json");
const plans = read("../../../test/dataset/路线.json");
const paths = read("./fixtures/minhang-paths.json");
const point = (id) => places[id - 1].slice(7, 9);
const dist = (p, [x, y]) => Math.hypot(p.x - x, p.y - y);
const angle = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const codes = ["R02", "R03", "R04", "R05", "R06", "R07"];
const selected = process.argv.length > 2 ? process.argv.slice(2) : codes;
assert(
  selected.every((c) => codes.includes(c)) && new Set(selected).size === selected.length,
  "Choose distinct routes R02 through R07",
);

async function turn(p, yaw) {
  for (let k = 0; k < 6; k++) {
    const radians = angle(yaw - (await state(p)).yaw);
    if (Math.abs(radians) < 0.001) return;
    const dx = -radians / 0.0045;
    await p.mouse.move(595 - dx / 2, 363);
    await p.mouse.down();
    // A tiny drag by itself would be interpreted as a click for pointer lock.
    if (Math.abs(dx) < 8) await p.mouse.move(595 - dx / 2 + 18, 363);
    await p.mouse.move(595 + dx / 2, 363);
    await p.mouse.up();
  }
  assert(Math.abs(angle(yaw - (await state(p)).yaw)) < 0.004);
}
async function advance(p, dest) {
  const origin = await state(p);
  const stops = [];
  let d = dist(origin, dest),
    steps = 0;
  while (d > 0.29 && steps++ < 5) {
    const now = await state(p);
    const yaw = Math.atan2(dest[0] - now.x, dest[1] - now.y);
    await turn(p, yaw);
    const fast = d > 5;
    if (fast) await p.keyboard.down("Shift");
    await p.keyboard.down("w");
    let result;
    try {
      result = await p.waitForFunction(
        ({ x, y, yaw }) => {
          const s = window.sjtuStats();
          const left = (x - s.x) * Math.sin(yaw) + (y - s.y) * Math.cos(yaw);
          if (s.blocked || left < 0.15)
            return { blocked: s.blocked, left, pace: s.pace, at: performance.now() };
        },
        { x: dest[0], y: dest[1], yaw },
        { timeout: Math.max(7000, 4000 + 600 * d) },
      );
    } finally {
      // Release immediately. Reading the result first costs a round trip
      // with W still held and can carry a runner past a short turn.
      await p.keyboard.up("w");
      if (fast) await p.keyboard.up("Shift");
    }
    const crossed = await result.jsonValue();
    await result.dispose();
    assert(!crossed.blocked, "Collision en route to " + dest);
    await p.waitForFunction(() => window.sjtuStats().speed === 0);
    // Measure any extra distance before keyboard release takes effect.
    // A late key release and a collision require different investigations.
    const halt = await p.evaluate(() => {
      const { x, y, pace } = window.sjtuStats();
      return { x, y, pace, at: performance.now() };
    });
    d = dist(halt, dest);
    stops.push({
      left: crossed.left,
      afterTarget: halt.pace - crossed.pace,
      untilStillMs: halt.at - crossed.at,
      error: d,
    });
  }
  const s = await state(p);
  assert(d < 0.45 && s.feet >= -0.001 && s.feet < 8 && !s.blocked);
  assert(!s.tour && !s.route);
  const travelled = s.pace - origin.pace;
  const direct = dist(origin, dest);
  assert(
    Math.abs(travelled - direct) < 1.7,
    `At ${dest}, travelled ${travelled} m for ${direct} m. Stops ${JSON.stringify(stops)}`,
  );
  return {
    x: s.x,
    y: s.y,
    d,
    z: s.feet,
    mode: s.mode,
    pace: s.pace,
    blocked: s.blocked,
    expected: dest,
    stops,
  };
}

async function ride(test) {
  const { p, code, ids, mode, record, snap, log } = test;
  if (mode === "bike") {
    await p.keyboard.press("b");
    await p.waitForSelector('body[data-mode="bike"][data-animation="Bike"]');
  }
  const start = await state(p);
  assert.equal(start.mode, mode);
  assert(dist(start, point(ids[0])) < 0.01);
  await snap("start");
  for (const back of [false, true]) {
    const order = back ? ids.slice().reverse() : ids;
    // The separated lanes near Kaixuan Gate require a different return.
    const legs = !back
      ? paths[code]
      : (paths[code + "-back"] ??
        paths[code]
          .slice()
          .reverse()
          .map((l) => l.slice().reverse()));
    assert.equal(legs.length, order.length - 1);
    for (const [j, via] of legs.entries()) {
      const from = order[j],
        to = order[j + 1];
      const a = await state(p);
      assert(dist(a, point(from)) < 0.45);
      let expected = 0,
        prev = point(from);
      for (const dest of [...via, point(to)]) {
        expected += Math.hypot(dest[0] - prev[0], dest[1] - prev[1]);
        prev = dest;
        const row = await advance(p, dest);
        record({ back, from, to, ...row });
        assert.equal(mode, row.mode);
      }
      await settle(p);
      const arrival = await state(p);
      assert(arrival.third && arrival.body.suit === "changfeng" && arrival.body.skin === "霜刃");
      // The camera may tuck into first person near a wall. Look around
      // without moving to check that the original suit becomes visible.
      for (let k = 0; k < 5; k++) {
        await turn(p, places[to - 1][9] + (k * Math.PI) / 2);
        await p.waitForTimeout(250);
        await settle(p);
        if ((await state(p)).body.camera !== "first") break;
      }
      const s = await state(p);
      assert.equal(s.body.actor, "changfeng");
      assert.equal(s.body.skin, "霜刃");
      assert(Math.abs(s.pace - a.pace - expected) < expected * 0.04 + 1);
      await snap((back ? "return-" : "out-") + from + "-" + to);
      log(
        from + " → " + to,
        (s.pace - a.pace).toFixed(2) + " m",
        "error",
        dist(s, point(to)).toFixed(3),
        "m",
      );
    }
  }
}

async function journey(browser, site, out, code) {
  const plan = plans.find((r) => r.编号 === code);
  const ids = plan.地点.map(Number);
  const mode = { 步行: "walk", 骑行: "bike", 驾车: "car" }[plan.交通方式];
  assert(mode);
  const ctx = await browser.newContext({
    viewport: mode === "car" ? { width: 1008, height: 636 } : { width: 1190, height: 720 },
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.on("request", (r) => {
    if (/\/(tour|walkways|paths)-/.test(r.url())) errors.push(r.url());
  });
  const log = (...v) => console.log(new Date().toISOString().slice(11, 19), code, ...v);
  const record = (item) => appendFileSync(out + "/" + code + ".jsonl", JSON.stringify(item) + "\n");
  const snap = (title) => capture(p, out, code + "-" + title);
  const started = Date.now();
  try {
    await visit(p, site, "/");
    const [key, , name] = places[ids[0] - 1];
    await action(p, "选择地点");
    await p.getByRole("searchbox").fill(name);
    await p.getByRole("dialog").getByRole("button", { name, exact: true }).click();
    await action(p, "传送至门口");
    await p.waitForFunction((k) => document.body.dataset.place === k, key);
    await settle(p);
    await p.waitForSelector('body[data-actor="changfeng"][data-skin="霜刃"]');
    log(plan.名称, mode, key);
    const test = { p, code, ids, mode, record, snap, log };
    if (mode === "car") await drive(test, paths[code], point);
    else await ride(test);
    const end = await state(p);
    await p.reload({ waitUntil: "commit" });
    await settle(p);
    const saved = await state(p);
    const gap = dist(saved, [end.x, end.y]);
    assert(gap < 0.02);
    assert.equal(saved.mode, mode);
    await p.waitForSelector(
      mode === "car"
        ? 'body[data-actor="coupe"]'
        : 'body[data-actor="changfeng"][data-skin="霜刃"]',
    );
    await snap("restored");
    assert.deepEqual(errors, []);
    assert(Date.now() - started < plan.超时秒 * 1000);
    log("PASS roundtrip", end.pace.toFixed(2), "m, restore Δ", gap, "m");
  } catch (e) {
    console.error(code, e, errors);
    await snap("failure").catch(() => {});
    process.exitCode = 1;
  } finally {
    await ctx.close();
  }
}

const { out, site, stop } = await preview();
let browser;
try {
  assert.equal(new URL(site).hostname, "127.0.0.1");
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || "chrome" });
  for (const code of selected) await journey(browser, site, out, code);
} finally {
  await browser?.close();
  await stop();
}
