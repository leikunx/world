import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve, relative, join } from "node:path";
import { fileURLToPath } from "node:url";
import { serveWalkSnapshot } from "./server.mjs";
const root = fileURLToPath(new URL("../../../../", import.meta.url));
const [out, folder] = process.argv.slice(2);
assert(out && folder && relative(root, resolve(out)).startsWith(".."));
await mkdir(out);
const dist = resolve(folder);
const hash = (value) => createHash("sha256").update(value).digest("hex");
const html = hash(await readFile(join(dist, "index.html")));
const { server, origin } = await serveWalkSnapshot(dist);
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-gpu", "--ignore-gpu-blocklist"],
  });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    serviceWorkers: "block",
  });
  const results = [],
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text().slice(0, 500));
  });
  page.on("requestfailed", (r) => errors.push([r.url(), r.failure()]));
  page.on("response", (r) => {
    if (r.status() >= 400 || new URL(r.url()).origin !== origin) errors.push(r.url());
  });
  await page.goto(origin + "/?prefetch=0", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("body[data-ready=yes]", { timeout: 45000 });
  await page.keyboard.press("m");
  await page.waitForSelector("body[data-panel=map][data-map-ready=yes]", { timeout: 45000 });
  for (const [q, expected] of [
    ["B1", "activity"],
    ["b1", "activity"],
    ["学生活动中心", "activity"],
    ["国际学术交流中心", "B"],
    ["A3", "A3"],
    ["D6", "D6"],
    ["LY3", "LY3"],
  ]) {
    await page.getByRole("searchbox").fill(q);
    const matches = await page
      .locator("#results [data-place]")
      .evaluateAll((all) => all.map((b) => [b.dataset.place, b.title]));
    const png = await page.screenshot({
      path: join(out, "search-" + (results.length + 1) + ".png"),
    });
    const matched =
      matches[0]?.[0] === expected &&
      (expected !== "activity" || matches.every((r) => r[0] !== "B"));
    results.push({ q, expected, matches, matched, sha256: hash(png) });
    console.log(q, expected, matches[0], matched);
  }
  await writeFile(
    join(out, "search.json"),
    JSON.stringify({ html, browser: browser.version(), results, errors }, null, 2) + "\n",
  );
  if (!results.every((r) => r.matched) || errors.length) process.exitCode = 1;
} finally {
  await browser?.close();
  await server.close();
}
