import { expect, test, type Page } from "@playwright/test";
import { dananWaitingPoint } from "../src/pages/home/danan-pedestrian";
import { Game } from "../src/pages/home/game";
import { spawn } from "../src/pages/home/opening-route";
import { seedSave } from "./local-progress";

const yixuan = {
  query: "智能制造学院",
  key: "b382400",
  name: "亦玄馆",
  point: { x: -991.7, z: -479.6 },
  radius: 1.75,
};
const terminal = {
  query: "南普陀站",
  key: "p389932",
  name: "厦大（南普陀）站",
  point: dananWaitingPoint,
  radius: 0.6,
};

test.use({ viewport: { width: 1360, height: 800 } });

async function ageFleet(page: Page) {
  return page.evaluate(
    async ({ fleetModule, reliefModule }) => {
      const [{ carBody, playerBody }, { terrainHeight }] = await Promise.all([
        import(fleetModule) as Promise<typeof import("../src/pages/home/transit-fleet")>,
        import(reliefModule) as Promise<typeof import("../src/pages/home/relief")>,
      ]);
      const game = window.game;
      const crowd = game.crowd!;
      const fleet = crowd.fleet!;
      const car = carBody(game.car.x, game.car.z, game.car.yaw);
      const actor = playerBody(game.player, game.trafficHeight, false);
      const walkers = crowd.people.filter((p) => !p.tunnel && p.route.place !== "sand");
      const people = walkers.map(() => ({ x: 0, y: 0, z: 0, dx: 1, dz: 0, half: 0.3, width: 0.3 }));
      const bodies = () => {
        for (const [index, person] of walkers.entries()) {
          const foot = people[index]!;
          foot.x = person.x;
          foot.y = terrainHeight(person.x, person.z);
          foot.z = person.z;
        }
        return [car, actor, ...people];
      };
      // Advance the real queue while the walker still occupies the reported starting point.
      for (let tick = 0; tick < 1750; tick++) {
        for (let i = 0; i < 3; i++) crowd.step(1 / 30, game);
        fleet.advance(0.1, bodies);
      }
      return fleet.buses.filter(
        ({ away, pose }) =>
          !away && pose.x > -810 && pose.x < -735 && pose.z > -565 && pose.z < -518,
      ).length;
    },
    {
      fleetModule: "/src/pages/home/transit-fleet.ts",
      reliefModule: "/src/pages/home/relief.ts",
    },
  );
}

async function follow(page: Page, destination: typeof yixuan) {
  // Reaching the notice can precede the end of the sprint by one braking distance.
  await page.waitForFunction(() => Math.abs(window.game.speed) < 0.01);
  const before = await page.evaluate(() => ({
    position: { ...window.game.player },
    relocations: window.game.relocations,
  }));
  const target = page.locator("#target");
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.locator("#birdSearch").fill(destination.query);
  await page.locator(`#birdList button[data-key="${destination.key}"]`).click();
  await expect(page.locator("#birdPoint")).toHaveText("步行导航");
  await page.locator("#birdPoint").click();
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 16000 });
  await expect(target).toContainText(destination.name);
  expect(await page.evaluate(() => window.game.player)).toMatchObject({
    x: before.position.x,
    z: before.position.z,
  });
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => window.game.relocations)).toBe(before.relocations);

  const monitoring = page.evaluate(
    ({ destination, before }) => {
      const game = window.game;
      const notice = document.getElementById("notice")!;
      const started = performance.now();
      let lastProgress = started;
      let progressPosition = before.position;
      let previous = before.position;
      let greatestGap = 0;
      let travelled = 0;
      return new Promise<{
        failure: string | null;
        point: { x: number; z: number };
        elapsed: number;
        gap: number;
        travelled: number;
        route: string | null;
        notice: string | null;
      }>((resolve) => {
        const sample = () => {
          const now = performance.now();
          const point = { ...game.player };
          const route = document.getElementById("target")!;
          const displacement = Math.hypot(point.x - previous.x, point.z - previous.z);
          previous = point;
          travelled += displacement;
          greatestGap = Math.max(greatestGap, now - lastProgress);
          if (Math.hypot(point.x - progressPosition.x, point.z - progressPosition.z) >= 0.5) {
            lastProgress = now;
            progressPosition = point;
          }
          const distance = Math.hypot(point.x - destination.point.x, point.z - destination.point.z);
          const arrived =
            distance < destination.radius &&
            notice.textContent?.startsWith(`已抵达 · ${destination.name}`);
          let failure: string | null = null;
          if (game.relocations !== before.relocations || displacement > 3)
            failure = "unexpected relocation";
          else if (!game.walkingOnGround) failure = "left walking mode";
          else if (game.busAt?.(point.x, point.z, 0.3, 0)) failure = "coach overlap";
          else if (greatestGap >= 18000) failure = "18 seconds without a half-meter of progress";
          else if (
            !arrived &&
            route.dataset.route !== "planning" &&
            route.getAttribute("aria-pressed") !== "true"
          )
            failure = "follow stopped before arrival";
          else if (now - started >= 75000) failure = "destination not reached in 75 seconds";
          if (arrived || failure) {
            resolve({
              failure,
              point,
              elapsed: now - started,
              gap: greatestGap,
              travelled,
              route: route.textContent,
              notice: notice.textContent,
            });
          } else requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
    },
    { destination, before },
  );
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    const result = await monitoring;
    console.log(destination.name, JSON.stringify(result));
    await test.info().attach(`walk-${destination.key}`, {
      body: JSON.stringify(result),
      contentType: "application/json",
    });
    expect(result.failure, JSON.stringify(result)).toBeNull();
    const minimum =
      Math.hypot(before.position.x - destination.point.x, before.position.z - destination.point.z) -
      destination.radius;
    expect(result.travelled).toBeGreaterThan(minimum);
    expect(result.gap).toBeLessThan(18000);
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  expect(await page.evaluate(() => window.game.car)).toEqual(spawn.car);
}

for (const scenario of [
  {
    name: "03-B 车队内侧走到亦玄馆后原地返程到南普陀站",
    player: { x: -767.07, z: -539.77, yaw: -17.86 },
    view: 8.62542,
    pitch: 0.18,
    aged: false,
    reverse: true,
  },
  {
    name: "03-B 树旁排队车流中跟随步行到亦玄馆",
    player: { x: -747.88, z: -529.13, yaw: -15.79 },
    view: 3.06367,
    pitch: 0.06,
    aged: true,
    reverse: false,
  },
  {
    name: "03-B 站外草地沿可通行路线走到亦玄馆",
    player: { x: -800.34, z: -543, yaw: -1.43 },
    view: -1.43041,
    pitch: 0.41,
    aged: false,
    reverse: false,
  },
]) {
  test(scenario.name, async ({ page }) => {
    test.setTimeout(scenario.reverse ? 190000 : 110000);
    await seedSave(page, {
      ...new Game().snapshot(),
      player: scenario.player,
      view: scenario.view,
      pitch: scenario.pitch,
    });
    await page.goto("/?quality=balanced");
    const world = page.locator("#world");
    await expect(world).toHaveAttribute("data-travel", "walk", { timeout: 16000 });
    await page.locator("#pause").click();
    await page.locator("#busOpen").click();
    await expect(page.locator("#busMap")).toBeVisible({ timeout: 20000 });
    await page.locator("#busClose").click();
    await page.locator("#resume").click();
    await expect(world).toHaveAttribute("data-pedestrians", "ready");
    expect(await page.evaluate(() => window.game.snapshot().player)).toEqual(scenario.player);
    if (scenario.aged) expect(await ageFleet(page)).toBeGreaterThanOrEqual(4);
    await follow(page, yixuan);
    if (scenario.reverse) await follow(page, terminal);
  });
}
