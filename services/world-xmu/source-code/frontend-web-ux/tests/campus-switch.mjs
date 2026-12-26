// Verify actual cross-campus navigation with four running sites. In local
// runs intercept only top-level navigations to the exact production addresses.
import { returningPlayer } from "./returning-player.mjs";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const output = process.argv[2];
const origins = process.argv.slice(3);
const live = origins.length === 1 && origins[0] === "--public";
const keys = ["siming", "xiangan", "zhangzhou", "malaysia"];
const names = ["思明校区", "翔安校区", "漳州校区", "马来西亚分校"];
const hosts = ["", "-xiangan", "-zhangzhou", "-malaysia"].map(
  (suffix) => "https://world-xmu" + suffix + ".leikunx.com",
);
const paths = (i) =>
  i === 1
    ? ["/", "/sky_view", "/sky_view?mode=sandsandbox"]
    : ["/", "/sky-view", "/sky-view?mode=sandbox"];
const colored = ["#color", "#sandbox", "#color", "#color-model"];
const entry = (i, mode) => (live ? hosts : origins)[i] + paths(i)[mode];
assert(
  output &&
    (live ||
      (origins.length === 4 &&
        origins.every((u) => /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(u)))),
  "Pass a new output directory and four loopback origins in Siming, Xiang'an, Zhangzhou, Malaysia order, or --public",
);
mkdirSync(output);
const shots = [],
  legs = [],
  issues = [];
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--disable-quic", "--force-effective-connection-type=4G"],
});
async function ready(page, campus, mode) {
  const view = mode === 0 ? "#xmu-switch-walk" : "#xmu-switch-map";
  await page.locator(view).waitFor({ state: "visible", timeout: 90000 });
  if (mode)
    await page
      .locator(colored[campus] + '[aria-pressed="' + (mode === 2) + '"]')
      .waitFor({ timeout: 60000 });
  await page
    .locator(["#status", "#opening", "#loading", "#loading"][campus])
    .waitFor({ state: "hidden", timeout: 90000 });
  assert.equal(await page.getByRole("button", { name: "切换校区", exact: true }).count(), 1);
  return page.locator(view);
}
async function validate(page, campus, mode) {
  const dialog = page.getByRole("dialog", { name: "切换校区", exact: true });
  await dialog.waitFor({ timeout: 10000 });
  assert.equal(
    await dialog.locator('[aria-current="location"]').getAttribute("data-campus"),
    keys[campus],
  );
  assert.equal(await dialog.getByRole("link").count(), 3);
  for (let target = 0; target < 4; target++) {
    if (target === campus) continue;
    const link = dialog.getByRole("link", { name: names[target], exact: true });
    assert.equal(await link.getAttribute("href"), hosts[target] + paths(target)[mode]);
    assert.equal(await link.getAttribute("referrerpolicy"), "no-referrer");
  }
  return dialog;
}
// Narrow portrait, small landscape and tablet breakpoints have distinct
// toolbar layouts, especially on a touch device with no hover affordances.
async function toolbar(page, button, viewport) {
  for (const [width, height] of [
    [320, 568],
    [375, 320],
    [360, 320],
    [568, 240],
    [320, 320],
    [370, 640],
    [568, 320],
    [640, 360],
    [696, 390],
    [768, 1024],
    [1024, 768],
    viewport,
  ]) {
    await page.setViewportSize({ width, height });
    const errors = await button.evaluate(async (trigger) => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const problems = [];
      const header = trigger.closest("header");
      if (header && header.scrollWidth > header.clientWidth) problems.push("header overflow");
      const rect = trigger.getBoundingClientRect();
      if (rect.left < 0 || rect.top < 0 || rect.right > innerWidth || rect.bottom > innerHeight)
        problems.push("picker outside viewport");
      for (const other of document.querySelectorAll(
        "button, select, a, #tip, #where, .brand, h1",
      )) {
        if (
          other === trigger ||
          other.contains(trigger) ||
          getComputedStyle(other).visibility !== "visible"
        )
          continue;
        const b = other.getBoundingClientRect();
        if (
          Math.min(b.right, rect.right) - Math.max(b.left, rect.left) > 1 &&
          Math.min(b.bottom, rect.bottom) - Math.max(b.top, rect.top) > 1
        )
          problems.push("overlap with " + (other.id || other.className || other.tagName));
      }
      for (const node of [
        trigger,
        ...document.querySelectorAll(
          "#map-layers, #share-view, #sky-tools button, #campus-head nav button, #back, #whitebox, #sandbox, #changeCar, #play #view",
        ),
      ]) {
        const b = node.getBoundingClientRect();
        if (!b.width || !b.height) continue;
        const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
        if (!node.contains(hit)) problems.push(node.id + " obscured by " + hit?.id);
      }
      return problems;
    });
    assert.deepEqual(errors, [], width + "×" + height + " " + errors.join(", "));
  }
}
async function scenario(campus, mode, profile) {
  const touch = profile !== 0;
  const [width, height] = [
    [1280, 800],
    [390, 844],
    [844, 390],
  ][profile];
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: touch,
    hasTouch: touch,
    deviceScaleFactor: 1,
    extraHTTPHeaders: { DNT: "1" },
    serviceWorkers: "block",
  });
  await page.addInitScript(returningPlayer, true);
  // The HTTP header alone does not set Navigator.doNotTrack in Chromium.
  await page.addInitScript(() => Object.defineProperty(navigator, "doNotTrack", { value: "1" }));
  const activate = async (node) => (touch ? node.tap() : node.click());
  const logKey = keys[campus] + "-" + mode + "-" + width;
  let expected;
  page.on("pageerror", (err) => issues.push([logKey, err.message]));
  page.on("response", (r) => {
    if (r.status() >= 400) issues.push([logKey, r.status(), r.url()]);
  });
  page.on("requestfailed", (r) => {
    if (!/ERR_ABORTED|cancelled/i.test(r.failure()?.errorText ?? ""))
      issues.push([logKey, r.failure()?.errorText, r.url()]);
  });
  page.on("request", (r) => {
    const site = new URL(r.url()).origin;
    if (hosts.includes(site) && site !== new URL(page.url()).origin && !r.isNavigationRequest())
      issues.push([logKey, "early cross-site request", r.url()]);
  });
  if (!live)
    await page.route("https://*.leikunx.com/**", async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      if (!req.isNavigationRequest() || req.url() !== expected || !hosts.includes(url.origin)) {
        issues.push([logKey, "unexpected request", req.url()]);
        return route.abort();
      }
      return route.fulfill({
        status: 302,
        headers: { Location: origins[hosts.indexOf(url.origin)] + url.pathname + url.search },
      });
    });
  const source = new URL(entry(campus, mode));
  source.searchParams.set("prefetch", "0");
  source.hash = "tour";
  const next = (campus + 1 + profile) % 4;
  try {
    await page.goto(source.href, { waitUntil: "domcontentloaded", timeout: 70000 });
    const button = await ready(page, campus, mode);
    if (!live && profile < 2 && mode < 2) await toolbar(page, button, [width, height]);
    const before = page.url();
    if (!touch) {
      await button.focus();
      await page.keyboard.press("Enter");
      await validate(page, campus, mode);
      await page.keyboard.press("m");
      await page.keyboard.press("Escape");
      await page.locator("#xmu-picker").waitFor({ state: "detached" });
      assert(
        await button.evaluate((node) => node === document.activeElement && node.offsetWidth > 0),
      );
      assert.equal(page.url(), before);
      await page.keyboard.press("Space");
    } else await activate(button);
    let dialog = await validate(page, campus, mode);
    await dialog.locator(".xmu-landmark").first().waitFor({ timeout: 20000 });
    if (mode === 0 || profile === 1) {
      const screenshot = logKey + ".jpg";
      await page.screenshot({ path: join(output, screenshot), quality: 90 });
      shots.push(screenshot);
    }
    await activate(dialog.getByRole("button", { name: "关闭校区选择" }));
    await page.locator("#xmu-picker").waitFor({ state: "detached" });
    await activate(button);
    dialog = await validate(page, campus, mode);
    expected = hosts[next] + paths(next)[mode];
    const destination = dialog.getByRole("link", { name: names[next], exact: true });
    await Promise.all([
      page.waitForURL((url) => url.origin === (live ? hosts : origins)[next], {
        timeout: 80000,
        waitUntil: "commit",
      }),
      activate(destination),
    ]);
    const loaded = await ready(page, next, mode);
    await activate(loaded);
    await validate(page, next, mode);
    await page.mouse.click(2, 2);
    await page.locator("#xmu-picker").waitFor({ state: "detached" });
    assert.equal(issues.length, 0, JSON.stringify(issues.slice(-4)));
    const item = {
      from: keys[campus],
      to: keys[next],
      view: ["walk", "whitebox", "sandbox"][mode],
      width,
      height,
      href: expected,
    };
    legs.push(item);
    console.log(logKey, "→", keys[next], "PASS");
  } catch (error) {
    await page.screenshot({ path: join(output, logKey + "-error.jpg") }).catch(() => {});
    console.error(logKey, page.url(), issues.slice(-5));
    throw error;
  } finally {
    await page.close();
  }
}
try {
  for (const mode of [0, 1, 2])
    for (const profile of [0, 1, 2]) for (let i = 0; i < 4; i++) await scenario(i, mode, profile);
  assert.equal(new Set(legs.map((r) => [r.view, r.from, r.to].join("/"))).size, 36);
  assert.equal(issues.length, 0);
  writeFileSync(
    join(output, "result.json"),
    JSON.stringify({ live, version: browser.version(), legs, issues, shots }, null, 2),
  );
} finally {
  await browser.close();
}
