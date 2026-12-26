// Exercise the public walking controls, including the automatic arrival stop.
// Use only the fresh test context's own application-local position snapshots.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";
import { addressOf, checkRevision, observe, pose } from "./frames.mjs";

const [address, revision, output, ...keys] = process.argv.slice(2);
const site = addressOf(address, revision);
const service = resolve(import.meta.dirname, "../../../..");
const routes = JSON.parse(readFileSync(join(service, "test/dataset/路线.json")));
const arcade = JSON.parse(
  readFileSync(join(service, "test/dataset/415-低位题名柱廊和架空车道/07-测试用例/穿院导航.json")),
);
// Require two separated samples at eye level in the actual passage. Arrival
// alone could also succeed by cutting through a wall or circling the school.
function arcadeStation([x, y, z]) {
  const [[x0, z0], [x1, z1]] = arcade.通道中线;
  const dx = x1 - x0,
    dz = z1 - z0,
    length = Math.hypot(dx, dz);
  const side = Math.abs((x - x0) * dz - (z - z0) * dx) / length;
  const h = y - arcade.地面标高米;
  if (h <= 0 || h >= arcade.通道净高米) return;
  const [turnX, turnZ] = arcade.东支路折点;
  // Allow for the following camera and one sample interval at a sprint.
  if (Math.hypot(x - turnX, z - turnZ) <= 5) return "turn";
  if (side > arcade.通行净宽米 / 2) return;
  const fraction = ((x - x0) * dx + (z - z0) * dz) / (length * length);
  if (fraction >= 0.24 && fraction <= 0.46) return "studio";
  if (fraction >= 0.62 && fraction <= 0.84) return "lobby";
}
const selected = keys.length ? keys.map((id) => routes.find((r) => r.编号 === id)) : routes;
assert(selected.length && selected.every(Boolean) && new Set(selected).size === selected.length);
const out = resolve(output);
mkdirSync(out, { recursive: false });
const write = (name, obj) =>
  writeFileSync(join(out, name + ".json"), JSON.stringify(obj, null, 2) + "\n", { flag: "wx" });
const issues = [];
const seed = Number(process.env.WORLD_TEST_SEED ?? 377507);
const viewport = { width: 1280, height: 800 };
await checkRevision(site, revision);
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--disable-quic", "--force-effective-connection-type=4G"],
});
const context = await browser.newContext({
  viewport,
  deviceScaleFactor: 1,
  serviceWorkers: "block",
  extraHTTPHeaders: { DNT: "1" },
});
const page = await context.newPage();
const byId = (id) => page.locator("#" + id);
const shot = async (name) => {
  await page.screenshot({
    path: join(out, name + ".jpg"),
    quality: 88,
    type: "jpeg",
    timeout: 12000,
  });
  return name + ".jpg";
};
const sample = async () => {
  const { matrix, ...status } = await page.evaluate(() => {
    const el = (id) => document.getElementById(id);
    const { player } = JSON.parse(localStorage.getItem("world-xmu:save:v1") ?? "{}").state ?? {};
    const canvas = el("world");
    return {
      clock: performance.now(),
      matrix: window.__framePose,
      position: player ? [player.x, player.z] : null,
      hint: el("notice").hidden ? "" : el("notice").textContent,
      place: el("location").textContent,
      guide: el("destination").textContent,
      mode: el("target").dataset.route,
      follow: el("target").getAttribute("aria-pressed"),
      travel: canvas.dataset.travel,
      surface: canvas.dataset.surface,
      pose: canvas.dataset.pose,
    };
  });
  return { ...status, camera: pose(matrix, viewport).position };
};
async function pick(key, action) {
  assert.match(key, /^[a-zA-Z0-9-]+$/);
  await byId("pause").click();
  await byId("birdOpen").click();
  await byId("birdDirectory").click();
  await page.locator('#birdList button[data-key="' + key + '"]').click();
  const label = await byId("birdName").innerText();
  await byId(action).click();
  await byId("bird").waitFor({ state: "hidden" });
  await byId("hud").waitFor();
  return label;
}
async function leg(route, back, from, to) {
  const name = route.编号 + (back ? "-back" : "-out");
  const label = await pick(to.定位键, "birdPoint");
  await page.waitForFunction(
    (label) => {
      const state = document.getElementById("target").dataset.route;
      return (
        document.getElementById("destination").textContent.includes(label) &&
        ["ready", "direct"].includes(state)
      );
    },
    label,
    { timeout: 45000 },
  );
  const before = await sample();
  const trace = [before],
    frames = [await shot(name + "-start")];
  const stations =
    route.编号 === "R10" ? (back ? ["turn", "lobby", "studio"] : ["studio", "lobby", "turn"]) : [];
  const elapsed = () => performance.now() - start;
  const start = performance.now();
  let result = "超时",
    last = 0,
    next = 6500,
    best = Infinity;
  if (before.mode === "ready") {
    await page.keyboard.press("g");
    await page.locator('#target[aria-pressed="true"]').waitFor({ timeout: 5000 });
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    try {
      while (elapsed() < route.超时秒 * 1000) {
        await page.waitForTimeout(360);
        const t = await sample();
        trace.push(t);
        if (t.hint === "已抵达 · " + label && !t.mode) {
          result = "抵达";
          break;
        }
        if (t.travel !== "walk") {
          result = "离开步行模式";
          break;
        }
        if (!t.mode || t.mode === "direct") {
          result = "导航中断";
          break;
        }
        const match = t.guide.match(/步行\s+(\d+)\s*m/u);
        if (match && Number(match[1]) < best) {
          last = elapsed();
          best = Number(match[1]);
        }
        if (elapsed() - last > route.停滞秒 * 1000) {
          result = "距离未收敛";
          break;
        }
        if (stations.length && arcadeStation(t.camera) === stations[0]) {
          frames.push(await shot(name + "-" + stations.shift()));
        }
        if (elapsed() >= next) {
          frames.push(await shot(name + "-" + trace.length));
          next = elapsed() + 11500;
        }
      }
    } finally {
      await page.keyboard.up("w");
      await page.keyboard.up("Shift");
    }
  } else result = "无导航线路";
  frames.push(await shot(name + "-end"));
  // Opening the normal menu flushes the player's off-line test save.
  await byId("pause").click();
  await byId("birdOpen").waitFor();
  const after = await sample();
  await page.keyboard.press("Escape");
  await byId("hud").waitFor();
  const distance = (p, point) =>
    p ? Math.hypot(p[0] - point.入口米[0], p[1] - point.入口米[1]) : null;
  const beginError = distance(before.position, from),
    endError = distance(after.position, to);
  if (stations.length && result === "抵达") result = "穿院通道未通过 " + stations.join(", ");
  const pass =
    result === "抵达" &&
    beginError !== null &&
    beginError <= 3 &&
    endError !== null &&
    endError <= 3;
  const summary = {
    name,
    revision,
    from: from.编号,
    to: to.编号,
    label,
    pass,
    result,
    beginError,
    endError,
    seconds: elapsed() / 1000,
    frames,
  };
  write(name, { ...summary, trace, after });
  // The game may announce arrival at a different entrance. Keep its
  // message separate from the independent start/end tolerance verdict.
  console.log(name, label, pass ? "通过" : "未通过", result, beginError, endError, summary.seconds);
  return summary;
}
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
  await page.goto(new URL("/?quality=high", site).href, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await byId("hud").waitFor({ timeout: 120000 });
  write("run", {
    site: site.origin,
    revision,
    browser: browser.version(),
    seed,
    viewport,
    start: new Date().toISOString(),
    routes: selected.map((v) => v.编号),
  });
  const results = [];
  for (const route of selected) {
    await checkRevision(site, revision, page);
    const { 起点: a, 终点: b } = route.路段[0];
    console.log(route.编号, route.名称);
    await pick(a.定位键, "birdWalk");
    await page
      .locator('#world[data-buildings="ready"][data-materials="ready"]')
      .waitFor({ timeout: 100000 });
    const first = await leg(route, false, a, b);
    results.push(first);
    // If departure was impossible, the separate return leg can still diagnose why.
    if (!first.pass) await pick(b.定位键, "birdWalk");
    const second = await leg(route, true, b, a);
    results.push({ ...second, separateReturn: !first.pass });
    if (issues.length) throw Error(JSON.stringify(issues).slice(0, 420));
  }
  await checkRevision(site, revision, page);
  write("complete", { revision, seed, issues, results, end: new Date().toISOString() });
  if (!results.every((r) => r.pass)) process.exitCode = 1;
} catch (e) {
  await shot("failure").catch(() => {});
  write("failure", { issues, error: e.message, status: await sample().catch(() => null) });
  throw e;
} finally {
  await browser.close();
}
