import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { Scene } from "three";
import { distance, Game, type Point } from "../src/pages/home/game";
import { teachingMeeting } from "../src/pages/home/teaching-meeting";
import { teachingPassage } from "../src/pages/home/teaching-passage";
import { seedSave } from "./local-progress";

// The street-side pose from 18-west-outside-look.json.
const west = { x: 1103.47, z: -222.47, yaw: -14.95, view: -8.67081230146 };
const gate = { x: 1110.28, z: -229.72 };
const visited = [0, 1, 2, 3, 4, 6, 7, 16];
const arch = { key: "teaching-arch-meeting", name: "双塔穿廊会合点" };
const choices = [
  { key: "stop-17", name: "海韵学生公寓生活区" },
  { key: "b392915", name: "海韵学生公寓大门" },
  { key: "g-apartments-west", name: "海韵学生公寓西门" },
  arch,
];

// Three's existing devtools observation event lets the test read the drawn desk prop.
declare global {
  interface Window {
    teachingFollowScenes?: Set<Scene>;
  }
}

function pose(page: Page) {
  return page.evaluate(() => {
    const { game } = window;
    return {
      ...game.player,
      height: game.height,
      view: game.view,
      speed: game.speed,
      floor: game.footSupport?.floor ?? 0,
      walking: game.walkingOnGround,
      underground: game.underground,
      roomView: game.roomView,
      relocations: game.relocations,
    };
  });
}

type Pose = Awaited<ReturnType<typeof pose>>;

function progress(page: Page) {
  return page.evaluate(() => ({
    visited: [...window.game.visited],
    passport: localStorage.getItem("siming.passport.v1"),
  }));
}

async function begin(page: Page) {
  await seedSave(page, {
    ...new Game().snapshot(),
    player: { x: west.x, z: west.z, yaw: west.yaw },
    view: west.view,
    pitch: 0,
    visited,
  });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    const scenes = new Set<Scene>();
    const devtools = new EventTarget();
    devtools.addEventListener("observe", (event) => {
      const scene = (event as CustomEvent<Scene>).detail;
      if (scene?.isScene) scenes.add(scene);
    });
    Object.assign(window, { __THREE_DEVTOOLS__: devtools, teachingFollowScenes: scenes });
  });
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 55000,
  });
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  const start = await pose(page);
  expect(distance(start, west)).toBeLessThan(0.3);
  expect(start).toMatchObject({ walking: true, underground: false, floor: 0 });
  expect((await progress(page)).visited).toEqual(visited);
  return start;
}

function screenshot(page: Page, info: TestInfo, name: string) {
  return page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 90, scale: "css" });
}

async function followArch(page: Page, info: TestInfo, start: Pose, samples: Pose[]) {
  await page.locator("#pause").click();
  const turn = page.locator("#followView");
  if ((await turn.getAttribute("aria-pressed")) !== "true") await turn.click();
  await page.locator("#birdOpen").click();
  const search = page.getByRole("searchbox", { name: "搜索校园地点" });
  await search.fill("学生公寓");
  await expect(page.locator(`#birdList button[data-key="${arch.key}"]`)).toBeVisible();
  await screenshot(page, info, "02-student-apartment-choices");
  const directory = page.locator("#birdDirectory");
  for (const { key, name } of choices) {
    if ((await directory.getAttribute("aria-expanded")) !== "true") await directory.click();
    if ((await search.inputValue()) !== "学生公寓") await search.fill("学生公寓");
    const row = page.locator(`#birdList button[data-key="${key}"]`);
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(name);
    await expect(row).toBeVisible();
    await row.click({ timeout: 5000 });
    await expect(page.locator("#birdName")).toHaveText(name);
  }
  await expect(page.locator("#birdKind")).toContainText("一层双塔穿廊");
  await expect(page.locator("#birdAlias")).toContainText(/西门.*自行车架.*白塔/);
  await expect(page.locator("#birdSource")).toHaveAttribute("href", /fireBound\/390034$/);
  await screenshot(page, info, "03-arch-meeting-card");

  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 35000 });
  await expect(target).toContainText("一层双塔穿廊");
  expect(distance(await pose(page), start)).toBeLessThan(0.05);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  try {
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    await expect
      .poll(
        async () => {
          samples.push(await pose(page));
          return page.locator("#notice").textContent();
        },
        { timeout: 50000, intervals: [90] },
      )
      .toMatch(/^已到.*双塔穿廊|已抵达.*双塔穿廊/);
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await expect(target).not.toHaveAttribute("aria-pressed", "true");
  const under = await pose(page);
  expect(distance(under, teachingMeeting)).toBeLessThan(0.75);
  expect(under).toMatchObject({ floor: 0, relocations: start.relocations });
  expect(samples.some((sample) => distance(sample, gate) < 4.5)).toBe(true);
  expect(samples.some(({ x, z }) => x > 1122 && z > -283 && z < -273)).toBe(true);
  expect(
    samples.every(
      (sample) => sample.walking && !sample.underground && sample.relocations === start.relocations,
    ),
  ).toBe(true);
  await expect(page.locator("#stampNow")).toBeHidden();
  await screenshot(page, info, "04-under-the-towers");
  return under;
}

const wrap = (radians: number) => Math.atan2(Math.sin(radians), Math.cos(radians));
const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z);

async function look(page: Page, view: number) {
  const { width, height } = page.viewportSize()!;
  const x = Math.round(width * 0.51);
  const y = Math.round(height * 0.43);
  for (let attempt = 0; attempt < 3; attempt++) {
    const pixels = Math.round(-wrap(view - (await pose(page)).view) / 0.0075);
    if (pixels === 0) return;
    const passes = Math.ceil(Math.abs(pixels) / 120);
    for (let i = 0; i < passes; i++) {
      const dx = Math.round((pixels * (i + 1)) / passes) - Math.round((pixels * i) / passes);
      await page.mouse.move(x, y);
      await page.mouse.down();
      try {
        // A stationary click locks the pointer. Start tiny corrections with a drag.
        if (Math.abs(dx) < 4) await page.mouse.move(x + Math.sign(dx) * 5, y);
        await page.mouse.move(x + dx, y);
      } finally {
        await page.mouse.up();
      }
    }
  }
  expect(Math.abs(wrap((await pose(page)).view - view))).toBeLessThan(0.008);
}

async function walkTo(page: Page, target: Point, tolerance = 0.19) {
  let at = await pose(page);
  for (let attempt = 0; attempt < 3 && distance(at, target) > tolerance; attempt++) {
    await look(page, bearing(at, target));
    const d = distance(at, target);
    const dx = (target.x - at.x) / d;
    const dz = (target.z - at.z) / d;
    await page.keyboard.down("w");
    try {
      await page.waitForFunction(
        ({ start, distance, dx, dz }) => {
          const { player, speed } = window.game;
          const moved = (player.x - start.x) * dx + (player.z - start.z) * dz;
          return moved >= Math.max(0.03, distance - speed ** 2 / 58 - 0.045);
        },
        { start: at, distance: d, dx, dz },
        { timeout: 11000 },
      );
    } finally {
      await page.keyboard.up("w");
    }
    await page.waitForFunction(() => window.game.speed === 0);
    at = await pose(page);
  }
  expect(distance(at, target)).toBeLessThanOrEqual(tolerance);
  return at;
}

function desk(page: Page) {
  return page.evaluate(() => {
    const camera = window.walkCamera;
    for (const scene of window.teachingFollowScenes ?? []) {
      const book = scene.getObjectByName("203 · 物理练习");
      if (!book) continue;
      const world = book.getWorldPosition(camera.position.clone());
      const projected = world.clone().project(camera);
      const eye = camera.getWorldPosition(camera.position.clone());
      return {
        x: world.x,
        z: world.z,
        eye: { x: eye.x, z: eye.z },
        projected: projected.toArray(),
        visible: book.visible,
      };
    }
    return null;
  });
}

test.use({ viewport: { width: 1124, height: 662 }, reducedMotion: "no-preference" });

test("18 · 从学生公寓西门搜索双塔，跨拱口经南廊和楼梯步行到 203", async ({ page }, info) => {
  test.setTimeout(185000);
  const start = await begin(page);
  const before = await progress(page);
  const samples: Pose[] = [];
  const checkpoints: Record<string, Pose> = { start };
  try {
    await screenshot(page, info, "01-west-gate-start");
    checkpoints.under = await followArch(page, info, start, samples);
    checkpoints.turn = await walkTo(page, teachingPassage.archTurn, 0.14);
    checkpoints.gallery = await walkTo(page, teachingPassage.galleryTurn);
    expect(checkpoints.gallery.floor).toBe(0);
    await look(page, bearing(checkpoints.gallery, teachingPassage.lowerLanding));
    await screenshot(page, info, "05-south-gallery");
    checkpoints.lower = await walkTo(page, teachingPassage.lowerLanding);
    expect(checkpoints.lower.floor).toBe(1);
    checkpoints.upper = await walkTo(page, teachingPassage.upperLanding, 0.16);
    expect(checkpoints.upper.floor).toBe(2);
    expect(checkpoints.upper.height - checkpoints.lower.height).toBeGreaterThan(3.5);
    await expect(page.locator("#hud")).toContainText("2 楼");
    await screenshot(page, info, "06-upper-landing");

    checkpoints.room = await walkTo(page, teachingPassage.room203);
    await expect(page.locator("#hud")).toContainText("203 教室");
    await expect(page.locator("#hud")).toContainText("大学物理");
    await expect(page.locator("#location")).toContainText("曾厝垵学生公寓教学楼");
    await page.keyboard.press("v");
    await expect.poll(async () => (await pose(page)).roomView).toBe(true);
    const book = await desk(page);
    expect(book?.visible).toBe(true);
    if (!book) throw Error("The 203 exercise book was missing from the scene");
    await look(page, bearing(book.eye, book));
    await expect
      .poll(async () => {
        const point = (await desk(page))?.projected;
        return (
          !!point && Math.abs(point[0]) < 0.9 && Math.abs(point[1]) < 0.9 && Math.abs(point[2]) < 1
        );
      })
      .toBe(true);
    checkpoints.desk = await pose(page);
    expect(distance(checkpoints.desk, checkpoints.room)).toBeLessThan(0.05);
    expect(
      Object.values(checkpoints).every(
        (p) => p.walking && !p.underground && p.relocations === start.relocations,
      ),
    ).toBe(true);
    await expect(page.locator("#stampSuccess")).toBeHidden();
    expect(await progress(page)).toEqual(before);
    await screenshot(page, info, "07-classroom-203-desks");
  } finally {
    await info.attach("west-gate-to-203", {
      body: JSON.stringify({ checkpoints, samples }, null, 2),
      contentType: "application/json",
    });
  }
});
