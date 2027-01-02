// Exercise the packed build, including failures which the Vite GLB routes
// cannot simulate. Use a disposable profile and an isolated local save store.
import { returningPlayer } from "./returning-player.mjs";
import { transitChecks } from "./release-transit.mjs";
import { albumChecks } from "./release-album.mjs";
import { arrivalChecks } from "./release-travel.mjs";
import { walkingChecks } from "./release-walking.mjs";
import { landmarkChecks } from "./release-landmarks.mjs";
import { muralChecks } from "./release-murals.mjs";
import { liningChecks } from "./release-lingyun.mjs";
import { monumentChecks } from "./release-monuments.mjs";
import { campusPauseTests } from "./campus-pause.mjs";
import { priorityChecks } from "./release-priority.mjs";
import { selectReleaseCases } from "./release-case-selection.mjs";
import { wardrobeChecks } from "./release-wardrobe.mjs";
import { avatarModel } from "./critical-requests.mjs";
import {
  areaFile,
  buildingParts,
  detailFile,
  gateParts,
  modelParts,
  renderedParts,
} from "./release-parts.mjs";
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:5298/");
if (!["127.0.0.1", "localhost"].includes(origin.hostname)) throw Error("Use a local test server");

// Each scenario gets fresh storage and a cold cache. Close the previous WebGL
// context before loading the next game on memory-constrained machines.
async function isolated(check, desktop = false) {
  const page = await browser.newPage({
    viewport: desktop ? { width: 1024, height: 640 } : { width: 390, height: 844 },
    hasTouch: !desktop,
    isMobile: !desktop,
  });
  if (![welcomeResources, regionalReturn, delayedOpening, retryNickname].includes(check))
    await page.addInitScript(returningPlayer, false);
  const errors = [],
    requests = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => requests.push(new URL(request.url()).pathname));
  try {
    await check(page, requests);
    assert.deepEqual(errors, []);
  } finally {
    await page.context().close();
  }
}

// Check the actual request set independently of the preload hints. A full
// district needs the coast and the permanent buildings. The gate's walking
// surface does not. A cached or retried resource still counts only once.
const background = /\/assets\/(switcher|pedestrians|car-parts|gt3|electric-coupe)-/;
const gateDetails = /\/assets\/(siming-gate|haibin-rows)-/;
function openingCount(requests, gate) {
  return new Set(
    requests.filter(
      (url) =>
        url.startsWith("/assets/") && !background.test(url) && !(gate && gateDetails.test(url)),
    ),
  ).size;
}

// Record every write, including multiple changes during a single script task.
// Polling the final DOM misses the very first value and a late worker import.
async function recordProgress(page) {
  await page.addInitScript(() => {
    window.openingProgress = [];
    new MutationObserver((changes) => {
      for (const { target, addedNodes } of changes) {
        if (target.id !== "resourceCount") continue;
        for (const node of addedNodes) window.openingProgress.push(node.textContent);
      }
    }).observe(document, { childList: true, subtree: true });
  });
}

async function stableProgress(page, total) {
  const values = await page.evaluate(() => window.openingProgress);
  assert(values.length > 1);
  let previous = -1;
  for (const value of values) {
    const [, done, size] = /^\((\d+)\/(\d+)\)$/.exec(value);
    assert.equal(+size, total, values.join(" "));
    assert(+done >= previous && +done <= total);
    previous = +done;
  }
  assert.equal(previous, total);
}

// The parser can start the chosen files before the module evaluates.
// A fetch preload and another fetch can appear to work in Chromium but
// send two network requests in Safari. Check priority and ownership.
async function earlyTransfers(page, requests) {
  const main = Promise.withResolvers();
  await page.route(/\/assets\/main-[\w-]+\.js$/, async (route) => {
    await main.promise;
    await route.continue();
  });
  await page.addInitScript(() => {
    const fetchFile = window.fetch;
    window.earlyFiles = [];
    window.fetch = (file, options) => {
      if (typeof file === "string" && file.endsWith(".bin"))
        window.earlyFiles.push([file, options?.priority, options?.cache]);
      return fetchFile(file, options);
    };
    Object.defineProperty(navigator, "connection", { value: { saveData: true } });
  });
  const expected = [
    ...modelParts("lanyu-lite").map((file) => [file, "high", "force-cache"]),
    ...modelParts("siming-gate").map((file) => [file, "low", "force-cache"]),
  ];
  try {
    await page.goto(origin.href, { waitUntil: "commit" });
    await expect(page.getByLabel("游戏昵称")).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.earlyFiles)).toEqual(expected);
    await expect
      .poll(() => requests.filter((path) => path.endsWith(".bin")).sort())
      .toEqual(expected.map(([file]) => file).sort());
    await expect(page.locator("#hud")).toBeHidden();
    await expect(page.locator('link[rel="preload"][as="fetch"]')).toHaveCount(0);
  } finally {
    main.resolve();
  }
  await playable(page);
  await expect(page.locator("#world")).toHaveAttribute("data-gate", "ready");
  modelCount(requests, "lanyu-lite", 1);
  modelCount(requests, "siming-gate", 1);
  assert.deepEqual(await page.evaluate(() => window.earlyFiles), expected);
}

async function gateReturn(page, requests) {
  await recordProgress(page);
  const gate = { x: -763.11, z: -518.05, yaw: 1.972 };
  const car = { x: -759.92, z: -514.71, yaw: 1.972 };
  const away = { x: -539, z: -244, yaw: -1.17 };
  const dock = { x: 83.69332, z: -339.62314, yaw: 0 };
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      value: { saveData: true, effectiveType: "4g" },
    });
  });
  const saves = [
    { player: gate, car: away, driving: false },
    { player: away, car, driving: true },
    { player: dock, car, driving: true },
  ];
  for (const [index, positions] of saves.entries()) {
    const state = {
      version: 1,
      character: "changfeng",
      experiences: ["lake", "field"],
      ...positions,
      view: 1.972,
      pitch: 0.025,
      visited: [0, 1],
    };
    if (!index) {
      await page.addInitScript((state) => {
        const key = "world-xmu:save:v1";
        if (!localStorage.getItem(key))
          localStorage.setItem(key, JSON.stringify({ revision: 4, state }));
      }, state);
    } else {
      await page.evaluate(
        (state) =>
          localStorage.setItem("world-xmu:save:v1", JSON.stringify({ revision: 4, state })),
        state,
      );
    }
    for (let visit = 0; visit < 2; visit++) {
      requests.length = 0;
      if (!index && !visit)
        await page.goto(new URL("/?prefetch=0", origin).href, { waitUntil: "commit" });
      else await page.reload({ waitUntil: "commit" });
      await playable(page);
      const world = page.locator("#world");
      assert.equal(await world.getAttribute("data-buildings"), "gate");
      assert.equal(await world.getAttribute("data-travel"), positions.driving ? "car" : "walk");
      assert(
        !requests.some((path) =>
          /\/(siming-detail|watersports|ground|model-worker|scenery)-/.test(path),
        ),
      );
      const count = await page.evaluate(() =>
        Number(window.openingProgress.at(-1).split("/")[1].slice(0, -1)),
      );
      assert(count > 3 && count < 30);
      assert(!requests.some((path) => areaFile.test(path)));
      await stableProgress(page, count);
      await page.locator("#pause").tap();
      await page.locator("#save").tap();
      const saved = await page.evaluate(
        () => JSON.parse(localStorage.getItem("world-xmu:save:v1")).state,
      );
      for (const key of ["player", "car", "driving", "visited"])
        assert.deepEqual(saved[key], state[key], key);
    }
  }
}

// The saved player can walk or drive immediately on one local surface.
// Hold the rest of the district through the first movement, then check
// that switching collision layers keeps the player where they stopped.
async function regionalReturn(page, requests) {
  await recordProgress(page);
  const gate = { x: -763.11, z: -518.05, yaw: 1.972 };
  const road = { x: -650, z: -514, yaw: 1.972 };
  const lake = { x: -539, z: -244, yaw: -1.17 };
  const key = "world-xmu:save:v1";
  const world = page.locator("#world");
  const read = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)).state, key);
  const saved = {
    version: 1,
    character: "changfeng",
    experiences: ["lake", "field"],
    player: lake,
    car: gate,
    driving: false,
    view: lake.yaw,
    pitch: 0.025,
    visited: [0, 1],
  };
  await page.addInitScript(
    ({ key, saved }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify({ revision: 4, state: saved }));
      const fetchFile = window.fetch;
      window.areaReads = [];
      window.fetch = (file, options) => {
        if (typeof file === "string" && file.startsWith("/assets/area-"))
          window.areaReads.push([file, options?.cache]);
        return fetchFile(file, options);
      };
      Object.defineProperty(navigator, "connection", {
        value: { saveData: true, effectiveType: "4g" },
      });
    },
    { key, saved },
  );
  let previousParts;
  for (const driving of [false, true]) {
    if (driving)
      await page.evaluate(
        ({ key, state }) => {
          localStorage.setItem(key, JSON.stringify({ revision: 5, state }));
          localStorage.removeItem("siming.nickname.v1");
          localStorage.removeItem("siming.campus.v1");
        },
        { key, state: { ...saved, player: gate, car: road, view: road.yaw, driving } },
      );
    const hold = Promise.withResolvers();
    await page.route(detailFile, async (route) => {
      await hold.promise;
      await route.continue();
    });
    try {
      requests.length = 0;
      await page.goto(new URL("/?prefetch=0", origin).href, { waitUntil: "commit" });
      await expect(page.locator("#loadMessage")).toHaveText("校园已就绪，请确认昵称", {
        timeout: 30000,
      });
      const count = openingCount(requests, true);
      assert(count > 3 && count < 30);
      await stableProgress(page, count);
      const parts = requests.filter((path) => areaFile.test(path));
      assert(parts.length > 0 && new Set(parts).size === parts.length);
      assert.deepEqual(
        (await page.evaluate(() => window.areaReads)).sort(),
        parts.map((file) => [file, "force-cache"]).sort(),
      );
      if (previousParts) assert(parts.every((path) => !previousParts.includes(path)));
      previousParts = parts;
      assert(!requests.some((path) => /\/(siming-detail|ground|scenery|model-worker)-/.test(path)));
      await page.getByLabel("游戏昵称").fill("榕树下");
      await page.getByLabel("游戏昵称").press("Enter");
      await playable(page);
      await expect(world).toHaveAttribute("data-buildings", "local");
      await expect(world).toHaveAttribute("data-travel", driving ? "car" : "walk");
      await page.keyboard.down("w");
      try {
        await expect.poll(() => requests.some((p) => detailFile.test(p))).toBe(true);
        await expect
          .poll(async () => Number(await page.locator("#speed").textContent()))
          .toBeGreaterThan(0);
      } finally {
        await page.keyboard.up("w");
      }
      await page.locator("#pause").tap();
      await page.locator("#save").tap();
      const before = await read();
      assert.notDeepEqual(driving ? before.car : before.player, driving ? road : lake);
      assert.deepEqual(driving ? before.player : before.car, gate);
      await expect(world).toHaveAttribute("data-buildings", "local");
      hold.resolve();
      await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 30000 });
      await page.locator("#save").tap();
      const after = await read();
      assert.deepEqual(after.player, before.player);
      assert.deepEqual(after.car, before.car);
      assert.deepEqual(after.visited, before.visited);
      await stableProgress(page, count);
      assert(!requests.includes("/api/save"));
    } finally {
      hold.resolve();
      await page.unroute(detailFile);
    }
  }
}

async function welcomeResources(page, requests) {
  await recordProgress(page);
  let entrance = 0;
  for (const path of [
    "/?prefetch=0",
    "/?prefetch=0",
    // An unknown view restores the player. Its car still loads in the background.
    "/?place=芙蓉湖&prefetch=0",
    "/?place=情人谷水上训练基地&angle=3&prefetch=0",
  ]) {
    requests.length = 0;
    await page.goto(new URL(path, origin).href, { waitUntil: "commit" });
    const form = page.locator("#welcome");
    await expect(form).toBeVisible();
    await expect(page.locator("#loadMessage")).toHaveText("校园已就绪，请确认昵称", {
      timeout: 30000,
    });
    const total = openingCount(requests, !path.includes("place="));
    assert(total > 3);
    await expect(page.locator("#resourceCount")).toHaveText(`(${total}/${total})`);
    await expect(page.locator("#resourceProgress")).toHaveJSProperty("value", total);
    await stableProgress(page, total);
    if (!entrance) entrance = total;
    else if (path.includes("place=")) assert(total > entrance);
    else assert.equal(total, entrance);
    assert(!requests.some((url) => url.startsWith("/api/campus/")));
    await expect(page.locator("#hud")).toBeHidden();
  }
  await page.getByLabel("游戏昵称").fill("浮桥旅人");
  await page.getByRole("button", { name: "确认昵称" }).tap();
  await playable(page);
  await expect(page.locator("#welcome")).toHaveCount(0);
  await expect(page.locator("#world")).toHaveAttribute("data-watersports", "ready");
}

async function retryNickname(page) {
  await page.route(/\/assets\/main-[\w-]+\.js$/, (route) => route.abort(), { times: 1 });
  await page.goto(origin.href);
  const field = page.getByLabel("游戏昵称");
  await field.fill("未确认昵称");
  const refresh = page.locator("#retryStartup");
  await expect(refresh).toBeVisible();
  await Promise.all([page.waitForEvent("load"), refresh.tap()]);
  await expect(field).toHaveValue("未确认昵称");
  await expect(field).toBeEditable();
  await field.press("Enter");
  await playable(page);
}

// The failure has to be recoverable even when none of the module's code ran.
async function unavailableEntry(page, requests) {
  for (const [path, file, mark] of [
    ["/", "main", "xmu-playable"],
    ["/", "App", "xmu-playable"],
    ["/campus?mode=sandbox", "three", "xmu-campus-interactive"],
  ]) {
    const missing = new RegExp("/assets/" + file + "-[\\w-]+\\.js$");
    await page.route(missing, (route) => route.fulfill({ status: 404, body: "" }));
    await page.goto(new URL(path, origin).href);
    const refresh = page.locator("#startup, #status").getByRole("button", { name: "刷新" });
    await refresh.waitFor();
    assert.equal(await page.evaluate((key) => performance.getEntriesByName(key).length, mark), 0);
    // A browser can request a failed preload again as a static import.
    // The page itself must never loop or touch a save before recovery.
    assert.ok(requests.some((url) => missing.test(url)));
    assert.equal(requests.filter((url) => url === new URL(path, origin).pathname).length, 1);
    assert.ok(!requests.includes("/api/save"));
    await page.unroute(missing);
    await Promise.all([page.waitForEvent("load"), refresh.tap()]);
    await page.waitForFunction((key) => performance.getEntriesByName(key).length === 1, mark);
    assert.equal(page.url(), new URL(path, origin).href);
    requests.length = 0;
  }
}

async function playable(page) {
  await page.waitForFunction(() => performance.getEntriesByName("xmu-playable").length === 1);
}

function modelCount(requests, file, firstAttempts, firstOnly = false) {
  const all = modelParts(file);
  const expected = firstOnly ? all.slice(0, 1) : all;
  for (const [index, url] of expected.entries()) {
    assert.equal(
      requests.filter((path) => path === url).length,
      index === 0 ? firstAttempts : 1,
      file + " downloads for " + url,
    );
  }
}

function suitRequests(requests, ...suits) {
  const files = requests.filter((file) => avatarModel.test(file));
  assert.deepEqual(files.sort(), suits.flatMap(modelParts).sort(), "Unexpected avatar downloads");
}

async function previewLook(page, character, skin) {
  await page.locator("#pause").tap();
  await page.locator("#wardrobeOpen").tap();
  const wardrobe = page.locator("#wardrobe");
  await wardrobe.locator(`button[data-character="${character}"]`).tap();
  await wardrobe.locator(`button[data-skin="${skin}"]`).tap();
}

async function chooseLook(page, character, skin) {
  await previewLook(page, character, skin);
  await page.locator("#wardrobeUse").tap();
  await expect(page.locator("#wardrobe")).toBeHidden();
}

async function atGate(page, requests) {
  // These scenarios intercept the automatic district download. A 3G
  // connection skips it by design, as checked separately in parkedDataSaver.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", { value: { effectiveType: "4g" } });
  });
  await page.goto(origin.href, { waitUntil: "commit" });
  await playable(page);
  const world = page.locator("#world");
  assert.equal(await world.getAttribute("data-buildings"), "gate");
  await expect(world).toHaveAttribute("data-building-parts", String(gateParts));
  await page.waitForFunction(() => document.querySelector("#world").dataset.buildings === "gate");
  await expect.poll(() => requests.some((path) => detailFile.test(path))).toBe(true);
  suitRequests(requests, "lanyu-lite");
  modelCount(requests, "siming-gate", 1);
  modelCount(requests, "siming-detail", 1, true);
  assert.ok(!requests.some((path) => /luxun|chen-jiageng|watersports|\.glb$/.test(path)));
}

async function fullCampus(page, requests, attempts) {
  const world = page.locator('#world[data-buildings="ready"]');
  await world.waitFor();
  assert.equal(await world.getAttribute("data-survey-parts"), String(buildingParts));
  assert.equal(await world.getAttribute("data-building-parts"), String(renderedParts));
  suitRequests(requests, "lanyu-lite");
  modelCount(requests, "siming-gate", 1);
  modelCount(requests, "siming-detail", attempts);
  assert.ok(!requests.some((path) => path.endsWith(".glb")));
}

// Exercise the original v1 wardrobe on a pre-character visit without
// downloading Changfeng or preloading a suit before validating storage.
async function originalPlayer(page, driving = false, carModel, wardrobe) {
  await page.addInitScript(
    ({ driving, carModel, wardrobe }) => {
      const key = "world-xmu:save:v1";
      if (localStorage.getItem(key) !== null) return;
      const state = {
        version: 1,
        player: { x: -762, z: -515, yaw: 1.972 },
        car: { x: -759.92, z: -514.71, yaw: 1.972 },
        driving,
        carModel,
        view: 1.972,
        pitch: 0.025,
        visited: [],
        ...wardrobe,
      };
      localStorage.setItem(key, JSON.stringify({ revision: 1, state }));
    },
    { driving, carModel, wardrobe },
  );
}

async function delayedOpening(page, requests) {
  await originalPlayer(page);
  const avatar = Promise.withResolvers();
  const details = Promise.withResolvers();
  const styles = Promise.withResolvers();
  const field = page.getByLabel("游戏昵称");
  const world = page.locator("#world");
  const switcher = page.locator("#xmu-switch-walk");
  await page.route("**/assets/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.includes("/egret-")) await avatar.promise;
    else if (path.includes("/switcher-") && path.endsWith(".css")) await styles.promise;
    else if (background.test(path) || gateDetails.test(path)) await details.promise;
    await route.continue();
  });
  try {
    await page.goto(origin.href, { waitUntil: "commit" });
    await field.fill("白鹭在校门");
    const extras = () => requests.filter((path) => background.test(path) || gateDetails.test(path));
    // Every optional transfer should be underway even with a slow player rig.
    await expect.poll(() => new Set(extras()).size).toBe(7);
    const total = openingCount(requests, true);
    await expect(page.locator("#resourceCount")).toHaveText(`(${total - 1}/${total})`);
    avatar.resolve();
    await expect(page.locator("#loadMessage")).toHaveText("校园已就绪，请确认昵称", {
      timeout: 15000,
    });
    await expect(page.locator("#resourceCount")).toHaveText(`(${total}/${total})`);
    await field.press("Enter");
    await playable(page);
    await expect(page.locator("#welcome")).toHaveCount(0);
    await expect(world).toHaveAttribute("data-hero", "Lanyu");
    await expect(world).toHaveAttribute("data-gate", "loading");
    await expect(world).toHaveAttribute("data-car-preview", "gt3");
    await expect(world).not.toHaveAttribute("data-pedestrians", "ready");
    await expect(switcher).toHaveCount(0);
    await page.locator("#flight").tap();
    await expect(page.locator("#notice")).toContainText("屋顶载入后即可腾云");
    await expect(world).toHaveAttribute("data-travel", "walk");
    await page.locator("#enter").tap();
    await expect(world).toHaveAttribute("data-travel", "car");
    await page.locator("#pause").tap();
    const map = () => page.locator("#atlas").evaluate((canvas) => canvas.toDataURL());
    const before = await map();
    details.resolve();
    await expect(world).toHaveAttribute("data-gate", "ready");
    await expect(world).toHaveAttribute("data-pedestrians", "ready");
    await expect.poll(async () => (await map()) !== before).toBe(true);
    await page.locator("#resume").tap();
    await expect(world).toHaveAttribute("data-car-model", "gt3");
    await expect(world).not.toHaveAttribute("data-car-preview", "gt3");
    await expect(world).toHaveAttribute("data-travel", "car");
    await expect(switcher).toHaveCount(0);
    styles.resolve();
    await switcher.tap();
    await expect(page.locator("#xmu-picker a")).toHaveCount(3);
    assert.equal(extras().length, 7, "Reuse all in-flight requests");
  } finally {
    avatar.resolve();
    details.resolve();
    styles.resolve();
  }
}

async function delayedReturn(page, requests) {
  await originalPlayer(page, true, "electric");
  const release = Promise.withResolvers();
  await page.route(background, async (route) => {
    await release.promise;
    await route.continue();
  });
  try {
    await page.goto(origin.href, { waitUntil: "commit" });
    await playable(page);
    const world = page.locator("#world");
    await expect(world).toHaveAttribute("data-car-preview", "electric");
    await expect(world).toHaveAttribute("data-travel", "car");
    await page.keyboard.down("w");
    await expect
      .poll(async () => Number(await page.locator("#speed").textContent()))
      .toBeGreaterThan(0);
    await page.keyboard.up("w");
  } finally {
    release.resolve();
  }
  await expect(page.locator("#world")).toHaveAttribute("data-car-model", "electric");
  assert.equal(requests.filter((p) => p.startsWith("/assets/electric-coupe-")).length, 1);
  assert(!requests.some((p) => p.startsWith("/assets/gt3-")));
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "car");
  await expect(page.locator("#xmu-switch-walk")).toBeVisible();
}

async function unavailableExtras(page) {
  await page.route(background, (route) => route.abort());
  await page.route(gateDetails, (route) => route.fulfill({ status: 404, body: "" }));
  await page.goto(origin.href, { waitUntil: "commit" });
  await playable(page);
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-gate", "error");
  await expect(world).toHaveAttribute("data-pedestrians", "error");
  await expect(world).toHaveAttribute("data-car-model", "error");
  await expect(page.locator("#welcome, #xmu-switch-walk")).toHaveCount(0);
  await page.locator("#flight").tap();
  await expect(page.locator("#notice")).toContainText("屋顶载入失败");
  await expect(world).toHaveAttribute("data-travel", "walk");
  await page.locator("#enter").tap();
  await expect(world).toHaveAttribute("data-travel", "car");
  await page.locator("#pause").tap();
  await page.locator("#collegeTour").tap();
  await expect(page.locator("#mapHint")).toContainText("校园已更新");
  await expect(page.locator("#mapHint").getByRole("button", { name: "刷新" })).toBeVisible();
}

// A brief 503 can outlast the two automatic retries while the browser still
// reports that it is online. Keep the playable surface and retry only the gate.
async function exhaustGate(page, path) {
  await page.addInitScript(() => {
    const original = window.fetch;
    const hold = Promise.withResolvers();
    window.failGate = hold.resolve;
    window.gateReads = [];
    window.fetch = async (url, options) => {
      if (String(url).includes("/siming-gate-")) {
        window.gateReads.push(options?.cache);
        if (window.gateReads.length <= 3) {
          await hold.promise;
          return new Response("", { status: 503 });
        }
      }
      return original(url, options);
    };
  });
  await page.goto(new URL(path, origin).href, { waitUntil: "commit" });
  await playable(page);
  await page.locator("#enter").tap();
  await page.locator("#vehicle").waitFor();
  await page.evaluate(() => window.failGate());
  await expect(page.locator("#world")).toHaveAttribute("data-gate", "error");
  assert.deepEqual(await page.evaluate(() => window.gateReads), [
    "force-cache",
    "reload",
    "reload",
  ]);
}

async function recoveredDriver(page, requests) {
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-gate", "ready", { timeout: 15000 });
  await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 15000 });
  await expect(world).toHaveAttribute("data-travel", "car");
  assert.equal(await page.evaluate(() => window.gateReads.length), 4);
  assert.equal(await page.evaluate(() => performance.getEntriesByName("xmu-playable").length), 1);
  assert.equal(requests.filter((file) => file === "/").length, 1);
  suitRequests(requests, "lanyu-lite");
  modelCount(requests, "siming-detail", 1);
}

async function retryGateOnTravel(page, requests) {
  await exhaustGate(page, "/?prefetch=0");
  await page.locator("#pause").tap();
  await page.locator("#sportsTour").tap();
  await expect(page.locator("#birdFilter")).toHaveValue("运动", { timeout: 15000 });
  await page.locator("#birdFold").tap();
  await page.locator("#birdExit").tap();
  await recoveredDriver(page, requests);
}

async function retryGateOnReconnect(page, requests) {
  // A slow or metered link deliberately parks the district. This scenario
  // exercises the opposite branch after an unmetered connection returns.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      value: { effectiveType: "4g", saveData: false },
    });
  });
  await exhaustGate(page, "/");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "error");
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await recoveredDriver(page, requests);
}

async function retiredSuit(page, requests) {
  await originalPlayer(page);
  const missing = modelParts("egret")[0];
  await page.route(new URL(missing, origin).href, (route) =>
    route.fulfill({ status: 404, body: "" }),
  );
  await page.goto(origin.href);
  await playable(page);
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-outfit", "海盐橙");
  // Let a transient retry interval elapse. A retired hash must stay retired
  // even when the player reselects the suit.
  await page.evaluate(() => {
    const now = performance.now.bind(performance);
    performance.now = () => now() + 16000;
  });
  for (const [index, name] of ["海盐橙", "极光蓝", "落日红"].entries()) {
    await chooseLook(page, "lanyu", index);
    await expect(world).toHaveAttribute("data-outfit", name);
  }
  await previewLook(page, "lanyu", 3);
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
  await expect(world).toHaveAttribute("data-outfit", "落日红");
  await expect(page.locator("#wardrobe")).toHaveAttribute("data-state", "error");
  suitRequests(requests, "egret", "lanyu-lite");
}

async function savedWardrobe(page, requests) {
  await originalPlayer(page);
  await page.goto(origin.href);
  await playable(page);
  const world = page.locator("#world");
  await expect(page.locator('link[rel="preload"][as="fetch"]')).toHaveCount(0);
  modelCount(requests, "siming-gate", 1);
  await expect(world).toHaveAttribute("data-outfit", "白鹭机甲");
  suitRequests(requests, "egret");
  assert.ok(!requests.some((path) => path.includes("/changfeng-")));
  // Equipping a pilot colour immediately reuses the game rig. No
  // high-resolution fitting needs to finish (or start) for this action.
  for (const [index, name] of ["海盐橙", "极光蓝", "落日红", "白鹭机甲", "海盐橙"].entries()) {
    await chooseLook(page, "lanyu", index % 4);
    await expect(world).toHaveAttribute("data-outfit", name);
    suitRequests(requests, "egret", "lanyu-lite");
  }
  await page.locator("#pause").tap();
  await page.locator("#save").tap();
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem("world-xmu:save:v1")).state.outfit),
    0,
  );
  requests.length = 0;
  await page.reload();
  await playable(page);
  await expect(page.locator('link[rel="preload"][as="fetch"]')).toHaveCount(0);
  await expect(world).toHaveAttribute("data-outfit", "海盐橙");
  suitRequests(requests, "lanyu-lite");
  modelCount(requests, "siming-gate", 1);
}

async function ironManStudio(page, requests) {
  const url = new URL("/?showroom=ironman", origin).href;
  await originalPlayer(page, false, undefined, { character: "lanyu", outfit: 0 });
  const save = () => page.evaluate(() => localStorage.getItem("world-xmu:save:v1"));
  const show = async () => {
    await page.goto(url);
    await expect(page.locator("canvas")).toHaveAttribute("data-frame", "74", { timeout: 30000 });
    await expect(page.locator("#welcome,#hud,#world")).toHaveCount(0);
    const content = requests.filter((path) => /\.(?:glb|bin|part)$|^\/api\//.test(path));
    assert.deepEqual(
      content.sort(),
      [...modelParts("ironman")].sort(),
      "Studio downloaded other scenes or repeated a part",
    );
    assert(
      !requests.some((path) =>
        /\/(?:App|gates|actors|evening|streets|roster-paint|siming|campus-life)-/.test(path),
      ),
    );
  };
  await show();
  const before = await save();
  await page.getByRole("button", { name: "黑衫", exact: true }).tap();
  await expect(page.locator("canvas")).toHaveAttribute("data-frame", "0");
  await page.getByRole("button", { name: "面部", exact: true }).tap();
  await page.getByRole("button", { name: "切换展厅灯光" }).tap();
  await expect(page.getByRole("button", { name: "切换展厅灯光" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  assert.equal(await save(), before);
  requests.length = 0;
  await show();
  assert.equal(await save(), before);
}

async function savedIronMan(page, requests) {
  await originalPlayer(page, false, undefined, {
    character: "ironman",
    experiences: ["field", "lake"],
    styles: { ironman: 0 },
  });
  const world = page.locator("#world");
  await page.goto(new URL("/?prefetch=0", origin).href);
  await playable(page);
  await expect(world).toHaveAttribute("data-hero", "Ironman");
  await expect(world).toHaveAttribute("data-outfit", "黑衫");
  await page.locator("#armor").tap();
  await expect(world).toHaveAttribute("data-outfit", "红金战甲");
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem("world-xmu:save:v1")).state.styles.ironman === 1,
  );
  suitRequests(requests, "ironman");
  assert(!requests.some((path) => path.includes("/showroom-")));
  requests.length = 0;
  await page.reload();
  await playable(page);
  await expect(world).toHaveAttribute("data-outfit", "红金战甲");
  await page.locator("#flight").tap();
  await expect(world).toHaveAttribute("data-pose", "Hover");
  await page.locator("#flight").tap();
  await expect(world).toHaveAttribute("data-travel", "walk", { timeout: 15000 });
  await expect(world).toHaveAttribute("data-outfit", "黑衫");
  suitRequests(requests, "ironman");
  assert(!requests.some((path) => path.includes("/showroom-")));
}

async function savedMech(page, requests) {
  await originalPlayer(page, false, undefined, {
    character: "changfeng",
    experiences: ["lake", "field"],
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      value: { effectiveType: "4g", saveData: true },
    });
  });
  const world = page.locator("#world");
  const module = /^\/assets\/changfeng-[\w-]+\.js$/;
  const tap = async (button) => {
    await page.locator("#pause").tap();
    await page.locator("#" + button).tap();
  };
  const response = page.waitForResponse(new URL(modelParts("changfeng")[0], origin).href);
  await page.goto(origin.href);
  await playable(page);
  await expect(world).toHaveAttribute("data-hero", "Changfeng");
  suitRequests(requests, "changfeng");
  const preloaded = await page
    .locator('link[rel="modulepreload"]')
    .evaluateAll((links) => links.map((link) => new URL(link.href).pathname));
  assert.equal(preloaded.filter((path) => module.test(path)).length, 1);
  await expect(page.locator('link[rel="preload"][as="fetch"]')).toHaveCount(0);
  modelCount(requests, "siming-gate", 1);
  await expect(world).toHaveAttribute("data-outfit", "霜刃");
  const immutable = (await response).headers()["cache-control"]?.includes("immutable");
  await chooseLook(page, "changfeng", 1);
  await expect(world).toHaveAttribute("data-outfit", "曜金");
  await chooseLook(page, "lanyu", 3);
  await expect(world).toHaveAttribute("data-outfit", "白鹭机甲");
  await chooseLook(page, "changfeng", 1);
  await expect(world).toHaveAttribute("data-outfit", "曜金");
  await page.locator("#flight").tap();
  await expect(world).toHaveAttribute("data-pose", "Hover");
  await tap("save");
  suitRequests(requests, "egret", "changfeng");
  assert.equal(requests.filter((path) => module.test(path)).length, 1);
  assert.ok(!requests.some((path) => path.includes("/flight-kit-")));
  requests.length = 0;
  await page.reload();
  await playable(page);
  await expect(world).toHaveAttribute("data-pose", "Hover");
  await expect(world).toHaveAttribute("data-outfit", "曜金");
  suitRequests(requests, "changfeng");
  assert.ok(!requests.some((path) => path.includes("/flight-kit-")));
  if (immutable) {
    for (const file of modelParts("changfeng")) {
      const size = await page.evaluate(
        (url) => performance.getEntriesByName(url).at(-1)?.transferSize,
        new URL(file, origin).href,
      );
      assert.equal(size, 0);
    }
  }
}

async function defaultWardrobe(page, requests) {
  await page.goto(origin.href);
  await playable(page);
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-hero", "Lanyu");
  await expect(world).toHaveAttribute("data-outfit", "海盐橙");
  suitRequests(requests, "lanyu-lite");
  await page.locator("#pause").tap();
  await page.locator("#wardrobeOpen").tap();
  await expect
    .poll(() => requests.filter((url) => modelParts("lanyu").includes(url)).length)
    .toBe(modelParts("lanyu").length);
  const wardrobe = page.locator("#wardrobe");
  await expect(wardrobe).toHaveAttribute("data-quality", "full");
  await wardrobe.locator('button[data-character="qingxian"]').tap();
  await wardrobe.locator('button[data-skin="1"]').tap();
  await page.locator("#wardrobeUse").tap();
  await expect(world).toHaveAttribute("data-hero", "Qingxian");
  await expect(world).toHaveAttribute("data-outfit", "青岚");
  suitRequests(requests, "lanyu-lite", "lanyu", "qingxian-lite", "qingxian");
}

async function driveAndRestore(page, requests) {
  const detail = Promise.withResolvers();
  await page.route(
    detailFile,
    async (route) => {
      await detail.promise;
      await route.fulfill({ body: "truncated" });
    },
    { times: 1 },
  );
  try {
    await atGate(page, requests);
    await page.locator("#enter").tap();
    await page.locator("#gas").waitFor();
  } finally {
    detail.resolve();
  }
  await fullCampus(page, requests, 2);
  assert.equal(await page.locator("#world").getAttribute("data-travel"), "car");
  await page.locator("#pause").tap();
  await page.locator("#save").tap();
  await expect(page.locator("#saveStatus")).toContainText("已保存", { timeout: 30000 });
  assert.ok(!requests.includes("/api/save"));
  requests.length = 0;
  await page.reload();
  await expect(page.locator("#saveStatus")).toContainText("已读取", { timeout: 30000 });
  await page.locator('#world[data-travel="car"]').waitFor();
  suitRequests(requests, "lanyu-lite");
}

async function changedRelease(page, requests) {
  const detail = Promise.withResolvers();
  await page.route(
    detailFile,
    async (route) => {
      await detail.promise;
      await route.fulfill({ status: 404, body: "" });
    },
    { times: 1 },
  );
  try {
    await atGate(page, requests);
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "传送到芙蓉湖", exact: true }).tap();
  } finally {
    detail.resolve();
  }
  const reload = page.locator("#mapHint").getByRole("button", { name: "刷新", exact: true });
  await reload.waitFor();
  // The map is open, but its recovery action must also survive on the HUD
  // if the player dismisses the map after losing the WebGL context.
  const refresh = page.locator("#status button");
  await expect(refresh).toHaveText("刷新");
  const context = await page.locator("#world").evaluateHandle((canvas) => {
    const extension = canvas.getContext("webgl2").getExtension("WEBGL_lose_context");
    if (!extension) throw Error("WebGL context loss simulation unavailable");
    const state = { extension, lost: false, restored: false };
    canvas.addEventListener("webglcontextlost", () => (state.lost = true), { once: true });
    canvas.addEventListener("webglcontextrestored", () => (state.restored = true), { once: true });
    extension.loseContext();
    return state;
  });
  await page.waitForFunction((state) => state.lost, context);
  await expect(refresh).toBeVisible();
  await context.evaluate((state) => state.extension.restoreContext());
  await page.waitForFunction((state) => state.restored, context);
  await context.dispose();
  await expect(refresh).toBeVisible();
  await expect(refresh).toHaveText("刷新");
  modelCount(requests, "siming-detail", 1, true);
  // Reload only on explicit user action. A page with new module URLs can
  // then recover the save and load a consistent pair of building layers.
  await Promise.all([page.waitForEvent("load"), reload.tap()]);
  await playable(page);
  await page.locator('#world[data-buildings="ready"]').waitFor();
  modelCount(requests, "siming-detail", 2, true);
}

async function staleScenery(page, requests) {
  const scenery = /\/assets\/scenery-[\w-]+\.js$/;
  await page.route(scenery, (route) => route.fulfill({ status: 404, body: "" }));
  await page.goto(origin.href, { waitUntil: "commit" });
  await playable(page);
  await page.locator('#world[data-buildings="error"]').waitFor();
  // The early gate remains usable even if a later release retired a chunk.
  await page.locator("#enter").tap();
  await page.locator("#gas").waitFor();
  await page.locator("#pause").tap();
  await page.locator("#save").tap();
  await page.locator("#collegeTour").tap();
  const reload = page.locator("#mapHint").getByRole("button", { name: "刷新", exact: true });
  await reload.waitFor();
  assert.ok(requests.some((file) => scenery.test(file)));
  assert.equal(requests.filter((path) => path === "/").length, 1);
  await page.unroute(scenery);
  await Promise.all([page.waitForEvent("load"), reload.tap()]);
  await playable(page);
  await page.locator('#world[data-travel="car"][data-buildings="ready"]').waitFor();
  assert.ok(!requests.includes("/api/save"));
}

async function staleSavedArea(page, requests) {
  await retiredGround(page, requests, areaFile);
}
async function staleSavedDistrict(page, requests) {
  await retiredGround(page, requests, detailFile);
}
async function retiredGround(page, requests, missing) {
  const state = {
    version: 1,
    player: { x: -539, z: -244, yaw: -1.17 },
    car: { x: -759.92, z: -514.71, yaw: 1.972 },
    driving: false,
    ...(missing === detailFile ? { flightY: 43 } : {}),
    view: -1.17,
    pitch: -0.069,
    visited: [0, 1],
  };
  const key = "world-xmu:save:v1";
  const save = JSON.stringify({ revision: 4, state });
  await page.addInitScript(
    ({ key, save }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, save);
    },
    { key, save },
  );
  // Retire exactly one content hash until the player chooses to refresh.
  let retired;
  await page.route(missing, (route) => {
    retired ??= route.request().url();
    return route.request().url() === retired
      ? route.fulfill({ status: 404, body: "" })
      : route.continue();
  });
  await page.goto(origin.href, { waitUntil: "commit" });
  const refresh = page.locator("#startup").getByRole("button", { name: "刷新", exact: true });
  await refresh.waitFor();
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  assert.equal(await page.evaluate((k) => localStorage.getItem(k), key), save);
  assert.ok(!requests.includes("/api/save"));
  assert(retired);
  if (missing === detailFile) modelCount(requests, "siming-detail", 1, true);
  else assert(!requests.some((path) => detailFile.test(path)));
  await page.unroute(missing);
  await Promise.all([page.waitForEvent("load"), refresh.tap()]);
  await playable(page);
  await expect(page.locator("#saveStatus")).toContainText("已读取", { timeout: 30000 });
  await page.locator('#world[data-buildings="ready"]').waitFor();
  assert.ok(!requests.includes("/api/save"));
  modelCount(requests, "siming-detail", missing === detailFile ? 2 : 1, true);
  if (missing === areaFile)
    assert(requests.filter((path) => path === new URL(retired).pathname).length >= 2);
}

async function distantLettering(page) {
  // The library's 1440-pixel texture contains individually labelled books.
  // Observe real paint calls without exposing any game state in the release.
  await page.addInitScript(() => {
    const proto = CanvasRenderingContext2D.prototype;
    const draw = proto.fillText;
    window.spinePaints = 0;
    proto.fillText = function (text, ...args) {
      if (text === "B84-0") window.spinePaints++;
      return draw.call(this, text, ...args);
    };
  });
  await page.goto(origin.href);
  await playable(page);
  await page.locator('#world[data-buildings="ready"]').waitFor();
  assert.equal(await page.evaluate(() => window.spinePaints), 0);
  await page.goto(new URL("/?place=海韵学生公寓图书馆&angle=4", origin).href);
  await playable(page);
  assert.equal(await page.evaluate(() => window.spinePaints), 1);
  await page.goto(new URL("/?place=艺术学院&angle=1", origin).href);
  await playable(page);
  await page.waitForFunction(() =>
    [...document.fonts].some(
      (face) => face.family === "ArtsInscription" && face.status === "loaded",
    ),
  );
}

// A sports photo samples the height grid as the guide module is evaluated.
// Check the rendered camera, since an underground photo still has a valid title.
async function sportsCamera(page, name, x, z) {
  await page.addInitScript(
    ([cx, cz]) => {
      const gl = WebGL2RenderingContext.prototype;
      const set = gl.uniform3f;
      gl.uniform3f = function (location, x, y, z) {
        if (Math.abs(x - cx) < 0.01 && Math.abs(z - cz) < 0.01) window.sportsCameraY = y;
        return set.call(this, location, x, y, z);
      };
    },
    [x, z],
  );
  await page.goto(new URL("/?place=" + encodeURIComponent(name), origin).href);
  await playable(page);
  return page.evaluate(() => window.sportsCameraY);
}

async function directGolfPhoto(page) {
  const height = await sportsCamera(page, "高尔夫球场", -82.8, -680.8);
  await expect(page.locator("#sceneName")).toHaveText("高尔夫教学练习场");
  // The first camera is at eye level above the 52 m practice gallery.
  assert.ok(height > 53 && height < 55, "Golf camera elevation: " + height);
}

async function directHaiyunPhoto(page) {
  const height = await sportsCamera(page, "棒垒球场", 1209.529, -697.187);
  await expect(page.locator("#caption")).toContainText("1 / 5");
  // The field tour starts 1.72 m above the north terrace, after grading.
  assert.ok(Math.abs(height - 19.119) < 0.02, "Haiyun camera elevation: " + height);
}

async function sportsDirectory(page, requests) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", { value: { saveData: true } });
  });
  await page.goto(origin.href);
  await playable(page);
  await page.locator("#pause").tap();
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "gate");
  const directory = /\/bird-view-[\w-]+\.js$/;
  assert.ok(!requests.some((path) => directory.test(path) || detailFile.test(path)));
  // The atlas stays open underneath the directory. It should show the
  // full elevation bands as soon as the district joins the scene.
  const atlas = () => page.locator("#atlas").evaluate((canvas) => canvas.toDataURL());
  const gate = await atlas();
  await page.locator("#sportsTour").tap();
  await expect(page.locator("#birdFilter")).toHaveValue("运动", { timeout: 15000 });
  assert.ok((await atlas()) !== gate, "Open atlas still uses the gate terrain");
  await page.locator("#birdSearch").fill("高尔夫球场");
  await page.locator("#birdList [data-key=b390057]").tap();
  await page.locator("#birdWalk").tap();
  await expect(page.locator("#location")).toHaveText("高尔夫教学练习场");
  assert.equal(requests.filter((path) => directory.test(path)).length, 1);
  modelCount(requests, "siming-detail", 1);
}

async function guidedView(page, requests) {
  const detail = Promise.withResolvers();
  await page.route(detailFile, async (route) => {
    await detail.promise;
    await route.continue();
  });
  try {
    await Promise.all([
      page.waitForRequest(detailFile),
      page.goto(new URL("/?college=law", origin).href, { waitUntil: "commit" }),
    ]);
    assert.equal(await page.evaluate(() => performance.getEntriesByName("xmu-playable").length), 0);
  } finally {
    detail.resolve();
  }
  await playable(page);
  await fullCampus(page, requests, 1);
  await page.locator("#sceneName").filter({ hasText: "法学院" }).waitFor();
}

const districtShaders = /\/district-shaders-[\w-]+\.js$/;

async function slowShaderImport(page, requests) {
  const held = Promise.withResolvers();
  await page.route(districtShaders, async (route) => {
    await held.promise;
    await route.continue();
  });
  try {
    await page.goto(origin.href, { waitUntil: "commit" });
    await playable(page);
    await fullCampus(page, requests, 1);
    assert.equal(requests.filter((path) => districtShaders.test(path)).length, 1);
  } finally {
    held.resolve();
  }
  await page.locator("#enter").tap();
  await page.locator("#gas").waitFor();
}

async function trainingDock(page, requests) {
  // Direct links must start the dock transfer before the district finishes.
  const detail = Promise.withResolvers();
  await page.route(detailFile, async (route) => {
    await detail.promise;
    await route.continue();
  });
  try {
    await Promise.all([
      page.waitForRequest(/\/watersports-[a-f0-9]{16}\.bin$/),
      page.goto(new URL("/?place=情人谷水上训练基地&angle=3", origin).href, {
        waitUntil: "commit",
      }),
    ]);
  } finally {
    detail.resolve();
  }
  await playable(page);
  await fullCampus(page, requests, 1);
  assert.equal(await page.locator("#world").getAttribute("data-watersports"), "ready");
  assert.ok(!requests.some((path) => districtShaders.test(path)));
  modelCount(requests, "watersports", 1);
  assert.match(await page.locator("#caption").textContent(), /3 \/ 4\s+情人谷水上训练基地/);
  await page.getByRole("button", { name: "从浮桥出发" }).tap();
  await page.locator("#viewfinder").waitFor({ state: "hidden" });
  await page.locator("#hud").waitFor();
  await page.locator('#world[data-travel="walk"]').waitFor();
}

async function offlineOverview(page) {
  const home = new URL("/campus", origin).href;
  const ready = page.locator('#viewer[data-stage="ready"]');
  const [white] = await Promise.all([
    page.waitForResponse(/\/campus-white-[a-f0-9]{16}\.bin$/),
    page.goto(home),
  ]);
  await ready.waitFor();
  // Keep the real HTTP cache active. Playwright routing disables it.
  await page.addInitScript(() => {
    const mode = sessionStorage.getItem("connection");
    if (!mode) return;
    Object.defineProperty(navigator, "onLine", { value: false });
    const read = window.fetch;
    window.fetch = (file, options) => {
      if (
        String(file).includes("/campus-overview-") ||
        (mode === "empty" && String(file).includes("/campus-white"))
      )
        return Promise.reject(new TypeError("Offline"));
      return read(file, options);
    };
  });
  await page.evaluate(() => sessionStorage.setItem("connection", "cached"));
  await page.reload();
  await ready.waitFor({ timeout: 5000 });
  assert.equal(await page.locator("#status").isHidden(), true);
  if (white.headers()["cache-control"]?.includes("immutable")) {
    const transfer = await page.evaluate(
      (url) => performance.getEntriesByName(url).at(-1)?.transferSize,
      white.url(),
    );
    assert.equal(transfer, 0);
  }
  await page.evaluate(() => sessionStorage.setItem("connection", "empty"));
  await page.reload();
  const refresh = page.locator("#status").getByRole("button", { name: "刷新" });
  await refresh.waitFor({ timeout: 5000 });
  await page.evaluate(() => sessionStorage.removeItem("connection"));
  await Promise.all([page.waitForEvent("load"), refresh.tap()]);
  await ready.waitFor();
}

async function suspendedFrames(page) {
  // Background tabs can load assets while all frame callbacks are frozen.
  await page.addInitScript(() => {
    Object.defineProperty(document, "hidden", { value: true });
    window.requestAnimationFrame = () => 0;
  });
  for (const [path, dependency] of [
    ["/?place=情人谷水上训练基地&angle=3", /\/scene-guide-[\w-]+\.js$/],
    ["/campus?mode=sandbox", /\/campus-site-[a-f0-9]{16}\.bin$/],
  ]) {
    await Promise.all([
      page.waitForRequest(dependency, { timeout: 10000 }),
      page.goto(new URL(path, origin).href),
    ]);
  }
}

async function pauseTerrain(page, requests) {
  const part = /\/campus-site-[a-f0-9]{16}\.bin$/;
  const resume = Promise.withResolvers();
  await page.route(part, async (route) => {
    await resume.promise;
    await route.continue();
  });
  let count;
  try {
    await Promise.all([
      page.waitForRequest(part),
      page.goto(new URL("/campus?mode=sandbox", origin).href),
    ]);
    await page.locator("#white").tap();
    await page.locator('#viewer[data-stage="ready"]').waitFor();
    count = requests.filter((path) => part.test(path)).length;
    assert.ok(count > 0 && count <= 8);
  } finally {
    resume.resolve();
  }
  await page.waitForFunction(
    (n) =>
      performance.getEntriesByType("resource").filter((e) => e.name.includes("/campus-site-"))
        .length >= n,
    count,
  );
  // Let the buffered responses finish their integrity checks in white mode.
  await page.locator("#plus").tap();
  await page.locator("#minus").tap();
  assert.equal(requests.filter((path) => part.test(path)).length, count);
  await page.locator("#color").tap();
  await page.locator('#viewer[data-stage="ready"]').waitFor();
  assert.equal(await page.locator("#viewer").getAttribute("data-tree-instances"), "5202");
  assert.equal(requests.filter((path) => part.test(path)).length, modelParts("campus-site").length);
}

async function staleTerrain(page, requests) {
  const part = /\/campus-site-[a-f0-9]{16}\.bin$/;
  let missing;
  await page.route(
    part,
    (route) => {
      missing = new URL(route.request().url()).pathname;
      return route.fulfill({ status: 404, body: "" });
    },
    { times: 1 },
  );
  await page.goto(new URL("/campus?mode=sandbox", origin).href);
  await page.locator('#viewer[data-stage="error"]').waitFor();
  assert.ok(missing);
  await refreshTerrain(page, requests, missing);
}

async function staleTerrainDecoder(page, requests) {
  // Only the fallback needs this module. Simulate worker rejection and a
  // release between interactive overview and the final terrain decode.
  const decoder = /\/site-transfer-[\w-]+\.js$/;
  await page.context().route(/\/model-worker-[\w-]+\.js$/, (route) => route.abort("failed"));
  await page.route(decoder, (route) => route.fulfill({ status: 404, body: "" }), { times: 1 });
  await page.goto(new URL("/campus?mode=sandbox", origin).href);
  await page.locator('#viewer[data-stage="error"]').waitFor();
  const missing = requests.find((path) => decoder.test(path));
  assert.ok(missing);
  assert.equal(
    requests.filter((path) => path.includes("/campus-site-")).length,
    modelParts("campus-site").length,
  );
  await refreshTerrain(page, requests, missing);
}

async function refreshTerrain(page, requests, missing) {
  const pieces = () => requests.filter((path) => path.includes("/campus-site-")).length;
  const received = pieces();
  assert.equal(requests.filter((path) => path === missing).length, 1);
  const zoom = await page.locator("#scale").getAttribute("style");
  await page.locator("#plus").tap();
  await page.waitForFunction(
    (old) => document.querySelector("#scale").getAttribute("style") !== old,
    zoom,
  );
  // Switching layers must not restart an obsolete 70 MB manifest.
  await page.locator("#white").tap();
  await page.locator('#viewer[data-stage="ready"]').waitFor();
  await page.locator("#color").tap();
  assert.equal(await page.locator("#viewer").getAttribute("data-stage"), "error");
  assert.equal(requests.filter((path) => path === missing).length, 1);
  assert.equal(pieces(), received);
  // The overview stays usable until the visitor explicitly reloads.
  const reload = page.locator("#stream").getByRole("button", { name: "刷新", exact: true });
  await Promise.all([page.waitForEvent("load"), reload.tap()]);
  await page.locator('#viewer[data-stage="ready"]').waitFor();
  assert.equal(requests.filter((path) => path === missing).length, 2);
  assert.equal(await page.locator("#viewer").getAttribute("data-tree-instances"), "5202");
}

async function sandbox(page, requests) {
  let failed,
    blocked = 0;
  const pieces = new Map();
  await page.route(/\/campus-site-[a-f0-9]{16}\.bin$/, async (route) => {
    const url = route.request().url();
    pieces.set(url, (pieces.get(url) ?? 0) + 1);
    if (!failed) {
      failed = url;
      return route.abort("connectionreset");
    }
    await route.continue();
  });
  // Fail the actual worker script before it can take ownership of the buffer.
  await page.context().route(/\/model-worker-[\w-]+\.js$/, (route) => {
    if (!pieces.size) return route.continue();
    blocked++;
    return route.abort("connectionreset");
  });
  await page.goto(new URL("/campus?mode=sandbox", origin).href);
  const viewer = page.locator("#viewer");
  const initial = await page.locator("#scale").getAttribute("style");
  await page.locator("#plus").tap();
  await page.waitForFunction(
    (old) => document.querySelector("#scale").getAttribute("style") !== old,
    initial,
  );
  const zoom = await page.locator("#scale").getAttribute("style");
  await page.locator('#viewer[data-stage="ready"],#viewer[data-stage="error"]').waitFor();
  assert.equal(await viewer.getAttribute("data-stage"), "ready");
  assert.equal(await page.locator("#scale").getAttribute("style"), zoom);
  assert.equal(await viewer.getAttribute("data-tree-instances"), "5202");
  assert.equal(blocked, 1);
  assert.equal(pieces.size, modelParts("campus-site").length);
  for (const [url, count] of pieces) assert.equal(count, url === failed ? 2 : 1, url);
  assert.ok(!requests.includes("/assets/campus-site.glb"));
  await page.locator("#white").tap();
  await page.locator('#viewer[data-stage="ready"]').waitFor();
  modelCount(requests, "campus-white", 1);
  await page.locator("#color").tap();
  assert.equal(await viewer.getAttribute("data-stage"), "ready");
}

async function travelPreparation(page, requests) {
  const optional = /\/(viewpoints|scene-guide|slope-map|desktop|monuments|images)-[\w-]+\.js$/;
  await page.goto(origin.href);
  await playable(page);
  await page.locator('#world[data-buildings="ready"]').waitFor();
  assert.ok(!requests.some((path) => optional.test(path)));
  const early = await page.evaluate(() => {
    const ready = performance.getEntriesByName("xmu-playable")[0].startTime;
    return performance
      .getEntriesByType("resource")
      .filter((entry) => entry.startTime < ready)
      .map((entry) => new URL(entry.name).pathname);
  });
  assert.ok(
    !early.some((path) =>
      /\/(siming-detail|ground|terrain\d+|scenery|districts|east|seafront|gardens|reservoir-bank|colleges|model-worker)-/.test(
        path,
      ),
    ),
  );
  await page.locator("#pause").tap();
  await expect.poll(() => requests.filter((file) => optional.test(file)).length).toBe(3);
  await expect
    .poll(() => requests.filter((file) => /\/slope-map-[\w-]+\.css$/.test(file)).length)
    .toBe(1);
  // Preparation must neither display the tools nor evaluate the slope survey.
  assert.equal(await page.locator("#slopeMap").count(), 0);
  assert.ok(await page.locator("#viewfinder").isHidden());
  await page.locator("#collegeTour").tap();
  await page.locator("#viewfinder").waitFor();
  assert.equal(requests.filter((file) => optional.test(file)).length, 3);
  assert.equal(requests.filter((file) => file === "/api/save").length, 0);
}

async function approach(page, requests, conserve) {
  const dock = modelParts("watersports");
  const starts = [];
  await page.addInitScript((conserve) => {
    const state = {
      version: 1,
      player: { x: -650, z: -514, yaw: 1.972 },
      car: { x: -759.92, z: -514.71, yaw: 1.972 },
      driving: false,
      view: 1.972,
      pitch: -0.069,
      visited: [0, 1],
    };
    localStorage.setItem("world-xmu:save:v1", JSON.stringify({ revision: 4, state }));
    Object.defineProperty(navigator, "connection", {
      value: { saveData: conserve, effectiveType: "4g" },
    });
    const original = window.fetch;
    window.dockReads = [];
    window.fetch = (file, options) => {
      if (String(file).includes("/watersports-"))
        window.dockReads.push({
          ready: performance.getEntriesByName("xmu-playable").length,
          priority: options?.priority,
        });
      return original(file, options);
    };
  }, conserve);
  // Route interception disables HTTP caching. Reusing a speculative request
  // must also work when the user travels before the last response arrives.
  const pending = Promise.withResolvers();
  await page.route(/\/watersports-[a-f0-9]{16}\.bin$/, async (route) => {
    starts.push(new URL(route.request().url()).pathname);
    await pending.promise;
    await route.continue();
  });
  try {
    await page.goto(origin.href);
    await playable(page);
    await expect(page.locator("#saveStatus")).toContainText("已读取");
    if (!conserve) await expect.poll(() => starts.length).toBe(dock.length);
    await page.locator("#pause").tap();
    assert.equal(starts.length, conserve ? 0 : dock.length);
    assert.equal(await page.locator("#world").getAttribute("data-watersports"), null);
    await page.getByRole("button", { name: "传送到水上运动中心", exact: true }).tap();
    await page.locator('#world[data-watersports="loading"]').waitFor();
  } finally {
    pending.resolve();
  }
  await page.locator('#world[data-watersports="ready"]').waitFor();
  modelCount(requests, "watersports", 1);
  const reads = await page.evaluate(() => window.dockReads);
  assert.deepEqual(
    reads,
    dock.map(() => ({ ready: 1, priority: conserve ? "high" : "low" })),
  );
}
const warmDock = (page, requests) => approach(page, requests, false);
const conserveData = (page, requests) => approach(page, requests, true);

async function referenceImages(page, requests) {
  await page.goto(new URL("/campus", origin).href);
  await page.locator('#viewer[data-stage="ready"]').waitFor();
  assert.ok(!requests.some((url) => /\/(projection-|seedream-|images-)/.test(url)));
  await page.locator("#places").selectOption("songen");
  await page.locator("#sheet").click();
  const image = page.locator("#picture");
  await image.waitFor();
  const projection = await image.getAttribute("src");
  assert.ok(projection.startsWith("blob:"));
  assert.ok(await image.evaluate((i) => i.complete && i.naturalWidth > 0));
  assert.ok(requests.some((url) => /\/projection-songen-[a-f0-9]{16}\.part$/.test(url)));
  assert.equal(await page.locator("#seedream").count(), 0);
  await page.keyboard.press("Escape");
  await expect.poll(() => image.getAttribute("src")).toBeNull();
  await page.locator("#sheet").click();
  await image.waitFor();
  assert.notEqual(await image.getAttribute("src"), projection);
  assert.ok(await image.evaluate((i) => i.complete && i.naturalWidth > 0));
  assert.ok(!requests.some((url) => /seedream|jimeng|not-code|data\/survey/i.test(url)));
  await page.keyboard.press("Escape");
  await expect.poll(() => image.getAttribute("src")).toBeNull();
}

// A connection lost at the gate may stay offline well beyond all ordinary
// retry delays. A successful sibling is retained throughout the wait.
async function reconnectAtGate(page) {
  await page.addInitScript(() => {
    let online = true;
    Object.defineProperty(navigator, "onLine", { get: () => online });
    window.resumeNetwork = () => {
      online = true;
      window.dispatchEvent(new Event("online"));
    };
    const original = window.fetch;
    window.gateCalls = [];
    window.fetch = (path, options) => {
      if (/\/(lanyu-lite|egret|hero|siming-gate)-/.test(path)) {
        window.gateCalls.push(path);
        if (
          path.includes("/siming-gate-") &&
          window.gateCalls.filter((x) => x === path).length === 1
        ) {
          online = false;
          return Promise.reject(new TypeError("offline"));
        }
      }
      return original(path, options);
    };
  });
  await page.goto(origin.href);
  await page.waitForFunction(() => navigator.onLine === false && window.gateCalls.length >= 2);
  // The original backoffs are 250 and 500 ms. No retry should fire offline.
  await page.waitForTimeout(900);
  await playable(page);
  await expect(page.locator("#world")).toHaveAttribute("data-gate", "loading");
  assert.equal(
    await page.evaluate(() => window.gateCalls.length),
    1 + modelParts("lanyu-lite").length,
  );
  await page.evaluate(() => window.resumeNetwork());
  await expect(page.locator("#world")).toHaveAttribute("data-gate", "ready");
  const calls = await page.evaluate(() => window.gateCalls);
  suitRequests(calls, "lanyu-lite");
  modelCount(calls, "siming-gate", 2);
}

// Open the menu between installing input handlers and drawing the first
// frame. Resume after the last response, while the district is assembling.
async function earlyDesktopMenu(page, requests) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", { value: { effectiveType: "4g" } });
    const observer = new MutationObserver(() => {
      if (document.getElementById("hud")?.hidden !== false) return;
      observer.disconnect();
      document.getElementById("world").addEventListener(
        "districtdownload",
        () => {
          performance.mark("test-download");
          document.getElementById("resume").click();
        },
        { once: true },
      );
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", key: "Escape" }));
      // While the welcome form owns the keyboard, Escape must not open the
      // game menu. Invoke the control directly to exercise the same race.
      if (document.getElementById("menu").open) throw Error("Shortcut escaped the welcome screen");
      document.getElementById("pause").click();
      document.getElementById("bike").dispatchEvent(new PointerEvent("pointerenter"));
      document.getElementById("flight").dispatchEvent(new FocusEvent("focus"));
      document.getElementById("busOpen").click();
    });
    observer.observe(document, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
  });
  await page.goto(origin.href, { waitUntil: "commit" });
  await playable(page);
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-quality", "high");
  await expect(world).toHaveAttribute("data-materials", "ready", { timeout: 15000 });
  await fullCampus(page, requests, 1);
  const [download, play, first] = await page.evaluate(() => [
    performance.getEntriesByName("test-download")[0].startTime,
    performance.getEntriesByName("xmu-playable")[0].startTime,
    performance
      .getEntriesByType("resource")
      .find((r) => /\/materials\/(surfaces|relief)-/.test(r.name)).startTime,
  ]);
  assert.ok(download <= play && play <= first);
  // The early navigation is intentional. Pointer hints must wait for play.
  const gear = /\/(?:moto|flight-kit)-[\w-]+\.js$/;
  assert.ok(!requests.some((file) => gear.test(file)));
  await page.locator("#bike").dispatchEvent("pointerenter");
  await page.locator("#flight").dispatchEvent("focus");
  await expect.poll(() => requests.filter((file) => /\/moto-/.test(file)).length).toBe(1);
  // The default pilot wears a jetpack. A post-entry focus can now warm the
  // parachute kit. The earlier focus above must never start this transfer.
  await expect.poll(() => requests.filter((file) => file.includes("/flight-kit-")).length).toBe(1);
  await expect(page.locator("#busMap")).not.toBeVisible();
}

// The last district response releases the network for textures. A slow
// model worker must not delay those downloads or block the entrance.
async function desktopAtlasOrder(page, requests) {
  const texture = /\/materials\/(surfaces|relief)-/;
  const district = Promise.withResolvers();
  await page.route(detailFile, async (route) => {
    await district.promise;
    await route.continue();
  });
  await page.addInitScript(() => {
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (model, ...args) {
      if (model?.encoding !== "siming") return send.call(this, model, ...args);
      window.finishDistrict = () => send.call(this, model, ...args);
    };
  });
  try {
    await atGate(page, requests);
    const others = modelParts("siming-detail").slice(1);
    await page.waitForFunction(
      (list) =>
        list.every((path) => performance.getEntriesByName(new URL(path, location).href).length),
      others,
    );
    assert.ok(!requests.some((path) => texture.test(path)));
  } finally {
    district.resolve();
  }
  await page.waitForFunction(() => !!window.finishDistrict);
  try {
    await expect.poll(() => requests.some((path) => texture.test(path))).toBe(true);
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "gate");
    await page.keyboard.press("e");
    await expect(page.locator("#world")).toHaveAttribute("data-travel", "car");
  } finally {
    await page.evaluate(() => window.finishDistrict());
  }
  await fullCampus(page, requests, 1);
  await expect(page.locator("#world")).toHaveAttribute("data-materials", "ready", {
    timeout: 15000,
  });
  const files = requests.filter((path) => texture.test(path));
  assert.equal(files.length, new Set(files).size);
  assert.ok(!files.some((path) => path.includes("-flight-")));
  await expect(page.locator("#world")).toHaveAttribute("data-material-detail", "full");
}

// When a high-quality sunset is on screen, its single sky tile is part of
// the selected scene. A slow connection must not wake unrelated atlases.
async function selectedSunset(page, requests) {
  await page.addInitScript(() => {
    localStorage.setItem("world-xmu:graphics:v1", "high");
    const network = Object.assign(new EventTarget(), { saveData: true, effectiveType: "3g" });
    Object.defineProperty(navigator, "connection", { value: network });
    performance.setResourceTimingBufferSize(4000);
    let hidden = false;
    Object.defineProperty(document, "hidden", { get: () => hidden });
    window.hideLake = (value) => {
      hidden = value;
      document.dispatchEvent(new Event("visibilitychange"));
    };
    window.setSkyNetwork = (saveData, effectiveType) => {
      Object.assign(network, { saveData, effectiveType });
      network.dispatchEvent(new Event("change"));
    };
  });
  await page.goto(new URL("/?flight=furong", origin).href);
  await playable(page);
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-quality", "high");
  await expect(world).toHaveAttribute("data-travel", "jet");
  const tiles = () => requests.filter((path) => path.includes("/materials/"));
  await page.evaluate(() => window.setSkyNetwork(true, "4g"));
  await page.waitForTimeout(350);
  assert.deepEqual(tiles(), []);
  await page.evaluate(() => window.setSkyNetwork(false, "2g"));
  await page.waitForTimeout(350);
  assert.deepEqual(tiles(), []);
  await page.evaluate(() => window.setSkyNetwork(false, "3g"));
  const sky = /\/materials\/sunset-v1-[a-f0-9]{16}\.part$/;
  await expect.poll(() => tiles().filter((path) => sky.test(path)).length).toBe(1);
  assert.equal(tiles().length, 1);
  await page.evaluate(() => window.setSkyNetwork(false, "4g"));
  await expect(world).toHaveAttribute("data-materials", "ready", { timeout: 15000 });
  assert.equal(tiles().filter((path) => sky.test(path)).length, 1);
  const maps = () => tiles().filter((path) => /\/(surfaces|relief)-v1-/.test(path));
  await expect(world).toHaveAttribute("data-material-detail", "flight");
  const flight = maps();
  assert.equal(flight.length, 2);
  for (const name of ["surfaces", "relief"])
    assert.ok(flight.some((path) => path.includes("/" + name + "-v1-flight-")));
  const bytes = await page.evaluate(
    (paths) =>
      paths.map(
        (path) => performance.getEntriesByName(new URL(path, location).href)[0].encodedBodySize,
      ),
    flight,
  );
  assert.ok(bytes.every((size) => size > 0) && bytes[0] + bytes[1] <= 150000);

  // Flight controls must still work while the full-resolution maps wait.
  await page.evaluate(() => window.setSkyNetwork(false, "3g"));
  await page.keyboard.down("q");
  try {
    await expect(world).toHaveAttribute("data-travel", "water", { timeout: 12000 });
  } finally {
    await page.keyboard.up("q");
  }
  await page.evaluate(() => {
    window.hideLake(true);
    window.setSkyNetwork(false, "4g");
  });
  await page.waitForTimeout(350);
  assert.deepEqual(maps(), flight);
  await expect(world).toHaveAttribute("data-material-detail", "flight");
  await page.evaluate(() => window.hideLake(false));
  await expect(world).toHaveAttribute("data-material-detail", "full", { timeout: 15000 });
  await expect(world).toHaveAttribute("data-materials", "ready");
  const full = maps();
  assert.ok(full.some((path) => /\/surfaces-v1-[a-f0-9]{16}\.part$/.test(path)));
  assert.ok(full.some((path) => /\/relief-v1-[a-f0-9]{16}\.part$/.test(path)));
  assert.equal(full.length, new Set(full).size);
}

// A connection can disappear during the first full-sized transfer. The
// two small textures must survive until a complete replacement is ready.
async function shoreReconnect(page, requests) {
  await page.addInitScript(() => {
    localStorage.setItem("world-xmu:graphics:v1", "high");
    Object.defineProperty(navigator, "connection", {
      value: Object.assign(new EventTarget(), { effectiveType: "4g" }),
    });
    let online = true;
    Object.defineProperty(navigator, "onLine", { get: () => online });
    window.lakeConnection = (value) => {
      online = value;
      window.dispatchEvent(new Event(value ? "online" : "offline"));
    };
  });
  const color = /\/surfaces-v1-[a-f0-9]{16}\.part$/;
  const relief = /\/relief-v1-[a-f0-9]{16}\.part$/;
  await page.route(
    color,
    async (route) => {
      await page.evaluate(() => window.lakeConnection(false));
      await route.abort("internetdisconnected");
    },
    { times: 1 },
  );
  await page.goto(new URL("/?flight=furong", origin).href);
  await playable(page);
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-material-detail", "flight", { timeout: 15000 });
  await page.keyboard.down("w");
  try {
    await page.waitForEvent("requestfailed", {
      predicate: (request) => color.test(request.url()),
      timeout: 18000,
    });
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForTimeout(450);
  assert.ok(!requests.some((path) => relief.test(path)));
  await expect(world).toHaveAttribute("data-travel", "jet");
  await expect(world).toHaveAttribute("data-material-detail", "flight");
  await expect(world).toHaveAttribute("data-materials", "ready");
  await page.evaluate(() => window.lakeConnection(true));
  await expect(world).toHaveAttribute("data-material-detail", "full", { timeout: 15000 });
  assert.ok(requests.some((path) => relief.test(path)));
}

async function desktopDataSaver(page, requests) {
  await page.addInitScript(() => {
    const network = Object.assign(new EventTarget(), { saveData: true, effectiveType: "4g" });
    Object.defineProperty(navigator, "connection", { value: network });
    window.changeNetwork = (saveData, effectiveType) => {
      Object.assign(network, { saveData, effectiveType });
      network.dispatchEvent(new Event("change"));
    };
  });
  await page.goto(origin.href);
  await playable(page);
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-quality", "high");
  const background = () =>
    requests.filter((path) =>
      /\/(ground|terrain\d+|scenery|siming-detail|images)-|\/materials\//.test(path),
    );
  await page.waitForTimeout(350);
  assert.deepEqual(background(), []);
  await page.evaluate(() => window.changeNetwork(false, "3g"));
  await page.waitForTimeout(350);
  assert.deepEqual(background(), []);
  await expect(world).toHaveAttribute("data-buildings", "gate");
  // Neither a reload nor a user action is needed on a better connection.
  await page.evaluate(() => window.changeNetwork(false, "4g"));
  await fullCampus(page, requests, 1);
  await expect(world).toHaveAttribute("data-materials", "ready", { timeout: 15000 });
  assert.ok(background().some((file) => file.includes("/materials/")));
  assert.equal(background().filter((file) => file.includes("/ground-")).length, 1);
}

async function stationaryDataSaver(page, requests) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      value: { saveData: true, effectiveType: "4g" },
    });
  });
  await page.goto(origin.href);
  await playable(page);
  await page.locator("#pause").tap();
  await page.locator("#menu").waitFor();
  await page.waitForTimeout(650);
  assert.ok(
    !requests.some((path) =>
      /\/(scenery|terrain[0-9]+|siming-detail|slope-map|viewpoints|scene-guide|bird-view|aerial-forest)-/.test(
        path,
      ),
    ),
  );
  assert.ok(!requests.some((path) => districtShaders.test(path)));
  // A real request for another location must still work on a metered link.
  await page.getByRole("button", { name: "传送到芙蓉湖", exact: true }).tap();
  await fullCampus(page, requests, 1);
  await page.locator("#menu").waitFor({ state: "hidden" });
}

async function aerialMap(page, requests) {
  const aerial = /\/bird-view-[\w-]+\.js$/;
  await page.goto(origin.href);
  await playable(page);
  await page.locator('#world[data-buildings="ready"]').waitFor();
  assert.ok(!requests.some((file) => aerial.test(file) || /\/aerial-forest-/.test(file)));
  await page.locator("#pause").tap();
  await page.locator("#birdOpen").focus();
  await expect.poll(() => requests.filter((file) => aerial.test(file)).length).toBe(1);
  await expect
    .poll(() => requests.filter((file) => /\/bird-view-[\w-]+\.css$/.test(file)).length)
    .toBe(1);
  assert.equal(await page.locator("#bird").count(), 0);
  await page.locator("#birdOpen").tap();
  await page.locator("#bird").waitFor();
  await page.locator("#world[data-grove]").waitFor();
  assert.equal(requests.filter((file) => aerial.test(file)).length, 1);
  assert.equal(requests.filter((file) => /\/bird-view-[\w-]+\.css$/.test(file)).length, 1);
  assert.ok(!requests.some((file) => /\/(watersports|luxun|chen-jiageng)-/.test(file)));
}

async function travelGear(page, requests) {
  await originalPlayer(page);
  const vehicle = /\/moto-[\w-]+\.js$/;
  const flight = /\/flight-kit-[\w-]+\.js$/;
  const surf = /\/surf-[\w-]+\.js$/;
  const ready = Promise.withResolvers();
  await page.route(vehicle, async (route) => {
    await ready.promise;
    await route.continue();
  });
  const world = page.locator("#world");
  try {
    await page.goto(origin.href);
    await playable(page);
    await page.locator('#world[data-buildings="ready"]').waitFor();
    assert.ok(!requests.some((path) => vehicle.test(path) || flight.test(path) || surf.test(path)));
    await Promise.all([page.waitForRequest(vehicle), page.keyboard.press("b")]);
    await expect(world).toHaveAttribute("data-travel", "bike");
    await expect(world).toHaveAttribute("data-motorcycle", "chassis");
    await expect(world).toHaveAttribute("data-pose", "Bike");
    // A slow equipment fetch must not trap a player who dismounts.
    await page.keyboard.press("b");
    await expect(world).toHaveAttribute("data-travel", "walk");
  } finally {
    ready.resolve();
  }
  await expect(world).toHaveAttribute("data-pose", "Idle");
  await page.keyboard.press("b");
  await expect(world).toHaveAttribute("data-pose", "Bike");
  await expect(world).toHaveAttribute("data-motorcycle", "ready");
  assert.equal(requests.filter((path) => vehicle.test(path)).length, 1);
  assert.ok(!requests.some((path) => flight.test(path) || surf.test(path)));
  await page.locator("#pause").tap();
  await page.locator("#save").tap();
  const resume = Promise.withResolvers();
  await page.unroute(vehicle);
  await page.route(vehicle, async (route) => {
    await resume.promise;
    await route.continue();
  });
  try {
    await Promise.all([page.waitForRequest(vehicle), page.reload({ waitUntil: "commit" })]);
    await playable(page);
    assert.equal(await world.getAttribute("data-pose"), "Bike");
    await expect(world).toHaveAttribute("data-motorcycle", "chassis");
  } finally {
    resume.resolve();
  }
  await expect(world).toHaveAttribute("data-motorcycle", "ready");
  assert.equal(requests.filter((path) => vehicle.test(path)).length, 2);
  await page.keyboard.press("f");
  await expect.poll(() => requests.filter((path) => flight.test(path)).length).toBe(1);
  assert.ok(!requests.some((path) => surf.test(path)));
  assert.ok(!requests.includes("/api/save"));
}

async function shorePreparation(page, requests) {
  const surf = /\/surf-[\w-]+\.js$/;
  await page.goto(origin.href);
  await playable(page);
  await page.locator('#world[data-buildings="ready"]').waitFor();
  assert.ok(!requests.some((path) => surf.test(path)));
  await page.locator("#pause").tap();
  await page.getByRole("button", { name: "传送到芙蓉湖", exact: true }).tap();
  await page.locator("#menu").waitFor({ state: "hidden" });
  await expect.poll(() => requests.filter((path) => surf.test(path)).length).toBe(1);
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await page.keyboard.down("w");
  try {
    await page.locator('#world[data-pose="Surf"]').waitFor({ timeout: 8000 });
  } finally {
    await page.keyboard.up("w");
  }
  assert.equal(requests.filter((path) => surf.test(path)).length, 1);
  assert.ok(!requests.some((path) => /\/(moto|flight-kit)-/.test(path)));
}

async function directAerial(page, requests) {
  const response = Promise.withResolvers();
  const file = /\/bird-view-[\w-]+\.js$/;
  await page.route(file, async (route) => {
    await response.promise;
    await route.continue();
  });
  try {
    await page.goto(new URL("/?place=思明鸟瞰&site=s389684", origin).href, { waitUntil: "commit" });
    await page.locator('#world[data-buildings="ready"]').waitFor({ state: "attached" });
    await expect(page.locator("#welcome")).toBeVisible();
    await expect(page.locator("#world")).toBeHidden();
    await expect.poll(() => requests.some((path) => file.test(path))).toBe(true);
    assert.equal(await page.evaluate(() => performance.getEntriesByName("xmu-playable").length), 0);
  } finally {
    response.resolve();
  }
  await playable(page);
  await expect(page.locator("#birdName")).toContainText("陈嘉庚");
  await page.locator('#world[data-monuments="ready"]').waitFor();
  // The camera stands above Lu Xun. Its ground focus is Chen Jiageng.
  assert.ok(!requests.some((path) => path.includes("/luxun-")));
  modelCount(requests, "chen-jiageng", 1);
  await page.locator("#birdExit").tap();
  await page.locator("#pause").tap();
  await page.getByRole("button", { name: "传送到建南大会堂", exact: true }).tap();
  await page.locator('#world[data-luxun="ready"]').waitFor();
  await page.locator("#pause").tap();
  await page.getByRole("button", { name: "传送到群贤楼群", exact: true }).tap();
  await expect(page.locator("#location")).toContainText("群贤楼群");
  modelCount(requests, "chen-jiageng", 1);
  modelCount(requests, "luxun", 1);
}

async function pairedDock(page, requests) {
  // The five comparison views share the dock while retaining their own angles.
  const gate = Promise.withResolvers();
  await page.route(detailFile, async (route) => {
    await gate.promise;
    await route.continue();
  });
  try {
    await Promise.all([
      page.waitForRequest(/\/watersports-[a-f0-9]{16}\.bin$/),
      page.goto(new URL("/?place=思源谷 · 水上训练基地&angle=4", origin).href, {
        waitUntil: "commit",
      }),
    ]);
  } finally {
    gate.resolve();
  }
  await playable(page);
  assert.equal(await page.locator("#world").getAttribute("data-watersports"), "ready");
  modelCount(requests, "watersports", 1);
  assert.match(await page.locator("#caption").textContent(), /4 \/ 5\s+思源谷 · 水上训练基地/);
}

async function retiredDock(page, requests) {
  await page.goto(origin.href);
  await playable(page);
  await page.locator("#enter").tap();
  await page.locator("#gas").waitFor();
  await page.locator("#pause").tap();
  await page.locator("#save").tap();
  const saved = () => page.evaluate(() => localStorage.getItem("world-xmu:save:v1"));
  const first = await saved();
  assert.equal(JSON.parse(first).state.driving, true);
  const part = modelParts("watersports")[0];
  await page.route("**" + part, (route) => route.fulfill({ status: 404, body: "" }), { times: 1 });
  await page.goto(new URL("/?place=水上运动中心&angle=3", origin).href, { waitUntil: "commit" });
  const refresh = page.locator("#startup").getByRole("button", { name: "刷新", exact: true });
  await refresh.waitFor();
  assert.equal(await page.evaluate(() => performance.getEntriesByName("xmu-playable").length), 0);
  assert.equal(requests.filter((file) => file === part).length, 1);
  assert.equal(await saved(), first);
  await Promise.all([page.waitForEvent("load"), refresh.tap()]);
  await playable(page);
  assert.equal(await page.locator("#world").getAttribute("data-watersports"), "ready");
  assert.equal(requests.filter((file) => file === part).length, 2);
  assert.ok(!requests.includes("/api/save"));
}

async function parkedDataSaver(page, requests) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", { value: { effectiveType: "3g" } });
  });
  await page.goto(origin.href);
  await playable(page);
  await page.locator("#enter").tap();
  await page.locator("#gas").waitFor();
  await page.locator("#pause").tap();
  await page.locator("#save").tap();
  await page.reload();
  await playable(page);
  await page.locator('#world[data-travel="car"]').waitFor();
  await page.waitForTimeout(550);
  assert.ok(!requests.some((file) => detailFile.test(file)));
  await page.keyboard.down("w");
  try {
    await page.locator('#world[data-buildings="ready"]').waitFor();
    modelCount(requests, "siming-detail", 1);
  } finally {
    await page.keyboard.up("w");
  }
}

async function workerAfterStartup(page, requests) {
  // A decoder can fail even after accepting the buffer. No response can
  // come from the HTTP cache here because routing is active.
  let crash = 0;
  await page.context().route(/\/model-worker-[\w-]+\.js$/, async (route) => {
    if (!requests.some((file) => file.includes("/campus-site-"))) return route.continue();
    crash++;
    return route.fulfill({
      contentType: "text/javascript",
      body: 'onmessage = () => postMessage(new ArrayBuffer(0)); postMessage("ready")',
    });
  });
  await page.goto(new URL("/campus?mode=sandbox", origin).href);
  await page.locator('#viewer[data-stage="ready"]').waitFor();
  assert.equal(await page.locator("#viewer").getAttribute("data-tree-instances"), "5202");
  assert.equal(crash, 1);
  modelCount(requests, "campus-site", 1);
}

const checks = selectReleaseCases(
  [
    welcomeResources,
    earlyTransfers,
    gateReturn,
    regionalReturn,
    delayedOpening,
    delayedReturn,
    unavailableExtras,
    retryGateOnTravel,
    retryGateOnReconnect,
    retryNickname,
    ...albumChecks(origin, playable, modelCount),
    ...transitChecks(origin, playable, modelCount),
    ...walkingChecks(origin, playable, modelCount),
    earlyDesktopMenu,
    desktopAtlasOrder,
    desktopDataSaver,
    selectedSunset,
    shoreReconnect,
    ...arrivalChecks(origin, playable, modelCount, suitRequests),
    ...campusPauseTests(origin),
    ...priorityChecks(origin, playable, modelCount),
    ...wardrobeChecks(origin, playable, modelCount, suitRequests),
    travelGear,
    shorePreparation,
    directAerial,
    ...landmarkChecks(origin, playable, modelCount),
    ...muralChecks(origin),
    ...liningChecks(origin),
    ...monumentChecks(origin, playable, modelCount),
    pairedDock,
    retiredDock,
    parkedDataSaver,
    reconnectAtGate,
    stationaryDataSaver,
    slowShaderImport,
    aerialMap,
    workerAfterStartup,
    travelPreparation,
    warmDock,
    conserveData,
    referenceImages,
    unavailableEntry,
    savedWardrobe,
    savedMech,
    ironManStudio,
    savedIronMan,
    defaultWardrobe,
    retiredSuit,
    driveAndRestore,
    changedRelease,
    staleScenery,
    staleSavedDistrict,
    staleSavedArea,
    directGolfPhoto,
    directHaiyunPhoto,
    sportsDirectory,
    guidedView,
    distantLettering,
    trainingDock,
    offlineOverview,
    suspendedFrames,
    pauseTerrain,
    staleTerrain,
    staleTerrainDecoder,
    sandbox,
  ],
  process.argv.slice(3),
);

const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const check of checks) {
    await isolated(check, [desktopDataSaver, desktopAtlasOrder, earlyDesktopMenu].includes(check));
    console.log("Verified", check.name);
  }
} finally {
  await browser.close();
}
