import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game, type Point } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

type Stop = {
  key: string;
  name: string;
  stand: Point;
  look: Point;
  threshold?: Point;
  label: string;
  hint: RegExp;
};

const news: Stop = {
  key: "b382442",
  name: "新闻楼",
  stand: { x: -388.936, z: 73.605 },
  look: { x: -389.942, z: 64.974 },
  threshold: { x: -389.88, z: 65.51 },
  label: "门前台阶 · 仅外观",
  hint: /方柱之间.*实景门位待核/,
};
const dezhen: Stop = {
  key: "b382444",
  name: "德贞楼、南光三（外文学院）",
  stand: { x: -342.396, z: 23.478 },
  look: { x: -341.671, z: 28.808 },
  threshold: { x: -341.742, z: 28.283 },
  label: "门前台阶 · 仅外观",
  hint: /北侧.*木门.*实景门位待核/,
};
const furong: Stop = {
  key: "b389920",
  name: "芙蓉7",
  stand: { x: -334.597, z: -22.482 },
  look: { x: -328.14975, z: -25.03171 },
  label: "宿舍楼外 · 门不通行",
  hint: /短阶.*双门关闭.*实景宿舍门位与开放情况待核/,
};
const archive: Stop = {
  key: "osm-560033586",
  name: "新闻楼东侧 · 坡地红墙外",
  stand: { x: -367.5, z: 74.1 },
  look: { x: -362.9, z: 73.6 },
  label: "楼外记录 · 楼名待核",
  hint: /红墙和低窗.*楼名及入口待核/,
};
const passportKey = "siming.passport.v1";
const legacyMark = { site: archive.key, at: 1766400000000, together: true, name: "旧存档旅客" };
const start = { x: -401.91, z: 74.5, yaw: 1.5593 };

const row = (page: Page, key: string) => page.locator(`#birdList button[data-key="${key}"]`);
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

async function enter(page: Page) {
  await seedSave(page, { ...new Game().snapshot(), player: start, view: start.yaw, daylight: 0 });
  await page.addInitScript(
    ({ passportKey, legacyMark }) => {
      localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
      localStorage.setItem(
        passportKey,
        JSON.stringify({ marks: [legacyMark], title: "", color: 0 }),
      );
    },
    { passportKey, legacyMark },
  );
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#hud")).toBeVisible();
}

async function openMap(page: Page) {
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await expect(page.locator("#bird")).toBeVisible();
}

async function choose(page: Page, stop: Stop, query = stop.name) {
  if (!(await page.locator("#bird").isVisible())) await openMap(page);
  await page.locator("#birdSearch").fill(query);
  await row(page, stop.key).click();
  await expect(page.locator("#birdName")).toHaveText(stop.name);
  await expect(page.locator("#birdKind")).toContainText(stop.label);
  await expect(page.locator("#birdAlias")).toContainText(stop.hint);
}

function state(page: Page) {
  return page.evaluate(() => {
    const { game } = window;
    return {
      x: game.player.x,
      z: game.player.z,
      firstPerson: game.firstPerson,
      floor: game.footSupport?.floor ?? 0,
      relocations: game.relocations,
    };
  });
}

async function stopAt(page: Page, stop: Stop, info: TestInfo, action: string) {
  await expect(page.locator("#location")).toHaveText(stop.name);
  await page.waitForFunction(() => window.game.speed === 0);
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
  const player = await state(page);
  expect(distance(player, stop.stand)).toBeLessThan(1);
  expect(player.floor).toBe(0);
  await expect
    .poll(() =>
      page.evaluate(({ x, z }) => {
        const { game } = window;
        const bearing = Math.atan2(x - game.player.x, game.player.z - z);
        return Math.cos(game.view - bearing);
      }, stop.look),
    )
    .toBeGreaterThan(0.99997);
  await expect
    .poll(() =>
      page.evaluate(({ x, z }) => {
        const { walkCamera } = window;
        const rayX = x - walkCamera.position.x;
        const rayZ = z - walkCamera.position.z;
        const camera = walkCamera.matrixWorld.elements;
        return -(rayX * camera[8]! + rayZ * camera[10]!) / Math.hypot(rayX, rayZ);
      }, stop.look),
    )
    .toBeGreaterThan(0.9);
  await page.screenshot({ path: info.outputPath(`${stop.key}-${action}.png`) });
  return player;
}

async function follow(page: Page, stop: Stop, info: TestInfo) {
  const before = await state(page);
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30000 });
  await expect(target).toContainText(stop.name);
  expect(await state(page)).toEqual(before);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(
      ({ x, z }) => Math.hypot(window.game.player.x - x, window.game.player.z - z) > 2,
      before,
      { timeout: 15000 },
    );
    await page.waitForFunction(
      ({ x, z }) =>
        Math.hypot(window.game.player.x - x, window.game.player.z - z) < 0.85 &&
        document.getElementById("target")?.getAttribute("aria-pressed") !== "true",
      stop.stand,
      { timeout: 65000 },
    );
  } finally {
    await page.keyboard.up("w");
  }
  const arrival = await stopAt(page, stop, info, "guided");
  expect(arrival.relocations).toBe(before.relocations);
  return arrival;
}

async function move(
  page: Page,
  key: "w" | "s",
  from: Point,
  toward: Point,
  metres: number,
  pressDoor = false,
) {
  const yaw = Math.atan2(toward.x - from.x, from.z - toward.z);
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(
      ({ from, yaw, metres }) => {
        const { x, z } = window.game.player;
        return (x - from.x) * Math.sin(yaw) - (z - from.z) * Math.cos(yaw) >= metres;
      },
      { from, yaw, metres },
      { timeout: 12000 },
    );
    if (pressDoor) {
      // Hold against the door for a measured interval after reaching the top step.
      await page.evaluate(
        () =>
          new Promise<void>((done) => {
            const until = performance.now() + 420;
            function tick(now: number) {
              if (now >= until) done();
              else requestAnimationFrame(tick);
            }
            requestAnimationFrame(tick);
          }),
      );
    }
  } finally {
    await page.keyboard.up(key);
  }
  await page.waitForFunction(() => window.game.speed === 0);
  return state(page);
}

async function stairs(
  page: Page,
  stop: Stop,
  arrival: Point & { relocations: number },
  info: TestInfo,
) {
  const threshold = stop.threshold!;
  const top = await move(page, "w", arrival, threshold, distance(arrival, threshold) - 0.55, true);
  expect(distance(top, threshold)).toBeLessThan(0.9);
  expect(top.floor).toBe(0);
  expect(top.relocations).toBe(arrival.relocations);
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
  await page.screenshot({ path: info.outputPath(`${stop.key}-threshold.png`) });
  const back = await move(page, "s", top, arrival, distance(top, arrival) - 0.4);
  expect(distance(back, arrival)).toBeLessThan(0.95);
  expect(back.floor).toBe(0);
  expect(back.relocations).toBe(arrival.relocations);
}

async function furongCamera(
  page: Page,
  arrival: Point & { relocations: number; firstPerson: boolean },
  info: TestInfo,
) {
  expect(arrival.firstPerson).toBe(false);
  const trace = await page.evaluateHandle(() => {
    const frames: { eye: number; pitch: number; floor: number; relocations: number }[] = [];
    const capture = { frames, active: true };
    function sample() {
      if (!capture.active) return;
      const { game, walkCamera } = window;
      frames.push({
        eye: walkCamera.position.y - game.height,
        pitch: Math.asin(Math.min(1, Math.max(-1, walkCamera.matrixWorld.elements[9]!))),
        floor: game.footSupport?.floor ?? 0,
        relocations: game.relocations,
      });
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
    return capture;
  });
  try {
    // Walk into the approach lane and back out beside the rail.
    const near = await move(page, "w", arrival, furong.look, 6.1);
    expect(distance(near, furong.look)).toBeLessThan(1.7);
    await page.screenshot({ path: info.outputPath(`${furong.key}-near-door.png`) });
    const back = await move(page, "s", near, arrival, distance(near, arrival) - 0.4);
    expect(distance(back, arrival)).toBeLessThan(1);
    const frames = await trace.evaluate((capture) => {
      capture.active = false;
      return capture.frames;
    });
    expect(frames.length).toBeGreaterThan(10);
    expect(Math.max(...frames.map(({ eye }) => eye))).toBeLessThan(4);
    expect(Math.max(...frames.map(({ pitch }) => Math.abs(pitch)))).toBeLessThan(0.9);
    expect(
      frames.every(({ floor, relocations }) => floor === 0 && relocations === arrival.relocations),
    ).toBe(true);
    await info.attach("furong-camera", {
      body: JSON.stringify(frames),
      contentType: "application/json",
    });
    await page.screenshot({ path: info.outputPath(`${furong.key}-retreat.png`) });
  } finally {
    await trace.evaluate((capture) => {
      capture.active = false;
    });
    await trace.dispose();
  }
}

function passportMarks(page: Page): Promise<unknown[]> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).marks, passportKey);
}

async function archivedPassport(page: Page, before: unknown[]) {
  await expect(page.locator("#stampNow")).toBeHidden();
  await expect(page.locator("#stampSuccess")).toBeHidden();
  expect(await page.evaluate(() => window.game.stampArrival)).toBeUndefined();
  expect(await passportMarks(page)).toEqual(before);
}

test.use({ viewport: { width: 1124, height: 662 }, reducedMotion: "no-preference" });

test("14 east campus · journalism steps, archive search and guided exterior arrivals", async ({
  page,
}, info) => {
  test.setTimeout(220000);
  await enter(page);

  await test.step("新闻楼 · direct arrival and closed glass threshold", async () => {
    await choose(page, news);
    await expect(row(page, archive.key)).toHaveCount(0);
    await page.locator("#birdWalk").click();
    const arrival = await stopAt(page, news, info, "direct");
    await stairs(page, news, arrival, info);
  });

  await test.step("33586 · searchable outdoor archive retains its old mark", async () => {
    await openMap(page);
    await page.locator("#birdDirectory").click();
    await expect(row(page, news.key)).toHaveCount(1);
    await expect(row(page, archive.key)).toHaveCount(0);
    await expect(page.locator(`#birdLabels button[data-key="${archive.key}"]`)).toHaveCount(0);
    for (const query of ["33586", "560033586", "思明建筑 · 33586", "坡地红墙外"])
      await choose(page, archive, query);
    // The named school visit can award its own stamp before this archive visit.
    const before = await passportMarks(page);
    expect(before).toContainEqual(legacyMark);
    await follow(page, archive, info);
    await archivedPassport(page, before);
    await choose(page, archive, "33586");
    await page.locator("#birdWalk").click();
    await stopAt(page, archive, info, "direct");
    await archivedPassport(page, before);
  });

  await test.step("德贞楼 · walk from the archival site to the north door", async () => {
    await choose(page, dezhen, "德贞楼");
    const arrival = await follow(page, dezhen, info);
    await stairs(page, dezhen, arrival, info);
  });

  await test.step("芙蓉7 · approach and retreat without an overhead camera jump", async () => {
    await choose(page, furong);
    const arrival = await follow(page, furong, info);
    await expect(page.locator("#center")).toHaveAccessibleName("面向芙蓉7");
    await furongCamera(page, arrival, info);
  });
});

test("14 east campus · the campus footpath and White City residences retain their own labels", async ({
  page,
}) => {
  test.setTimeout(65000);
  await enter(page);
  for (const { x, z, label } of [
    { x: -304.51, z: 56.6, label: "思明校区" },
    { x: -278, z: 37, label: "白城住宅区" },
    // Keep the southern sample on the White City 07 path outside the building.
    { x: -309.1, z: 128.5, label: "白城住宅区" },
  ]) {
    expect(await page.evaluate((at) => window.game.walkTo(at, 0, 0), { x, z })).toBe(true);
    // The safe landing search may use the first half-metre ring.
    expect(distance(await state(page), { x, z }), `landing at (${x}, ${z})`).toBeLessThanOrEqual(
      0.5 + 1e-8,
    );
    await expect(page.locator("#location"), `HUD at (${x}, ${z})`).toHaveText(label);
  }
});
