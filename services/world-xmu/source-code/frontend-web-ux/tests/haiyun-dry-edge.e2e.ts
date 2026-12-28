import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { seedSave, stored } from "./local-progress";

type Point = { x: number; z: number };
type Contact = { id: number; x: number; y: number };
type Frame = Point & {
  speed: number;
  height: number;
  walking: boolean;
  travel: string | undefined;
  surface: string | undefined;
  subtitle: string;
  notice: string;
};

// R24 supplied a foot save west of the map cut and a stranded boat save east of it.
const lanes = [
  { name: "46280 篮球场方向", west: { x: 1519.55, z: 470.46 }, oldBoat: { x: 1520.06, z: 470.43 } },
  { name: "空草地", west: { x: 1519.47, z: 518.49 }, oldBoat: { x: 1520.04, z: 518.47 } },
  {
    name: "70438 艺术中心方向",
    west: { x: 1519.87, z: 611.88 },
    oldBoat: { x: 1520.03, z: 611.92 },
  },
];
const seam = 1520;
const east = seam + 1.6;
const yaw = Math.PI / 2;
const progress = { visited: [0, 5], daylight: 2 };
const boatNotice = /已登上摩托艇|已靠岸/;

const activate = (locator: Locator, touch: boolean) => (touch ? locator.tap() : locator.click());
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

function observe(page: Page) {
  return page.evaluate(() => {
    const { game, walkCamera } = window;
    return {
      player: { ...game.player },
      height: game.height,
      speed: game.speed,
      walking: game.walkingOnGround,
      boating: game.boating,
      roomView: game.roomView,
      visited: [...game.visited],
      daylight: game.daylight,
      camera: { x: walkCamera.position.x, y: walkCamera.position.y, z: walkCamera.position.z },
    };
  });
}

type Pose = Awaited<ReturnType<typeof observe>>;

async function expectDryHUD(page: Page) {
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-travel", "walk");
  await expect(world).toHaveAttribute("data-surface", "ground");
  await expect(page.locator("#english")).not.toContainText("水上摩托");
  await expect(page.locator("#notice")).not.toContainText(boatNotice);
}

function expectDryPose(pose: Pose, z: number) {
  expect(pose).toMatchObject({ walking: true, boating: false, speed: 0 });
  expect(Math.abs(pose.player.z - z)).toBeLessThan(1.5);
  expect(Math.abs(pose.height - terrainHeight(pose.player.x, pose.player.z))).toBeLessThan(0.6);
}

async function runInputs(
  page: Page,
  touch: boolean,
  eastbound: boolean,
  sprint: boolean,
  hold: () => Promise<void>,
) {
  if (!touch) {
    const key = eastbound ? "w" : "s";
    try {
      if (sprint) await page.keyboard.down("Shift");
      await page.keyboard.down(key);
      await hold();
    } finally {
      await page.keyboard.up(key);
      if (sprint) await page.keyboard.up("Shift");
    }
    return;
  }

  const stick = page.locator("#stick");
  const boost = page.locator("#boost");
  await expect(stick).toBeVisible();
  const box = (await stick.boundingBox())!;
  const center = { id: 1, x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const forward = { ...center, y: center.y + box.width * (eastbound ? -0.42 : 0.42) };
  const secondFinger: Contact[] = [];
  if (sprint) {
    await expect(boost).toBeVisible();
    await expect(boost).toHaveText("冲刺");
    const button = (await boost.boundingBox())!;
    secondFinger.push({ id: 2, x: button.x + button.width / 2, y: button.y + button.height / 2 });
  }
  const session = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", ...touchPoints: Contact[]) =>
    session.send("Input.dispatchTouchEvent", { type, touchPoints });
  try {
    await send("touchStart", center, ...secondFinger);
    if (sprint) await expect(boost).toHaveClass(/held/);
    await send("touchMove", forward, ...secondFinger);
    await hold();
  } finally {
    try {
      await send("touchEnd");
    } finally {
      await session.detach();
    }
  }
  await expect(stick.locator("div")).not.toHaveAttribute("style", /translate/);
  await expect(boost).not.toHaveClass(/held/);
}

async function cross(
  page: Page,
  info: TestInfo,
  label: string,
  touch: boolean,
  sprint: boolean,
  target: Point,
) {
  const eastbound = target.x > seam;
  // Sample each rendered frame so a brief launch followed by a landing still fails.
  const trace = await page.evaluateHandle(() => {
    const frames: Frame[] = [];
    const world = document.querySelector<HTMLElement>("#world")!;
    const subtitle = document.querySelector<HTMLElement>("#english")!;
    const notice = document.querySelector<HTMLElement>("#notice")!;
    let frame = 0;
    function record() {
      const { game } = window;
      const { x, z } = game.player;
      frames.push({
        x,
        z,
        speed: game.speed,
        height: game.height,
        walking: game.walkingOnGround,
        travel: world.dataset.travel,
        surface: world.dataset.surface,
        subtitle: subtitle.textContent?.trim() ?? "",
        notice: notice.hidden ? "" : (notice.textContent?.trim() ?? ""),
      });
      frame = requestAnimationFrame(record);
    }
    record();
    return () => {
      cancelAnimationFrame(frame);
      return frames;
    };
  });
  let frames: Frame[];
  try {
    await runInputs(page, touch, eastbound, sprint, async () => {
      const arrived = await page.waitForFunction(
        ({ eastbound, x }) => {
          const { game } = window;
          return !game.walkingOnGround || (eastbound ? game.player.x >= x : game.player.x <= x);
        },
        { eastbound, x: target.x },
        { timeout: 12_000 },
      );
      await arrived.dispose();
    });
    await page.waitForFunction(() => window.game.speed === 0, null, { timeout: 5_000 });
  } finally {
    frames = await trace.evaluate((finish) => finish());
    await trace.dispose();
    await info.attach(label, { body: JSON.stringify(frames), contentType: "application/json" });
  }
  expect(frames[0]!.x, label)[eastbound ? "toBeLessThan" : "toBeGreaterThan"](seam);
  expect(
    frames.find(
      (frame) =>
        !frame.walking ||
        frame.travel !== "walk" ||
        frame.surface !== "ground" ||
        frame.subtitle.includes("水上摩托") ||
        boatNotice.test(frame.notice),
    ),
    label,
  ).toBeUndefined();
  for (const { x, z, height } of frames) {
    expect(Math.abs(z - target.z), label).toBeLessThan(1.5);
    expect(Math.abs(height - terrainHeight(x, z)), label).toBeLessThan(0.6);
  }
  const peak = Math.max(...frames.map(({ speed }) => speed));
  if (sprint) expect(peak, label).toBeGreaterThan(5.5);
  else expect(peak, label).toBeLessThan(4.8);
  const end = await observe(page);
  if (eastbound) expect(end.player.x, label).toBeGreaterThanOrEqual(target.x);
  else expect(end.player.x, label).toBeLessThanOrEqual(target.x);
  expectDryPose(end, target.z);
  await expectDryHUD(page);
}

async function waitForSaveLoad(page: Page) {
  await expect(page.locator("#hud")).toBeVisible({ timeout: 55_000 });
  await expect(page.locator("#saveStatus")).toContainText("已读取本机");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 55_000,
  });
  await expectDryHUD(page);
}

async function checkCameras(page: Page, info: TestInfo, touch: boolean, z: number) {
  const perspective = page.locator("#perspective");
  for (const first of [false, true]) {
    await expect(perspective).toHaveText(first ? /^V?第三人称$/ : /^V?第一人称$/);
    const mode = first ? "first-person" : "third-person";
    await expect
      .poll(
        async () => {
          const { camera, player, roomView } = await observe(page);
          const boom = distance(camera, player);
          return (
            roomView === first &&
            (first ? boom < 0.5 : boom > 1.5) &&
            camera.y - terrainHeight(camera.x, camera.z) > 0.6
          );
        },
        { message: mode },
      )
      .toBe(true);
    const pose = await observe(page);
    expect(pose.player.x).toBeGreaterThanOrEqual(east);
    expectDryPose(pose, z);
    await info.attach(mode, { body: JSON.stringify(pose), contentType: "application/json" });
    await page.screenshot({ path: info.outputPath(mode + ".jpg"), scale: "css", quality: 85 });
    if (touch) await perspective.tap();
    else await page.keyboard.press("v");
  }
}

for (const touch of [false, true]) {
  test.describe(touch ? "竖屏双指" : "桌面键盘", () => {
    test.use({
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1124, height: 662 },
      reducedMotion: "no-preference",
    });

    for (const { name, west, oldBoat } of lanes) {
      test(`24 · ${name}步行与冲刺往返，东侧保存恢复`, async ({ page }, info) => {
        test.setTimeout(120_000);
        const start = touch ? oldBoat : west;
        await seedSave(page, {
          ...new Game().snapshot(),
          player: { ...start, yaw },
          view: yaw,
          ...progress,
          ...(touch ? { boating: true, firstPerson: true, pitch: 0.16 } : {}),
        });
        await page.addInitScript(() => {
          localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
        });
        await page.goto("/?prefetch=0&quality=" + (touch ? "mobile" : "balanced"));
        await waitForSaveLoad(page);
        await expect(page.locator("#onlineOpen")).toHaveText("单人");
        const initial = await observe(page);
        expect(distance(initial.player, start)).toBeLessThan(0.02);
        expect(initial).toMatchObject(progress);
        expectDryPose(initial, start.z);
        await info.attach("initial-save", {
          body: JSON.stringify(initial),
          contentType: "application/json",
        });

        const eastTarget = { x: east, z: west.z };
        if (touch) await cross(page, info, "old-boat-walk-west", touch, false, west);
        await cross(page, info, "walk-east", touch, false, eastTarget);
        await checkCameras(page, info, touch, west.z);
        await cross(page, info, "walk-west", touch, false, west);
        await cross(page, info, "sprint-east", touch, true, eastTarget);

        const beforeSave = await observe(page);
        const beforeRevision = (await stored(page))!.revision;
        await activate(page.locator("#pause"), touch);
        await activate(page.locator("#save"), touch);
        await expect(page.locator("#saveStatus")).toContainText("已保存到本机");
        const record = (await stored(page))!;
        expect(record.revision).toBeGreaterThan(beforeRevision);
        expect(record.state).toMatchObject({ ...progress, player: beforeSave.player });
        expect(record.state?.boating).toBeFalsy();

        await page.reload();
        await waitForSaveLoad(page);
        const resumed = await observe(page);
        expect(resumed).toMatchObject({ ...progress, player: beforeSave.player });
        expectDryPose(resumed, west.z);
        await cross(page, info, "sprint-west-after-reload", touch, true, west);
        expect(await page.pageErrors()).toEqual([]);
      });
    }
  });
}
