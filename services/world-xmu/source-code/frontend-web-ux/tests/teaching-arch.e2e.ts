import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { Mesh, Scene } from "three";
import { distance, Game, type Point } from "../src/pages/home/game";
import { galleryDepth, teachingPassage } from "../src/pages/home/teaching-passage";
import { archAxis, teachingPoint } from "../src/pages/home/zengcuoan-plan";
import { seedSave } from "./local-progress";

// 19-guest and 19-track-leg record the classroom partition and plinth poses.
const classroom = { x: 1118.7, z: -308.45, yaw: -15.45 };
const plinth = { x: 1121.19, z: -295.09, yaw: -17.34 };
const plinthView = 1.5079653263425976;
const stairSign = teachingPoint(0, 6.8);
const wallSide = teachingPoint(3.085, galleryDepth);
const archSign = teachingPoint(archAxis, 12.25);
const { arch, archTurn, galleryTurn, lowerLanding, upperLanding, room203 } = teachingPassage;

const angle = (radians: number) => Math.atan2(Math.sin(radians), Math.cos(radians));
const bearing = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.z - to.z);

declare global {
  interface Window {
    teachingArchScenes?: Set<Scene>;
  }
}

function pose(page: Page) {
  return page.evaluate(() => {
    const game = window.game;
    return {
      ...game.player,
      height: game.height,
      pitch: game.pitch,
      view: game.view,
      speed: game.speed,
      floor: game.footSupport?.floor ?? 0,
      steps: game.footSupport?.deck.count ?? 0,
      roomView: game.roomView,
      walking: game.walkingOnGround,
      relocations: game.relocations,
    };
  });
}

type Pose = Awaited<ReturnType<typeof pose>>;

async function boot(page: Page, player: Point & { yaw: number }, view: number, upper = false) {
  await seedSave(page, {
    ...new Game().snapshot(),
    player,
    view,
    pitch: upper ? 0.23849983215332007 : 0.008499984741210716,
    ...(upper ? { walkLevel: 2, roomView: true } : {}),
  });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    const scenes = new Set<Scene>();
    const observer = new EventTarget();
    observer.addEventListener("observe", (event) => {
      const scene = (event as CustomEvent<Scene>).detail;
      if (scene?.isScene) scenes.add(scene);
    });
    Object.assign(window, { __THREE_DEVTOOLS__: observer, teachingArchScenes: scenes });
  });
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 55000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  const start = await pose(page);
  expect(distance(start, player)).toBeLessThan(0.075);
  expect(start).toMatchObject({ floor: upper ? 2 : 0, roomView: upper, walking: true });
  return start;
}

// Match the existing desktop walking tests. A proper drag avoids pointer lock.
async function look(page: Page, yaw: number, pitch?: number) {
  const from = await pose(page);
  const dx = Math.round(-angle(yaw - from.view) / 0.0075);
  const dy = pitch === undefined ? 0 : Math.round((pitch - from.pitch) / 0.005);
  if (!dx && !dy) return;
  const { width, height } = page.viewportSize()!;
  const x = Math.round(width * 0.51);
  const y = Math.round(height * 0.43);
  await page.mouse.move(x, y);
  await page.mouse.down();
  try {
    if (Math.hypot(dx, dy) < 4) await page.mouse.move(x + 5, y);
    await page.mouse.move(x + dx, y + dy);
  } finally {
    await page.mouse.up();
  }
  await expect.poll(async () => Math.abs(angle((await pose(page)).view - yaw))).toBeLessThan(0.015);
}

async function walkTo(page: Page, target: Point, tolerance = 0.17) {
  let at = await pose(page);
  for (let attempt = 0; attempt < 4 && distance(at, target) > tolerance; attempt++) {
    await look(page, bearing(at, target));
    const length = distance(at, target);
    const dx = (target.x - at.x) / length;
    const dz = (target.z - at.z) / length;
    await page.keyboard.down("w");
    try {
      await page.waitForFunction(
        ({ start, length, dx, dz }) => {
          const { player, speed } = window.game;
          const moved = (player.x - start.x) * dx + (player.z - start.z) * dz;
          return moved >= Math.max(0.03, length - speed ** 2 / 58 - 0.045);
        },
        { start: at, length, dx, dz },
        { timeout: 10000 },
      );
    } finally {
      await page.keyboard.up("w");
    }
    await page.waitForFunction(() => window.game.speed === 0);
    at = await pose(page);
  }
  expect(distance(at, target), `walking checkpoint ${target.x}, ${target.z}`).toBeLessThanOrEqual(
    tolerance,
  );
  return at;
}

function guideInView(page: Page, signName: string) {
  return page.evaluate((name) => {
    const camera = window.walkCamera;
    const point = camera.position.clone();
    function onScreen() {
      point.project(camera);
      return Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && Math.abs(point.z) < 1;
    }
    for (const scene of window.teachingArchScenes ?? []) {
      const sign = scene.getObjectByName(name);
      const strip = scene.getObjectByName("teaching-passage-line") as Mesh | undefined;
      if (!sign?.visible || !strip?.visible) continue;
      sign.getWorldPosition(point);
      if (!onScreen()) return false;
      const positions = strip.geometry.getAttribute("position");
      for (let i = 0; i < positions.count; i++) {
        strip.localToWorld(point.fromBufferAttribute(positions, i));
        if (onScreen()) return true;
      }
    }
    return false;
  }, signName);
}

function shot(page: Page, info: TestInfo, name: string) {
  return page.screenshot({ path: info.outputPath(name + ".png"), scale: "css" });
}

async function attachPath(info: TestInfo, path: Record<string, Pose>) {
  await info.attach("teaching-arch-checkpoints", {
    body: JSON.stringify(path, null, 2),
    contentType: "application/json",
  });
}

function assertWalking(path: Record<string, Pose>, start: Pose) {
  for (const [name, at] of Object.entries(path)) {
    expect(at, name).toMatchObject({
      walking: true,
      roomView: start.roomView,
      relocations: start.relocations,
    });
  }
}

test.use({ viewport: { width: 1124, height: 662 }, reducedMotion: "no-preference" });

test("19 · 203 原隔断脚位下楼，沿出口绿线穿过双塔", async ({ page }, info) => {
  test.setTimeout(125000);
  const start = await boot(page, classroom, 3.255465326342597, true);
  const path: Record<string, Pose> = { start };
  try {
    await expect(page.locator("#hud")).toContainText("203 教室");
    await expect(page.locator("#destination")).toContainText("后窗侧开口");
    await shot(page, info, "01-203-partition-first-person");
    path.upper = await walkTo(page, upperLanding, 0.14);
    expect(path.upper.floor).toBe(2);
    path.lower = await walkTo(page, lowerLanding, 0.15);
    expect(path.lower.floor).toBe(1);
    expect(path.upper.height - path.lower.height).toBeGreaterThan(3.5);
    await expect(page.locator("#destination")).toContainText("先下到台阶底");
    path.outdoorSteps = await walkTo(page, stairSign);
    expect(path.outdoorSteps.steps).toBe(4);
    await look(page, bearing(path.outdoorSteps, galleryTurn), 0.24);
    await expect.poll(() => guideInView(page, "teaching-return-arch-2")).toBe(true);
    await shot(page, info, "02-exit-sign-and-green-line");
    path.gallery = await walkTo(page, galleryTurn, 0.14);
    path.turn = await walkTo(page, archTurn, 0.14);
    path.court = await walkTo(page, arch);
    expect(path.court).toMatchObject({ floor: 0, steps: 0 });
    await shot(page, info, "03-outside-the-towers");
    assertWalking(path, start);
  } finally {
    await attachPath(info, path);
  }
});

test("19 · 原柱础卡点侧移出拱，再循绿线回到 203", async ({ page }, info) => {
  test.setTimeout(125000);
  const start = await boot(page, plinth, plinthView);
  const path: Record<string, Pose> = { start };
  try {
    await expect(page.locator("#destination")).toContainText("先靠双塔石墙");
    await shot(page, info, "04-original-plinth-stop-third-person");
    await page.keyboard.down("w");
    try {
      // Hold forward for the same duration as the recorded retry.
      await page.waitForTimeout(1400);
    } finally {
      await page.keyboard.up("w");
    }
    await page.waitForFunction(() => window.game.speed === 0);
    path.blocked = await pose(page);
    expect(distance(path.blocked, start)).toBeLessThan(0.15);
    path.clear = await walkTo(page, wallSide, 0.13);
    expect(distance(path.clear, path.blocked)).toBeGreaterThan(0.6);
    path.turn = await walkTo(page, archTurn, 0.14);
    path.court = await walkTo(page, arch);
    path.inbound = await walkTo(page, archSign);
    await look(page, bearing(path.inbound, archTurn), 0.24);
    await expect.poll(() => guideInView(page, "teaching-arch-stair-2")).toBe(true);
    await shot(page, info, "05-return-sign-and-green-line");
    path.returnTurn = await walkTo(page, archTurn, 0.14);
    path.gallery = await walkTo(page, galleryTurn, 0.14);
    path.lower = await walkTo(page, lowerLanding, 0.15);
    expect(path.lower.floor).toBe(1);
    path.upper = await walkTo(page, upperLanding, 0.14);
    expect(path.upper.floor).toBe(2);
    path.room = await walkTo(page, room203);
    await expect(page.locator("#hud")).toContainText("203 教室");
    await shot(page, info, "06-returned-to-203");
    assertWalking(path, start);
  } finally {
    await attachPath(info, path);
  }
});
