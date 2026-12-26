// Exercise both decoders with the same first-person view and a real WebGL canvas.
import { startBackend } from "../../backend-service/index.ts";
import { createRequire } from "node:module";
import { resolve, join } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const [manifest, client, out] = process.argv.slice(2);
if (!out) throw Error("Pass Playwright manifest, client and fresh output folder");
const { chromium } = createRequire(resolve(manifest))("playwright");
mkdirSync(out);
const server = await startBackend(resolve(client), 0);
const browser = await chromium.launch({channel: process.env.CHANNEL || "msedge", headless: true});
const results = [];
try {
  for (const variant of ["bitmap", "image", "missing"]) {
    const page = await browser.newPage({viewport: {width: 1280, height: 720}, deviceScaleFactor: 1});
    const errors = [];
    const requests = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("request", r => { if (r.url().includes("/assets/sky-")) requests.push(r.url()) });
    await page.addInitScript(fallback => {
      const original = window.createImageBitmap;
      window.bitmapCalls = 0;
      window.decoded = false;
      const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
      Object.defineProperty(HTMLImageElement.prototype, "src", {
        ...src,
        set(url) {
          if (url.startsWith("blob:")) this.addEventListener("load", () => { window.decoded = true }, {once: true});
          src.set.call(this, url);
        },
      });
      window.skyUpload = null;
      const gl = WebGL2RenderingContext.prototype;
      for (const method of ["texImage2D", "texSubImage2D"]) {
        const upload = gl[method];
        gl[method] = function(...args) {
          const value = upload.apply(this, args);
          const image = args.at(-1);
          if (image instanceof ImageBitmap) window.skyUpload = "bitmap";
          if (image instanceof HTMLImageElement && image.src.startsWith("blob:")) window.skyUpload = "image";
          return value;
        };
      }
      window.createImageBitmap = async (...args) => {
        if (args[0] instanceof Blob && args[1]?.imageOrientation === "flipY") {
          if (fallback) throw new Error("No bitmap support");
          const result = await original(...args);
          window.bitmapCalls++;
          window.decoded = true;
          return result;
        }
        return original(...args);
      };
    }, variant === "image");
    let release;
    const wait = new Promise(resolve => { release = resolve });
    await page.route("**/assets/sky-*.webp", async route => {
      await wait;
      if (variant === "missing") await route.fulfill({status: 404});
      else await route.continue();
    });
    const state = () => page.evaluate(() => {
      const c = document.querySelector("#scene");
      return {
        pose: JSON.parse(c.dataset.pose), lost: c.getContext("webgl2").isContextLost(),
        hour: document.querySelector("#hour").textContent, bitmap: window.bitmapCalls,
          upload: window.skyUpload, message: document.querySelector("#notice").textContent,
      };
    });
    const capture = name => page.screenshot({
      path: join(out, variant+"-"+name+".png"),
      style: "body > :not(#scene) { visibility: hidden !important }",
    });
    const hour = async () => {
      await page.click("#hour");
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    };
    await page.goto(new URL("/?view=first&place=005&prefetch=off&hour=2", server.url).href);
    await page.waitForSelector("canvas[data-ready]");
    await page.waitForLoadState("networkidle");
    const night = await state();
    assert.equal(night.hour, "夜晚");
    assert.equal(requests.length, 0);
    await hour();
    const pending = await state();
    assert.equal(pending.hour, "日间");
    assert.equal(requests.length, 1);
    const plain = await capture("pending");
    await hour();
    const dusk = await capture("dusk");
    const finished = page.waitForEvent("requestfinished", req => req.url() === requests[0]);
    release();
    await finished;
    if (variant === "missing") await page.getByText(/天空纹理加载失败/).waitFor();
    else await page.waitForFunction(() => window.decoded, null, {timeout: 5000});
    const loaded = await state();
    assert.equal(loaded.hour, "黄昏");
    assert.equal(loaded.bitmap, variant === "bitmap" ? 1 : 0);
    assert.ok(dusk.equals(await capture("after")), "A late daytime texture changed dusk");
    await hour();
    await hour();
    if (variant !== "missing") await page.waitForFunction(() => window.skyUpload, null, {timeout: 5000});
    const day = await state();
    assert.equal(day.hour, "日间");
    assert.equal(day.upload, variant === "missing" ? null : variant);
    const photo = await capture("day");
    assert.equal(plain.equals(photo), variant === "missing", "Unexpected sky after loading");
    for (const s of [night, pending, loaded, day]) {
      assert.equal(s.lost, false);
      assert.deepEqual(s.pose, night.pose);
    }
    assert.equal(requests.length, 1);
    await page.keyboard.down("w");
    try {
      await page.waitForFunction(([x,y]) => {
        const pose = JSON.parse(document.querySelector("#scene").dataset.pose);
        return Math.hypot(x-pose[0], y-pose[1]) > .15;
      }, day.pose, {timeout: 5000});
    } finally { await page.keyboard.up("w") }
    assert.deepEqual(errors, []);
    results.push({variant, night, pending, loaded, day, moved: await state(), requests: requests.length});
    writeFileSync(join(out, "summary.json"), JSON.stringify(results, null, 2)+"\n");
    console.log(variant, loaded.bitmap, requests.length, "OK");
    await page.close();
  }
} finally {
  await browser.close();
  server.stop(true);
}
