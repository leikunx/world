// Use a fresh, anonymous browser and read the projection actually sent to WebGL.
// The game adjusts its authored lenses to terrain, portrait frames and guided tours.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";
import { checkRevision, observe, pose, addressOf } from "./frames.mjs";

const service = resolve(import.meta.dirname, "../../../..");
const [address, revision, output, ...keys] = process.argv.slice(2);
const site = addressOf(address, revision);
const read = (file) => JSON.parse(readFileSync(join(service, file)));
const catalog = read("real-world/sources.json");
const selected = keys.length ? catalog.filter((row) => keys.includes(row.key)) : catalog;
assert(selected.length && (!keys.length || selected.length === keys.length));
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const out = resolve(output);
const write = (file, data) =>
  writeFileSync(join(out, file), JSON.stringify(data, null, 2) + "\n", { flag: "wx" });
mkdirSync(out, { recursive: false });

await checkRevision(site, revision);
const seed = 377507;
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--force-effective-connection-type=4G", "--disable-quic"],
});
const errors = [],
  failed = [],
  resources = new Set();
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 1,
  serviceWorkers: "block",
  extraHTTPHeaders: { DNT: "1" },
});
try {
  const page = await context.newPage();
  await page.addInitScript(observe, seed);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error" || /GL_INVALID|Shader Error/.test(e.text()))
      errors.push(e.text().slice(0, 280));
  });
  page.on("response", (r) => {
    if (new URL(r.url()).origin === site.origin) {
      if (r.status() >= 400) failed.push([r.status(), r.url()]);
      if (r.ok()) resources.add(new URL(r.url()).pathname);
    }
  });
  page.on("requestfailed", (r) => {
    if (r.failure()?.errorText !== "net::ERR_ABORTED")
      failed.push([r.failure()?.errorText, r.url()]);
  });
  const start = new Date().toISOString();
  await page.goto(new URL("/?quality=high&still=4k", site).href, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForFunction(
    () => {
      return performance.getEntriesByName("xmu-playable").length > 0;
    },
    null,
    { timeout: 150000 },
  );
  console.log("interactive", await page.locator("#world").evaluate((c) => ({ ...c.dataset })));
  await page.locator("#pause").click();
  await page.locator("#photos").click();
  await page.locator("#viewfinder:not([hidden])").waitFor({ timeout: 90000 });
  console.log("viewfinder", await page.locator("#world").evaluate((c) => ({ ...c.dataset })));
  await page.addStyleTag({
    content: "#viewfinder,#hud,#status,#notice {visibility:hidden!important}",
  });
  const profile = await page.evaluate(() => {
    const gl = document.querySelector("#world").getContext("webgl2");
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    return {
      connection: navigator.connection?.effectiveType,
      gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      userAgent: navigator.userAgent,
      dpr: devicePixelRatio,
    };
  });
  write("run.json", {
    revision,
    site: site.origin,
    mode: "high&still=4k",
    start,
    seed,
    browser: browser.version(),
    profile,
    keys: selected.map((r) => r.key),
  });
  for (const [idx, row] of selected.entries()) {
    if (idx % 25 === 0) await checkRevision(site, revision, page);
    const angle = Number(row.file.split("/").at(-1).split(".")[0]);
    const ratio = row.width / row.height;
    const width = Math.round(Math.min(1600, 1600 * ratio)),
      height = Math.round(width / ratio);
    const viewport = { width, height };
    await page.setViewportSize(viewport);
    await page.evaluate(
      ({ scene, angle }) => {
        const picker = document.getElementById("placeStudy");
        const option = [...picker.options].find(
          (o) => o.value === scene || (scene === "海韵北区教工住宅" && o.label === "海韵北区住宅"),
        );
        if (!option) throw Error("Missing " + scene);
        picker.value = option.value;
        picker.dispatchEvent(new Event("change"));
        for (let i = 1; i < angle; i++) document.getElementById("nextView").click();
      },
      { scene: row.scene, angle },
    );
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))),
    );
    await page.waitForFunction(
      ({ scene, angle }) => {
        const c = document.getElementById("world").dataset;
        return (
          parseInt(document.getElementById("caption").textContent, 10) === angle &&
          (!/训练基地|情人谷/.test(scene) || c.watersports === "ready") &&
          (!/陈嘉庚铜像|鲁迅广场/.test(scene) || c.monuments === "ready") &&
          c.materials === "ready" &&
          c.buildings === "ready" &&
          !Object.values(c).some((v) => ["loading", "error", "fallback"].includes(v))
        );
      },
      { scene: row.scene, angle },
      { timeout: 45000 },
    );
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))),
          ),
        ),
    );
    if (idx === 0) await page.waitForTimeout(720); // 580 ms material fade
    const data = await page.evaluate(() => {
      const canvas = document.querySelector("#world");
      return {
        observed: window.__framePose,
        caption: document.querySelector("#caption").textContent,
        light: document.querySelector("#lightStudy").selectedIndex,
        scene: document.querySelector("#placeStudy").value,
        state: { ...canvas.dataset },
        buffer: [canvas.width, canvas.height],
      };
    });
    const { observed, ...details } = data;
    if (!observed)
      throw Error("Missing camera matrix for " + row.key + " " + JSON.stringify(details));
    assert.deepEqual(details.buffer, [width, height], row.key + " native resolution");
    assert.equal(details.state.quality, "high");
    const camera = pose(observed, viewport);
    const image = await page.screenshot({ type: "jpeg", quality: 95, timeout: 20000 });
    const name = row.key + ".jpg";
    writeFileSync(join(out, name), image, { flag: "wx" });
    const result = {
      key: row.key,
      place: row.scene,
      angle,
      viewport,
      ...details,
      camera,
      name,
      sha256: digest(image),
      reference: row.sha256,
    };
    write(row.key + ".json", result);
    if (idx % 10 === 0 || selected.length < 10)
      console.log(
        idx + 1,
        row.key,
        details.caption,
        camera.position.map((x) => x.toFixed(1)),
        Math.round(camera.fov),
        details.light,
      );
    if (errors.length || failed.length)
      throw Error("Browser errors: " + JSON.stringify({ errors, failed }).slice(0, 580));
  }
  await checkRevision(site, revision, page);
  write("complete.json", {
    revision,
    end: new Date().toISOString(),
    resources: [...resources].sort(),
    count: selected.length,
    errors,
    failed,
  });
  console.log("Complete", selected.length);
} catch (e) {
  const page = context.pages()[0];
  const status = await page
    ?.evaluate(() => ({
      caption: document.querySelector("#caption")?.textContent,
      canvas: { ...document.querySelector("#world")?.dataset },
    }))
    .catch(() => null);
  write("failure.json", { errors, failed, status, message: e.message });
  console.error(JSON.stringify({ errors, failed, status }).slice(0, 950));
  throw e;
} finally {
  await browser.close();
}
