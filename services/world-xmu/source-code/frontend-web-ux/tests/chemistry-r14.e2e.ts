import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { chemistryFronts } from "../src/pages/home/chemistry-fronts";
import { linkGuardU, linkTurnU } from "../src/pages/home/chemistry-link-plan";
import {
  hallFrame,
  hallFront,
  hallKey,
  hallLocal,
  hallName,
  hallStairs,
} from "../src/pages/home/chemistry-plan";
import { Game, type Point } from "../src/pages/home/game";
import { luDoor, luFrame, luKey, luName, luStart } from "../src/pages/home/lu-approach";
import { seedSave, stored } from "./local-progress";
import { walkControls } from "./walk-controls";

const qunxian = { x: -996.1, z: -327.79, yaw: -2.01 };
const nearWall = { x: -1041.74, z: -435.82, yaw: -6.1 };
const belowEast = { x: -1032.47, z: -407.37 };
const belowWest = { x: -1057.91, z: -414.2 };
const hallFoot = { x: hallFront.walk[0]!, z: hallFront.walk[1]!, yaw: -hallFrame.yaw };
const chemistry = chemistryFronts.find(({ key }) => key === "b382394")!;
const upperHall = "化学报告厅 · 二层连廊";
const returnHint = /连廊尽头.*转身.*返回.*报告厅长梯/;
const alongLink = Math.PI / 2 - hallFrame.yaw;
const alongReturn = alongLink + Math.PI;
const goingOut = { ...hallFrame, yaw: hallFrame.yaw - Math.PI / 2 };
const goingBack = { ...hallFrame, yaw: hallFrame.yaw + Math.PI / 2 };
const downStairs = { ...hallFrame, yaw: hallFrame.yaw - Math.PI };
const face = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.z - to.z);
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

const hall = {
  key: hallKey,
  name: hallName,
  stop: hallFoot,
  look: { x: hallFront.look[0]!, z: hallFront.look[1]! },
  aim: "看楼梯",
};
const chem = {
  key: chemistry.key,
  name: chemistry.name,
  stop: { x: chemistry.walk[0]!, z: chemistry.walk[1]! },
  look: { x: chemistry.look[0]!, z: chemistry.look[1]! },
  aim: "看入口",
};
const lu = { key: luKey, name: luName, stop: luStart, look: luDoor, aim: "看入口" };
type Entry = typeof hall | typeof chem | typeof lu;

async function pose(page: Page) {
  const p = await page.evaluate(() => {
    const { game, walkCamera } = window;
    const m = walkCamera.matrixWorld.elements;
    return {
      ...game.player,
      view: game.view,
      height: game.height,
      speed: game.speed,
      floor: game.footSupport?.floor ?? 0,
      stairs: game.footSupport?.deck.count ?? 0,
      ground: game.walkingOnGround,
      eye: game.roomView,
      cameraYaw: Math.atan2(-m[8]!, m[10]!),
      cameraGap: Math.hypot(
        walkCamera.position.x - game.player.x,
        walkCamera.position.z - game.player.z,
      ),
      relocations: game.relocations,
    };
  });
  return { ...p, ...hallLocal(p.x, p.z) };
}

type Pose = Awaited<ReturnType<typeof pose>>;

async function ready(page: Page) {
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  await page.waitForFunction(() => Boolean(window.game?.walks && window.walkCamera));
}

async function open(
  page: Page,
  player: Point & { yaw: number },
  extra: Partial<ReturnType<Game["snapshot"]>> = {},
) {
  const game = new Game();
  game.character = "qingxian";
  await seedSave(page, { ...game.snapshot(), player, view: player.yaw, ...extra });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0&quality=balanced");
  await ready(page);
}

function photo(page: Page, info: TestInfo, name: string) {
  return page.screenshot({ path: info.outputPath(name + ".jpg"), scale: "css", quality: 90 });
}

async function pressed<T>(page: Page, keys: string[], run: () => Promise<T>) {
  for (const key of keys) await page.keyboard.down(key);
  try {
    return await run();
  } finally {
    for (const key of [...keys].reverse()) await page.keyboard.up(key);
  }
}

function idle(page: Page) {
  return page.waitForFunction(() => Math.abs(window.game.speed) < 0.05);
}

async function dragYaw(page: Page, yaw: number, touch: boolean) {
  const viewport = page.viewportSize()!;
  const from = await pose(page);
  const session = touch ? await page.context().newCDPSession(page) : undefined;
  const x = Math.round(viewport.width / 2);
  const y = Math.round(viewport.height * 0.46);
  let remaining = Math.round(angle(yaw, from.view) / 0.0075);
  try {
    while (Math.abs(remaining) >= 2) {
      let step = Math.min(160, Math.abs(remaining)) * Math.sign(remaining);
      // A stationary desktop click requests pointer lock. Use two real drags
      // when the final adjustment is too small to pass that click threshold.
      if (!session && Math.abs(step) < 4) step += 6 * Math.sign(step);
      if (session) {
        await session.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ x, y }],
        });
        try {
          await session.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: [{ x: x + step, y }],
          });
        } finally {
          await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        }
      } else {
        await page.mouse.move(x, y);
        await page.mouse.down();
        try {
          await page.mouse.move(x - step, y);
          if (Math.abs(step) > Math.abs(remaining)) {
            await page.mouse.move(x - remaining, y);
            step = remaining;
          }
        } finally {
          await page.mouse.up();
        }
      }
      remaining -= step;
    }
  } finally {
    await session?.detach();
  }
  await expect.poll(async () => Math.abs(angle((await pose(page)).view, yaw))).toBeLessThan(0.016);
  return pose(page);
}

async function select(page: Page, entry: Entry, autoTurn?: boolean) {
  await page.locator("#pause").click();
  if (autoTurn !== undefined) {
    const view = page.locator("#followView");
    if ((await view.getAttribute("aria-pressed")) !== String(autoTurn)) await view.click();
    await expect(view).toHaveAttribute("aria-pressed", String(autoTurn));
  }
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(entry.name);
  await page.locator('#birdList button[data-key="' + entry.key + '"]').click();
  await expect(page.locator("#birdName")).toHaveText(entry.name);
}

function faceError(p: Pose, entry: Entry) {
  const yaw = face(p, entry.look);
  return Math.max(Math.abs(angle(p.view, yaw)), Math.abs(angle(p.cameraYaw, yaw)));
}

async function aimAt(page: Page, entry: Entry, touch = false) {
  const aim = page.locator("#center");
  await expect(aim).toBeVisible();
  await expect(aim).toHaveAttribute("data-aim", entry.aim);
  const before = await pose(page);
  if (touch) await aim.tap();
  else await page.keyboard.press("c");
  await expect
    .poll(async () => faceError(await pose(page), entry), { timeout: 6000 })
    .toBeLessThan(0.2);
  const after = await pose(page);
  expect(distance(after, before)).toBeLessThan(0.04);
  expect(after.relocations).toBe(before.relocations);
  return after;
}

async function walkDownHall(page: Page, touch: boolean, end: Pose) {
  const walkBack = await walkControls(page, goingBack, touch);
  await walkBack("w", 8);
  await walkBack("w", 0.18);
  const platform = await pose(page);
  expect(platform.height).toBeCloseTo(hallStairs.top, 1);
  expect(Math.abs(platform.u)).toBeLessThan(0.85);
  await dragYaw(page, Math.PI - hallFrame.yaw, touch);
  const descend = await walkControls(page, downStairs, touch);
  await descend("w", -7.7);
  const steps = await pose(page);
  expect(steps.stairs).toBe(hallStairs.count);
  expect(steps.height).toBeLessThan(platform.height - 1);
  await descend("w", -15.25);
  const foot = await pose(page);
  expect(distance(foot, hallFoot)).toBeLessThan(1);
  expect(foot.height).toBeLessThan(end.height - 3.7);
  expect(foot).toMatchObject({ ground: true, floor: 0, relocations: end.relocations });
  await expect(page.locator("#location")).toHaveText(hallName);
  return { platform, steps, foot };
}

test.use({ viewport: { width: 960, height: 568 }, reducedMotion: "no-preference" });

test("14-060 walk the long stair and full closed elevated link, then return to the yard", async ({
  page,
}, info) => {
  test.setTimeout(150000);
  await open(page, qunxian);
  await select(page, hall);
  await page.locator("#birdWalk").click();
  await expect(page.locator("#location")).toHaveText(hallName);
  const foot = await pose(page);
  expect(distance(foot, hallFoot)).toBeLessThan(0.35);
  await photo(page, info, "060-stair-foot");

  const move = await walkControls(page, hallFrame, false);
  await move("w", 7.7);
  expect((await pose(page)).stairs).toBe(hallStairs.count);
  await move("w", hallStairs.landingFront / 2);
  const platform = await pose(page);
  expect(platform.height - foot.height).toBeGreaterThan(3.7);
  await move("d", 14.0);
  await expect(page.locator("#location")).toHaveText(upperHall);
  await expect(page.locator("#destination")).toContainText(/前方止步.*返回.*报告厅长梯/);
  await expect(page.locator("#stampNow")).not.toContainText("打卡 · 化学楼");
  await dragYaw(page, alongLink, false);
  const walk = await walkControls(page, goingOut, false);
  await walk("w", -24.0);
  const mid = await pose(page);
  expect(mid).toMatchObject({ floor: 2, ground: true, relocations: foot.relocations });
  expect(mid.height).toBeCloseTo(hallStairs.top, 1);
  await photo(page, info, "060-elevated-link-middle");
  await walk("w", -(linkTurnU + 0.85));
  await expect(page.locator("#destination")).toHaveText(returnHint);
  await expect(page.locator("#stampNow")).not.toContainText("打卡 · 化学楼");

  const end = await pressed(page, ["w"], async () => {
    await expect
      .poll(async () => (await pose(page)).u, { timeout: 6000 })
      .toBeGreaterThan(linkGuardU - 0.75);
    await idle(page);
    return pose(page);
  });
  expect(end.u).toBeLessThan(linkGuardU - 0.28);
  expect(end).toMatchObject({ floor: 2, ground: true, relocations: foot.relocations });
  await photo(page, info, "060-closed-link-end");
  await dragYaw(page, alongReturn, false);
  const returned = await walkDownHall(page, false, end);
  await photo(page, info, "060-returned-to-yard");
  await info.attach("060-link-poses", {
    body: JSON.stringify({ foot, platform, mid, end, returned }),
    contentType: "application/json",
  });
});

test.describe("14-060 portrait touch", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("restore the old wall-facing save, preserve progress and touch-return down the stairs", async ({
    page,
  }, info) => {
    test.setTimeout(165000);
    const visited = [0, 2, 11];
    await open(page, nearWall, {
      view: -6.0625,
      pitch: 0.08,
      walkLevel: 2,
      roomView: true,
      visited,
    });
    await expect(page.locator("#location")).toHaveText(upperHall);
    await expect(page.locator("#destination")).toHaveText(returnHint);
    await expect(page.locator("#stampNow")).not.toContainText("打卡 · 化学楼");
    await expect(page.locator("#perspective")).toContainText("第三人称");
    await expect
      .poll(async () => Math.abs(angle((await pose(page)).cameraYaw, alongReturn)))
      .toBeLessThan(0.2);
    const restored = await pose(page);
    expect(distance(restored, nearWall)).toBeLessThan(0.25);
    expect(restored).toMatchObject({ floor: 2, ground: true, eye: true });
    expect(restored.cameraGap).toBeLessThan(0.4);
    await photo(page, info, "060-mobile-restored-return-view");

    const revision = (await stored(page))!.revision;
    await page.locator("#pause").tap();
    await page.locator("#save").tap();
    await expect(page.locator("#saveStatus")).toContainText("进度已保存到本机");
    await expect.poll(async () => (await stored(page))?.revision).toBeGreaterThan(revision);
    const saved = (await stored(page))!.state;
    expect(saved).toMatchObject({ walkLevel: 2, roomView: true, visited });
    await page.reload();
    await ready(page);
    await expect(page.locator("#location")).toHaveText(upperHall);
    await expect(page.locator("#perspective")).toContainText("第三人称");
    const reloaded = await pose(page);
    expect(distance(reloaded, restored)).toBeLessThan(0.04);
    expect(Math.abs(angle(reloaded.view, alongReturn))).toBeLessThan(0.08);

    await page.locator("#perspective").tap();
    await expect(page.locator("#perspective")).toContainText("第一人称");
    await dragYaw(page, alongReturn, true);
    const returned = await walkDownHall(page, true, reloaded);
    const aimed = await aimAt(page, hall, true);
    await photo(page, info, "060-mobile-tap-look-at-stairs");
    await info.attach("060-mobile-restore", {
      body: JSON.stringify({ restored, reloaded, returned, aimed }),
      contentType: "application/json",
    });
  });
});

function recordFollow(page: Page, name: string) {
  return page.evaluate(
    (arrival) =>
      new Promise<{
        reached: boolean;
        samples: { x: number; z: number; ground: boolean; relocations: number; t: number }[];
      }>((resolve) => {
        const samples: { x: number; z: number; ground: boolean; relocations: number; t: number }[] =
          [];
        const notice = document.getElementById("notice")!;
        const start = performance.now();
        const timeout = window.setTimeout(() => {
          cancelAnimationFrame(frame);
          resolve({ reached: false, samples });
        }, 70000);
        let frame = requestAnimationFrame(read);
        function read(now: number) {
          const { game } = window;
          const reached = !notice.hidden && notice.textContent?.trim() === arrival;
          const t = now - start;
          if (reached || t - (samples.at(-1)?.t ?? -100) >= 90) {
            samples.push({
              x: game.player.x,
              z: game.player.z,
              ground: game.walkingOnGround,
              relocations: game.relocations,
              t,
            });
          }
          if (reached) {
            clearTimeout(timeout);
            resolve({ reached, samples });
          } else frame = requestAnimationFrame(read);
        }
      }),
    "已抵达 · " + name,
  );
}

async function follow(page: Page, entry: Entry, autoTurn: boolean) {
  const before = await pose(page);
  await select(page, entry, autoTurn);
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 45000 });
  await expect(target).toHaveAttribute("aria-pressed", "false");
  const text = await target.innerText();
  const metres = Number(/步行\s+(\d+)\s*m/.exec(text)?.[1]);
  expect(metres).toBeGreaterThan(distance(before, entry.stop) - 2);
  expect(distance(await pose(page), before)).toBeLessThan(0.03);

  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  const [played, dragged] = await pressed(page, ["Shift", "w"], async () => {
    const playback = recordFollow(page, entry.name);
    const lookAway = async () => {
      await expect.poll(async () => distance(await pose(page), before)).toBeGreaterThan(8);
      const moving = await pose(page);
      const away = await dragYaw(page, moving.view + 1.15, false);
      await expect(target).toHaveAttribute("aria-pressed", "true");
      expect(Math.abs(angle(away.view, moving.view))).toBeGreaterThan(0.95);
      return away;
    };
    return Promise.all([playback, autoTurn ? Promise.resolve(undefined) : lookAway()]);
  });
  expect(played.reached, entry.name + " should be reached with live keyboard movement").toBe(true);
  const samples = played.samples;
  expect(samples.length).toBeGreaterThan(8);
  for (const [index, point] of samples.entries()) {
    expect(point).toMatchObject({ ground: true, relocations: before.relocations });
    const previous = samples[index - 1];
    if (previous)
      expect(distance(point, previous)).toBeLessThan(0.85 + (11 * (point.t - previous.t)) / 1000);
  }
  await idle(page);
  await expect(page.locator("#location")).toHaveText(entry.name);
  const landed = await pose(page);
  expect(distance(landed, entry.stop)).toBeLessThan(0.7);
  expect(landed).toMatchObject({ ground: true, floor: 0, relocations: before.relocations });

  if (dragged) {
    expect(Math.abs(angle(landed.view, dragged.view))).toBeLessThan(0.1);
  } else {
    await expect
      .poll(async () => faceError(await pose(page), entry), { timeout: 6000 })
      .toBeLessThan(0.2);
    const facing = await pose(page);
    await dragYaw(page, facing.view - 0.9, false);
  }
  const aimed = await aimAt(page, entry);
  return { before, landed, aimed, metres, samples };
}

async function walkUnderLink(page: Page, info: TestInfo) {
  const yaw = face(belowEast, belowWest);
  await open(page, { ...belowEast, yaw }, { pitch: -0.05 });
  const initial = await pose(page);
  expect(distance(initial, belowEast)).toBeLessThan(0.55);
  const move = await walkControls(page, { ...belowEast, yaw: -yaw }, false);
  const length = distance(belowEast, belowWest);
  await move("w", -length / 2);
  const beneath = await pose(page);
  expect(beneath.u).toBeGreaterThan(22);
  expect(beneath.u).toBeLessThan(25.5);
  expect(beneath.v).toBeGreaterThan(-0.1);
  expect(beneath.v).toBeLessThan(hallStairs.landingFront + 0.15);
  expect(beneath.height).toBeLessThan(hallStairs.top - 2.4);
  await photo(page, info, "060-under-elevated-link");
  await move("w", -length);
  const farSide = await pose(page);
  expect(distance(farSide, belowWest)).toBeLessThan(0.85);
  for (const p of [initial, beneath, farSide]) {
    expect(p).toMatchObject({ ground: true, floor: 0, relocations: initial.relocations });
  }
  return { initial, beneath, farSide };
}

async function reachGlass(page: Page, info: TestInfo, entry: typeof chem | typeof lu) {
  const before = await pose(page);
  const luBuilding = entry.key === luKey;
  const frame = luBuilding ? { x: luFrame[0], z: luFrame[1], yaw: luFrame[2] } : chemistry;
  const hint = luBuilding ? /玻璃门关闭/ : /仅外观/;
  await expect(page.locator("#destination")).toContainText(hint);

  const close = await pressed(page, ["w"], async () => {
    await expect
      .poll(async () => distance(await pose(page), entry.look), { timeout: 10000 })
      .toBeLessThan(1.05);
    // The actual walking input stays down until the closed frontage stops it.
    await idle(page);
    return pose(page);
  });
  const at = (p: Point) =>
    (p.x - frame.x) * Math.sin(frame.yaw) + (p.z - frame.z) * Math.cos(frame.yaw);
  expect(at(close)).toBeGreaterThan(at(entry.look) + 0.26);
  expect(at(close)).toBeLessThan(at(entry.look) + 1.05);
  expect(close).toMatchObject({ ground: true, floor: 0, relocations: before.relocations });
  expect(distance(close, before)).toBeGreaterThan(3.5);
  await expect(page.locator("#location")).toHaveText(entry.name);
  await photo(page, info, luBuilding ? "013-closed-glass" : "014-closed-glass");

  const move = await walkControls(page, frame, false);
  await move("s", luBuilding ? 13.4 : 5.5);
  const retreated = await pose(page);
  expect(distance(retreated, entry.stop)).toBeLessThan(1.1);
  expect(retreated.relocations).toBe(before.relocations);
  return { close, retreated };
}

for (const autoTurn of [false, true]) {
  const mode = autoTurn ? "assisted camera" : "manual camera";
  test(
    "14-060 follow from Qunxian, look at the stairs and climb the first risers · " + mode,
    async ({ page }, info) => {
      test.setTimeout(115000);
      await open(page, qunxian);
      const route = await follow(page, hall, autoTurn);
      await expect(page.locator("#destination")).toContainText(/长梯.*室外平台.*仅外观/);
      await photo(page, info, "060-aimed-at-stair-foot");
      const move = await walkControls(page, hallFrame, false);
      await move("w", 8.6);
      const stairs = await pose(page);
      expect(stairs.stairs).toBe(hallStairs.count);
      expect(stairs.height - route.aimed.height).toBeGreaterThan(0.6);
      expect(stairs.relocations).toBe(route.before.relocations);
      await info.attach("060-follow-arrival", {
        body: JSON.stringify({ route, stairs }),
        contentType: "application/json",
      });
    },
  );

  test(
    "14-014/013 walk the underpass, short route and two closed entrances · " + mode,
    async ({ page }, info) => {
      test.setTimeout(195000);
      const crossing = await walkUnderLink(page, info);
      const route = await follow(page, chem, autoTurn);
      expect(route.metres).toBeLessThan(135);
      expect(
        route.samples.some(({ x, z }) => Math.abs(x + 1093.05) < 4 && z > -449 && z < -434),
      ).toBe(true);
      await photo(page, info, "014-aimed-at-entrance");
      const chemistryEntry = await reachGlass(page, info, chem);

      const onward = await follow(page, lu, autoTurn);
      expect(onward.metres).toBeLessThan(85);
      await photo(page, info, "013-aimed-at-entrance");
      const luEntry = await reachGlass(page, info, lu);
      await info.attach("014-013-follow-arrivals", {
        body: JSON.stringify({ crossing, route, chemistryEntry, onward, luEntry }),
        contentType: "application/json",
      });
    },
  );
}
