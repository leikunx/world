// Triangulate the selected UI label in the player build. This does not require
// a developer build, a private game object, a login or CDN source maps.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";
import { Matrix4, Vector3 } from "three";
import { checkRevision, observe, pose, addressOf } from "./frames.mjs";

const [address, revision, output, ...selection] = process.argv.slice(2);
const site = addressOf(address, revision);
const service = resolve(import.meta.dirname, "../../../..");
const plan = JSON.parse(readFileSync(join(service, "data/survey/xmu-map/coverage.json")));
const keys = Object.keys({
  ...Object.fromEntries(Object.entries(plan.records).filter(([id]) => /^[bps]\d/.test(id))),
  ...plan.additional,
}).sort();
const chosen = selection.length ? selection : keys;
assert(chosen.length && chosen.every((k) => keys.includes(k)));
const out = resolve(output);
mkdirSync(out, { recursive: false });
const write = (name, obj) =>
  writeFileSync(join(out, name + ".json"), JSON.stringify(obj, null, 2) + "\n", { flag: "wx" });
const viewport = { width: 1280, height: 800 };
const seed = 377507;
function ray(shot) {
  const { projection, view, position } = pose(shot.matrix, viewport);
  const camera = new Matrix4().fromArray(view).invert();
  const toWorld = new Matrix4().fromArray(projection).invert().premultiply(camera);
  const eye = new Vector3(...position);
  const axis = new Vector3((2 * shot.x) / viewport.width - 1, 1 - (2 * shot.y) / viewport.height, 0)
    .applyMatrix4(toWorld)
    .sub(eye)
    .normalize();
  return { eye, axis };
}
function measure(pair) {
  const [{ eye: a, axis: u }, { eye: b, axis: v }] = pair.map(ray);
  const d = b.clone().sub(a),
    c = u.dot(v);
  assert(1 - c * c > 0.06, "two distinct bearings needed");
  const x = (u.dot(d) - c * v.dot(d)) / (1 - c * c),
    y = c * x - v.dot(d);
  assert(x > 0 && y > 0);
  const p = a.addScaledVector(u, x),
    q = b.addScaledVector(v, y);
  const error = p.distanceTo(q);
  return { position: p.lerp(q, 0.5).toArray(), error };
}
const issues = [];
await checkRevision(site, revision);
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--force-effective-connection-type=4G", "--disable-quic"],
});
const context = await browser.newContext({
  viewport,
  deviceScaleFactor: 1,
  serviceWorkers: "block",
  extraHTTPHeaders: { DNT: "1" },
});
const page = await context.newPage();
try {
  await page.addInitScript(observe, seed);
  page.on("pageerror", (err) => issues.push(err.message));
  page.on("response", (r) => {
    if (r.status() >= 400) issues.push([r.status(), r.url()]);
  });
  page.on("requestfailed", (r) => {
    if (r.failure()?.errorText !== "net::ERR_ABORTED")
      issues.push([r.failure()?.errorText, r.url()]);
  });
  await page.goto(new URL("/?quality=high&place=思明鸟瞰", site).href, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.locator("#bird:not([hidden])").waitFor({ timeout: 120000 });
  await page
    .locator('#world[data-buildings="ready"][data-materials="ready"]')
    .waitFor({ timeout: 120000 });
  await page.locator("#birdDirectory").click();
  const directory = await page
    .locator("#birdList button")
    .evaluateAll((rows) =>
      rows.map((row) => ({ key: row.dataset.key, name: row.firstChild.textContent })),
    );
  write("run", {
    site: site.origin,
    revision,
    seed,
    viewport,
    browser: browser.version(),
    directory,
    chosen,
    start: new Date().toISOString(),
  });
  assert.deepEqual(directory.map((d) => d.key).sort(), keys);
  const results = [];
  for (const [i, key] of chosen.entries()) {
    if (i % 60 === 0) await checkRevision(site, revision, page);
    const trace = await page.evaluate(async (key) => {
      const el = (id) => document.getElementById(id);
      const wait = () =>
        new Promise((r) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
          ),
        );
      if (el("birdResults").hidden) el("birdDirectory").click();
      const entry = el("birdList").querySelector('[data-key="' + key + '"]');
      entry.click();
      el("birdNorth").click();
      const read = async () => {
        await wait();
        const marker = el("birdLabels").querySelector("button.selected");
        if (marker?.dataset.key !== key) return null;
        const x = parseFloat(marker.style.left),
          y = parseFloat(marker.style.top);
        return { x, y, matrix: window.__framePose, angle: el("birdNorth").style.transform };
      };
      const pair = [await read()];
      for (let j = 0; j < 3; j++) el("birdRotate").click();
      pair.push(await read());
      return {
        name: el("birdName").textContent,
        kind: el("birdKind").textContent,
        source: el("birdSource").hidden ? null : el("birdSource").href,
        pair,
      };
    }, key);
    let measurement;
    if (trace.pair.every(Boolean)) measurement = measure(trace.pair);
    const screen = join(out, key + ".jpg");
    await page.screenshot({ path: screen, quality: 85, type: "jpeg" });
    const data = { key, ...trace, ...measurement };
    write(key, data);
    results.push({ key, name: trace.name, ...measurement });
    if (i % 20 === 0 || selection.length || !measurement || measurement.error > 0.25)
      console.log(
        i + 1,
        key,
        measurement?.position.map((v) => v.toFixed(1)),
        measurement?.error,
      );
    if (issues.length) throw Error(JSON.stringify(issues).slice(0, 420));
  }
  await checkRevision(site, revision, page);
  write("complete", { revision, results, issues, end: new Date().toISOString() });
} catch (e) {
  write("failure", { issues, error: e.message });
  throw e;
} finally {
  await browser.close();
}
