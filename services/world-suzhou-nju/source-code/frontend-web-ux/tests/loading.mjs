import assert from "node:assert/strict";
import { exercise, key, scene, save } from "./browser.mjs";

// Observe priorities independently of Resource Timing, which reports cache
// hits but not whether fetch was issued on demand or speculatively.
async function observe(page, condition, saved) {
  await page.addInitScript(
    ({ condition, key, saved }) => {
      if (saved) {
        localStorage.setItem(key, JSON.stringify(saved));
        localStorage.setItem("nju-suzhou:suit", JSON.stringify("lanyu"));
      }
      const connection = Object.assign(new EventTarget(), {
        downlink: 8,
        effectiveType: condition === "slow" ? "3g" : "4g",
        saveData: condition === "save",
      });
      Object.defineProperty(navigator, "connection", { value: connection });
      let online = condition !== "offline";
      Object.defineProperty(navigator, "onLine", { get: () => online });
      const fetch = window.fetch.bind(window);
      const log = (window.loadAudit = []);
      window.resumeDownloads = () => {
        online = true;
        connection.saveData = false;
        connection.effectiveType = "4g";
        connection.dispatchEvent(new Event("change"));
        window.dispatchEvent(new Event("online"));
      };
      window.fetch = (url, options) => {
        const entry = {
          path: new URL(url, location.href).pathname.split("/").pop(),
          priority: options?.priority,
          ready: document.body?.dataset.ready,
          started: performance.now(),
        };
        log.push(entry);
        return fetch(url, options).then((response) => {
          entry.end = performance.now();
          return response;
        });
      };
    },
    { condition, key, saved },
  );
}

await exercise(async ({ open, base }) => {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  // Just east of the South Gate the player crosses from cell 03 to 13.
  // Either half of the terrain pair can arrive last. Stop at an unloaded
  // boundary and continue on the same keypress once the pair is ready.
  for (const [kind, release] of [
    ["nav", false],
    ["walk", false],
    ["nav", true],
  ]) {
    const p = await open();
    await p.addInitScript((key) => {
      localStorage.setItem(
        key,
        JSON.stringify({ x: -386, z: 572, mode: "walk", yaw: Math.PI / 2 }),
      );
    }, key);
    const pattern = "**/" + kind + "-13-*.bin";
    let unblock;
    const barrier = new Promise((resolve) => {
      unblock = resolve;
    });
    let requests = 0;
    await p.route(pattern, async (r) => {
      requests++;
      await barrier;
      await r.continue();
    });
    const pending = p.waitForRequest(pattern);
    await p.goto("/?audit&view=first&prefetch=0");
    await scene(p, "game");
    await pending;
    try {
      await p.keyboard.down("w");
      await p.waitForFunction(() => njuReview.camera.position.x > -385);
      await p.waitForTimeout(900);
      const x = await p.evaluate(() => njuReview.camera.position.x);
      assert(x < -384, "Wait for the " + kind + " tile before crossing at " + x);
      if (release) {
        await p.keyboard.up("w");
        const delivered = p.waitForResponse(pattern);
        unblock();
        await delivered;
        await p.waitForLoadState("networkidle");
        assert.equal(await p.evaluate(() => njuReview.camera.position.x), x);
        await p.keyboard.down("w");
      } else unblock();
      await p.waitForFunction(() => njuReview.camera.position.x > -383, null, { timeout: 5000 });
    } finally {
      unblock();
      await p.keyboard.up("w");
    }
    assert.equal(requests, 1);
    assert((await save(p)).x > -383);
    console.log(release ? "Stayed still until next input" : "Resumed on held input", kind);
    await p.context().close();
  }
  const saved = { x: -133, z: 145, yaw: 0, mode: "walk", pitch: 0 };
  for (const condition of ["normal", "slow", "offline", "save", "disabled"]) {
    const p = await open();
    await observe(p, condition, condition === "save" ? saved : undefined);
    await p.goto(condition === "disabled" ? "/?prefetch=0" : "/");
    await scene(p, "game");
    if (condition === "normal")
      await p.waitForFunction(() => loadAudit.some((r) => r.priority === "low" && r.end));
    await p.waitForLoadState("networkidle");
    const audit = await p.evaluate(() => loadAudit);
    const low = audit.filter((r) => r.priority === "low");
    assert.equal(low.length > 0, condition === "normal", condition);
    for (const [i, request] of low.entries()) {
      assert.equal(request.ready, "true");
      assert.match(request.path, /^detail-/);
      if (i) assert(request.started >= low[i - 1].end, "Only one speculative request at a time");
    }
    assert.equal(new Set(audit.map((r) => r.path)).size, audit.length);
    assert(audit.some((r) => r.priority === "auto" && r.path.startsWith("detail-")));
    if (condition === "save") {
      assert.deepEqual(await save(p), saved);
      assert(audit.some((r) => r.priority === "high" && r.path.startsWith("nav-12-")));
      assert(!audit.some((r) => r.path.startsWith("nav-03-")));
      assert.equal(await p.getAttribute("body", "data-actor"), "lanyu");
      assert(
        !(await p.evaluate(() =>
          performance.getEntriesByType("resource").some((r) => r.name.includes("/egret-")),
        )),
      );
    }
    if (condition !== "normal") {
      await p.evaluate(() => window.resumeDownloads());
      if (condition === "disabled") {
        await p.waitForTimeout(350);
        assert(!(await p.evaluate(() => loadAudit.some((r) => r.priority === "low"))));
      } else {
        await p.waitForFunction(() => loadAudit.some((r) => r.priority === "low" && r.end));
        await p.waitForLoadState("networkidle");
        const paths = await p.evaluate(() => loadAudit.map((r) => r.path));
        assert.equal(
          new Set(paths).size,
          paths.length,
          "Resuming reused in-flight and cached parts",
        );
      }
    }
    console.log(condition, audit.length, "asset requests,", low.length, "speculative");
    await p.context().close();
  }
});
