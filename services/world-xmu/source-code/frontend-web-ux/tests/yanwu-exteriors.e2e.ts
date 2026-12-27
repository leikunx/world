import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { qualityKey } from "../src/shared/game-quality";
import { seedSave } from "./local-progress";

const exteriors = [
  { key: "osm-409154038", number: "54038", name: "演武片区 · 路边红顶楼外", x: -1438.5, z: -768.4 },
  {
    key: "osm-1110997838",
    number: "97838",
    name: "红顶楼西北侧 · 浅色平顶楼外",
    x: -1450.2,
    z: -798,
  },
];
const grassland = { x: -1393.1, z: -695.44, yaw: -26.05 };
const seam = { x: -1449.89, z: -798.06, yaw: -26.9 };

async function start(page: Page, player: typeof seam, view = player.yaw, pitch = 0.025) {
  const game = new Game();
  game.player = { ...player };
  game.view = view;
  game.pitch = pitch;
  game.daylight = 0;
  game.character = "qingxian";
  game.outfit = 0;
  await seedSave(page, game.snapshot());
  await page.addInitScript((key) => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    localStorage.setItem(key, "high");
  }, qualityKey);
  await page.goto("/?prefetch=0");
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-quality", "high");
  await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 45000 });
  await expect(page.locator("#hud")).toBeVisible();
  await page.waitForFunction(
    () =>
      !!window.game &&
      !!window.walkCamera &&
      performance.getEntriesByName("xmu-playable").length > 0,
  );
  const landed = await page.evaluate(() => window.game.player);
  expect(Math.hypot(landed.x - player.x, landed.z - player.z)).toBeLessThan(0.3);
}

function progress(page: Page) {
  return page.evaluate(() => ({
    visited: Array.from(window.game.visited).sort((a, b) => a - b),
    relocations: window.game.relocations,
    marks: JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}").marks ?? [],
    count: document.getElementById("count")!.textContent,
  }));
}

async function choose(page: Page, exterior: (typeof exteriors)[number]) {
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(exterior.number);
  await page.locator(`#birdList button[data-key="${exterior.key}"]`).click();
  await expect(page.locator("#birdName")).toHaveText(exterior.name);
  await expect(page.locator("#birdKind")).toContainText("楼名待核");
}

async function arrive(page: Page, exterior: (typeof exteriors)[number]) {
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 20000 });
  await expect(target).toContainText(exterior.name);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await expect(target).toHaveAttribute("data-route", "", { timeout: 36000 });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await expect(page.locator("#location")).toHaveText(exterior.name);
  await expect(page.locator("#destination")).toContainText("楼名待核");
  await expect(page.locator("#stampNow")).toBeHidden();
  await expect(page.locator("#stampSuccess")).toBeHidden();
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
  const point = await page.evaluate(() => window.game.player);
  expect(Math.hypot(point.x - exterior.x, point.z - exterior.z)).toBeLessThan(0.75);
}

function snapshot(page: Page) {
  return page.evaluate(() => {
    const game = window.game;
    const camera = window.walkCamera;
    const { x, z, yaw } = game.player;
    const height = game.height;
    const project = (u: number, y: number, v: number) =>
      camera.position.clone().set(u, y, v).project(camera).toArray();
    const head = project(x, height + 1.58, z);
    const chest = project(x, height + 1.06, z);
    const ground = [
      [0, 0],
      [0.48, 0],
      [-0.48, 0],
      [0, 0.48],
      [0, -0.48],
    ].some(([u, v]) => {
      const a = x + u!;
      const b = z + v!;
      return !game.solid(a, b, 0.12) && project(a, height - 0.08, b).every((n) => Math.abs(n) < 1);
    });
    return {
      x,
      z,
      yaw,
      height,
      head,
      chest,
      ground,
      view: game.view,
      pitch: game.pitch,
      eye: camera.position.toArray(),
      direction: camera.getWorldDirection(camera.position.clone()).toArray(),
      firstPerson: game.firstPerson,
      relocations: game.relocations,
    };
  });
}

async function cameraFrame(page: Page, info: TestInfo, phase: string) {
  const pose = await snapshot(page);
  const path = info.outputPath(phase + ".png");
  const png = await page.screenshot({
    path,
    scale: "css",
    style: "#hud { visibility: hidden !important; }",
  });
  await info.attach(phase + "-pose", {
    contentType: "application/json",
    body: JSON.stringify(pose),
  });
  expect(pose.firstPerson, phase).toBe(false);
  expect(Math.abs(pose.direction[1]), phase).toBeLessThan(0.65);
  expect(
    pose.head.every((value) => Math.abs(value) < 1),
    phase,
  ).toBe(true);
  expect(
    pose.chest.every((value) => Math.abs(value) < 1),
    phase,
  ).toBe(true);
  expect(pose.ground, phase + " walkable foreground").toBe(true);
  const pixels = await page.evaluate(
    async ({ image, chest, head }) => {
      const bytes = Uint8Array.from(atob(image), (value) => value.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
      const toX = (x: number) => ((x + 1) * bitmap.width) / 2;
      const toY = (y: number) => ((1 - y) * bitmap.height) / 2;
      const span = Math.max(12, Math.abs(toY(head[1]!) - toY(chest[1]!)));
      const x = Math.max(0, Math.floor(toX(chest[0]!) - span * 0.85));
      const y = Math.max(0, Math.floor(toY(chest[1]!) - span * 0.58));
      const width = Math.min(bitmap.width - x, Math.ceil(span * 1.7));
      const height = Math.min(bitmap.height - y, Math.ceil(span * 1.06));
      const context = new OffscreenCanvas(width, height).getContext("2d")!;
      context.drawImage(bitmap, x, y, width, height, 0, 0, width, height);
      bitmap.close();
      const { data } = context.getImageData(0, 0, width, height);
      let count = 0;
      // The orange shoulders of 晴弦 distinguish the avatar from the stone and hedge.
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!];
        if (r >= 82 && g >= 35 && r - g >= 20 && g - b >= 8) count++;
      }
      return count;
    },
    { image: png.toString("base64"), chest: pose.chest, head: pose.head },
  );
  expect(pixels, phase + " visible orange shoulders").toBeGreaterThan(24);
  return pose;
}

async function hold(page: Page, key: "w" | "s", ms: number) {
  await page.keyboard.down(key);
  try {
    // These durations reproduce the reported keyboard inputs.
    await page.waitForTimeout(ms);
  } finally {
    await page.keyboard.up(key);
  }
  await page.waitForFunction(() => window.game.speed === 0);
}

async function drag(page: Page, dx: number, dy: number) {
  await page.mouse.move(650, 405);
  await page.mouse.down();
  try {
    await page.mouse.move(650 + dx, 405 + dy, { steps: 8 });
  } finally {
    await page.mouse.up();
  }
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

function movement(a: { x: number; z: number }, b: { x: number; z: number }) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function headingChange(a: number, b: number) {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

test.use({ viewport: { width: 1360, height: 800 }, reducedMotion: "no-preference" });

test("西北山路远点使用校区地名", async ({ page }, info) => {
  test.setTimeout(65000);
  await start(page, { x: -1187.88, z: -679.12, yaw: -27.75 }, -0.20433255);
  await expect(page.locator("#location")).toHaveText("思明校区");
  await page.screenshot({ path: info.outputPath("northwest-location.png") });
});

test("步行重访演武片区两栋待核楼外且不触发打卡", async ({ page }, info) => {
  test.setTimeout(135000);
  await start(page, grassland);
  await expect(page.locator("#location")).toHaveText("思明校区");
  const before = await progress(page);
  for (const exterior of exteriors) {
    await choose(page, exterior);
    await page.screenshot({ path: info.outputPath(exterior.number + "-reference.png") });
    await arrive(page, exterior);
    expect(await progress(page)).toEqual(before);
    await page.screenshot({ path: info.outputPath(exterior.number + "-exterior.png") });
  }
});

test("97838 楼间靠墙环视、回正后可以倒退", async ({ page }, info) => {
  test.setTimeout(100000);
  await start(page, seam, -0.79445134, -0.14);
  const initial = await cameraFrame(page, info, "seam-start");
  await hold(page, "w", 2130);
  const near = await cameraFrame(page, info, "seam-forward");
  expect(movement(initial, near)).toBeGreaterThan(1);
  await drag(page, 300, -35);
  const turned = await cameraFrame(page, info, "seam-right-drag");
  expect(headingChange(near.view, turned.view)).toBeCloseTo(-2.25, 1);
  expect(turned.pitch - near.pitch).toBeCloseTo(-0.175, 2);
  expect(movement(near, turned)).toBeLessThan(0.15);
  await hold(page, "s", 1850);
  const reversed = await cameraFrame(page, info, "seam-backward");
  // S points back into the facade here. The earlier unrestricted slide
  // ended inside the sill. Check both motion and actual stopping clearance.
  const yaw = Math.atan2(37.6, 37.5);
  const sillDistance = (p: { x: number; z: number }) => {
    const dx = p.x + 1453.75,
      dz = p.z + 801.5;
    const along = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    const outward = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    return Math.hypot(Math.max(0.8161 - along, 0, along - 2.9761), Math.max(0, outward - 0.5174));
  };
  expect(sillDistance({ x: -1452.59, z: -802.14 })).toBeLessThan(0.02);
  expect(movement(turned, reversed)).toBeGreaterThan(0.1);
  expect(sillDistance(reversed)).toBeGreaterThanOrEqual(0.33);
  expect(sillDistance(reversed)).toBeLessThan(0.42);
  expect(sillDistance(reversed)).toBeLessThan(sillDistance(turned));
  await page.keyboard.press("c");
  await expect
    .poll(async () => Math.abs(headingChange(reversed.view, (await snapshot(page)).view)))
    .toBeGreaterThan(0.1);
  // C updates the heading before the chase camera reaches its shoulder.
  // Pair the pixel crop with the settled projection, and retain visibility
  // assertions on all intermediate frames during the change of shoulder.
  const settling = await page.evaluate(async () => {
    const samples = [];
    const { game, walkCamera: camera } = window;
    const previous = camera.position.clone();
    let quiet = 0;
    for (let frame = 0; frame < 90 && quiet < 4; frame++) {
      await new Promise<void>((done) => requestAnimationFrame(() => done()));
      const { x, z } = game.player;
      const project = (height: number) =>
        camera.position
          .clone()
          .set(x, game.height + height, z)
          .project(camera)
          .toArray();
      const delta = camera.position.distanceTo(previous);
      samples.push({ delta, chest: project(1.06), head: project(1.58) });
      quiet = delta < 0.004 ? quiet + 1 : 0;
      previous.copy(camera.position);
    }
    return { samples, quiet };
  });
  expect(settling.quiet).toBe(4);
  expect(
    settling.samples.every((s) => [...s.chest, ...s.head].every((value) => Math.abs(value) < 1)),
  ).toBe(true);
  await info.attach("recenter-projections", {
    body: JSON.stringify(settling.samples),
    contentType: "application/json",
  });
  const centered = await cameraFrame(page, info, "seam-centered");
  expect(movement(reversed, centered)).toBeLessThan(0.15);
  await hold(page, "s", 2310);
  const away = await cameraFrame(page, info, "seam-retreat");
  expect(movement(centered, away)).toBeGreaterThan(1.4);
  expect(sillDistance(away) - sillDistance(centered)).toBeGreaterThan(1.4);
  // The exterior normal of this model wall points toward increasing X and Z.
  expect((away.x - centered.x + away.z - centered.z) / Math.SQRT2).toBeGreaterThan(0.6);
  expect(away.relocations).toBe(initial.relocations);
});
