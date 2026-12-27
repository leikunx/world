import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game, type Point } from "../src/pages/home/game";
import { gates } from "../src/pages/home/gates";
import { qunxianSideAxis } from "../src/pages/home/qunxian-passage";
import { seedSave } from "./local-progress";

const start = { x: -1119.68, z: -263.74, yaw: -2.5385 };
const station = "厦大西村站";
const stop = { x: -1158.7657, z: -479.1873 };
const timetable = { x: -1156.9643, y: 9.65, z: -478.3348 };
const gate = gates.find((entry) => entry.id === "qunxian")!;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

function gateLocal({ x, z }: Point) {
  const dx = x - gate.x;
  const dz = z - gate.z;
  const s = Math.sin(gate.yaw);
  const c = Math.cos(gate.yaw);
  return { u: dx * c - dz * s, v: dx * s + dz * c };
}

function pose(page: Page) {
  return page.evaluate((sign) => {
    const { game, walkCamera } = window;
    const screen = walkCamera.position.clone().set(sign.x, sign.y, sign.z).project(walkCamera);
    const { x, z, yaw } = game.player;
    return {
      x,
      z,
      yaw,
      height: game.height,
      view: game.view,
      pitch: game.pitch,
      speed: game.speed,
      screen: { x: screen.x, y: screen.y, z: screen.z },
      car: { ...game.car },
      ground: game.walkingOnGround,
      solid: game.solid(x, z, 0.31),
      aboard: game.passengerY !== undefined || document.body.dataset.aboard === "true",
      relocations: game.relocations,
    };
  }, timetable);
}

async function capture(page: Page, info: TestInfo, name: string) {
  await page.screenshot({ path: info.outputPath(name + ".jpg"), scale: "css", quality: 90 });
  return { screenshot: name + ".jpg", ...(await pose(page)) };
}

async function follow(page: Page) {
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    return await page.evaluate(async (station) => {
      const { game } = window;
      const notice = document.getElementById("notice");
      const samples = [];
      const deadline = performance.now() + 55000;
      let sampleAt = 0;
      while (performance.now() < deadline) {
        const now = await new Promise<number>((resolve) => requestAnimationFrame(resolve));
        if (now >= sampleAt) {
          const { x, z } = game.player;
          samples.push({ x, z, ground: game.walkingOnGround, relocations: game.relocations });
          sampleAt = now + 125;
        }
        if (!notice?.hidden && notice?.textContent === "已抵达 · " + station)
          return { samples, arrived: true };
      }
      return { samples, arrived: false };
    }, station);
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
    await page.waitForFunction(() => window.game.speed === 0);
  }
}

// The old walking trace followed the centre of this straight road section.
function eastOfOldRoute({ x, z }: Point) {
  const oldX = -1179.3 + (13.74 * (-z - 348.8)) / 124.71;
  return x - oldX;
}

async function openTicket(page: Page) {
  await page.getByRole("button", { name: "厦大西村 · 乘车", exact: true }).click();
  const ticket = page.getByRole("dialog", { name: "公交乘车", exact: true });
  await expect(ticket.getByRole("heading", { name: "厦大西村", exact: true })).toBeVisible({
    timeout: 16000,
  });
  await ticket.getByLabel("乘坐线路").selectOption({ label: "47　往厦大（南普陀）" });
  await expect(ticket.locator(".rideLine b").last()).toHaveText("厦大（南普陀）");
  await expect(ticket.locator("#rideMeters")).toHaveText("598 m");
  return ticket;
}

test.use({ viewport: { width: 1360, height: 800 }, reducedMotion: "no-preference" });

test("10-A 明培馆经群贤门沿路缘到西村站，查 47 路后继续步行", async ({ page }, info) => {
  test.setTimeout(150000);
  await seedSave(page, { ...new Game().snapshot(), player: start, view: start.yaw, pitch: -0.135 });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0&quality=balanced");
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 45000 });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  const from = await capture(page, info, "mingpei-exterior");
  expect(distance(from, start)).toBeLessThan(0.3);
  expect(from).toMatchObject({ ground: true, solid: false, aboard: false });

  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(station);
  await page.locator('#birdList button[data-key="p389923"]').click();
  await expect(page.locator("#birdName")).toHaveText(station);
  await expect(world).toHaveAttribute("data-transit", "ready", { timeout: 35000 });
  await page.getByRole("button", { name: "步行导航", exact: true }).click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 25000 });
  await expect(target).toContainText(station);
  const copy = await page.locator("#destination").innerText();
  const plannedMetres = Number(copy.match(/(\d+)\s*m\b/)?.[1]);
  expect(plannedMetres).toBeGreaterThan(200);
  expect(plannedMetres).toBeLessThan(310);
  expect(distance(await pose(page), from)).toBeLessThan(0.05);

  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  const { samples, arrived } = await follow(page);
  const gateSamples = samples.map(gateLocal).filter(({ v }) => v > -3 && v < 5);
  const verge = samples.filter(({ z }) => z < -358 && z > -464);
  const offsets = verge.map(eastOfOldRoute);
  await info.attach("west-village-route-positions", {
    body: JSON.stringify({
      from,
      plannedMetres,
      oldPlannedMetres: 249,
      samples,
      gateSamples,
      offsets,
    }),
    contentType: "application/json",
  });
  expect(gateSamples.some(({ u }) => Math.abs(u - qunxianSideAxis) < 1.65)).toBe(true);
  expect(verge.length).toBeGreaterThan(15);
  expect(offsets.filter((gap) => gap >= 4.5 && gap <= 9).length / offsets.length).toBeGreaterThan(
    0.9,
  );
  expect(samples.every((point) => point.ground && point.relocations === from.relocations)).toBe(
    true,
  );
  expect(arrived).toBe(true);

  await expect(page.locator("#location")).toHaveText(station);
  await expect(world).toHaveAttribute("data-travel", "walk");
  await expect
    .poll(async () => {
      const at = await pose(page);
      const yaw = Math.atan2(timetable.x - at.x, at.z - timetable.z);
      return Math.cos(at.view - yaw - 0.6);
    })
    .toBeGreaterThan(0.985);
  const platform = await capture(page, info, "west-village-timetable");
  expect(distance(platform, stop)).toBeLessThan(0.65);
  expect(platform).toMatchObject({
    ground: true,
    solid: false,
    aboard: false,
    relocations: from.relocations,
  });
  // The sign must clear the centre occupied by the third-person character.
  expect(Math.abs(platform.screen.x)).toBeGreaterThan(0.11);
  expect(Math.abs(platform.screen.x)).toBeLessThan(0.55);
  expect(Math.abs(platform.screen.y)).toBeLessThan(0.7);
  expect(Math.abs(platform.screen.z)).toBeLessThan(1);

  const ticket = await openTicket(page);
  const checked = await capture(page, info, "west-village-47-ticket");
  expect(distance(checked, platform)).toBeLessThan(0.05);
  expect(checked.aboard).toBe(false);
  await ticket.getByRole("button", { name: "关闭车票", exact: true }).click();
  await expect(ticket).toHaveCount(0);
  expect(distance(await pose(page), platform)).toBeLessThan(0.05);
  await expect(world).toHaveAttribute("data-travel", "walk");

  // Sidestep along the platform after closing the ticket, toward its open end.
  await page.keyboard.down("a");
  try {
    await page.waitForFunction(
      ({ x, z }) => {
        const p = window.game.player;
        return Math.hypot(p.x - x, p.z - z) > 1.25;
      },
      { x: platform.x, z: platform.z },
      { timeout: 7000 },
    );
  } finally {
    await page.keyboard.up("a");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  const continued = await capture(page, info, "west-village-continue-on-foot");
  expect(continued).toMatchObject({
    ground: true,
    solid: false,
    aboard: false,
    relocations: from.relocations,
  });
  expect(continued.car).toEqual(from.car);
  const marks = await page.evaluate(
    () => JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}").marks ?? [],
  );
  expect(marks).toEqual([]);
  await info.attach("west-village-walk-and-ticket-poses", {
    body: JSON.stringify({ from, platform, checked, continued }),
    contentType: "application/json",
  });
});
