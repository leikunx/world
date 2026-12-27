import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game, type Point } from "../src/pages/home/game";
import { gatePoint, gates } from "../src/pages/home/gates";
import {
  qunxianGateApproach,
  qunxianPassage,
  qunxianSideAxis,
} from "../src/pages/home/qunxian-passage";
import { terrainHeight } from "../src/pages/home/relief";
import { seedSave } from "./local-progress";

const gate = gates.find((entry) => entry.id === "qunxian")!;
const c = Math.cos(gate.yaw);
const s = Math.sin(gate.yaw);
const at = (u: number, v: number) => gatePoint(gate, u, v);
const streetFront = { x: -1183.35, z: -315.92, yaw: 1.9078026308726126, pitch: -0.165 };
const { street, inside } = qunxianGateApproach;
const sideOpening = at(qunxianSideAxis, 2.4);
const photoStyle = "#hud { visibility: hidden !important; }";

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const bearing = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.z - to.z);
const delta = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function local(p: Point) {
  const dx = p.x - gate.x;
  const dz = p.z - gate.z;
  return { u: dx * c - dz * s, v: dx * s + dz * c };
}

function observe(page: Page, duration = 0) {
  return page.evaluate(async (duration) => {
    const read = () => {
      const game = window.game;
      const camera = window.walkCamera;
      const m = camera.matrixWorld.elements;
      return {
        ...game.player,
        relocations: game.relocations,
        walking: game.walkingOnGround,
        solid: game.solid(game.player.x, game.player.z, 0.31),
        view: game.view,
        pitch: game.pitch,
        cameraYaw: Math.atan2(-m[8]!, m[10]!),
        cameraPitch: Math.asin(m[9]!),
        eye: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
      };
    };
    const samples = [read()];
    const end = performance.now() + duration;
    while (performance.now() < end) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      samples.push(read());
    }
    return samples;
  }, duration);
}

type Pose = Awaited<ReturnType<typeof observe>>[number];

async function pose(page: Page) {
  return (await observe(page))[0]!;
}

async function begin(page: Page, start: Point & { yaw: number; pitch: number }) {
  const game = new Game();
  game.character = "qingxian";
  const { x, z, yaw, pitch } = start;
  await seedSave(page, { ...game.snapshot(), player: { x, z, yaw }, view: yaw, pitch });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?quality=balanced");
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 45000 });
  await expect(world).toHaveAttribute("data-pedestrians", "ready", { timeout: 30000 });
  await expect(page.locator("#hud")).toBeVisible();
  const loaded = await pose(page);
  expect(distance(loaded, start)).toBeLessThan(0.03);
  expect(loaded.walking).toBe(true);
  return loaded;
}

async function look(page: Page, yaw: number, pitch: number) {
  const before = await pose(page);
  const dx = Math.round(-delta(yaw, before.view) / 0.0075);
  const dy = Math.round((pitch - before.pitch) / 0.005);
  // A drag shorter than four pixels is handled as a pointer-lock click.
  if (Math.hypot(dx, dy) < 4) return;
  await page.mouse.move(650, 390);
  await page.mouse.down();
  try {
    await page.mouse.move(650 + dx, 390 + dy, { steps: 6 });
  } finally {
    await page.mouse.up();
  }
  await expect.poll(async () => Math.abs(delta((await pose(page)).view, yaw))).toBeLessThan(0.025);
  expect(Math.abs((await pose(page)).pitch - pitch)).toBeLessThan(0.03);
}

async function pressed<T>(page: Page, key: string, action: () => Promise<T>) {
  await page.keyboard.down(key);
  try {
    return await action();
  } finally {
    await page.keyboard.up(key);
    await page.waitForFunction(() => Math.abs(window.game.speed) < 0.05);
  }
}

async function walk(page: Page, target: Point, relocations: number) {
  const before = await pose(page);
  await look(page, bearing(before, target), -0.065);
  await pressed(page, "w", () =>
    page.waitForFunction(
      ({ x, z }) => Math.hypot(window.game.player.x - x, window.game.player.z - z) < 0.32,
      target,
      { timeout: 13000 },
    ),
  );
  const after = await pose(page);
  expect(distance(after, target)).toBeLessThan(0.5);
  expect(after.relocations).toBe(relocations);
  expect(after.walking && !after.solid).toBe(true);
  return after;
}

function shot(page: Page, info: TestInfo, name: string) {
  return page.screenshot({
    path: info.outputPath(name + ".jpg"),
    quality: 93,
    scale: "css",
    style: photoStyle,
  });
}

async function cameraClear(page: Page, before: Pose, after: Pose) {
  expect(distance(before, after)).toBeLessThan(0.025);
  expect(after.relocations).toBe(before.relocations);
  const { eye } = after;
  const height = eye.y - terrainHeight(eye.x, eye.z);
  const blocked = await page.evaluate(
    ({ eye, height }) =>
      window.game.solid(eye.x, eye.z, 0.08, height) ||
      !!window.game.walks?.camera(eye.x, eye.z, eye.y),
    { eye, height },
  );
  expect(blocked).toBe(false);
}

async function overhead(page: Page, info: TestInfo, point: Point, name: string) {
  const start = await pose(page);
  await look(page, bearing(start, point), 0.58);
  await expect.poll(async () => (await pose(page)).cameraPitch).toBeGreaterThan(0.34);
  const viewed = await pose(page);
  await cameraClear(page, start, viewed);
  await shot(page, info, name);
  return viewed;
}

async function reverse(page: Page, info: TestInfo, start: Pose) {
  const rear = start.view + Math.PI;
  await look(page, rear, -0.08);
  await expect
    .poll(async () => Math.abs(delta((await pose(page)).cameraYaw, rear)))
    .toBeLessThan(0.5);
  const viewed = await pose(page);
  expect(Math.abs(delta(viewed.cameraYaw, start.cameraYaw))).toBeGreaterThan(2.25);
  await cameraClear(page, start, viewed);
  await shot(page, info, "reverse-side-opening");
  return viewed;
}

async function crowdView(page: Page, info: TestInfo) {
  await page.waitForFunction(
    ({ x, z, c, s }) => {
      const game = window.game;
      const camera = window.walkCamera;
      return game.crowd?.people.some((person) => {
        if (person.pace <= 0.3) return false;
        const dx = person.x - x;
        const dz = person.z - z;
        const u = dx * c - dz * s;
        const v = dx * s + dz * c;
        if (u < 9.9 || u > 12 || Math.abs(v) > 8) return false;
        const point = camera.position.clone().set(person.x, game.height + 1.25, person.z);
        point.project(camera);
        return Math.abs(point.x) < 0.9 && Math.abs(point.y) < 0.9 && Math.abs(point.z) < 1;
      });
    },
    { x: gate.x, z: gate.z, c, s },
    { timeout: 16000 },
  );
  await shot(page, info, "side-lane-with-pedestrians");
}

function readings(info: TestInfo, data: unknown) {
  return info.attach("qunxian-lane-readings", {
    body: JSON.stringify(data),
    contentType: "application/json",
  });
}

function crossSide(a: Point, b: Point) {
  const first = local(a);
  const second = local(b);
  expect(first.v * second.v).toBeLessThan(0);
  const u = first.u + (first.v * (second.u - first.u)) / (first.v - second.v);
  expect(u).toBeGreaterThan(9.9);
  expect(u).toBeLessThan(12);
  return u;
}

test.use({ viewport: { width: 1360, height: 800 } });

test("09-D 从街边辨认侧通道、保留围带并实际进校", async ({ page }, info) => {
  test.setTimeout(120000);
  const start = await begin(page, streetFront);
  await shot(page, info, "street-front");

  const queue = await walk(page, at(5.82, 11), start.relocations);
  await look(page, bearing(queue, at(5.82, 5)), -0.065);
  const pressing = await pressed(page, "w", () => observe(page, 1400));
  const blocked = await pose(page);
  // The player stops at v=8.63 on the street side of the queue barrier.
  expect(local(blocked).v).toBeLessThan(9.1);
  expect(Math.min(...pressing.map((p) => local(p).v), local(blocked).v)).toBeGreaterThan(8.35);
  expect(pressing.every((p) => p.relocations === start.relocations && p.walking)).toBe(true);
  await shot(page, info, "queue-barrier");
  await pressed(page, "s", () =>
    expect.poll(async () => local(await pose(page)).v, { timeout: 7000 }).toBeGreaterThan(13),
  );

  await walk(page, street.point, start.relocations);
  const arrow = await overhead(page, info, street.look, "street-side-arrow");
  for (const point of qunxianPassage.slice(1, -1)) await walk(page, point, start.relocations);
  await crowdView(page, info);
  const opening = await walk(page, sideOpening, start.relocations);
  const turned = await reverse(page, info, opening);
  const entered = await walk(page, at(qunxianSideAxis, -3.2), start.relocations);
  const crossing = crossSide(opening, entered);
  const stop = await walk(page, inside.point, start.relocations);
  expect(local(stop).v).toBeLessThan(-10.5);
  await readings(info, { start, queue, blocked, arrow, opening, turned, entered, crossing, stop });
});

test("09-D 校内独立起步沿红棚侧通道出街", async ({ page }, info) => {
  test.setTimeout(100000);
  const start = await begin(page, { ...inside.point, yaw: inside.yaw, pitch: -0.065 });
  const arrow = await overhead(page, info, inside.look, "campus-side-arrow");
  const before = await walk(page, at(qunxianSideAxis, -3.2), start.relocations);
  const after = await walk(page, sideOpening, start.relocations);
  const crossing = crossSide(before, after);
  for (const point of [...qunxianPassage].reverse().slice(1))
    await walk(page, point, start.relocations);
  const streetStop = await pose(page);
  expect(local(streetStop).v).toBeGreaterThan(21.5);
  await look(page, bearing(streetStop, gate), -0.1);
  await shot(page, info, "street-after-exit");
  await readings(info, { start, arrow, before, after, crossing, streetStop });
});

test("09-D 目录群贤校门停在校内并自动面向红棚", async ({ page }, info) => {
  test.setTimeout(100000);
  const start = await begin(page, { ...street.point, yaw: street.yaw, pitch: -0.065 });
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.locator("#birdSearch").fill("群贤校门");
  await page.locator('#birdList button[data-key="b392867"]').click();
  await expect(page.locator("#birdKind")).toContainText("校内 · 侧通道");
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 20000 });
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await pressed(page, "w", () =>
    expect(page.locator("#notice")).toContainText("已抵达 · 群贤校门", { timeout: 40000 }),
  );
  await expect(page.locator("#center")).toHaveAccessibleName("面向群贤校门");
  await expect
    .poll(async () => {
      const arrived = await pose(page);
      return Math.abs(delta(arrived.cameraYaw, bearing(arrived.eye, inside.look)));
    })
    .toBeLessThan(0.2);
  const arrived = await pose(page);
  expect(distance(arrived, inside.point)).toBeLessThan(0.65);
  expect(Math.abs(delta(arrived.view, bearing(arrived, inside.look)))).toBeLessThan(0.12);
  expect(arrived.relocations).toBe(start.relocations);
  expect(arrived.walking && !arrived.solid).toBe(true);
  await shot(page, info, "directory-faces-red-canopy");
  await readings(info, { start, arrived });
});
