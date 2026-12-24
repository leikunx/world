import assert from "node:assert/strict";
import { writeFileSync, mkdirSync } from "node:fs";
import { join, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import contract from "./contract.json" with { type: "json" };
import { serveSnapshot } from "./server.mjs";
import { fileHash } from "./verify-journeys.mjs";
import { floorChecks } from "./floor-cases.mjs";
const root = fileURLToPath(new URL("../../../../", import.meta.url));
const [out, folder, mode] = process.argv.slice(2);
assert(out && folder && relative(root, resolve(out)).startsWith(".."));
mkdirSync(out);
const dist = resolve(folder);
const { server, origin } = await serveSnapshot(dist);
let browser;
const errors = [];
const records = [];
const hits = [];
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-gpu", "--ignore-gpu-blocklist"],
  });
  for (const mobile of [false, true]) {
    const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 };
    const page = await browser.newPage({
      serviceWorkers: "block",
      deviceScaleFactor: 1,
      viewport,
      isMobile: mobile,
      hasTouch: mobile,
    });
    const arrivals = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("requestfailed", (r) => errors.push(r.url()));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("response", (r) => {
      if (r.status() >= 400 || new URL(r.url()).origin !== origin) errors.push(r.url());
      if (/\/finder-/.test(r.url())) arrivals.push(r.url());
    });
    const tap = async (locator) => (mobile ? locator.tap() : locator.click());
    const body = page.locator("body");
    const frame = page.locator("#campus-floors");
    const detail = frame.locator(".floor-detail");
    const query = frame.getByRole("searchbox");
    const atlas = page.locator("#query");
    const button = page.locator("#floor-guide");
    const open = async () => {
      if (mobile) await tap(atlas);
      await tap(button);
      await frame.waitFor();
    };
    const shot = async (key) => {
      const path = join(out, key + ".png");
      await page.screenshot({ path, animations: "disabled" });
      return fileHash(path);
    };
    await page.goto(origin + "/sky-view?prefetch=0" + (mobile ? "&mode=sandbox" : ""), {
      waitUntil: "domcontentloaded",
    });
    await page.waitForSelector("body[data-map-ready=yes][data-ready=yes]", { timeout: 60000 });
    assert(!arrivals.length, "Floor guide loaded before user intent");
    if (mode === "baseline") {
      assert.equal(await button.count(), 0);
      for (const [id, q] of floorChecks) {
        await atlas.fill(q);
        const text = await page.locator("#results").innerText();
        const sha256 = await shot("prior-" + id);
        records.push({ id, q, text, sha256 });
      }
      await page.close();
      break;
    }
    await open();
    assert.equal(arrivals.length, 1);
    const prefix = mobile ? "phone" : "guide";
    const chosen = mobile
      ? floorChecks.filter(([k]) => ["209", "219", "223", "231", "241"].includes(k))
      : floorChecks;
    for (const [id, q, name, building, level, ...expected] of chosen) {
      const key = prefix + "-" + id;
      await query.fill(q);
      const item = frame.locator('button[data-key="' + [name, building, level].join("|") + '"]');
      if ((await item.count()) !== 1) {
        errors.push(key + " missing result for " + q);
        await shot(key + "-error");
        continue;
      }
      await tap(item);
      await detail.waitFor();
      const text = await detail.innerText();
      const label = building + " · " + (level === "G" ? "G 地面层" : level + " 层");
      const tokens = [name, label, ...expected.filter((t) => t[0] !== "@")];
      const mark = expected.find((t) => t[0] === "@")?.slice(1);
      const marks = await detail.locator("g.chosen text").allTextContents();
      const visible = await detail.evaluate((el) => {
        const b = el.getBoundingClientRect();
        const clip = el.querySelector("p").getBoundingClientRect();
        const diagram = el.querySelector("figure svg")?.getBoundingClientRect();
        return (
          b.width >= 240 &&
          b.left >= 0 &&
          b.right <= innerWidth + 1 &&
          el.scrollWidth <= el.clientWidth + 1 &&
          clip.bottom <= b.bottom &&
          (!diagram || (diagram.height > 140 && diagram.bottom <= b.bottom + 1))
        );
      });
      if (
        !visible ||
        tokens.some((t) => !text.includes(t)) ||
        (mark && !marks.every((t) => t.startsWith(mark))) ||
        marks.length !== (id === "241" ? 4 : id === "238" ? 2 : mark ? 1 : 0)
      )
        errors.push([key, visible, tokens, marks, text]);
      const sha256 = await shot(key);
      records.push({ key, id, viewport, query: q, text, marks, sha256 });
      if (mobile) await tap(frame.locator(".floor-back"));
    }
    await query.fill("A3-404-fictitious");
    assert(await detail.isHidden());
    await page.keyboard.press("Escape");
    if (await frame.isVisible()) await page.keyboard.press("Escape");
    await frame.waitFor({ state: "detached" });
    assert.equal(await body.getAttribute("data-panel"), "map");
    for (const [q, place] of [
      ["G11", "学生活动中心"],
      ["MBA", "李深静楼"],
      ["新书", "百姓大楼"],
    ]) {
      await open();
      await query.fill(q);
      await tap(frame.locator(".floors-results button").first());
      await tap(detail.getByText("查看楼宇", { exact: true }));
      await page.locator("#inspection").waitFor();
      const title = await page.locator("#site-title").innerText();
      assert(title.includes(place), q + title);
      hits.push({ q, title, viewport, sha256: await shot(prefix + "-map-" + hits.length) });
    }
    await open();
    await query.fill("B1-G11");
    await tap(frame.locator(".floors-results button").first());
    await tap(detail.getByText("步行至楼前", { exact: true }));
    await page.waitForSelector("#itinerary:not([hidden])", { timeout: 30000 });
    assert((await page.locator("#route-destination").innerText()).includes("学生活动中心"));
    await page.waitForSelector("#route-line path[d]", { timeout: 30000 });
    assert.equal(await body.getAttribute("data-panel"), "map");
    assert.equal(arrivals.length, 1);
    await shot(prefix + "-path");
    await page.close();
  }
} finally {
  writeFileSync(
    join(out, "floors.json"),
    JSON.stringify(
      {
        dataset: contract.sha256,
        html: fileHash(join(dist, "index.html")),
        browser: browser?.version(),
        records,
        hits,
        errors,
      },
      null,
      2,
    ),
  );
  await browser?.close();
  server.close();
}
console.log(
  records.length,
  "captured",
  hits.length,
  "map checks",
  errors.length,
  "issues",
  errors.slice(0, 3),
);
assert.deepEqual(errors, []);
