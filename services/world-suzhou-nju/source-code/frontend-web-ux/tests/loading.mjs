import assert from "node:assert/strict";
import { sharedProgress } from "./progress.mjs";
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
        saveData: condition === "save" || condition === "estimates",
      });
      if (condition === "estimates") connection.addEventListener = undefined;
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
  // Inspect actual Resource Timing entries, including parser-started links
  // that do not pass through our fetch hook. A shared place must not warm
  // the default South Gate walk or download a hidden avatar.
  for (const [path, savedMode, tile, body, suit] of [
    ["/?prefetch=0", null, "03", true],
    ["/?view=first", null, "03", false],
    ["/?place=s06&view=first", null, "22", false],
    ["/", "car", "12", false],
    ["/?view=third", "walk", "12", true, "lanyu"],
    ["/?site=s06&view=third", "car", "22", true, "lanyu"],
    ["/?building=01&view=first", "fly", "12", false],
    ["/?prefetch=0", "fly", "12", true],
  ]) {
    const page = await open();
    if (savedMode) {
      await page.addInitScript(
        ({ key, mode, suit }) => {
          if (suit) localStorage.setItem("nju-suzhou:suit", JSON.stringify(suit));
          localStorage.setItem(key, JSON.stringify({ x: -133, z: 145, mode, yaw: 0 }));
        },
        { key, mode: savedMode, suit },
      );
    }
    await page.goto(path);
    await scene(page, "game");
    await page.waitForLoadState("networkidle");
    const requests = await page.evaluate(() => {
      const ready = performance.getEntriesByName("campus-ready")[0].startTime;
      return performance.getEntriesByType("resource").map((entry) => ({
        name: entry.name.split("/").pop(),
        start: entry.startTime,
        end: entry.responseEnd,
        initial: entry.startTime < ready,
      }));
    });
    const active = requests.filter((r) => r.initial);
    const requirePart = (start) => {
      const matches = active.filter((r) => r.name.startsWith(start));
      assert(matches.length > 0, path + " missing " + start);
      return matches[0];
    };
    const engineEnd = Math.max(
      ...active.filter((r) => r.name.startsWith("engine-")).map((r) => r.end),
    );
    assert(requirePart("game-").start < engineEnd);
    const floor = requirePart("walk-" + tile + "-");
    requirePart("nav-" + tile + "-");
    if (tile === "03") assert(floor.start < engineEnd);
    else assert(!requests.some((r) => /^(walk|nav)-03-/.test(r.name)));
    if (body) {
      const rig = requirePart((suit ?? "egret") + "-");
      if (tile === "03") assert(rig.start < engineEnd);
      assert(!requests.some((r) => r.name.startsWith(suit ? "egret-" : "lanyu-")));
    } else assert(!requests.some((r) => /^(egret-|lanyu-|gltf-|player-)/.test(r.name)));
    const drive = savedMode === "car" && !path.includes("site=");
    const airborne = savedMode === "fly" && !path.includes("building=");
    const vehicleRequests = requests.filter((r) => /^(cart|cockpit|coupe|canopy)-/.test(r.name));
    assert.deepEqual(
      vehicleRequests.map((r) => r.name.split("-")[0]),
      drive ? ["coupe"] : airborne && body ? ["canopy"] : [],
    );
    assert.equal(
      active.some((r) => r.name.startsWith("campus-")),
      airborne,
    );
    const names = requests
      .filter((r) =>
        /^(ground-|block-|walk-|nav-|egret-|lanyu-|player-|game-|directory-)/.test(r.name),
      )
      .map((r) => r.name);
    assert.equal(names.length, new Set(names).size);
    console.log("Opening requests", path, savedMode, tile, body);
    await page.context().close();
  }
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
  for (const condition of ["normal", "slow", "offline", "save", "disabled", "estimates"]) {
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

// Hold a heading into missing terrain, then turn without releasing forward.
// A failed tile must not get a new transfer on every simulation step.
await exercise(async ({ open, base }) => {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  for (const outcome of ["held", "released", "missing"]) {
    const p = await open();
    await p.addInitScript(
      ({ key, outcome }) => {
        localStorage.setItem(
          key,
          JSON.stringify({ x: -386, z: 572, mode: "walk", yaw: Math.PI / 2 }),
        );
        const fetch = window.fetch.bind(window);
        let online = true,
          broken = true;
        window.attempts = 0;
        Object.defineProperty(navigator, "onLine", { get: () => online });
        window.restore = () => {
          broken = false;
          online = true;
          window.dispatchEvent(new Event("online"));
        };
        window.fetch = async (url, options) => {
          if (String(url).includes("/nav-13-")) {
            window.attempts++;
            if (broken) {
              if (outcome === "missing") return new Response(null, { status: 404 });
              if (online) {
                online = false;
                window.dispatchEvent(new Event("offline"));
              }
              throw new TypeError("Disconnected at terrain boundary");
            }
          }
          return fetch(url, options);
        };
      },
      { key, outcome },
    );
    await p.goto("/?audit&view=first&prefetch=0");
    await scene(p, "game");
    await p.waitForLoadState("networkidle");
    await p.keyboard.down("w");
    try {
      // The first request is for adjacent terrain, the second for a crossing.
      await p.waitForFunction(() => window.attempts >= 2 && njuReview.camera.position.x > -385);
      await p.keyboard.down("a");
      await p.waitForTimeout(320);
      await p.keyboard.up("a");
      if (outcome === "released") await p.keyboard.up("w");
      await p.waitForTimeout(400);
      const atEdge = await p.evaluate(() => ({
        x: njuReview.camera.position.x,
        frame: njuReview.renderer.info.render.frame,
        attempts: window.attempts,
      }));
      assert(atEdge.x < -384);
      assert.equal(atEdge.attempts, 2);
      await p.evaluate(() => window.restore());
      if (outcome !== "held") {
        // Neither a released key nor an HTTP 404 should retry on reconnect.
        await p.waitForTimeout(400);
        assert.equal(await p.evaluate(() => window.attempts), 2);
        assert.equal(await p.evaluate(() => njuReview.renderer.info.render.frame), atEdge.frame);
        await p.keyboard.up("w");
        await p.keyboard.down("w");
      }
      await p.waitForFunction(() => njuReview.camera.position.x > -383, null, { timeout: 5000 });
      assert.equal(await p.evaluate(() => window.attempts), 3);
    } finally {
      await p.keyboard.up("w");
    }
    assert((await save(p)).x > -383);
    console.log("Bounded terrain requests and resumed movement", outcome);
    await p.context().close();
  }
});

// Hold every background slot as the user leaves the sandbox. An explicit
// arrival must be able to finish before those transfers resume. A switched
// off tree layer must not keep downloading the rest of the campus.
await exercise(async ({ open, base }) => {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  for (const next of ["whitebox", "game"]) {
    const page = await open();
    await page.addInitScript(() => {
      const original = window.fetch.bind(window);
      const audit = (window.jobs = []);
      const held = new Promise((resolve) => {
        window.releaseDetail = resolve;
      });
      window.fetch = async (url, options) => {
        audit.push({ path: url.split("/").pop(), priority: options?.priority });
        if (options?.priority === "auto") await held;
        return original(url, options);
      };
    });
    await page.goto("/sky_view?mode=sandbox&prefetch=0&audit=1");
    await scene(page, "sandbox");
    await page.waitForFunction(() => jobs.some((r) => r.path.startsWith("flora-")));
    const barrier = await page.evaluate(() => jobs.length);
    try {
      await page.click(next === "game" ? "#back" : "#whitebox");
      await page
        .locator('body[data-scene="' + next + '"]:not([data-busy])')
        .waitFor({ timeout: 8000 });
      if (next === "game") {
        const direct = await page.evaluate((n) => jobs.slice(n), barrier);
        for (const kind of ["nav-03-", "walk-03-"])
          assert(direct.some((r) => r.priority === "high" && r.path.startsWith(kind)));
      }
    } finally {
      await page.evaluate(() => window.releaseDetail());
    }
    // A client-side transition keeps the earlier document's load state.
    // Check the meshes that reached the current scene.
    await page.waitForFunction(
      (next) =>
        njuReview.model.children.filter(
          (m) => m.visible && m.name.startsWith(next === "whitebox" ? "block-" : "flora-"),
        ).length === (next === "whitebox" ? 16 : 4),
      next,
    );
    const after = await page.evaluate((n) => jobs.slice(n), barrier);
    if (next === "whitebox") {
      assert(!after.some((r) => r.path.startsWith("flora-")), "Do not start invisible tree loads");
      assert(
        after.some((r) => r.path.startsWith("block-")),
        "Finish visible buildings",
      );
      await page.click("#sandbox");
    } else await page.click("#map");
    await scene(page, "sandbox");
    await page.waitForFunction(
      () =>
        njuReview.model.children.filter((m) => m.visible && m.name.startsWith("flora-")).length ===
        16,
    );
    const names = await page.evaluate(() => jobs.map((r) => r.path));
    assert.equal(new Set(names).size, names.length);
    assert.equal(
      new Set(names.filter((n) => n.startsWith("flora-")).map((n) => n.split("-")[1])).size,
      16,
      "A return must load the skipped districts without re-fetching earlier parts",
    );
    console.log("Priority and reuse after switching from the sandbox to", next);
    await page.context().close();
  }
});

// The HTML entry can start downloading the campus before the JS engine.
// An early failure must not poison the shared promise cache. Keep each
// other successful part and recover without making users reload the page.
await exercise(async ({ open, base }) => {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  for (const [path, mode] of [
    ["/?prefetch=0", "game"],
    ["/sky_view?prefetch=0", "whitebox"],
    ["/sky_view?mode=sandbox&prefetch=0", "sandbox"],
  ]) {
    const p = await open();
    await p.addInitScript(() => {
      const fetch = window.fetch.bind(window);
      const audit = (window.openingParts = []);
      window.fetch = (url, options) => {
        if (typeof url === "string" && /\.(bin|glb|webp)$/.test(url)) {
          const first = !audit.some((entry) => entry.url === url);
          audit.push({ url, early: !document.body });
          if (first && url.includes("/land-"))
            return Promise.reject(new Error("First request interrupted"));
        }
        return fetch(url, options);
      };
    });
    await p.goto(path);
    await scene(p, mode);
    await p.waitForLoadState("networkidle");
    const parts = await p.evaluate(() => window.openingParts);
    const land = parts.filter((part) => part.url.includes("/land-"));
    assert.equal(land.length, 2);
    assert(land[0].early && !land[1].early);
    const others = parts.filter((part) => !land.includes(part)).map((part) => part.url);
    assert(new Set(others).size === others.length && others.length > 2);
    assert(
      parts.some(
        (part) => part.early && part.url.includes(mode === "game" ? "/walk-03-" : "/campus-"),
      ),
    );
    console.log(mode, "recovered only the missing opening part");
    await p.context().close();
  }
});

// Even if the entry module stalls, the raw HTML has to offer recovery.
// Let it finish without clicking and check that the notice is retired.
await exercise(async ({ open, base }) => {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  const page = await open();
  let resume;
  const stalled = new Promise((resolve) => {
    resume = resolve;
  });
  await page.route("**/assets/index-*.js", async (r) => {
    await stalled;
    await r.continue();
  });
  try {
    await page.goto("/sky_view?prefetch=0", { waitUntil: "commit" });
    await page.locator("#retry").waitFor({ state: "visible" });
    assert.match(await page.locator("#loading").textContent(), /继续等待/);
  } finally {
    resume();
  }
  await scene(page, "whitebox");
  assert(await page.locator("#retry").evaluate((b) => b.hidden));
  await page.context().close();
  console.log("Entry script resumed without a second navigation");
});

// The response can succeed before a mobile connection cuts out. Don't
// discard the successful parts or replay an incomplete response from cache.
await exercise(async ({ open, base }) => {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  for (const [path, mode, offline, prefix = "land-"] of [
    ["/?prefetch=0", "game", false],
    ["/sky_view?prefetch=0", "whitebox", true],
    ["/sky_view?mode=sandbox&prefetch=0", "sandbox", false],
    // A connection reset need not take the whole device offline. Also
    // interrupt a mesh or texture that starts after the first frame.
    ["/?prefetch=0", "game", false, "detail-17-"],
    ["/sky_view?prefetch=0", "whitebox", false, "block-11-"],
    ["/sky_view?mode=sandbox&prefetch=0", "sandbox", false, "shade-0-"],
  ]) {
    const page = await open();
    await page.addInitScript(
      ({ offline, prefix }) => {
        const original = window.fetch.bind(window);
        const log = (window.parts = []);
        let online = true;
        Object.defineProperty(navigator, "onLine", { get: () => online });
        window.rejoin = () => {
          online = true;
          window.dispatchEvent(new Event("online"));
        };
        window.fetch = async (url, options) => {
          const first = !log.some((entry) => entry.url === url);
          log.push({ url, cache: options?.cache, priority: options?.priority });
          if (!first || !url.includes("/" + prefix)) return original(url, options);
          return new Response(
            new ReadableStream({
              start(controller) {
                controller.enqueue(new Uint8Array([31, 139]));
              },
              pull(controller) {
                if (offline) {
                  online = false;
                  window.dispatchEvent(new Event("offline"));
                }
                controller.error(new TypeError("Interrupted read"));
              },
            }),
          );
        };
      },
      { offline, prefix },
    );
    await page.goto(path, { waitUntil: "domcontentloaded" });
    if (offline) {
      await page.waitForFunction(() => !navigator.onLine);
      await page.locator("#retry").waitFor({ state: "visible" });
      assert.match(await page.locator("#loading").textContent(), /断开/);
      assert.equal(
        await page.evaluate(() => parts.filter((p) => p.url.includes("/land-")).length),
        1,
      );
      await page.evaluate(() => rejoin());
    }
    await scene(page, mode);
    await page.waitForLoadState("networkidle");
    const parts = await page.evaluate(() => window.parts);
    const retried = parts.filter((part, i) => parts.slice(0, i).some((p) => p.url === part.url));
    assert.equal(retried.length, 1);
    assert(retried[0].url.includes("/" + prefix));
    if (prefix !== "land-") assert.equal(retried[0].priority, "auto");
    assert.equal(retried[0].cache, "reload");
    await page.evaluate(() => window.dispatchEvent(new Event("offline")));
    assert(await page.locator("#retry").evaluate((b) => b.hidden), "Loading notice removed");
    await page.context().close();
    console.log(
      mode,
      prefix === "land-"
        ? "resumed interrupted opening response " + (offline ? "after reconnect" : "online")
        : "restored interrupted detail while online",
    );
  }
});

// Walk into the next district while a low-priority body is still streaming.
// Losing that response must not leave a hole or pull in an abandoned district.
await exercise(async ({ open, base }) => {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  for (const leave of [false, true]) {
    const page = await open();
    await page.addInitScript((key) => {
      localStorage.setItem(key, JSON.stringify({ x: -393, z: 522, mode: "walk", yaw: 0 }));
      Object.defineProperty(navigator, "connection", { value: new EventTarget() });
      const fetch = window.fetch.bind(window);
      const hits = (window.districtRequests = []);
      window.fetch = async (url, options) => {
        if (!url.includes("/detail-15-")) return fetch(url, options);
        hits.push(options.priority);
        if (hits.length > 1) return fetch(url, options);
        return new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(new Uint8Array([31, 139]));
              window.interrupt = () => controller.error(new TypeError("Lost district"));
            },
          }),
        );
      };
    }, key);
    await page.goto("/?view=first&audit=1");
    await scene(page, "game");
    await page.waitForFunction(() => window.interrupt !== undefined);
    await page.keyboard.down("w");
    try {
      await page.waitForFunction(() => njuReview.camera.position.z < 513);
    } finally {
      await page.keyboard.up("w");
    }
    await page.waitForFunction(() => njuReview.model.getObjectByName("detail-25.bin")?.visible);
    if (leave) {
      await page.click("#map");
      await scene(page, "sandbox");
      await page.click("#whitebox");
      await scene(page, "whitebox");
    }
    await page.evaluate(() => window.interrupt());
    if (!leave)
      await page.waitForFunction(() => njuReview.model.getObjectByName("detail-15.bin")?.visible);
    await page.waitForLoadState("networkidle");
    assert.deepEqual(
      await page.evaluate(() => window.districtRequests),
      leave ? ["low"] : ["low", "auto"],
    );
    console.log(leave ? "Skipped departed district" : "Recovered promoted district");
    await page.context().close();
  }
});

// Simulate a lost connection after the first frame. The user may stay at
// this camera, or switch to the white model while downloads are paused.
await exercise(async ({ open, base }) => {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  for (const [mode, prefix] of [
    ["game", "detail-17-"],
    ["whitebox", "block-11-"],
    ["sandbox", "shade-0-"],
    ["sandbox", "switch"],
  ]) {
    const page = await open();
    await page.addInitScript((prefix) => {
      let online = true,
        resumed = false;
      Object.defineProperty(navigator, "onLine", { get: () => online });
      const original = window.fetch.bind(window);
      const log = (window.downloads = []);
      window.reconnect = () => {
        online = resumed = true;
        window.dispatchEvent(new Event("online"));
      };
      window.fetch = async (url, options) => {
        const name = url.split("/").pop();
        const interrupt =
          prefix === "switch" ? /^(shade|crowns|flora)-/.test(name) : name.startsWith(prefix);
        log.push({ name, priority: options?.priority });
        if (interrupt && options?.priority === "auto" && !resumed) {
          online = false;
          window.dispatchEvent(new Event("offline"));
          throw new TypeError("Simulated network interruption");
        }
        return original(url, options);
      };
    }, prefix);
    const route =
      mode === "game" ? "/?" : mode === "sandbox" ? "/sky_view?mode=sandbox&" : "/sky_view?";
    await page.goto(route + "audit&prefetch=0");
    await scene(page, mode);
    await page.waitForFunction(() => !navigator.onLine);
    if (prefix === "switch") {
      await page.click("#whitebox");
      await scene(page, "whitebox");
    }
    const previous = await save(page);
    const before = await page.evaluate(() => ({
      eye: njuReview.camera.position.toArray(),
      requests: downloads.length,
    }));
    await page.waitForTimeout(350);
    assert.equal(await page.evaluate(() => downloads.length), before.requests);
    await page.evaluate(() => window.reconnect());
    // Network idle may have already fired offline. Wait for actual geometry,
    // texture decoding instead of a second load event.
    await page.waitForFunction((prefix) => {
      const { uniform, model } = njuReview;
      const count = (name) =>
        model.children.filter((m) => m.visible && m.name.startsWith(name)).length;
      if (prefix === "detail-17-")
        return count("detail-17.bin") && uniform.detail.value && uniform.baked.value;
      return (
        count("block-") === 16 &&
        (prefix !== "shade-0-" || (uniform.baked.value && count("flora-") === 16))
      );
    }, prefix);
    const restored = await page.evaluate(() => ({
      eye: njuReview.camera.position.toArray(),
      log: downloads,
    }));
    assert.deepEqual(restored.eye, before.eye);
    assert.deepEqual(await save(page), previous);
    assert(!restored.log.some((r) => r.priority === "low"));
    if (prefix === "switch") {
      const resumed = restored.log.slice(before.requests);
      assert(!resumed.some((r) => /^(shade|crowns|flora)-/.test(r.name)));
      await page.click("#sandbox");
      await scene(page, "sandbox");
      await page.waitForFunction(
        () =>
          njuReview.uniform.baked.value &&
          njuReview.model.children.filter((m) => m.visible && m.name.startsWith("flora-"))
            .length === 16,
      );
    } else {
      const names = restored.log.map((r) => r.name);
      const retried = names.filter((name, i) => names.indexOf(name) !== i);
      assert.equal(retried.length, 1);
      assert(retried[0].startsWith(prefix));
    }
    console.log(mode, prefix, "recovered only current-view resources");
    await page.context().close();
  }
});

await exercise(sharedProgress);
