import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Box3, Ray, Vector3 } from "three";
import { chemistryLensBlocked, chemistrySightAt } from "../src/pages/home/chemistry-camera";
import { Game, type Point } from "../src/pages/home/game";
import { luDoor, luFrame, luKey, luName, luStart } from "../src/pages/home/lu-approach";
import { seedSave } from "./local-progress";

const [east, south, axis] = luFrame;
const sin = Math.sin(axis);
const cos = Math.cos(axis);
const glass = 2.707;
const lensRadius = 0.12;
const figureHeights = [1.32, 1.67];
const sightBounds = chemistrySightAt(luDoor.x, luDoor.z)!;
const obstacles = sightBounds.map((wall) => {
  const { u, v } = local(wall);
  return new Box3(
    new Vector3(u - wall.halfWidth, wall.bottom, v - wall.halfDepth),
    new Vector3(u + wall.halfWidth, wall.top, v + wall.halfDepth),
  );
});

function local({ x, z }: Point) {
  const dx = x - east;
  const dz = z - south;
  return { u: dx * cos - dz * sin, v: dx * sin + dz * cos };
}

function depth(page: Page) {
  return page.evaluate(
    ({ east, south, sin, cos }) => {
      const { x, z } = window.game.player;
      return (x - east) * sin + (z - south) * cos;
    },
    { east, south, sin, cos },
  );
}

const angle = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

async function trace(page: Page, action: () => Promise<void>) {
  const recording = await page.evaluateHandle((heights) => {
    let frame = 0;
    const read = () => {
      const { game, walkCamera: camera } = window;
      const { x, z, yaw } = game.player;
      const foot = game.height;
      const support = game.footSupport;
      const { x: eyeX, y: eyeY, z: eyeZ } = camera.position;
      return {
        x,
        z,
        yaw,
        foot,
        view: game.view,
        speed: game.speed,
        relocations: game.relocations,
        outdoors: game.walkingOnGround && !game.underground && !support?.floor,
        firstPerson: game.firstPerson,
        closeCamera: game.closeCamera,
        blockedLens: game.walks?.camera(eyeX, eyeZ, eyeY) ?? false,
        tread: support?.deck.count ? support.y : null,
        eye: { x: eyeX, y: eyeY, z: eyeZ },
        projected: heights.map((h) =>
          camera.position
            .clone()
            .set(x, foot + h, z)
            .project(camera)
            .toArray(),
        ),
      };
    };
    const samples = [read()];
    const next = () => {
      samples.push(read());
      frame = requestAnimationFrame(next);
    };
    frame = requestAnimationFrame(next);
    return {
      stop() {
        cancelAnimationFrame(frame);
        samples.push(read());
        return samples;
      },
    };
  }, figureHeights);
  let samples;
  try {
    await action();
  } finally {
    samples = await recording.evaluate((value) => value.stop());
    await recording.dispose();
  }
  return samples;
}

type Pose = Awaited<ReturnType<typeof trace>>[number];

function hiddenFigure(p: Pose) {
  const player = local(p);
  const eye = local(p.eye);
  const origin = new Vector3(eye.u, p.eye.y, eye.v);
  const hit = new Vector3();
  return figureHeights.some((height) => {
    const delta = new Vector3(player.u, p.foot + height, player.v).sub(origin);
    const reach = delta.length();
    const ray = new Ray(origin, delta.normalize());
    return obstacles.some(
      (obstacle) => ray.intersectBox(obstacle, hit) && hit.distanceTo(origin) < reach,
    );
  });
}

function expectClear(samples: Pose[], origin: Pose, name: string) {
  expect(samples.length, name).toBeGreaterThan(6);
  const unsafe = samples.find((p) => {
    const { x, y, z } = p.eye;
    return (
      !p.outdoors ||
      p.relocations !== origin.relocations ||
      local(p).v - glass < 0.33 ||
      local(p.eye).v - glass < lensRadius ||
      chemistryLensBlocked(sightBounds, x, y, z, lensRadius) ||
      p.blockedLens ||
      p.firstPerson ||
      p.closeCamera ||
      !p.projected.every((screen) => screen.every((n) => Math.abs(n) < 1)) ||
      hiddenFigure(p)
    );
  });
  expect(unsafe, name + " · 角色、镜头及躯干与头部视线").toBeUndefined();
}

async function nextFrame(page: Page) {
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => done())));
}

async function whilePressed(page: Page, key: "d" | "w", action: () => Promise<void>) {
  await page.keyboard.down(key);
  try {
    await action();
  } finally {
    await page.keyboard.up(key);
  }
  await page.waitForFunction(() => window.game.speed === 0);
}

function marks(page: Page) {
  return page.evaluate(() => {
    const passport = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return (passport.marks ?? []) as { site: string; at: number; together: boolean }[];
  });
}

async function photo(page: Page, info: TestInfo, name: string) {
  const path = info.outputPath(name + ".jpg");
  await page.screenshot({ path, scale: "css", quality: 91 });
  await info.attach(name, { path, contentType: "image/jpeg" });
}

async function land(page: Page, overview: boolean) {
  const guide = page.locator("#sceneGuide");
  await expect(guide).toBeVisible({ timeout: 45000 });
  await guide.locator(`#chemistryPicker button[data-key="${luKey}"]`).click();
  if (overview) await page.locator("#nextView").click();
  await expect(guide).toHaveAttribute("data-angle", overview ? "1" : "0");
  await expect(page.locator("#sceneName")).toHaveText(luName);
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await page.locator("#visitSite").click();
  await expect(page.locator("#viewfinder")).toBeHidden({ timeout: 30000 });
  await expect(page.locator("#location")).toHaveText(luName);
  await expect(page.locator("#stampNow b")).toHaveText("打卡 · " + luName, { timeout: 15000 });
  await nextFrame(page);
}

async function orbit(page: Page, info: TestInfo, pass: string, direction: number) {
  const view = () => page.evaluate(() => window.game.view);
  const start = await view();
  const startX = 680;
  const y = 390;
  await page.mouse.move(startX, y);
  await page.mouse.down();
  try {
    for (let step = 1; step <= 28; step++) {
      const dx = Math.round((419 * step) / 28) * direction;
      await page.mouse.move(startX + dx, y);
      await nextFrame(page);
      if (step % 7 === 0)
        expect(Math.abs(angle(await view(), start - dx * 0.0075))).toBeLessThan(0.02);
      if (step === 14) await photo(page, info, pass + "-close-side");
    }
  } finally {
    await page.mouse.up();
  }
  await photo(page, info, pass + "-close-forecourt");
}

test.use({ viewport: { width: 1360, height: 800 } });

test("08-A 卢嘉锡楼两次慢走上短阶，玻璃门前转镜并面向院子退场", async ({ page }, info) => {
  test.setTimeout(150000);
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  const game = new Game();
  game.character = "qingxian";
  await seedSave(page, game.snapshot());
  await page.goto("/?college=chem&prefetch=0&quality=balanced");

  for (const [index, direction] of [-1, 1].entries()) {
    const pass = index === 0 ? "01-center" : "02-offset";
    await test.step(pass, async () => {
      if (index) {
        await page.locator("#pause").click();
        await page.locator("#collegeTour").click();
        await page.locator("#placeStudy").selectOption("college-chem");
      }
      await land(page, index === 1);
      expect(await marks(page)).toEqual([]);
      await photo(page, info, pass + "-arrival");

      const approach = await trace(page, async () => {
        if (index) {
          // Sidestep to the offset lane with the lens still facing the doors.
          await whilePressed(page, "d", () =>
            expect
              .poll(async () => local(await page.evaluate(() => window.game.player)).u, {
                intervals: [16],
                timeout: 4000,
              })
              .toBeGreaterThan(0.51),
          );
        }
        await whilePressed(page, "w", async () => {
          await expect
            .poll(() => depth(page), { intervals: [70], timeout: 20000 })
            .toBeLessThan(3.35);
          // Continue applying normal walking input after contacting the glass.
          await page.evaluate(
            () =>
              new Promise<void>((done) => {
                setTimeout(done, 650);
              }),
          );
        });
      });
      const arrival = approach[0]!;
      const contact = approach.at(-1)!;
      const turning = await trace(page, () => orbit(page, info, pass, direction));
      const retreat = await trace(page, () =>
        whilePressed(page, "w", () =>
          expect.poll(() => depth(page), { intervals: [80], timeout: 20000 }).toBeGreaterThan(23.6),
        ),
      );
      const out = retreat.at(-1)!;
      await photo(page, info, pass + "-retreat");
      await info.attach(pass + "-motion", {
        body: JSON.stringify({ approach, turning, retreat }),
        contentType: "application/json",
      });

      expect(Math.hypot(arrival.x - luStart.x, arrival.z - luStart.z)).toBeLessThan(0.35);
      expect(Math.abs(angle(arrival.view, luStart.yaw))).toBeLessThan(0.05);
      expect(contact.foot - arrival.foot).toBeGreaterThan(0.4);
      expect(Math.max(...approach.map(({ speed }) => speed))).toBeLessThan(4.7);
      const treads = new Set(approach.flatMap(({ tread }) => (tread === null ? [] : [tread])));
      expect(treads.size).toBeGreaterThanOrEqual(4);
      expect(local(contact).v - glass).toBeLessThan(0.55);
      if (index) expect(local(contact).u).toBeGreaterThan(0.6);
      else expect(Math.abs(local(contact).u)).toBeLessThan(0.1);
      expect(
        turning.every(
          (p) =>
            Math.hypot(p.x - contact.x, p.z - contact.z) < 0.02 &&
            Math.abs(p.foot - contact.foot) < 0.02,
        ),
      ).toBe(true);
      const shift = Math.max(
        ...turning.map((p) => Math.hypot(p.eye.x - contact.eye.x, p.eye.z - contact.eye.z)),
      );
      expect(shift).toBeGreaterThan(0.8);
      for (const [phase, samples] of [
        ["上阶", approach],
        ["原地转镜", turning],
        ["回到院子", retreat],
      ] as const) {
        expectClear(samples, arrival, phase);
      }

      expect(Math.abs(angle(out.view, luStart.yaw + Math.PI))).toBeLessThan(0.05);
      expect(Math.abs(angle(out.yaw, luStart.yaw + Math.PI))).toBeLessThan(0.05);
      expect(local(out).v).toBeGreaterThan(23.6);
      expect(out.tread).toBeNull();
      expect(await marks(page)).toEqual([]);
    });
  }

  // Both laps have finished without stamping. Return through the guide and
  // confirm that only the explicit passport button records Lu Jiaxi Building.
  await page.locator("#pause").click();
  await page.locator("#collegeTour").click();
  await page.locator("#placeStudy").selectOption("college-chem");
  await land(page, false);
  expect(await marks(page)).toEqual([]);
  await page.locator("#stampNow").click();
  await expect.poll(async () => (await marks(page)).map(({ site }) => site)).toEqual([luKey]);
  await expect(page.locator("#stampNow b")).toHaveText("已打卡 · " + luName);
});
