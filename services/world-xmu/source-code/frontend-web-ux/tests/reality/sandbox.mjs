// Compare the Blender reference with the *published sandbox*, independently
// of the perspective game tour. One live visit supplies the anonymous static
// files for a local replay at other supported /sky-view?view= camera positions.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { createServer } from "node:http";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";
import { addressOf, checkRevision } from "./frames.mjs";

const [address, revision, output, planFile, ...ids] = process.argv.slice(2);
const site = addressOf(address, revision);
const out = resolve(output);
const read = (p) => JSON.parse(readFileSync(p));
const plan = read(planFile).filter((v) => !ids.length || ids.includes(v.code));
assert(plan.length && (!ids.length || plan.length === ids.length));
assert(new Set(plan.map((v) => v.code)).size === plan.length);
for (const item of plan) assert(/^\d{3,}-[1-9]\d*$/.test(item.code));
const hash = (data) => createHash("sha256").update(data).digest("hex");
const digest = hash(JSON.stringify(plan));
const write = (name, value) =>
  writeFileSync(join(out, name + ".json"), JSON.stringify(value, null, 2) + "\n", { flag: "wx" });
const viewport = { width: 1440, height: 1080 };
const header = 0;
const cache = join(out, "assets");
const addressFor = (base, view) => {
  const [x, y, z] = view.target;
  const [a, b, c] = view.axis;
  const angle = a === 0 && b === 0 ? 0 : Math.atan2(a, -b);
  const pitch = Math.atan2(Math.hypot(a, b), c);
  const pose = [x, z, -y, angle, pitch, (view.width * viewport.height) / viewport.width].map((v) =>
    Number(v.toFixed(6)),
  );
  const u = new URL("/sky-view", base);
  u.searchParams.set("mode", "sandbox");
  u.searchParams.set("quality", "high");
  u.searchParams.set("hide", "labels");
  u.searchParams.set("view", pose.join(","));
  return { url: u.href, pose };
};
const resume = existsSync(join(out, "run.json"));
if (resume) {
  const prior = read(join(out, "run.json"));
  assert(
    prior.digest === digest &&
      prior.revision === revision &&
      prior.site === site.origin &&
      !existsSync(join(out, "complete.json")),
  );
} else {
  mkdirSync(out, { recursive: false });
  mkdirSync(cache);
  await checkRevision(site, revision);
}
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--disable-quic", "--force-effective-connection-type=4G"],
});
const server = createServer();
const issues = [];
async function setup() {
  const context = await browser.newContext({
    viewport: { ...viewport, height: viewport.height + header },
    deviceScaleFactor: 1,
    serviceWorkers: "block",
    extraHTTPHeaders: { DNT: "1" },
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "doNotTrack", { value: "1" });
    let seed = 377507;
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  });
  page.on("pageerror", (err) => issues.push(err.message));
  page.on("response", (r) => {
    if (r.status() >= 400) issues.push([r.status(), r.url()]);
  });
  page.on("requestfailed", (r) => {
    if (r.failure()?.errorText !== "net::ERR_ABORTED")
      issues.push([r.failure()?.errorText, r.url()]);
  });
  return page;
}
async function render(page, base, view, name) {
  const { url, pose } = addressFor(base, view);
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page
    .locator('#viewer[data-model="sandbox"][data-stage="ready"]')
    .waitFor({ timeout: 120000 });
  await page.addStyleTag({
    content:
      "body * { visibility:hidden!important } main { position:absolute!important; inset:0!important } #viewer { visibility:visible!important }",
  });
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))),
  );
  const observed = await page
    .locator("#viewer")
    .evaluate((c) => ({
      state: { ...c.dataset },
      size: [c.clientWidth, c.clientHeight],
      buffer: [c.width, c.height],
      left: c.getBoundingClientRect().x,
      top: c.getBoundingClientRect().y,
    }));
  assert.equal(observed.state.quality, "high");
  const actual = observed.state.view.split(",").map(Number);
  assert.equal(actual.length, 6);
  assert(
    pose.every((v, i) => {
      const delta = v - actual[i];
      return Math.abs(i === 3 ? Math.atan2(Math.sin(delta), Math.cos(delta)) : delta) < 0.0001;
    }),
    "View " + view.code + " " + actual + " expected " + pose,
  );
  assert.deepEqual(observed.size, [viewport.width, viewport.height]);
  assert.deepEqual(observed.buffer, observed.size);
  assert(
    !observed.left && observed.top >= 0 && Math.round(observed.top) <= header,
    JSON.stringify(observed),
  );
  const bytes = await page.screenshot({
    type: "png",
    clip: { x: 0, y: Math.round(observed.top), ...viewport },
  });
  if (issues.length) throw Error(JSON.stringify(issues).slice(0, 400));
  writeFileSync(join(out, name + ".png"), bytes);
  return { code: view.code, pose, observed, sha256: hash(bytes), revision };
}
const files = new Map();
try {
  if (!resume) {
    const page = await setup(),
      tasks = [];
    page.on("response", (response) => {
      const u = new URL(response.url());
      if (
        u.origin !== site.origin ||
        !response.ok() ||
        response.request().method() !== "GET" ||
        !/^\/(sky-view|assets\/|favicon|apple-touch-icon)/.test(u.pathname)
      )
        return;
      tasks.push(
        (async () => {
          const bytes = await response.body();
          const sha256 = hash(bytes);
          const path = u.pathname;
          const asset = path.match(/-([0-9a-f]{16})\.bin$/);
          if (asset) assert.equal(sha256.slice(0, 16), asset[1]);
          if (files.has(path)) assert.equal(files.get(path).sha256, sha256);
          writeFileSync(join(cache, sha256), bytes);
          files.set(path, { path, sha256, mime: response.headers()["content-type"] });
        })().catch((error) => issues.push(error.message)),
      );
    });
    const live = await render(page, site, plan[0], "live");
    await checkRevision(site, revision, page);
    await Promise.all(tasks);
    assert(!issues.length, JSON.stringify(issues).slice(0, 540));
    assert(
      files.has("/sky-view") && Array.from(files.keys()).some((f) => f.includes("campus-site-")),
    );
    write("run", {
      site: site.origin,
      start: new Date().toISOString(),
      viewport,
      browser: browser.version(),
      revision,
      live,
      files: [...files.values()],
      digest,
    });
    console.log("Live", live.code, files.size, live.observed.state);
    await page.context().close();
  }
  const prior = read(join(out, "run.json"));
  assert.equal(prior.browser, browser.version());
  for (const row of prior.files) {
    assert.match(row.sha256, /^[a-f0-9]{64}$/);
    const bytes = readFileSync(join(cache, row.sha256));
    assert.equal(hash(bytes), row.sha256);
    files.set(row.path, { ...row, bytes });
  }
  server.on("request", (req, res) => {
    const name = new URL(req.url, "http://127.0.0.1").pathname;
    const file = files.get(name);
    if (!file) {
      if (name.startsWith("/favicon")) return res.writeHead(204).end();
      issues.push("Unrecorded " + name);
      return res.writeHead(404).end();
    }
    res.writeHead(200, {
      "Content-Type": file.mime,
      "Content-Length": file.bytes.length,
      "Cache-Control": name === "/sky-view" ? "no-store" : "public, max-age=3600, immutable",
    });
    res.end(file.bytes);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const local = "http://127.0.0.1:" + server.address().port;
  let page;
  for (const [i, v] of plan.entries()) {
    const f = join(out, v.code + ".json");
    if (existsSync(f)) {
      const past = read(f);
      assert.equal(past.revision, revision);
      assert.equal(hash(readFileSync(join(out, v.code + ".png"))), past.sha256);
      continue;
    }
    if (!page || i % 45 === 0) {
      await page?.context().close();
      page = await setup();
    }
    const data = await render(page, local, v, v.code);
    if (i === 0)
      assert.equal(data.sha256, prior.live.sha256, "Offline reference differs from live pixels");
    write(v.code, data);
    if (i < 4 || i % 20 === 0) console.log(new Date().toISOString(), i + 1, v.code);
  }
  write("complete", {
    revision,
    digest,
    count: plan.length,
    issues,
    end: new Date().toISOString(),
  });
} finally {
  server.close();
  await browser.close();
}
