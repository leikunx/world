import { expect, test, type Page } from "@playwright/test";
import { dananInsideWaitingPoint, dananWaitingPoint } from "../src/pages/home/danan-pedestrian";
import { Game } from "../src/pages/home/game";
import { spawn } from "../src/pages/home/opening-route";
import { seedSave, stored } from "./local-progress";

const station = "厦大（南普陀）";
const fleetModule = "/src/pages/home/transit-fleet.ts";
const reliefModule = "/src/pages/home/relief.ts";

test.use({ viewport: { width: 1360, height: 800 } });

async function ageTraffic(page: Page) {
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
      const bodies = () => [
        car,
        actor,
        ...walkers.map((p) => ({
          x: p.x,
          z: p.z,
          y: terrainHeight(p.x, p.z),
          dx: 1,
          dz: 0,
          width: 0.3,
          half: 0.3,
        })),
      ];
      // Age the live fleet and its pedestrians through the traffic solver's usual ticks.
      for (let tick = 0; tick < 450; tick++) {
        for (let i = 0; i < 3; i++) crowd.step(1 / 30, game);
        fleet.advance(0.1, bodies);
      }
      return fleet.buses.filter(
        (bus) =>
          !bus.away &&
          bus.speed < 0.5 &&
          Math.hypot(bus.pose.x + 775.467, bus.pose.z + 541.306) < 32,
      ).length;
    },
    { fleetModule, reliefModule },
  );
}

for (const scenario of [
  {
    name: "03-A 大南校门 1 路从站牌前候车，取消后可再乘并在厦大北村按铃下车",
    line: "1",
    direction: "火车站南广场",
    next: "厦大北村",
    player: { x: -774.01, z: -538.56, yaw: -13.38 },
    view: -0.62958,
    pitch: 0.025,
    visited: [],
    waitingArea: dananWaitingPoint,
    age: false,
  },
  {
    name: "03-A 大南校门 D520 从恢复的车侧站位在繁忙车流中候车，在厦大西村按铃下车",
    line: "D520",
    direction: "厦大学生公寓",
    next: "厦大西村",
    player: { x: -771.93, z: -536.59, yaw: -19.51 },
    view: 4.93542,
    pitch: 0.06,
    visited: [0, 1, 2, 3],
    waitingArea: dananInsideWaitingPoint,
    age: true,
  },
]) {
  test(scenario.name, async ({ page }) => {
    test.setTimeout(65000);
    const errors: string[] = [];
    const saveRequests: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === "/api/save") saveRequests.push(request.method());
    });
    const start = {
      ...new Game().snapshot(),
      player: scenario.player,
      view: scenario.view,
      pitch: scenario.pitch,
      visited: scenario.visited,
    };
    await seedSave(page, start);
    await page.goto("/?quality=balanced");
    const world = page.locator("#world");
    const hail = page.locator("#hail");
    const ticket = page.locator("#rideTicket");
    await expect(world).toHaveAttribute("data-travel", "walk", { timeout: 16000 });
    await page.locator("#pause").click();
    await page.locator("#busOpen").click();
    await expect(page.locator("#busMap")).toBeVisible({ timeout: 20000 });
    await page.locator("#busClose").click();
    await page.locator("#resume").click();
    await expect(hail).toHaveText(`${station} · 乘车`);
    await expect(world).toHaveAttribute("data-pedestrians", "ready");
    expect(await page.evaluate(() => window.game.snapshot())).toMatchObject({
      player: scenario.player,
      car: spawn.car,
      visited: scenario.visited,
    });

    if (scenario.age) expect(await ageTraffic(page)).toBeGreaterThanOrEqual(2);
    expect(
      await page.evaluate(() => {
        const game = window.game;
        return game.busAt!(game.player.x, game.player.z, 0.34, 0);
      }),
    ).toBe(false);

    const openTicket = async () => {
      await hail.click();
      await expect(ticket.getByRole("heading", { name: station, exact: true })).toBeVisible();
      await ticket
        .locator("#rideRoute")
        .selectOption({ label: `${scenario.line}　往${scenario.direction}` });
      await expect(ticket.locator(".rideLine b").last()).toHaveText(scenario.next);
      await expect(ticket.locator("#rideItinerary")).toContainText(
        "本站仅下客　32、B9、B100、J103",
      );
    };
    await openTicket();
    if (!scenario.age) {
      await ticket.getByRole("button", { name: "返回", exact: true }).click();
      await expect(ticket).toHaveCount(0);
      await expect(world).toHaveAttribute("data-travel", "walk");
      expect(await page.evaluate(() => window.game.snapshot().player)).toEqual(scenario.player);
      await openTicket();
    }

    await ticket.locator("#rideStart").click();
    await expect(ticket.getByRole("status")).toContainText("请先离开公交车道");
    await ticket.getByRole("button", { name: "去候车区", exact: true }).click();
    await expect(ticket).toHaveCount(0);
    const target = page.locator("#target");
    await expect(target).toHaveAttribute("data-route", "ready");
    expect(await page.evaluate(() => window.game.snapshot().player)).toEqual(scenario.player);
    await page.keyboard.press("g");
    await expect(target).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.down("w");
    try {
      await page.waitForFunction(
        (point) => {
          const { x, z } = window.game.player;
          const following = document.getElementById("target")?.getAttribute("aria-pressed");
          return following !== "true" && Math.hypot(x - point.x, z - point.z) < 0.55;
        },
        scenario.waitingArea,
        { timeout: 9500 },
      );
    } finally {
      await page.keyboard.up("w");
    }
    await expect(hail).toHaveText(`${station} · 乘车`);
    await openTicket();
    await ticket.locator("#rideStart").click();
    await expect(world).toHaveAttribute("data-travel", "bus", { timeout: 14000 });
    await expect(ticket).toHaveCount(0);
    await expect(page.locator("#rideNumber")).toHaveText(scenario.line);
    await expect(page.locator("#rideName")).toHaveText(scenario.next);
    await page.locator("#rideBell").click();
    await expect(page.locator("#rideBell")).toHaveAttribute("aria-pressed", "true");
    await page.locator("#rideBoard").click();
    const skip = page.locator("#rideSkip");
    await expect(skip).toHaveText(`快进至${scenario.next}并下车`);
    await skip.click();
    await expect(hail).toHaveText(`${scenario.next} · 乘车`, { timeout: 20000 });
    await expect(world).toHaveAttribute("data-travel", "walk");
    await expect(page.locator("#passenger")).toBeHidden();

    const arrival = await page.evaluate(() => {
      const game = window.game;
      const { x, z } = game.player;
      return { state: game.snapshot(), clear: game.clearFootstep(x, z) };
    });
    expect(arrival.clear).toBe(true);
    expect(arrival.state.car).toEqual(spawn.car);
    expect(arrival.state.visited).toEqual(scenario.visited);
    await expect
      .poll(async () => (await stored(page))?.state?.player)
      .toEqual(arrival.state.player);
    if (!scenario.age) {
      await hail.click();
      await expect(ticket.getByRole("heading", { name: scenario.next, exact: true })).toBeVisible();
      await ticket.getByRole("button", { name: "返回", exact: true }).click();
      await expect(ticket).toHaveCount(0);
      await page.keyboard.down("w");
      try {
        await expect
          .poll(() =>
            page.evaluate((point) => {
              const { x, z } = window.game.player;
              return Math.hypot(x - point.x, z - point.z);
            }, arrival.state.player),
          )
          .toBeGreaterThan(0.35);
      } finally {
        await page.keyboard.up("w");
      }
    }
    expect(saveRequests).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test.describe("大南校门手机车票", () => {
  test.use({ viewport: { width: 375, height: 664 }, isMobile: true, hasTouch: true });
  test("在站牌前看清仅下客的班次，触屏退票或改走候车区", async ({ page }) => {
    await seedSave(page, {
      ...new Game().snapshot(),
      player: { x: -774.01, z: -538.56, yaw: -13.38 },
      view: -0.62958,
    });
    await page.goto("/?quality=balanced");
    await expect(page.locator("#hud")).toBeVisible({ timeout: 22000 });
    await page.locator("#pause").tap();
    await page.locator("#busOpen").tap();
    await expect(page.locator("#busMap")).toBeVisible({ timeout: 20000 });
    await page.locator("#busClose").tap();
    await page.locator("#resume").tap();
    const ticket = page.locator("#rideTicket");
    await page.locator("#hail").tap();
    await expect(ticket.locator("#rideItinerary")).toContainText("本站仅下客");
    await ticket.locator("#rideRoute").selectOption({ label: "1　往火车站南广场" });
    await ticket.locator("#rideStart").tap();
    const leave = ticket.locator("#rideRecovery");
    await expect(leave).toHaveText("去候车区");
    await expect(leave).toBeInViewport({ ratio: 1 });
    expect(await ticket.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
    await page.screenshot({ path: test.info().outputPath("waiting.jpg"), quality: 90 });
    await leave.tap();
    const target = page.locator("#target");
    await expect(target).toHaveAttribute("data-route", "ready", { timeout: 20000 });
    await target.tap();
    await expect(target).toHaveAttribute("aria-pressed", "true");
  });
});

test("从大南校门跟随到站即可乘车，无需再移出车道", async ({ page }) => {
  test.setTimeout(60000);
  await page.goto("/?quality=high");
  await expect(page.locator("#hud")).toBeVisible({ timeout: 25000 });
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.locator("#birdSearch").fill("南普陀");
  await expect(page.locator("#birdList button[data-key='stop-3']")).toBeVisible();
  await page.locator("#birdList button[data-key='p389932']").click();
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 15000 });
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#notice")).toContainText("已抵达 · 厦大（南普陀）站", {
      timeout: 18000,
    });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  await page.waitForFunction(() => Math.abs(window.game.speed) < 0.01);
  const pose = await page.evaluate(() => window.game.player);
  expect(Math.hypot(pose.x - dananWaitingPoint.x, pose.z - dananWaitingPoint.z)).toBeLessThan(0.55);
  await page.locator("#hail").click();
  await page.locator("#rideRoute").selectOption({ label: "1　往火车站南广场" });
  await page.locator("#rideStart").click();
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "bus", { timeout: 12000 });
  await expect(page.locator("#rideName")).toHaveText("厦大北村");
  await page.screenshot({ path: test.info().outputPath("departed.jpg"), quality: 90 });
});
