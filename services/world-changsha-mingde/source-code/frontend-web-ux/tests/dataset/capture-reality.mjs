// bun [--preload EDITION] source-code/frontend-web-ux/tests/dataset/capture-reality.mjs CLIENT PRIVATE_OUTPUT [ID,...]
// Serve the exact production build on a fresh loopback port. No test routes are shipped.
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync, writeFileSync, readFileSync, existsSync, appendFileSync } from "node:fs";
import assert from "node:assert/strict";
import { clientDigest, digest } from "./client-digest.mjs";
import { loadSurvey } from "./reality-contract.mjs";
import { checkCamera, observeMatrices, savedView } from "./reality-camera.mjs";

export function captureSetup(origin, editionQuery, saveKey, camera) {
  return {
    url: origin + "?view=first&time=day&prefetch=0" + editionQuery,
    storageState: {
      cookies: [],
      origins: [
        {
          origin: new URL(origin).origin,
          localStorage: [{ name: saveKey, value: JSON.stringify(savedView(camera)) }],
        },
      ],
    },
  };
}

async function server() {
  const { createApp } = await import("../../../backend-service/index.ts");
  const { reviewDirectory } = await import("../../../sculta/tests/compare-dataset.mjs");
  const { editionQuery } = await import("../../src/edition.ts");
  const { saveKey } = await import("../../src/navigation.ts");
  const [source, dest, ids = ""] = process.argv.slice(2);
  const root = resolve(source),
    dir = reviewDirectory(dest);
  assert(!existsSync(dir), "Retain prior evidence, choose new output");
  const client = clientDigest(root);
  const service = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: await createApp(root) });
  console.log("READY", service.url.href, client);
  try {
    const helper = Bun.spawn(
      [
        "node",
        fileURLToPath(import.meta.url),
        "--measure",
        service.url.href,
        dir,
        client,
        ids,
        editionQuery,
        saveKey,
      ],
      { stdout: "inherit", stderr: "inherit" },
    );
    const code = await helper.exited;
    assert.equal(clientDigest(root), client, "Client changed during capture");
    process.exitCode = code;
  } finally {
    service.stop(true);
  }
}

async function measure() {
  const { chromium } = await import("@playwright/test");
  const [, , , origin, dir, client, arg, editionQuery, saveKey] = process.argv;
  assert(/^http:\/\/127\.0\.0\.1:\d+\/$/.test(origin));
  assert(
    typeof editionQuery === "string" && saveKey,
    "Camera capture requires its selected edition and save key",
  );
  const { cameras, conditions, lock } = loadSurvey();
  const selected = arg ? new Set(arg.split(",")) : null;
  const queue = cameras.filter((c) => !selected || selected.has(c.编号));
  assert(queue.length && (!selected || queue.length === selected.size));
  const [width, height] = conditions.视口像素;
  mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 90000 });
  const save = (file, record) =>
    writeFileSync(join(dir, file), JSON.stringify(record, null, 2) + "\n", { flag: "wx" });
  const meta = {
    utc: new Date().toISOString(),
    client,
    survey: lock.根摘要,
    viewport: [width, height],
    dpr: conditions.设备像素比,
    browser: browser.version(),
    count: queue.length,
    editionQuery: editionQuery || undefined,
  };
  let passed = 0;
  try {
    save("run.json", meta);
    for (const [i, c] of queue.entries()) {
      const id = c.编号;
      const { url, storageState } = captureSetup(origin, editionQuery, saveKey, c);
      const context = await browser.newContext({
        viewport: { width, height },
        deviceScaleFactor: meta.dpr,
        locale: "zh-CN",
        reducedMotion: "no-preference",
        storageState,
      });
      const errors = [],
        requests = [],
        pending = new Set();
      let quiet = Date.now(),
        captured;
      const complete = (r) => {
        if (pending.delete(r)) quiet = Date.now();
      };
      try {
        const page = await context.newPage();
        await page.addInitScript(observeMatrices);
        page.on("pageerror", (e) => errors.push(String(e).slice(0, 180)));
        page.on("console", (e) => {
          if (e.type() === "error") errors.push(e.text().slice(0, 180));
        });
        page.on("request", (r) => {
          if (r.url().startsWith(origin)) {
            pending.add(r);
            quiet = Date.now();
          }
        });
        page.on("requestfinished", complete);
        page.on("requestfailed", (r) => {
          complete(r);
          if (r.url().startsWith(origin))
            errors.push(new URL(r.url()).pathname + " " + r.failure()?.errorText);
        });
        page.on("response", (r) => {
          if (r.url().startsWith(origin)) {
            const name = new URL(r.url()).pathname;
            requests.push([name, r.status()]);
            if (!r.ok()) errors.push(name + " " + r.status());
          }
        });
        const start = Date.now();
        await page.goto(url, {
          waitUntil: "domcontentloaded",
          timeout: 30000,
        });
        await page.waitForFunction(
          () =>
            !!document.querySelector("#world[data-position][data-zones]") &&
            !document.getElementById("boot") &&
            performance.getEntriesByName("mingde-interactive").length > 0,
          null,
          { timeout: 24000 },
        );
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        while ((Date.now() - quiet < 320 || pending.size) && Date.now() - start < 26000)
          await page.waitForTimeout(60);
        if (pending.size) errors.push("目标资源加载超时");
        await page.evaluate(
          () =>
            new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
        );
        const sample = await page.evaluate(() => {
          const canvas = document.querySelector("#world"),
            gl = canvas.getContext("webgl2");
          return {
            data: { ...canvas.dataset },
            width: canvas.width,
            height: canvas.height,
            visible: document.visibilityState,
            contextLost: gl?.isContextLost(),
            dpr: devicePixelRatio,
            interactive: performance.getEntriesByName("mingde-interactive")[0]?.startTime,
            ms: performance.now(),
            ...globalThis.mingdeReview,
          };
        });
        if (sample.visible !== "visible" || sample.contextLost || sample.dpr !== meta.dpr)
          errors.push("画布已隐藏、上下文丢失或设备比例不符");
        const camera = checkCamera(c, sample, conditions);
        // Hide only siblings of the game canvas for the comparison frame.
        const screenshot = await page.screenshot({
          type: "png",
          style: "body > :not(#world) { visibility: hidden !important; }",
          timeout: 15000,
        });
        writeFileSync(join(dir, id + ".png"), screenshot, { flag: "wx" });
        if (id.endsWith("-01"))
          await page.screenshot({ path: join(dir, id + "-hud.jpg"), type: "jpeg", quality: 90 });
        captured = {
          id,
          client,
          survey: lock.根摘要,
          sha256: digest(screenshot),
          sample,
          camera,
          requests,
          errors,
          ok: !errors.length && !camera.failures.length,
        };
      } catch (e) {
        captured = {
          id,
          client,
          survey: lock.根摘要,
          requests,
          errors: [...errors, String(e).slice(0, 400)],
          ok: false,
        };
      } finally {
        await context.close();
      }
      save(id + ".json", captured);
      appendFileSync(
        join(dir, "frames.jsonl"),
        JSON.stringify({ id, ok: captured.ok, sha256: captured.sha256 }) + "\n",
      );
      if (captured.ok) passed++;
      if (!captured.ok || i % 5 === 0)
        console.log(
          new Date().toISOString(),
          i + 1,
          id,
          captured.ok,
          captured.sample?.data.position,
          captured.camera?.failures,
          captured.errors.slice(0, 3),
        );
      if (i === 2 && !passed) break;
    }
  } finally {
    await browser.close();
  }
  const counts = readFileSync(join(dir, "frames.jsonl"), "utf8").trim().split("\n").length;
  save("summary.json", { ...meta, finished: new Date().toISOString(), passed, counts });
  console.log("COMPLETE", passed, "/", queue.length);
  process.exitCode = Number(passed !== queue.length);
}
if (typeof Bun !== "undefined" && import.meta.main) await server();
else if (process.argv[2] === "--measure") await measure();
