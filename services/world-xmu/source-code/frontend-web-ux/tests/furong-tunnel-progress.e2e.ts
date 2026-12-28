import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { stops } from "../../backend-service/landmarks";
import { isSaveData } from "../../backend-service/save";
import { Game } from "../src/pages/home/game";
import { murals } from "../src/pages/home/mural-catalog";
import { boreLength, borePoint, boreStation } from "../src/pages/home/mural-space";
import { tunnelFloor, tunnelYaw } from "../src/pages/home/relief";
import { seedSave, stored } from "./local-progress";

const tunnelId = 16;
const completed = [0, 1, 2, 3, 4, 6, 7];
const discovered = [...completed, tunnelId];
const dining = {
  player: { x: -285.15, z: -167.63, yaw: -12.89 },
  view: -3.410573077316556,
  pitch: 0.01,
};
const furong8 = { x: -274.72, z: -57.59 };
const grass = { x: -229.3, z: -106.03, yaw: -17.17 };
const url = "/?quality=balanced&prefetch=0";

type Point = { x: number; z: number };
type Observation = {
  announcements: (Point & { text: string; underground: boolean })[];
  underground: boolean;
  nearestLegacyPin: number;
};

declare global {
  interface Window {
    furongTunnelProgress?: Observation;
  }
}

async function observe(page: Page) {
  await page.addInitScript(
    ({ pin }) => {
      if (location.protocol !== "http:") return;
      localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
      const trace: Observation = {
        announcements: [],
        underground: false,
        nearestLegacyPin: Infinity,
      };
      window.furongTunnelProgress = trace;
      // Keep announcements that would otherwise expire during a route or reload.
      new MutationObserver((records) => {
        for (const { target, addedNodes } of records) {
          if (!(target instanceof HTMLElement) || target.id !== "notice") continue;
          for (const node of addedNodes) {
            const text = node.textContent;
            if (!text?.includes("已点亮芙蓉隧道")) continue;
            const game = window.game;
            const { x, z } = game.player;
            trace.announcements.push({ text, x, z, underground: game.underground });
          }
        }
      }).observe(document, { subtree: true, childList: true });
      function sample() {
        const game = window.game;
        if (game) {
          trace.underground ||= game.underground;
          trace.nearestLegacyPin = Math.min(
            trace.nearestLegacyPin,
            Math.hypot(game.player.x - pin.x, game.player.z - pin.z),
          );
        }
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    },
    { pin: stops[tunnelId]! },
  );
}

async function ready(page: Page) {
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#hud")).toBeVisible();
  await page.waitForFunction(() => performance.getEntriesByName("xmu-playable").length > 0);
}

function state(page: Page) {
  return page.evaluate(() => {
    const game = window.game;
    return {
      ...game.player,
      height: game.height,
      floor: game.footSupport?.floor ?? 0,
      underground: game.underground,
      walking: game.walkingOnGround,
      relocations: game.relocations,
      visited: [...game.visited],
    };
  });
}

const trace = (page: Page) => page.evaluate(() => window.furongTunnelProgress!);
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

async function begin(
  page: Page,
  player: Point & { yaw: number },
  view = player.yaw,
  pitch = 0.025,
) {
  await observe(page);
  const seed = { ...new Game().snapshot(), player, view, pitch, visited: [...completed] };
  expect(isSaveData(seed)).toBe(true);
  await seedSave(page, seed);
  await page.goto(url);
  await ready(page);
  const initial = await state(page);
  expect(distance(initial, player)).toBeLessThan(0.1);
  expect(initial.walking && !initial.underground).toBe(true);
  expect(initial.visited).toEqual(completed);
  await expect(page.locator("#count")).toHaveText("7 / 20");
  return initial;
}

async function snapshot(page: Page, info: TestInfo, name: string) {
  const pose = await state(page);
  await page.screenshot({ path: info.outputPath(name + ".png"), scale: "css" });
  await info.attach(name, {
    body: JSON.stringify({ pose, trace: await trace(page) }, null, 2),
    contentType: "application/json",
  });
}

async function holdMovement(
  page: Page,
  key: "w" | "s",
  stop: () => Promise<unknown>,
  sprint = false,
) {
  if (sprint) await page.keyboard.down("Shift");
  await page.keyboard.down(key);
  try {
    await stop();
  } finally {
    await page.keyboard.up(key);
    if (sprint) await page.keyboard.up("Shift");
  }
  await page.waitForFunction(() => window.game.speed === 0);
}

async function expectNoDiscovery(page: Page) {
  expect((await state(page)).visited).toEqual(completed);
  expect((await trace(page)).announcements).toEqual([]);
  await expect(page.locator("#count")).toHaveText("7 / 20");
}

test.use({ viewport: { width: 960, height: 568 } });

test("15 · 从芙蓉餐厅一楼跟随到芙蓉8，不点亮芙蓉隧道", async ({ page }, info) => {
  test.setTimeout(100000);
  const initial = await begin(page, dining.player, dining.view, dining.pitch);
  expect(initial.floor).toBe(1);
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.locator("#birdSearch").fill("芙蓉8");
  await page.locator('#birdList button[data-key="b389931"]').click();
  await expect(page.locator("#birdPoint")).toHaveText("步行导航");
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 25000 });
  await expect(target).toContainText(/芙蓉8.*步行/);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await holdMovement(
    page,
    "w",
    () => expect(target).toHaveAttribute("data-route", "", { timeout: 52000 }),
    true,
  );
  await snapshot(page, info, "furong8-arrived");
  const arrived = await state(page);
  expect(distance(arrived, furong8)).toBeLessThan(4);
  expect(arrived.relocations).toBe(initial.relocations);
  expect(arrived.walking && !arrived.underground).toBe(true);
  expect((await trace(page)).underground).toBe(false);
  await expectNoDiscovery(page);
});

test("15 · 经过报告中的室外草坡坐标，不点亮芙蓉隧道", async ({ page }, info) => {
  test.setTimeout(60000);
  const initial = await begin(page, grass);
  await holdMovement(page, "w", () => page.waitForFunction(() => window.game.player.x > -228.9));
  await snapshot(page, info, "grass-by-the-old-pin");
  const after = await state(page);
  expect(after.relocations).toBe(initial.relocations);
  expect(after.walking && !after.underground).toBe(true);
  const running = await trace(page);
  expect(running.underground).toBe(false);
  expect(running.nearestLegacyPin).toBeLessThan(21);
  await expectNoDiscovery(page);
});

for (const direction of [1, -1]) {
  const west = direction === 1;
  const portal = west ? 0 : boreLength;
  const mural = west ? murals[0]! : murals.at(-1)!;
  const nearEdge = direction * (mural.station - portal) - mural.width / 2;
  const farEdge = nearEdge + mural.width;
  const yaw = (direction * Math.PI) / 2 - tunnelYaw;
  const [portalX, , portalZ] = borePoint(portal, 0, 0);
  const axis = { x: Math.sin(yaw), z: -Math.cos(yaw) };
  const [x, , z] = borePoint(portal - direction * 5, 0, 0);
  const inward = ({ x, z }: Point) => direction * (boreStation(x, z) - portal);

  test(`15 · 从${west ? "西" : "东"}口走过首幅壁画才点亮芙蓉隧道，读档折返不重发`, async ({
    page,
  }, info) => {
    test.setTimeout(85000);
    const initial = await begin(page, { x, z, yaw });
    async function move(key: "w" | "s", to: number) {
      const sign = key === "w" ? 1 : -1;
      // Use the portal's inward axis for a W step on either side.
      await holdMovement(page, key, () =>
        page.waitForFunction(
          ({ portalX, portalZ, axis, to, sign }) => {
            const { x, z } = window.game.player;
            const travelled = (x - portalX) * axis.x + (z - portalZ) * axis.z;
            return (travelled - to) * sign >= -0.24;
          },
          { portalX, portalZ, axis, to, sign },
          { timeout: 15000 },
        ),
      );
      const stopped = await state(page);
      expect(Math.abs(inward(stopped) - to)).toBeLessThan(1);
      return stopped;
    }
    const byMural = await move("w", farEdge - 1.65);
    expect(byMural.underground && byMural.walking).toBe(true);
    expect(byMural.height).toBeCloseTo(tunnelFloor, 3);
    expect(byMural.relocations).toBe(initial.relocations);
    expect(inward(byMural)).toBeGreaterThan(nearEdge);
    expect(inward(byMural)).toBeLessThan(farEdge);
    await snapshot(page, info, "beside-first-mural");
    await expectNoDiscovery(page);

    const beyondMural = await move("w", farEdge + 1.75);
    expect(beyondMural.underground && beyondMural.walking).toBe(true);
    expect(beyondMural.relocations).toBe(initial.relocations);
    expect(inward(beyondMural)).toBeGreaterThan(farEdge);
    expect(beyondMural.visited).toEqual(discovered);
    await expect(page.locator("#count")).toHaveText("8 / 20");
    const recorded = (await trace(page)).announcements;
    expect(recorded).toHaveLength(1);
    expect(recorded[0]!.underground).toBe(true);
    expect(inward(recorded[0]!)).toBeGreaterThanOrEqual(farEdge - 0.05);
    await snapshot(page, info, "past-first-mural");

    await expect.poll(async () => (await stored(page))?.state?.visited).toEqual(discovered);
    await page.reload();
    await ready(page);
    const restored = await state(page);
    expect(restored.underground && restored.walking).toBe(true);
    expect(distance(restored, beyondMural)).toBeLessThan(1);
    expect(restored.visited).toEqual(discovered);
    expect((await trace(page)).announcements).toEqual([]);
    const retreated = await move("s", -5);
    expect(retreated.walking && !retreated.underground).toBe(true);
    const repeated = await move("w", farEdge + 1.75);
    expect(repeated.underground && repeated.walking).toBe(true);
    expect(repeated.relocations).toBe(restored.relocations);
    expect(repeated.visited).toEqual(discovered);
    expect((await trace(page)).announcements).toEqual([]);
    await expect(page.locator("#count")).toHaveText("8 / 20");
    await expect.poll(async () => (await stored(page))?.state?.visited).toEqual(discovered);
    await snapshot(page, info, "reentered-after-reload");
  });
}
