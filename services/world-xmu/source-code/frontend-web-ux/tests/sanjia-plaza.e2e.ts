import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Matrix4, Vector3 } from "three";
import { distance, Game, groundLevel, type Point } from "../src/pages/home/game";
import { nanguangBank } from "../src/pages/home/public-places";
import { sanjiaInkField } from "../src/pages/home/sanjia-stone";
import { seedSave } from "./local-progress";

const plaza = { name: "三家村广场", key: "stop-12", x: -489.05, z: -100.43 };
const bank = { name: "中国银行厦门三家村支行", key: "p389957" };
const icbc = { name: "中国工商银行（三家村支行）", key: "p389959" };
const upstairs = { x: -553.42, z: -73.39, yaw: 4.48764, level: 2 } as const;
const ziqin = { x: -468.89634, z: -140.7016, yaw: 0 };

test.use({ viewport: { width: 1124, height: 662 }, reducedMotion: "no-preference" });

function pose(page: Page) {
  return page.evaluate(() => {
    const { game: g, walkCamera } = window;
    const m = walkCamera.matrixWorld.elements;
    return {
      ...g.player,
      cameraYaw: Math.atan2(-m[8]!, m[10]!),
      height: g.height,
      view: g.view,
      floor: g.footSupport?.floor ?? 0,
      walking: g.walkingOnGround,
      relocations: g.relocations,
    };
  });
}

async function startWalk(page: Page, start: Point & { yaw: number; level?: 2 }) {
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  const game = new Game();
  game.character = "qingxian";
  const { yaw, level, x, z } = start;
  await seedSave(page, {
    ...game.snapshot(),
    player: { x, z, yaw },
    view: yaw,
    daylight: 0,
    walkLevel: level,
  });
  await page.goto("/?prefetch=0&quality=high");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45_000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人", { timeout: 45_000 });
  const at = await pose(page);
  expect(distance(at, start)).toBeLessThan(0.35);
  expect(at).toMatchObject({ floor: level ?? 0, walking: true });
}

async function search(page: Page, query: string) {
  if (!(await page.locator("#bird").isVisible())) {
    await page.locator("#pause").click();
    await page.locator("#birdOpen").click();
  }
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(query);
}

function row(page: Page, site: { key: string }) {
  return page.locator(`#birdList button[data-key="${site.key}"]`);
}

async function select(page: Page, site: { name: string; key: string }) {
  await row(page, site).click();
  await expect(page.locator("#birdName")).toHaveText(site.name);
}

type WalkSample = Point & { elapsed: number; floor: number; relocations: number; walking: boolean };

function recordWalk(page: Page, arrival: string) {
  return page.evaluate(
    (arrival) =>
      new Promise<WalkSample[]>((resolve) => {
        const samples: WalkSample[] = [];
        const start = performance.now();
        function sample(now: number) {
          const g = window.game;
          const floor = g.footSupport?.floor ?? 0;
          const elapsed = now - start;
          const last = samples.at(-1);
          const arrived = document.getElementById("notice")?.textContent?.trim() === arrival;
          if (arrived || !last || floor !== last.floor || elapsed - last.elapsed >= 80) {
            samples.push({
              x: g.player.x,
              z: g.player.z,
              elapsed,
              floor,
              relocations: g.relocations,
              walking: g.walkingOnGround,
            });
          }
          if (arrived || elapsed >= 90_000) resolve(samples);
          else requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      }),
    arrival,
  );
}

async function followRoute(page: Page, destination: Point & { name: string }) {
  const arrival = "已抵达 · " + destination.name;
  const before = await pose(page);
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30_000 });
  await expect(target).toHaveAttribute("aria-pressed", "false");
  await expect(target).toContainText(/步行\s+\d+\s*m/);
  await expect(page.locator("#destination")).toContainText(destination.name);
  expect(distance(await pose(page), before)).toBeLessThan(0.03);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");

  const recording = recordWalk(page, arrival);
  let samples: WalkSample[];
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#notice")).toHaveText(arrival, { timeout: 90_000 });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
    samples = await recording;
  }
  expect(samples.length).toBeGreaterThan(5);
  for (const [i, sample] of samples.entries()) {
    expect(sample).toMatchObject({ walking: true, relocations: before.relocations });
    const previous = samples[i - 1];
    if (previous) {
      const seconds = (sample.elapsed - previous.elapsed) / 1000;
      expect(distance(sample, previous)).toBeLessThan(0.75 + 11 * seconds);
    }
  }
  await page.waitForFunction(() => Math.abs(window.game.speed) < 0.05);
  const after = await pose(page);
  expect(after).toMatchObject({ walking: true, relocations: before.relocations });
  expect(distance(after, destination)).toBeLessThan(0.65);
  return { before, after, samples };
}

async function followPlaza(page: Page, floors: number[]) {
  const route = await followRoute(page, plaza);
  expect([...new Set(route.samples.map(({ floor }) => floor))]).toEqual(floors);
  expect(route.after.floor).toBe(0);
  expect(distance(route.after, route.before)).toBeGreaterThan(25);
  await expect(page.locator("#location")).toHaveText(plaza.name);
  return route;
}

async function inscriptionFrame(page: Page) {
  const view = await page.evaluate(() => {
    const { game, walkCamera } = window;
    return {
      camera: walkCamera.position.toArray(),
      projection: walkCamera.projectionMatrix.toArray(),
      inverse: walkCamera.matrixWorldInverse.toArray(),
      player: game.player,
      height: game.height,
      width: innerWidth,
      viewportHeight: innerHeight,
      firstPerson: game.firstPerson,
    };
  });
  const matrix = new Matrix4()
    .fromArray(view.projection)
    .multiply(new Matrix4().fromArray(view.inverse));
  // Project the ink bounds of the curved stone from the actual walking camera.
  const yaw = -1.49;
  const center = new Vector3(
    -484.6 + 0.95 * Math.sin(yaw),
    groundLevel(-484.6, -100.8) + 0.72 + sanjiaInkField.y,
    -100.8 + 0.95 * Math.cos(yaw),
  );
  const { span, rise } = sanjiaInkField;
  const corners = [-span / 2, span / 2].flatMap((u) =>
    [-rise / 2, rise / 2].map((v) =>
      center
        .clone()
        .add(new Vector3(u * Math.cos(yaw), v, -u * Math.sin(yaw)))
        .applyMatrix4(matrix),
    ),
  );
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  const { x, z } = view.player;
  const actor = new Vector3(x, view.height + 1.25, z).applyMatrix4(matrix);
  const [eyeX, , eyeZ] = view.camera;
  const depthAtActor = (x - eyeX) / (center.x - eyeX);
  const rayZ = eyeZ + (center.z - eyeZ) * depthAtActor;
  return {
    letteringInFrame: corners.every(
      (p) => Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.9 && Math.abs(p.z) < 1,
    ),
    letteringSize:
      ((Math.max(...xs) - Math.min(...xs)) * view.width) / 2 >= 100 &&
      ((Math.max(...ys) - Math.min(...ys)) * view.viewportHeight) / 2 >= 12,
    actorInFrame:
      !view.firstPerson &&
      Math.abs(actor.x) < 0.75 &&
      Math.abs(actor.y) < 0.85 &&
      Math.abs(actor.z) < 1,
    centerRayClearsActor: depthAtActor > 0 && depthAtActor < 1 && Math.abs(rayZ - z) > 0.34,
  };
}

async function captureAndStamp(page: Page, info: TestInfo) {
  await expect
    .poll(() => inscriptionFrame(page), { timeout: 8_000 })
    .toEqual({
      letteringInFrame: true,
      letteringSize: true,
      actorInFrame: true,
      centerRayClearsActor: true,
    });
  await page.screenshot({ path: info.outputPath("sanjia-plaza.jpg"), quality: 93 });
  const stamp = page.locator("#stampNow");
  await expect(stamp).toHaveText(/打卡 · 三家村广场/);
  await stamp.click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const book = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
        return (book.marks ?? []).map(({ site }: { site: string }) => site);
      }),
    )
    .toEqual([plaza.key]);
}

test("R13-D 从二楼面食窗口检索广场并沿楼梯走到题字石", async ({ page }, info) => {
  test.setTimeout(185_000);
  await startWalk(page, upstairs);
  await search(page, "三家村");
  for (const site of [plaza, bank, icbc]) await expect(row(page, site)).toContainText(site.name);
  for (const query of ["334", "三家村學生廣場", "三家村学生广场", plaza.name]) {
    await search(page, query);
    await select(page, plaza);
  }
  await expect(page.locator("#birdKind")).toContainText("题字石西侧 · 广场会合");
  await expect(page.locator("#birdAlias")).toContainText("同心圆铺地");
  await expect(page.locator("#birdAlias")).toContainText("三家村學生廣場");
  await page.screenshot({ path: info.outputPath("sanjia-directory.jpg"), quality: 92 });
  const route = await followPlaza(page, [2, 1, 0]);
  await info.attach("plaza-route", {
    body: JSON.stringify(route),
    contentType: "application/json",
  });
  await captureAndStamp(page, info);
});

test("R13-D 从自钦楼步行到同一会合点并打同一枚章", async ({ page }, info) => {
  test.setTimeout(185_000);
  await startWalk(page, ziqin);
  await search(page, "三家村学生广场");
  await select(page, plaza);
  const route = await followPlaza(page, [0]);
  await info.attach("plaza-route", {
    body: JSON.stringify(route),
    contentType: "application/json",
  });
  await captureAndStamp(page, info);
});

const bankFrame = { door: nanguangBank.door, yaw: nanguangBank.inwardYaw };
type BankAxis = "across" | "depth";

function bankPosition(p: Point) {
  const x = p.x - bankFrame.door[0];
  const z = p.z - bankFrame.door[1];
  const c = Math.cos(bankFrame.yaw);
  const s = Math.sin(bankFrame.yaw);
  return { across: x * c + z * s, depth: x * s - z * c };
}

async function stepBank(
  page: Page,
  key: "w" | "a" | "d",
  axis: BankAxis,
  goal: number,
  direction: 1 | -1,
) {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(
      ({ frame, axis, goal, direction }) => {
        const p = window.game.player;
        const x = p.x - frame.door[0];
        const z = p.z - frame.door[1];
        const c = Math.cos(frame.yaw);
        const s = Math.sin(frame.yaw);
        const progress = axis === "depth" ? x * s - z * c : x * c + z * s;
        return (progress - goal) * direction >= 0;
      },
      { frame: bankFrame, axis, goal, direction },
      { timeout: 7_000 },
    );
  } finally {
    await page.keyboard.up(key);
  }
  await page.waitForFunction(() => Math.abs(window.game.speed) < 0.05);
  return pose(page);
}

function angleDifference(a: number, b: number) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

async function lookAtYaw(page: Page, yaw: number) {
  const turn = angleDifference(yaw, (await pose(page)).view);
  const pixels = Math.round(turn / 0.0075);
  if (Math.abs(pixels) >= 4) {
    const steps = Math.min(8, Math.max(1, Math.floor(Math.abs(pixels) / 5)));
    await page.mouse.move(562, 331);
    await page.mouse.down();
    try {
      await page.mouse.move(562 - pixels, 331, { steps });
    } finally {
      await page.mouse.up();
    }
  }
  expect(Math.abs(angleDifference((await pose(page)).view, yaw))).toBeLessThan(0.04);
  await expect
    .poll(async () => Math.abs(angleDifference((await pose(page)).cameraYaw, yaw)))
    .toBeLessThan(0.15);
}

test("R13-D 从广场导航到中行，从门洞进出并核对独立落点", async ({ page }, info) => {
  test.setTimeout(185_000);
  const [streetX, streetZ] = nanguangBank.street;
  const street = { x: streetX, z: streetZ };
  await startWalk(page, { x: plaza.x, z: plaza.z, yaw: 1.35 });
  await search(page, "南光六");
  await select(page, { key: "b382456", name: "南光六" });
  await search(page, bank.name);
  await select(page, bank);
  await expect(page.locator("#birdAlias")).toContainText("两侧固定玻璃之间的开口");
  await expect(page.locator("#birdPoint")).toHaveText("导航到银行台阶");
  const route = await followRoute(page, { ...street, name: bank.name });
  expect(distance(route.before, route.after)).toBeGreaterThan(25);
  expect(bankPosition(route.after).depth).toBeLessThan(-3);
  await lookAtYaw(page, bankFrame.yaw);
  const { across } = bankPosition(route.after);
  if (across > 0.2) await stepBank(page, "a", "across", 0.1, -1);
  if (across < -0.2) await stepBank(page, "d", "across", -0.1, 1);
  const approach = await stepBank(page, "w", "depth", -2.25, 1);
  expect(bankPosition(approach).depth).toBeLessThan(-1.75);
  expect(Math.abs(bankPosition(approach).across)).toBeLessThan(0.45);
  await expect(page.locator("#destination")).toHaveText("游戏大厅入口 · 向前穿过开口");
  await page.screenshot({ path: info.outputPath("bank-opening.jpg"), quality: 93 });

  const inside = await stepBank(page, "w", "depth", 0.55, 1);
  expect(bankPosition(inside).depth).toBeGreaterThan(0.52);
  expect(Math.abs(bankPosition(inside).across)).toBeLessThan(0.65);
  expect(inside.height).toBeCloseTo(nanguangBank.floor, 1);
  const counter = await stepBank(page, "w", "depth", 2.96, 1);
  const [counterX, counterZ] = nanguangBank.counter;
  expect(distance(counter, { x: counterX, z: counterZ })).toBeLessThan(0.5);
  expect(bankPosition(counter).depth).toBeGreaterThan(2.9);
  await expect(page.locator("#destination")).toHaveText("模拟大厅 · 前方柜台 · 可原路退出");
  await page.screenshot({ path: info.outputPath("bank-counter.jpg"), quality: 93 });

  const out = bankFrame.yaw + Math.PI;
  await page.keyboard.press("v");
  await lookAtYaw(page, out);
  await page.screenshot({ path: info.outputPath("bank-inside-looking-out.jpg"), quality: 93 });
  await lookAtYaw(page, out - 0.42);
  await page.screenshot({ path: info.outputPath("bank-glazing-left.jpg"), quality: 93 });
  await lookAtYaw(page, out + 0.42);
  await page.screenshot({ path: info.outputPath("bank-glazing-right.jpg"), quality: 93 });
  expect(distance(await pose(page), counter)).toBeLessThan(0.03);
  await lookAtYaw(page, out);
  const exit = await stepBank(page, "w", "depth", -0.65, -1);
  expect(bankPosition(exit).depth).toBeLessThan(-0.62);
  expect(Math.abs(bankPosition(exit).across)).toBeLessThan(0.65);
  const outside = await stepBank(page, "w", "depth", -8.15, -1);
  expect(distance(outside, street)).toBeLessThan(0.65);
  for (const point of [inside, counter, exit, outside]) {
    expect(point).toMatchObject({ walking: true, relocations: route.before.relocations });
  }
  await lookAtYaw(page, bankFrame.yaw);
  await page.screenshot({ path: info.outputPath("bank-return-to-street.jpg"), quality: 93 });

  await search(page, bank.name);
  await select(page, bank);
  await expect(page.locator("#birdWalk")).toHaveText("从银行门前步行");
  await page.locator("#birdWalk").click();
  await expect(page.locator("#notice")).toHaveText("已抵达 · " + bank.name);
  const direct = await pose(page);
  const [arrivalX, arrivalZ] = nanguangBank.arrival;
  expect(distance(direct, { x: arrivalX, z: arrivalZ })).toBeLessThan(0.3);
  expect(distance(direct, outside)).toBeGreaterThan(4.5);
  expect(direct.relocations).toBe(outside.relocations + 1);
  await info.attach("bank-door-crossing", {
    body: JSON.stringify({ route, approach, inside, counter, exit, outside, direct }),
    contentType: "application/json",
  });
});
