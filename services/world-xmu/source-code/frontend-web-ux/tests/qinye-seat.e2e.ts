import { expect, test, type CDPSession, type Page, type TestInfo } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { Game, distance, type Point } from "../src/pages/home/game";
import { qinyeChairs, qinyeSeatRoute } from "../src/pages/home/qinye-gallery-plan";
import { seedSave } from "./local-progress";

const bearing = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.z - to.z);
const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

function observe(page: Page) {
  return page.evaluate(() => {
    const { game, walkCamera } = window;
    const m = walkCamera.matrixWorld.elements;
    return {
      ...game.player,
      y: game.height,
      view: game.view,
      pitch: game.pitch,
      eye: { x: walkCamera.position.x, y: walkCamera.position.y, z: walkCamera.position.z },
      cameraYaw: Math.atan2(-m[8]!, m[10]!),
      seated: game.seated,
      walking: game.walkingOnGround,
      speed: game.speed,
      relocations: game.relocations,
      saved: game.snapshot().player,
    };
  });
}

async function drag(page: Page, touch: CDPSession | undefined, x: number, y: number, dx: number) {
  if (!touch) {
    await page.mouse.move(x, y);
    await page.mouse.down();
    try {
      await page.mouse.move(x + dx, y);
    } finally {
      await page.mouse.up();
    }
    return;
  }
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  try {
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x + dx, y }],
    });
  } finally {
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
}

async function face(page: Page, touch: CDPSession | undefined, yaw: number) {
  const { width, height } = page.viewportSize()!;
  const start = await observe(page);
  const pixels = Math.round((turn(start.view, yaw) / 0.0075) * (touch ? 1 : -1));
  const passes = Math.ceil(Math.abs(pixels) / (width * 0.22));
  for (let i = 0; i < passes; i++) {
    const dx = Math.round(((i + 1) * pixels) / passes) - Math.round((i * pixels) / passes);
    if (Math.abs(dx) >= 4) await drag(page, touch, width / 2, height * 0.42, dx);
  }
  await expect
    .poll(async () => Math.abs(turn((await observe(page)).view, yaw)))
    .toBeLessThan(0.035);
}

async function forward(page: Page, touch: CDPSession | undefined, until: () => Promise<unknown>) {
  if (!touch) {
    await page.keyboard.down("w");
    try {
      await until();
    } finally {
      await page.keyboard.up("w");
    }
    return;
  }
  const stick = await page.locator("#stick").boundingBox();
  if (!stick) throw new Error("The walking joystick is hidden");
  const x = stick.x + stick.width / 2;
  const y = stick.y + stick.height / 2;
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  try {
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: y - stick.width * 0.29 }],
    });
    await until();
  } finally {
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
}

async function walkTo(page: Page, touch: CDPSession | undefined, to: Point, seatApproach = false) {
  const before = await observe(page);
  await face(page, touch, bearing(before, to));
  await forward(page, touch, () =>
    page.waitForFunction(
      ({ x, z, seatApproach }) =>
        seatApproach
          ? !!document.querySelector("#qinyeSeat:not([hidden])")
          : Math.hypot(window.game.player.x - x, window.game.player.z - z) < 0.31,
      { ...to, seatApproach },
      { timeout: 16000 },
    ),
  );
  await page.waitForFunction(() => window.game.speed === 0);
  const stop = await observe(page);
  expect(distance(stop, to)).toBeLessThan(seatApproach ? 0.42 : 0.55);
  expect(stop).toMatchObject({ walking: true, relocations: before.relocations });
  return stop;
}

function shot(page: Page, info: TestInfo, name: string) {
  return page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 92 });
}

async function takePhoto(page: Page, info: TestInfo, touch: boolean) {
  const button = page.locator("#qinyeSeat").getByRole("button", { name: "校园取景", exact: true });
  await expect(button).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 18000 }),
    touch ? button.tap() : page.keyboard.press("p"),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.png$/);
  const file = info.outputPath("standing-photo.png");
  await download.saveAs(file);
  const image = await readFile(file);
  expect(image.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  expect(image.readUInt32BE(16)).toBeGreaterThan(200);
  expect(image.readUInt32BE(20)).toBeGreaterThan(200);
  await info.attach("站姿校园取景", { path: file, contentType: "image/png" });
}

for (const mobile of [false, true]) {
  test.describe(mobile ? "竖屏触控" : "桌面键鼠", () => {
    test.use({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1360, height: 800 },
      hasTouch: mobile,
      isMobile: mobile,
      reducedMotion: "no-preference",
    });

    test("11-C 从路边进勤业弧廊、坐下转镜、起身取景并步行返回", async ({ page }, info) => {
      test.setTimeout(150000);
      const seat = qinyeChairs[0]!;
      const [start, ...waypoints] = qinyeSeatRoute;
      const game = new Game();
      game.character = "qingxian";
      const yaw = bearing(start, waypoints[0]);
      await seedSave(page, {
        ...game.snapshot(),
        player: { ...start, yaw },
        view: yaw,
        daylight: 0,
      });
      await page.addInitScript(() => {
        localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
      });
      await page.goto("/?prefetch=0&quality=" + (mobile ? "low" : "high"));
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 45000,
      });
      await expect(page.locator("#onlineOpen")).toHaveText("单人");
      const touch = mobile ? await page.context().newCDPSession(page) : undefined;
      try {
        const road = await observe(page);
        expect(distance(road, start)).toBeLessThan(0.3);
        const seatGroup = page.getByRole("group", { name: "勤业餐厅弧廊座席" });
        const sit = seatGroup.getByRole("button", { name: "坐下", exact: true });
        const stand = seatGroup.getByRole("button", { name: "起身", exact: true });
        await expect(sit).toBeHidden();
        await shot(page, info, "road-start");

        const inward = [];
        for (const point of waypoints) inward.push(await walkTo(page, touch, point));
        const aisle = await walkTo(page, touch, seat.approach, true);
        expect(Math.abs(aisle.y - seat.y)).toBeLessThan(0.09);
        await expect(sit).toBeVisible();
        await shot(page, info, "white-table");

        if (mobile) await sit.tap();
        else await page.keyboard.press("e");
        await expect(stand).toBeVisible();
        await expect.poll(async () => (await observe(page)).eye.y).toBeGreaterThan(seat.y + 1.15);
        const sitting = await observe(page);
        expect(sitting).toMatchObject({ seated: true, relocations: aisle.relocations, speed: 0 });
        expect(distance(sitting, seat)).toBeLessThan(0.03);
        expect(sitting.y).toBeCloseTo(seat.y, 2);
        expect(sitting.saved).toMatchObject({ x: aisle.x, z: aisle.z, yaw: aisle.yaw });
        await shot(page, info, "seated");

        await face(page, touch, sitting.view + 0.6);
        await expect
          .poll(async () => Math.abs(turn(sitting.cameraYaw, (await observe(page)).cameraYaw)))
          .toBeGreaterThan(0.25);
        const turned = await observe(page);
        expect(distance(turned, sitting)).toBeLessThan(0.02);
        expect(turned.saved).toEqual(sitting.saved);
        if (!mobile) {
          await forward(page, undefined, async () => {
            const until = await page.evaluate(() => performance.now() + 300);
            await page.waitForFunction((end) => performance.now() >= end, until);
          });
          expect(distance(await observe(page), sitting)).toBeLessThan(0.02);
        }
        await shot(page, info, "seated-turned");

        if (mobile) await stand.tap();
        else await page.keyboard.press("e");
        await expect(sit).toBeVisible();
        const standing = await observe(page);
        expect(standing).toMatchObject({ seated: false, walking: true });
        expect(distance(standing, aisle)).toBeLessThan(0.03);
        expect(Math.abs(turn(standing.yaw, aisle.yaw))).toBeLessThan(0.03);
        expect(Math.abs(turn(standing.view, aisle.view))).toBeLessThan(0.03);
        expect(standing.pitch).toBeCloseTo(aisle.pitch, 2);
        await face(page, touch, bearing(standing, seat));
        await takePhoto(page, info, mobile);
        expect(distance(await observe(page), standing)).toBeLessThan(0.03);
        await shot(page, info, "standing");

        const outward = [];
        for (const point of [...qinyeSeatRoute].reverse())
          outward.push(await walkTo(page, touch, point));
        const returned = await observe(page);
        expect(distance(road, returned)).toBeLessThan(0.65);
        expect(returned.relocations).toBe(standing.relocations);
        await expect(sit).toBeHidden();
        await shot(page, info, "road-return");
        await info.attach("qinye-seat-poses", {
          body: JSON.stringify({
            road,
            inward,
            aisle,
            sitting,
            turned,
            standing,
            outward,
            returned,
          }),
          contentType: "application/json",
        });
      } finally {
        await touch?.detach();
      }
    });
  });
}
