import { expect, test, type Page } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { transitNetwork } from "../src/pages/home/transit-path";
import { waitingPoint } from "../src/pages/home/transit-platform";
import { platforms } from "../src/pages/home/transit-stops";
import { seedSave } from "./local-progress";

const stops = transitNetwork().stops;
const back = {
  id: "teachingBack",
  line: "海韵高峰专线　往海韵学生公寓",
  next: "海韵学生公寓",
  meters: 1026,
  player: { x: 871.421601, z: 448.896398, yaw: -2.420024 },
} as const;
const outbound = {
  id: "teaching",
  line: "海韵高峰专线　往明培体育馆",
  next: "三家村",
  meters: 1669,
  player: { x: 888.867618, z: 449.979727, yaw: 0.721765 },
} as const;

// Start from real lane rejection cases. No changes to a running game, its
// traffic or clock. Reopen the same ticket as soon as the guided walk ends.
const cases = [
  back,
  outbound,
  { ...back, player: { x: 873.353182, z: 450.218893, yaw: -1.873059 } },
  {
    id: "yard",
    line: "21　往莲坂国贸",
    next: "厦大白城",
    meters: 264,
    player: { x: 45.719136, z: 391.305831, yaw: -0.532844 },
  },
  {
    id: "xibianBack",
    line: "20　往枋湖文旅中心",
    next: "曾厝垵西路",
    meters: 296,
    player: { x: 1012.063447, z: 176.855974, yaw: -0.359219 },
  },
  {
    id: "flats",
    line: "20　往枋湖文旅中心",
    next: "前田",
    meters: 329,
    player: { x: 1163.29495, z: -172.205392, yaw: 0.033661 },
  },
  // The nearer end of this platform has no walkable spot. The sign at
  // the opposite end is the only valid recovery target for this approach.
  { ...outbound, player: { x: 891.966717, z: 450.776963, yaw: -0.218188 } },
] as const;

async function forward(page: Page, touch: boolean) {
  if (!touch) {
    await page.keyboard.down("w");
    return () => page.keyboard.up("w");
  }
  const session = await page.context().newCDPSession(page);
  const box = (await page.locator("#stick").boundingBox())!;
  const finger = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [finger] });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ ...finger, y: finger.y - 0.38 * box.width }],
  });
  return async () => {
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await session.detach();
  };
}

async function recover(
  page: Page,
  scenario: (typeof cases)[number],
  touch = false,
  manual = false,
) {
  test.setTimeout(64000);
  const { id, line, next, meters } = scenario;
  const point = waitingPoint(stops.get(id)!).point;
  const player: { x: number; z: number; yaw: number } = { ...scenario.player };
  if (manual) player.yaw = Math.atan2(point.x - player.x, player.z - point.z);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const act = (id: string) => (touch ? page.locator(id).tap() : page.locator(id).click());
  const sample = () =>
    page.evaluate(() => {
      const g = window.game;
      return { ...g.player, moves: g.relocations, speed: g.speed, y: g.trafficHeight };
    });
  const gap = (p: { x: number; z: number }) => Math.hypot(p.x - point.x, p.z - point.z);
  await seedSave(page, { ...new Game().snapshot(), player, view: player.yaw, pitch: -0.055 });
  await page.goto("/?prefetch=0");
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-transit", "ready", { timeout: 32000 });
  const start = await sample();
  expect(Math.hypot(start.x - player.x, start.z - player.z)).toBeLessThan(0.01);
  async function buy() {
    await act("#hail");
    await expect(page.locator("#rideTicket h2")).toHaveText(platforms[id][0]);
    await page.locator("#rideRoute").selectOption({ label: line });
    await expect(page.locator("#rideMeters")).toHaveText(meters + " m");
    await expect(page.locator("#rideTicket .rideLine b").last()).toHaveText(next);
    const ticket = await sample();
    await act("#rideStart");
    await page.waitForFunction(
      () =>
        document.getElementById("world")?.dataset.travel === "bus" ||
        document.getElementById("rideRecovery")?.getClientRects().length ||
        document.getElementById("rideStart")?.textContent === "重新候车",
      null,
      { timeout: 20000 },
    );
    // The closed ticket retains its previous text until its close event.
    return {
      ticket,
      issue: await page.locator("#rideTicket[open] #rideMessage").allTextContents(),
    };
  }
  const first = await buy();
  expect(first.issue.join("")).toContain("请先离开公交车道");
  await act("#rideRecovery");
  const target = page.locator("#target");
  const notice = "已抵达 · " + platforms[id][0] + "候车区";
  await page.waitForFunction(
    (msg) =>
      document.getElementById("target")?.dataset.route === "ready" ||
      document.getElementById("notice")?.textContent === msg,
    notice,
    { timeout: 15000 },
  );
  if ((await page.locator("#notice").textContent()) !== notice) {
    if (!manual) {
      if (touch) await act("#target");
      else await page.keyboard.press("g");
      await expect(target).toHaveAttribute("aria-pressed", "true");
    }
    const release = await forward(page, touch);
    try {
      await page.waitForFunction(
        (msg) => document.getElementById("notice")?.textContent === msg,
        notice,
        { timeout: 11000 },
      );
    } finally {
      await release();
    }
  }
  const reported = await sample();
  await page.waitForFunction(() => window.game.speed === 0);
  const rest = await sample();
  const retry = await buy();
  console.log(
    "wait",
    JSON.stringify({
      id,
      next,
      touch,
      manual,
      point,
      start,
      reported,
      rest,
      retry,
      gaps: [start, reported, rest, retry.ticket].map(gap),
    }),
  );
  expect(retry.issue).toEqual([]);
  await expect(world).toHaveAttribute("data-travel", "bus");
  await expect(page.locator("#rideTicket")).toHaveCount(0);
  await expect(page.locator("#rideName")).toHaveText(next);
  expect(retry.ticket.moves).toBe(start.moves);
  expect(Math.hypot(rest.x - retry.ticket.x, rest.z - retry.ticket.z)).toBeLessThan(0.001);
  expect(gap(rest)).toBeLessThan(gap(start));
  await act("#rideBoard");
  await act("#rideReturn");
  await expect(world).toHaveAttribute("data-travel", "walk");
  const returned = await sample();
  expect(Math.hypot(rest.x - returned.x, rest.z - returned.z)).toBeLessThan(0.01);
  expect(errors).toEqual([]);
}

for (const [i, scenario] of cases.entries())
  test("离开公交车道后第一次重试 " + scenario.id + " " + i, async ({ page }) => {
    await recover(page, scenario);
  });
test("不用跟随，手动走到提示抵达即重试", async ({ page }) => {
  await recover(page, back, false, true);
});
for (const viewport of [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
])
  test.describe("触屏候车 " + viewport.width, () => {
    test.use({ viewport, isMobile: true, hasTouch: true });
    for (const scenario of [back, outbound])
      test("抵达即乘 " + scenario.next, async ({ page }) => {
        await recover(page, scenario, true);
      });
  });
