import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { seedSave, stored } from "./local-progress";
import { walkControls } from "./walk-controls";

const door = { x: 1084, z: -270.5, yaw: 0 };
// Square up to the door so the motorcycle cannot steer along the wall at contact.
const southApproach = { x: 1083.89, z: -266.72, yaw: 0, pitch: 0.0185 };
const fixtures = [
  {
    name: "钢琴前",
    file: "piano",
    x: 1083.02,
    z: -288.18,
    yaw: 6.307965326342599,
    pitch: 0.2584999847412109,
    targets: [
      { x: 1082.899, offsetY: 0.855, z: -289.36 },
      { x: 1083.201, offsetY: 0.855, z: -289.36 },
    ],
  },
  {
    name: "专架旁",
    file: "shelf",
    x: 1091.459,
    z: -280.26,
    yaw: 11.437965326342617,
    pitch: -0.0015,
    targets: [{ x: 1090.59, offsetY: 1.46, z: -280.845 }],
  },
];

type Start = { x: number; z: number; yaw: number; pitch: number };
type Display = (typeof fixtures)[number]["targets"][number];

function pose(page: Page, displays: Display[] = []) {
  return page.evaluate((targets) => {
    const { game, walkCamera: camera } = window;
    const direction = camera.getWorldDirection(camera.position.clone());
    const screen = targets.map(({ x, z, offsetY }) => {
      const p = camera.position
        .clone()
        .set(x, game.height + offsetY, z)
        .project(camera);
      return [p.x, p.y, p.z] as const;
    });
    return {
      player: { ...game.player },
      height: game.height,
      view: game.view,
      pitch: game.pitch,
      biking: game.biking,
      flying: game.flying,
      walking: game.walkingOnGround,
      roomView: game.roomView,
      firstPerson: game.firstPerson,
      relocations: game.relocations,
      camera: [camera.position.x, camera.position.y, camera.position.z] as const,
      direction: [direction.x, direction.y, direction.z] as const,
      screen,
    };
  }, displays);
}

type Pose = Awaited<ReturnType<typeof pose>>;

async function ready(page: Page) {
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 55000,
  });
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  await page.waitForFunction(() => window.game.speed === 0);
}

async function startAt(page: Page, start: Start) {
  const { x, z, yaw, pitch } = start;
  await seedSave(page, { ...new Game().snapshot(), player: { x, z, yaw }, view: yaw, pitch });
  await page.addInitScript(() =>
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
  );
  await page.goto("/?prefetch=0&quality=balanced");
  await ready(page);
  const at = await pose(page);
  expect(Math.hypot(at.player.x - x, at.player.z - z)).toBeLessThan(0.65);
  expect(at).toMatchObject({ walking: true, biking: false, flying: false, roomView: false });
  return at;
}

async function control(page: Page, touch: boolean, key: "b" | "f" | "v") {
  const buttons = { b: "bike", f: "flight", v: "perspective" };
  if (touch) await page.locator(`#${buttons[key]}`).tap();
  else await page.keyboard.press(key);
}

async function noTravelIndoors(page: Page) {
  const world = page.locator("#world");
  const notice = page.locator("#notice");
  await expect(page.locator("#bike")).toBeHidden();
  await expect(page.locator("#flight")).toBeHidden();
  await expect(page.locator("#perspective")).toBeVisible();
  const before = await pose(page);
  for (const key of ["b", "f"]) {
    // A previous notification must expire before exercising the next key.
    await expect(notice).toBeHidden({ timeout: 8500 });
    await page.keyboard.press(key);
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("室内");
    await expect(world).toHaveAttribute("data-travel", "walk");
    await expect(world).toHaveAttribute("data-motorcycle", "off");
    const after = await pose(page);
    expect(after).toMatchObject({
      biking: false,
      flying: false,
      walking: true,
      relocations: before.relocations,
    });
    expect(after.player).toEqual(before.player);
    expect(after.height).toBeCloseTo(before.height, 4);
  }
}

async function walkingView(page: Page, touch: boolean, enabled: boolean) {
  const button = page.locator("#perspective");
  await expect(button).toBeVisible();
  const before = await pose(page);
  await control(page, touch, "v");
  await expect(button).toContainText(enabled ? "第三人称" : "第一人称");
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await page.waitForFunction(
    (eyeLevel) =>
      window.game.roomView === eyeLevel &&
      (!eyeLevel || window.game.closeCamera) &&
      !window.game.firstPerson,
    enabled,
  );
  expect(await pose(page)).toMatchObject({
    player: before.player,
    height: before.height,
    walking: true,
    relocations: before.relocations,
  });
}

async function rideToDoor(page: Page, touch: boolean) {
  const tryEntry = async () => {
    await expect(page.locator("#destination")).toContainText(/请(?:先)?下车/, { timeout: 12000 });
    // Keep the input held until the door stops the bike.
    await page.waitForFunction(() => window.game.biking && window.game.speed === 0, null, {
      timeout: 10000,
    });
  };
  if (touch) {
    const session = await page.context().newCDPSession(page);
    const stick = page.locator("#stick");
    await expect(stick).toBeVisible();
    const box = (await stick.boundingBox())!;
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    try {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ ...point, y: point.y - box.width * 0.38 }],
      });
      await tryEntry();
    } finally {
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await session.detach();
    }
  } else {
    await page.keyboard.down("w");
    try {
      await tryEntry();
    } finally {
      await page.keyboard.up("w");
    }
  }
}

function capture(page: Page, info: TestInfo, name: string) {
  return page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 92, scale: "css" });
}

function attachPoses(info: TestInfo, poses: Record<string, Pose | undefined>) {
  return info.attach("poses", {
    body: JSON.stringify(poses, null, 2),
    contentType: "application/json",
  });
}

for (const touch of [false, true]) {
  test.describe(touch ? "触屏" : "桌面", () => {
    test.use(
      touch
        ? { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } }
        : { viewport: { width: 1124, height: 662 } },
    );

    test("19 · 分馆南门下车后步行进馆，刷新视角，出馆恢复载具", async ({ page }, info) => {
      test.setTimeout(150000);
      const samples: Record<string, Pose | undefined> = {};
      const world = page.locator("#world");
      try {
        samples.outside = await startAt(page, southApproach);
        await expect(page.locator("#bike")).toBeVisible();
        await expect(page.locator("#flight")).toBeVisible();
        await walkingView(page, touch, true);
        await walkingView(page, touch, false);
        await control(page, touch, "b");
        await expect(world).toHaveAttribute("data-travel", "bike");
        await rideToDoor(page, touch);
        samples.dismount = await pose(page);
        expect(samples.dismount.biking).toBe(true);
        expect(samples.dismount.player.z).toBeGreaterThanOrEqual(door.z);
        expect(samples.dismount.player.z).toBeLessThan(southApproach.z - 1);
        await capture(page, info, "01-dismount");
        await control(page, touch, "b");
        await expect(world).toHaveAttribute("data-travel", "walk");

        const move = await walkControls(page, door, touch);
        await move("w", -2.05);
        samples.inside = await pose(page);
        expect(samples.inside.player.z).toBeLessThan(door.z - 1);
        expect(Math.abs(samples.inside.player.x - door.x)).toBeLessThan(0.55);
        expect(samples.inside.relocations).toBe(samples.outside.relocations);
        await noTravelIndoors(page);
        await walkingView(page, touch, true);
        await expect.poll(async () => (await stored(page))?.state?.roomView).toBe(true);
        await capture(page, info, "02-inside-eye-level");
        const beforeReload = await pose(page);

        await page.reload();
        await ready(page);
        await expect(page.locator("#bike")).toBeHidden();
        await expect(page.locator("#flight")).toBeHidden();
        await expect(page.locator("#perspective")).toContainText("第三人称");
        await page.waitForFunction(() => window.game.roomView && window.game.closeCamera);
        samples.reloaded = await pose(page);
        expect(samples.reloaded.player).toEqual(beforeReload.player);
        expect(samples.reloaded.firstPerson).toBe(false);
        await capture(page, info, "03-reload");
        await walkingView(page, touch, false);
        // Back out while facing the doorway centerline.
        const moveAfterReload = await walkControls(page, door, touch);
        await moveAfterReload("s", 3.65);
        samples.returned = await pose(page);
        expect(samples.returned.player.z).toBeGreaterThan(door.z + 2.6);
        expect(Math.abs(samples.returned.player.x - door.x)).toBeLessThan(0.55);
        await expect(page.locator("#bike")).toBeVisible();
        await expect(page.locator("#flight")).toBeVisible();
        await walkingView(page, touch, true);
        await walkingView(page, touch, false);
        await control(page, touch, "b");
        await expect(world).toHaveAttribute("data-travel", "bike");
        await control(page, touch, "b");
        await expect(world).toHaveAttribute("data-travel", "walk");
        await control(page, touch, "f");
        await page.waitForFunction(() => window.game.flying && !window.game.biking);
        samples.takeoff = await pose(page);
        expect(samples.takeoff.flying).toBe(true);
        await expect(world).toHaveAttribute("data-travel", "jet");
        await capture(page, info, "04-outdoor-takeoff");
      } finally {
        await attachPoses(info, samples);
      }
    });

    for (const fixture of fixtures) {
      test(`19 · 分馆${fixture.name}站定切换步行视角`, async ({ page }, info) => {
        test.setTimeout(85000);
        const samples: Record<string, Pose | undefined> = {};
        try {
          samples.thirdPerson = await startAt(page, fixture);
          await noTravelIndoors(page);
          await capture(page, info, `${fixture.file}-third-person`);
          await walkingView(page, touch, true);
          samples.eyeLevel = await pose(page, fixture.targets);
          const { camera, direction, player, height, screen } = samples.eyeLevel;
          expect(player).toEqual(samples.thirdPerson.player);
          expect(Math.hypot(camera[0] - player.x, camera[2] - player.z)).toBeLessThan(0.12);
          expect(camera[1] - height).toBeGreaterThan(1.4);
          expect(camera[1] - height).toBeLessThan(1.9);
          expect(direction[1]).toBeLessThan(-0.1);
          for (const [x, y, depth] of screen) {
            expect(Math.abs(x)).toBeLessThan(0.9);
            expect(Math.abs(y)).toBeLessThan(0.9);
            expect(Math.abs(depth)).toBeLessThan(1);
          }
          await capture(page, info, `${fixture.file}-eye-level`);
          await walkingView(page, touch, false);
          samples.restored = await pose(page);
          expect(samples.restored.player).toEqual(samples.thirdPerson.player);
        } finally {
          await attachPoses(info, samples);
        }
      });
    }
  });
}

for (const fixture of [
  { name: "分馆靠窗桌旁", x: 1077.84, z: -276.17, yaw: 0, pitch: 0.025 },
  { name: "一期餐厅备餐区", x: 1068.19, z: -356.16, yaw: -0.3823228915177346, pitch: -0.005 },
]) {
  test(`19 · ${fixture.name}限制载具且保留步行视角`, async ({ page }, info) => {
    test.setTimeout(85000);
    const start = await startAt(page, fixture);
    await noTravelIndoors(page);
    await walkingView(page, false, true);
    const eyeLevel = await pose(page);
    await capture(page, info, "interior-eye-level");
    await walkingView(page, false, false);
    await attachPoses(info, { start, eyeLevel, restored: await pose(page) });
  });
}
