import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { dragonBoat } from "../src/pages/home/mural-catalog";
import { boreLength, borePoint, muralY, wallPoint } from "../src/pages/home/mural-space";
import { tunnelFloor, tunnelYaw } from "../src/pages/home/relief";
import { seedSave } from "./local-progress";

const aerial = "/?prefetch=0&place=" + encodeURIComponent("思明鸟瞰");
const parent = { key: "s389686", name: "芙蓉隧道" };
const murals = { key: "furong-tunnel-murals", name: "芙蓉隧道墙绘" };
const west = {
  key: "furong-tunnel-west",
  name: "芙蓉隧道西口",
  query: "隧道西口",
  // 287 walking reference and west arch center in the simulation.
  meeting: { x: -208.4, z: -116.9 },
  arch: { x: -198.4, z: -116.9 },
  outside: -1,
};
const east = {
  key: "furong-tunnel-east",
  name: "芙蓉隧道东口",
  query: "芙蓉隧道东口",
  // R16's exterior 328-02 lookback and east arch center in the simulation.
  meeting: { x: 820.23, z: -186.08 },
  arch: { x: 805.4, z: -186.3 },
  outside: 1,
};

type Portal = typeof west;

const result = (page: Page, key: string) => page.locator(`#birdList button[data-key="${key}"]`);
const choice = (page: Page, key: string) => page.locator(`#tunnelChoices [data-tunnel="${key}"]`);

function pose(page: Page, portal: Portal) {
  return page.evaluate(({ arch, meeting, outside }) => {
    const { game, walkCamera } = window;
    const { x, z, yaw } = game.player;
    const eye = walkCamera.position;
    const forward = walkCamera.getWorldDirection(eye.clone());
    const dx = arch.x - eye.x;
    const dz = arch.z - eye.z;
    const disagreement = Math.atan2(
      forward.x * dz - forward.z * dx,
      forward.x * dx + forward.z * dz,
    );
    return {
      player: { x, z, yaw },
      view: game.view,
      pitch: game.pitch,
      eye: eye.toArray(),
      forward: forward.toArray(),
      walking: game.walkingOnGround,
      underground: game.underground,
      blocked: game.solid(x, z, 0.34),
      meetingDistance: Math.hypot(x - meeting.x, z - meeting.z),
      outsideDistance: outside * (x - arch.x),
      archAngle: (Math.abs(disagreement) * 180) / Math.PI,
    };
  }, portal);
}

async function arrive(page: Page, info: TestInfo, portal: Portal, touch = false) {
  const activate = (locator: Locator) => (touch ? locator.tap() : locator.click());
  const search = page.getByRole("searchbox", { name: "搜索校园地点" });
  const name = page.locator("#birdName");

  await page.goto(aerial);
  await expect(page.locator("#bird")).toBeVisible();
  await search.fill(portal.query);
  await expect(result(page, portal.key)).toContainText(portal.name);
  await activate(result(page, portal.key));
  await expect(name).toHaveText(portal.name);

  if (touch) {
    await search.fill("隧道东口");
    await expect(result(page, east.key)).toContainText(east.name);
    await search.fill(murals.name);
    await expect(result(page, murals.key)).toContainText(murals.name);
  }

  await search.fill(parent.name);
  await activate(result(page, parent.key));
  await expect(name).toHaveText(parent.name);
  await expect(page.locator("#birdWalk")).toBeHidden();
  await expect(page.locator("#birdPoint")).toBeHidden();
  await expect(page.locator("#tunnelChoices [data-tunnel]")).toHaveCount(3);
  for (const entry of [west, east, murals]) {
    const button = choice(page, entry.key);
    await expect(button).toBeVisible();
    if (touch) await expect(button).toBeInViewport({ ratio: 1 });
  }
  await page.screenshot({ path: info.outputPath("tunnel-choices.png"), scale: "css" });

  await activate(choice(page, portal.key));
  await expect(name).toHaveText(portal.name);
  await activate(page.locator("#birdWalk"));
  await expect(page.locator("#bird")).toBeHidden({ timeout: 45000 });
  await expect(page.locator("#hud")).toBeVisible();
  await page.waitForFunction(() => performance.getEntriesByName("xmu-playable").length > 0);

  await expect
    .poll(async () => (await pose(page, portal)).archAngle, {
      message: "Walking camera points toward the portal arch",
      timeout: 10000,
    })
    .toBeLessThan(14);
  const arrival = await pose(page, portal);
  await info.attach("arrival-pose", {
    body: JSON.stringify(arrival, null, 2),
    contentType: "application/json",
  });
  await page.screenshot({ path: info.outputPath(portal.key + ".png"), scale: "css" });
  expect(arrival).toMatchObject({ walking: true, underground: false, blocked: false });
  expect(arrival.meetingDistance).toBeLessThan(2);
  expect(arrival.outsideDistance).toBeGreaterThan(6);
  expect(arrival.outsideDistance).toBeLessThan(20);
  expect(Math.abs(arrival.forward[1]!)).toBeLessThan(0.42);
}

async function followToMural(page: Page, info: TestInfo) {
  const [x, , z] = borePoint(boreLength / 2 - 30.56, 0, 0);
  const yaw = Math.PI / 2 - tunnelYaw;
  const focus = wallPoint(dragonBoat, 0.5, muralY);
  const state = () =>
    page.evaluate((focus) => {
      const { game, walkCamera } = window;
      return {
        ...game.player,
        height: game.height,
        walking: game.walkingOnGround,
        underground: game.underground,
        relocations: game.relocations,
        mural: walkCamera.position
          .clone()
          .set(...focus)
          .project(walkCamera)
          .toArray(),
      };
    }, focus);

  await seedSave(page, {
    ...new Game().snapshot(),
    player: { x, z, yaw },
    view: yaw,
    pitch: 0.025,
  });
  await page.goto("/?prefetch=0");
  await expect(page.locator("#hud")).toBeVisible();
  await page.waitForFunction(() => performance.getEntriesByName("xmu-playable").length > 0);
  const start = await state();
  expect(start).toMatchObject({ walking: true, underground: true, height: tunnelFloor });
  expect(Math.hypot(start.x - x, start.z - z)).toBeLessThan(0.02);

  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(parent.name);
  await result(page, parent.key).click();
  await expect(page.locator("#birdName")).toHaveText(parent.name);
  // The gate detour rounds the east route up to 549 m. The straight line is 548 m.
  for (const [entry, metres] of [
    [west, 483],
    [east, 549],
    [murals, 31],
  ] as const) {
    await expect(choice(page, entry.key).locator("small")).toHaveText("步行 " + metres + " m", {
      timeout: 30000,
    });
  }
  await page.screenshot({ path: info.outputPath("tunnel-walking-distances.png"), scale: "css" });

  const destination = "芙蓉隧道墙绘 · 看画会合点";
  await choice(page, murals.key).click();
  await expect(page.locator("#birdName")).toHaveText(destination);
  await page.locator("#birdPoint").click();
  await expect(page.locator("#bird")).toBeHidden();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30000 });
  await expect(target).toContainText(/步行\s+31\s*m/);
  const planned = await state();
  expect(planned.relocations).toBe(start.relocations);
  expect(Math.hypot(planned.x - x, planned.z - z)).toBeLessThan(0.02);

  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("w");
  try {
    await page.waitForFunction((x) => window.game.player.x > x + 12, x, { timeout: 15000 });
    const midway = await state();
    expect(midway).toMatchObject({ underground: true, relocations: start.relocations });
    expect(midway.x).toBeLessThan(x + 25);
    await expect(page.locator("#notice")).toHaveText("已抵达 · " + destination, { timeout: 30000 });
  } finally {
    await page.keyboard.up("w");
  }
  await expect(target).toHaveAttribute("data-route", "");
  await expect
    .poll(async () => {
      const [x, y] = (await state()).mural;
      return Math.hypot(x, y);
    })
    .toBeLessThan(0.45);
  const arrival = await state();
  expect(arrival).toMatchObject({
    walking: true,
    underground: true,
    height: tunnelFloor,
    relocations: start.relocations,
  });
  // R16's dragon boat lookback used (303.40, -151.90). The meeting point
  // puts the player farther across the passage to leave the painting clear.
  expect(Math.hypot(arrival.x - 303.4, arrival.z + 151.9)).toBeLessThan(1.5);
  expect(arrival.mural[2]).toBeGreaterThan(-1);
  expect(arrival.mural[2]).toBeLessThan(1);
  await info.attach("mural-pose", {
    body: JSON.stringify({ start, arrival }, null, 2),
    contentType: "application/json",
  });
  await page.screenshot({ path: info.outputPath("tunnel-mural-arrival.png"), scale: "css" });
}

test.describe("desktop tunnel directory", () => {
  test.use({ viewport: { width: 920, height: 544 } });

  test("opens the west portal and arrives on the dining hall side facing its arch", async ({
    page,
  }, info) => {
    test.setTimeout(90000);
    await arrive(page, info, west);
  });

  test("shows three walking distances from the bore and follows to the dragon boat mural", async ({
    page,
  }, info) => {
    test.setTimeout(100000);
    await followToMural(page, info);
  });
});

test.describe("touch tunnel directory", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("opens the east portal and arrives outside the gate facing its arch", async ({
    page,
  }, info) => {
    test.setTimeout(90000);
    await arrive(page, info, east, true);
  });
});
