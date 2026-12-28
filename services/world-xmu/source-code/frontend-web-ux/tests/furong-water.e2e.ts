import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { Scene } from "three";
import { furong6WaterPoints } from "../src/pages/home/furong6-water-points";
import { furongWaterRestSeat } from "../src/pages/home/furong-water-plan";
import { Game, distance, type Point } from "../src/pages/home/game";
import { borePoint, boreStation } from "../src/pages/home/mural-space";
import {
  along,
  campusMarket,
  rows,
  shopDoorHalfWidth,
  shopFront,
} from "../src/pages/home/public-places";
import { tunnelFloor, tunnelYaw } from "../src/pages/home/relief";
import { seedSave } from "./local-progress";
import { walkControls } from "./walk-controls";

const market = campusMarket("p391226")!;
const row = rows.find(({ building }) => building === market.hostKey)!;
const unit = row.shops.find(({ key }) => key === market.key)!;
const [shopX, shopZ] = along(row, unit.u, 0);
const shop = { x: shopX, z: shopZ, yaw: row.yaw };
const [portalX, , portalZ] = borePoint(0, 0, 0);
const tunnel = { x: portalX, z: portalZ, yaw: tunnelYaw - Math.PI / 2 };
const bench = furongWaterRestSeat;
const streetStart = { x: -340.14, z: -89.86, yaw: 1.5387 };
const viewport = { width: 1124, height: 662 };
const bottleName = "furong6-water-bottle";
const point = ([x, z]: [number, number]) => ({ x, z });
const tunnelArrival = { x: -208.4, z: -116.9 };
const localOrigin = /^(localhost|127\.0\.0\.1|\[::1\])$/;

function state(page: Page) {
  return page.evaluate(() => {
    const { game } = window;
    return {
      ...game.player,
      height: game.height,
      view: game.view,
      walking: game.walkingOnGround,
      underground: game.underground,
      seated: game.seated,
      relocations: game.relocations,
    };
  });
}

function local(frame: typeof shop, { x, z }: Point) {
  const dx = x - frame.x,
    dz = z - frame.z;
  const c = Math.cos(frame.yaw),
    s = Math.sin(frame.yaw);
  return { u: dx * c - dz * s, v: dx * s + dz * c };
}

async function follow(page: Page, place: { key: string; name: string }, at: Point, label: string) {
  const start = await state(page);
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(place.name);
  await page.locator(`#birdList button[data-key="${place.key}"]`).click();
  await expect(page.locator("#birdName")).toHaveText(place.name);
  const route = page.locator("#birdPoint");
  await expect(route).toHaveText(label);
  await route.click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30000 });
  await expect(target).toContainText(place.name);
  expect(distance(await state(page), start)).toBeLessThan(0.05);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await expect(target).not.toHaveAttribute("aria-pressed", "true", { timeout: 65000 });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  const arrival = await state(page);
  expect(distance(arrival, start)).toBeGreaterThan(12);
  expect(distance(arrival, at)).toBeLessThan(1);
  expect(arrival).toMatchObject({
    walking: true,
    underground: false,
    relocations: start.relocations,
  });
  return arrival;
}

async function face(page: Page, yaw: number) {
  const heading = async () => {
    const error = (await state(page)).view - yaw;
    return Math.atan2(Math.sin(error), Math.cos(error));
  };
  const pixels = Math.round((await heading()) / 0.0075);
  if (pixels) {
    const x = viewport.width / 2,
      y = viewport.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    try {
      await page.mouse.move(x + pixels, y, { steps: 6 });
    } finally {
      await page.mouse.up();
    }
  }
  await expect.poll(async () => Math.abs(await heading())).toBeLessThan(0.02);
}

async function trackBottle(page: Page) {
  await page.addInitScript(() => {
    const devtools = new EventTarget();
    const probe = { scenes: new Set<Scene>() };
    Object.assign(window, { __THREE_DEVTOOLS__: devtools, furongWaterProbe: probe });
    devtools.addEventListener("observe", (event) => {
      const scene = (event as CustomEvent<Scene>).detail;
      if (!scene?.isScene) return;
      const previous = scene.onAfterRender;
      scene.onAfterRender = function (...args) {
        previous.apply(this, args);
        if (args[0].domElement.id === "world" && args[2] === window.walkCamera) {
          probe.scenes.add(scene);
          scene.onAfterRender = previous;
        }
      };
    });
  });
}

declare global {
  interface Window {
    furongWaterProbe?: { scenes: Set<Scene> };
  }
}

function heldBottle(page: Page) {
  return page.evaluate((name) => {
    const bottle = Array.from(window.furongWaterProbe?.scenes ?? [])
      .map((scene) => scene.getObjectByName(name))
      .find(Boolean);
    if (!bottle) return false;
    for (let node: typeof bottle | null = bottle; node; node = node.parent) {
      if (!node.visible) return false;
    }
    const { game, walkCamera } = window;
    const grip = bottle.getWorldPosition(bottle.position.clone());
    if (Math.hypot(grip.x - game.player.x, grip.z - game.player.z) > 1.2) return false;
    const screen = grip.project(walkCamera);
    return Math.abs(screen.x) < 1 && Math.abs(screen.y) < 1 && Math.abs(screen.z) < 1;
  }, bottleName);
}

function shot(page: Page, info: TestInfo, name: string) {
  return page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 90 });
}

test.use({ viewport, serviceWorkers: "block" });

test("15 · 芙蓉6超市取水、模拟结账、步行到隧道歇脚喝水", async ({ page }, info) => {
  test.setTimeout(170000);
  const external: string[] = [];
  await page.route(
    (url) => /^https?:$/.test(url.protocol) && !localOrigin.test(url.hostname),
    (route) => {
      external.push(route.request().url());
      return route.abort();
    },
  );
  await trackBottle(page);
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await seedSave(page, {
    ...new Game().snapshot(),
    player: streetStart,
    view: streetStart.yaw,
    daylight: 0,
  });
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  await page.waitForFunction(() => performance.getEntriesByName("xmu-playable").length > 0);
  const api: string[] = [];
  page.on("request", (request) => {
    const address = new URL(request.url());
    if (address.pathname.startsWith("/api/")) api.push(`${request.method()} ${address.pathname}`);
  });
  const panel = page.locator("#furongWater");
  const action = page.locator("#furongWaterAction");
  const interact = async (label: string, phase: string) => {
    await expect(action).toBeVisible();
    await expect(action).toHaveText(label);
    await page.keyboard.press("e");
    await expect(panel).toHaveAttribute("data-phase", phase);
  };
  const start = await state(page);
  expect(distance(start, streetStart)).toBeLessThan(0.35);
  await expect(action).toBeHidden();
  expect(await heldBottle(page)).toBe(false);
  const arrival = await follow(page, market, point(market.street), "导航到超市台阶");
  await face(page, market.inwardYaw);
  const move = await walkControls(page, shop, false);
  const across = local(shop, arrival).u;
  if (across > 0.25) await move("a", 0);
  if (across < -0.25) await move("d", 0);
  await move("w", shopFront + 0.65);
  const door = await state(page);
  expect(local(shop, door).v).toBeGreaterThan(shopFront);
  expect(Math.abs(local(shop, door).u)).toBeLessThan(shopDoorHalfWidth - 0.34);
  await shot(page, info, "354-shop-door");
  await move("w", shopFront - 0.85);
  const inside = await state(page);
  expect(local(shop, inside).v).toBeLessThan(shopFront - 0.4);
  expect(inside.height).toBeCloseTo(market.floor, 1);
  await expect(action).toBeHidden();
  const { pickup, checkout } = furong6WaterPoints;
  await move("w", pickup.v);
  const cooler = await state(page);
  await interact("看冷柜", "inspecting");
  await shot(page, info, "354-cooler");
  await interact("拿一瓶水", "picked");
  await expect.poll(() => heldBottle(page)).toBe(true);

  await move("s", checkout.v);
  await move("a", checkout.du);
  const cashier = await state(page);
  await interact("问收银员", "quoted");
  await expect(panel).toContainText(/模拟|无需付款/);
  await shot(page, info, "354-cashier");
  await interact("模拟结账", "paid");
  await move("d", 0);
  await move("s", 2.6);
  const outside = await state(page);
  expect(local(shop, outside).v).toBeGreaterThan(1);
  await expect(panel).toHaveAttribute("data-phase", "paid");
  await expect(action).toBeHidden();
  await expect.poll(() => heldBottle(page)).toBe(true);
  await shot(page, info, "354-carry-out");

  const portal = await follow(
    page,
    { key: "s389686", name: "芙蓉隧道" },
    tunnelArrival,
    "步行导航",
  );
  await face(page, -tunnel.yaw);
  const walkTunnel = await walkControls(page, tunnel, false);
  const side = local(tunnel, portal).u;
  if (side > 0.25) await walkTunnel("a", 0);
  if (side < -0.25) await walkTunnel("d", 0);
  const approach = local(tunnel, bench.approach);
  await walkTunnel("w", approach.v);
  await walkTunnel("d", approach.u);
  const rest = await state(page);
  expect(rest.height).toBeCloseTo(tunnelFloor, 2);
  expect(rest.underground).toBe(true);
  expect(distance(rest, bench.approach)).toBeLessThan(0.65);
  expect(boreStation(rest.x, rest.z)).toBeGreaterThan(15);
  await expect(panel).toHaveAttribute("data-phase", "paid");
  await expect.poll(() => heldBottle(page)).toBe(true);
  await interact("坐下歇脚", "resting");
  const seated = await state(page);
  expect(seated).toMatchObject({ seated: true, underground: true });
  expect(distance(seated, bench)).toBeLessThan(0.08);
  await expect.poll(() => heldBottle(page)).toBe(true);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { game, walkCamera } = window;
        return Math.hypot(
          walkCamera.position.x - game.player.x,
          walkCamera.position.z - game.player.z,
        );
      }),
    )
    .toBeGreaterThan(1.4);
  await shot(page, info, "354-tunnel-rest");
  await interact("喝水", "drinking");
  await shot(page, info, "354-tunnel-drink");
  await expect(panel).toHaveAttribute("data-phase", "finished");
  await expect.poll(() => heldBottle(page)).toBe(false);
  await page.locator("#furongWaterLeave").click();
  const standing = await state(page);
  expect(standing).toMatchObject({ seated: false, walking: true, underground: true });
  expect(distance(standing, rest)).toBeLessThan(0.08);
  for (const pose of [arrival, door, inside, cooler, cashier, outside, portal, rest, seated])
    expect(pose.relocations).toBe(start.relocations);
  expect(external).toEqual([]);
  expect(api).toEqual([]);
  await info.attach("354-route-poses", {
    body: JSON.stringify(
      { start, arrival, door, inside, cooler, cashier, outside, portal, rest, seated, standing },
      null,
      2,
    ),
    contentType: "application/json",
  });
});
