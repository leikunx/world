// Capture an entire in-game tour at the lens actually submitted to WebGL.
// Use separate output folders for distinct viewports and revisions.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { addressOf, checkRevision, observe, pose } from "./frames.mjs";

const [address, revision, out, slug, asset, total, profile = "desktop"] = process.argv.slice(2);
const site = addressOf(address, revision);
assert(/^[a-z0-9-]+$/.test(slug) && Number.isInteger(+total) && +total > 0);
const touch = profile !== "desktop";
const viewport =
  profile === "portrait"
    ? { width: 390, height: 844 }
    : touch
      ? { width: 844, height: 390 }
      : { width: 1440, height: 900 };
const save = (name, obj) =>
  writeFileSync(join(out, name + ".json"), JSON.stringify(obj, null, 2) + "\n", { flag: "wx" });
mkdirSync(out);
await checkRevision(site, revision);
const seed = 377507;
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--disable-quic", "--force-effective-connection-type=4G"],
});
const errors = [],
  visits = [],
  requests = new Set();
try {
  const page = await browser.newPage({
    viewport,
    deviceScaleFactor: 1,
    isMobile: touch,
    hasTouch: touch,
    extraHTTPHeaders: { DNT: "1" },
    serviceWorkers: "block",
    ...(touch
      ? {
          userAgent:
            "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1",
        }
      : {}),
  });
  await page.addInitScript(observe, { seed, direct: touch });
  page.setDefaultTimeout(90000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" || /GL_INVALID|Shader Error/.test(m.text()))
      errors.push(m.text().slice(0, 160));
  });
  page.on("response", (r) => {
    const u = new URL(r.url());
    if (u.origin === site.origin) {
      if (r.status() >= 400) errors.push(r.status() + " " + u.pathname);
      else requests.add(u.pathname);
    }
  });
  page.on("request", (r) => {
    if (r.method() !== "GET" && new URL(r.url()).pathname === "/api/save") errors.push("save");
  });
  const key = "scene-" + slug;
  await page.goto(new URL("/?scene=" + slug + (touch ? "" : "&quality=high&still=4k"), site).href, {
    waitUntil: "domcontentloaded",
  });
  await page.locator("#viewfinder:not([hidden])").waitFor();
  await page.waitForFunction(
    ({ key, asset }) => {
      const s = document.getElementById("world").dataset;
      return (
        document.getElementById("placeStudy").value === key &&
        s.buildings === "ready" &&
        (!asset || asset === "-" || s[asset] === "ready") &&
        !Object.values(s).includes("loading")
      );
    },
    { key, asset },
  );
  await page.waitForTimeout(840);
  const style = await page.addStyleTag({
    content:
      "html[data-capture] :is(#viewfinder,#hud,#status,#notice){visibility:hidden!important}",
  });
  const click = async (id) => (touch ? page.locator(id).tap() : page.locator(id).click());
  for (let angle = 1; angle <= +total; angle++) {
    if (angle > 1) await click("#nextView");
    await page.waitForFunction(
      ({ angle, asset }) =>
        +document.getElementById("sceneGuide").dataset.angle === angle - 1 &&
        (asset === "-" || document.getElementById("world").dataset[asset] === "ready"),
      { angle, asset },
    );
    const view = await page.evaluate(async () => {
      const frame = () => new Promise((done) => requestAnimationFrame(() => done()));
      for (let i = 0; i < 6; i++) await frame();
      const txt = (id) => document.getElementById(id).textContent;
      return {
        title: txt("sceneName"),
        caption: txt("caption"),
        description: txt("sceneNote"),
        matrix: window.__framePose,
        state: { ...document.getElementById("world").dataset },
        exposure: document.getElementById("lightStudy").selectedIndex,
      };
    });
    const { matrix, ...data } = view;
    const camera = pose(matrix, viewport);
    const id = String(angle).padStart(3, "0");
    assert(data.caption.includes(angle + " / " + total));
    if (angle === 1 || angle === +total || (touch && angle % 5 === 0))
      await page.screenshot({ path: join(out, id + "-ui.jpg"), quality: 87 });
    await page.evaluate(() => document.documentElement.setAttribute("data-capture", ""));
    const image = await page.screenshot({ path: join(out, id + ".jpg"), quality: 94 });
    await page.evaluate(() => document.documentElement.removeAttribute("data-capture"));
    const hash = createHash("sha256").update(image).digest("hex");
    assert(!visits.some((v) => v.sha256 === hash));
    visits.push({ id, angle, ...data, sha256: hash, camera });
    save(id, visits.at(-1));
    console.log(id, data.title, camera.position.map((n) => n.toFixed(2)).join(","));
    assert.deepEqual(errors, []);
  }
  await style.evaluate((s) => s.remove());
  await checkRevision(site, revision, page);
  save("run", {
    site: site.origin,
    revision,
    seed,
    slug,
    viewport,
    browser: browser.version(),
    profile,
    visits,
    assets: [...requests].filter((r) => r.startsWith("/assets/")),
    errors,
  });
} catch (e) {
  console.error(errors);
  const page = browser.contexts()[0]?.pages()[0];
  if (page) await page.screenshot({ path: join(out, "failure.jpg") }).catch(() => {});
  throw e;
} finally {
  await browser.close();
}
