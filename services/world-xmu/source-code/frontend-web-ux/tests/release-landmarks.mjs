import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import { modelParts } from "./release-parts.mjs";

export function landmarkChecks(origin, playable, modelCount) {
  const plaques = ["danan", "qunxian", "south", "baicheng", "luxun"].map((id) => id + "-plaque");
  const names = ["library-letters", "jiannan-letters", "haiyun-gables", ...plaques];
  const files = names.flatMap(modelParts);
  const transfers = (requests) => requests.filter((path) => files.includes(path));
  const ready = (page, name) => page.locator("#world[data-" + name + '="ready"]').waitFor();

  async function meteredLandmarks(page, requests) {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", { value: { saveData: true } });
    });
    await page.addInitScript(() => performance.setResourceTimingBufferSize(2048));
    await page.goto(origin.href);
    await playable(page);
    await page.locator("#pause").tap();
    await page.locator("#sceneTour").tap();
    await page.locator("#viewfinder").waitFor();
    assert.deepEqual(transfers(requests), []);
    assert.ok(!requests.some((file) => file.includes("/landmark-models-")));
    const choose = (id) => page.locator("#placeStudy").selectOption("scene-" + id);
    for (const [index, scene] of ["library", "jiannan", "haiyun-gables", ...plaques].entries()) {
      await choose(scene);
      await ready(page, names[index]);
      assert.deepEqual(transfers(requests), names.slice(0, index + 1).flatMap(modelParts));
    }
    // Every plaque is opt-in under Data Saver. Revisit from another
    // district and move the lens without fetching a second model.
    await choose(plaques[0]);
    await page.locator("#nextView").tap();
    await expect(page.locator("#caption")).toContainText("2 / 4");
    const after = await page.evaluate((paths) => {
      const mark = performance.getEntriesByName("xmu-playable")[0];
      return paths.every((path) => {
        const timings = performance.getEntriesByName(new URL(path, location.href).href);
        return timings.length === 1 && timings[0].startTime >= mark.startTime;
      });
    }, files);
    assert.ok(after, "Each selected relief must follow the first playable frame");
    await choose("library");
    await page.locator("#visitSite").tap();
    await expect(page.locator("#viewfinder")).toBeHidden();
    for (const name of names) modelCount(requests, name, 1);
    assert.equal(requests.filter((file) => file.includes("/landmark-models-")).length, 1);
  }

  async function libraryAfterFirstFrame(page, requests) {
    const name = names[0];
    const first = modelParts(name)[0];
    const deferred = Promise.withResolvers();
    await page.route("**" + first, async (route) => {
      await deferred.promise;
      await route.continue();
    });
    try {
      await page.goto(new URL("/?scene=library&angle=3", origin).href);
      await playable(page);
      await expect(page.locator("#sceneName")).toHaveText("图书馆正门");
      await page.locator('#world[data-library-letters="loading"]').waitFor();
      await page.locator("#nextView").tap();
      await expect(page.locator("#caption")).toContainText("1 / 3");
    } finally {
      deferred.resolve();
    }
    await ready(page, name);
    const after = await page.evaluate((url) => {
      const model = performance.getEntriesByName(new URL(url, location.href).href)[0];
      return model.startTime >= performance.getEntriesByName("xmu-playable")[0].startTime;
    }, first);
    assert.ok(after);
    assert.deepEqual(transfers(requests), modelParts(name));
  }

  // A save at the new stair is inside the gate's nominal radius. The
  // playable frame must already have the fitted apron, even without a step
  // or a background fetch. Raised letters can still arrive after that frame.
  async function libraryReturn(page) {
    await page.goto(new URL("/?place=思明校区图书馆总馆&angle=3", origin).href);
    await playable(page);
    await page.locator("#visitSite").tap();
    await expect(page.locator("#viewfinder")).toBeHidden();
    await page.locator("#pause").tap();
    await page.locator("#save").tap();
    const player = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem("world-xmu:save:v1")).state.player);
    const saved = await player();
    assert(Math.hypot(saved.x + 772.570567, saved.z + 460.527344) < 0.01);
    await page.goto(new URL("/?prefetch=0&quality=high", origin).href);
    await playable(page);
    assert.equal(await page.locator("#world").getAttribute("data-buildings"), "ready");
    await expect(page.locator("#location")).toHaveText("图书馆");
    await page.locator("#pause").tap();
    await page.locator("#save").tap();
    assert.deepEqual(await player(), saved);
  }

  async function simingVisits(page, requests) {
    const places = [
      ["群贤楼群", "qunxian-carvings"],
      ["芙蓉宿舍楼群", "furong-arcade"],
      ["建南大会堂", "jiannan-eaves"],
      ["颂恩楼", "songen-bays"],
    ];
    const options = places.flatMap(([, name]) => modelParts(name));
    const downloaded = () => requests.filter((path) => options.includes(path));
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", { value: { saveData: true } });
      performance.setResourceTimingBufferSize(2048);
    });
    await page.goto(origin.href);
    await playable(page);
    await page.locator("#pause").tap();
    await page.locator("#sceneTour").tap();
    await page.locator("#viewfinder").waitFor();
    assert.deepEqual(downloaded(), []);
    assert.ok(!requests.some((p) => p.includes("/siming-details-")));
    const visit = async ([label, name]) => {
      await page.locator("#placeStudy").selectOption(label);
      await ready(page, name);
    };
    const expected = [];
    for (const item of places) {
      await visit(item);
      expected.push(...modelParts(item[1]));
      assert.deepEqual(downloaded(), expected);
    }
    // Both galleries reuse a single visit module and no repeat model bytes.
    await visit(places[0]);
    await page.locator("#nextView").tap();
    await expect(page.locator("#caption")).toContainText("2 / 5");
    for (const [, name] of places) modelCount(requests, name, 1);
    assert.equal(requests.filter((p) => p.includes("/siming-details-")).length, 1);
    const after = await page.evaluate((paths) => {
      const mark = performance.getEntriesByName("xmu-playable")[0];
      return paths.every(
        (path) =>
          performance.getEntriesByName(new URL(path, location.href).href)[0]?.startTime >=
          mark.startTime,
      );
    }, options);
    assert.ok(after, "Siming details must follow the first playable frame");
  }

  async function aerialToStreet(page, requests) {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", { value: { saveData: true } });
    });
    await page.goto(new URL("/?place=思明鸟瞰&site=b377588", origin).href);
    await playable(page);
    await expect(page.locator("#birdName")).toContainText("颂恩楼");
    // Give the first post-playable visit check a chance to run.
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    assert.equal(await page.locator("#world").getAttribute("data-songen-bays"), null);
    assert.ok(!requests.some((path) => path.includes("/siming-details-")));
    const parts = modelParts("songen-bays");
    assert.ok(!requests.some((path) => parts.includes(path)));
    await page.locator("#birdWalk").tap();
    await ready(page, "songen-bays");
    modelCount(requests, "songen-bays", 1);
  }

  return [meteredLandmarks, libraryAfterFirstFrame, libraryReturn, simingVisits, aerialToStreet];
}
