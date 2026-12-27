import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game, type Point } from "../src/pages/home/game";
import { saveKey } from "../src/pages/home/persistence";
import { qualityKey } from "../src/shared/game-quality";
import { seedSave } from "./local-progress";

// Measure against the visible model's stone, independently of its colliders.
const east = { x: -1061.67505, z: -356.54999, yaw: 1.14673, w: 22.602, d: 1.68, top: 8.1435 };
const planter = { x: -1084.81799, z: -354.39899, yaw: -0.45184, w: 3.44, d: 0.954, top: 8.423 };
const eastRoad = { x: -1051.53, z: -353.4, yaw: -7.8781074, pitch: 0.06 };
const rearApproach = { x: -1093.02, z: -351.41, yaw: -11.7631074, pitch: -0.11 };
const doorStep = { x: -1087.47, z: -355.31 };
const eastOld = { x: -1063.83, z: -353.02, yaw: -7.8931074, pitch: 0.0633 };
const rearOld = { x: -1086.22, z: -354.73, yaw: -11.7631074, pitch: -0.11 };
const savedVisits = [0, 2, 4];

type Stone = typeof east;
type Start = typeof eastRoad;
type Quality = "high" | "low";

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function local(p: Point, stone: Stone) {
  const dx = p.x - stone.x;
  const dz = p.z - stone.z;
  const c = Math.cos(stone.yaw);
  const s = Math.sin(stone.yaw);
  return { u: dx * c - dz * s, v: dx * s + dz * c };
}

function gap(p: Point, stone: Stone) {
  const { u, v } = local(p, stone);
  return Math.hypot(Math.max(0, Math.abs(u) - stone.w / 2), Math.max(0, Math.abs(v) - stone.d / 2));
}

function frames(page: Page, duration = 0) {
  return page.evaluate(async (duration) => {
    const read = () => {
      const game = window.game;
      const camera = window.walkCamera;
      const m = camera.matrixWorld.elements;
      return {
        ...game.player,
        foot: game.height,
        support: !!game.footSupport,
        ground: game.walkingOnGround,
        hidden: game.closeCamera,
        view: game.view,
        relocations: game.relocations,
        visits: [...game.visited].sort((a, b) => a - b),
        eye: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
        cameraYaw: Math.atan2(-m[8]!, m[10]!),
      };
    };
    const readings = [read()];
    const end = performance.now() + duration;
    while (performance.now() < end) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      readings.push(read());
    }
    return readings;
  }, duration);
}

type Pose = Awaited<ReturnType<typeof frames>>[number];

async function pose(page: Page) {
  return (await frames(page))[0]!;
}

async function ready(page: Page, quality: Quality) {
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 45000 });
  await expect(world).toHaveAttribute("data-quality", quality === "high" ? "high" : "mobile");
  await expect(page.locator("#hud")).toBeVisible();
  await page.waitForFunction(() => window.game?.walks && window.walkCamera && !document.hidden);
}

function save(start: Start) {
  const { x, z, yaw, pitch } = start;
  const game = new Game();
  game.character = "qingxian";
  return { ...game.snapshot(), player: { x, z, yaw }, view: yaw, pitch, visited: savedVisits };
}

async function open(page: Page, start: Start, quality: Quality) {
  await seedSave(page, save(start));
  await page.addInitScript(
    ({ qualityKey, quality }) => {
      localStorage.setItem(qualityKey, quality);
      localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    },
    { qualityKey, quality },
  );
  await page.goto("/?prefetch=0");
  await ready(page, quality);
}

async function whilePressed<T>(page: Page, keys: string[], run: () => Promise<T>) {
  for (const key of keys) await page.keyboard.down(key);
  try {
    return await run();
  } finally {
    for (const key of [...keys].reverse()) await page.keyboard.up(key);
    await page.waitForFunction(() => Math.abs(window.game.speed) < 0.05);
  }
}

function expectClear(samples: Pose[], stone: Stone, relocations: number) {
  // The player radius is 0.34 m. Allow 4 cm for movement resolution and mesh rounding.
  expect(Math.min(...samples.map((p) => gap(p, stone)))).toBeGreaterThanOrEqual(0.3);
  expect(samples.every((p) => p.ground && p.relocations === relocations)).toBe(true);
}

async function pressStone(page: Page, stone: Stone, keys: string[], relocations: number) {
  const contact = await whilePressed(page, keys, async () => {
    await expect
      .poll(async () => gap(await pose(page), stone), { timeout: 12000, intervals: [50] })
      .toBeLessThan(0.55);
    return frames(page, 650);
  });
  const stopped = await pose(page);
  expectClear([...contact, stopped], stone, relocations);
  expect(Math.min(...contact.map((p) => gap(p, stone)))).toBeLessThan(0.43);
  return { contact, stopped };
}

async function retreat(page: Page, stone: Stone, from: Pose) {
  await whilePressed(page, ["s"], () =>
    expect.poll(async () => distance(from, await pose(page)), { timeout: 8000 }).toBeGreaterThan(4),
  );
  const out = await pose(page);
  expectClear([out], stone, from.relocations);
  expect(gap(out, stone)).toBeGreaterThan(2.75);
  return out;
}

async function photo(page: Page, info: TestInfo, name: string) {
  await page.screenshot({
    path: info.outputPath(name + ".jpg"),
    scale: "css",
    quality: 93,
    style: "#hud { visibility: hidden !important; }",
  });
}

async function drag(page: Page, dx: number) {
  const before = await pose(page);
  await page.mouse.move(650, 390);
  await page.mouse.down();
  try {
    await page.mouse.move(650 + dx, 390, { steps: 6 });
  } finally {
    await page.mouse.up();
  }
  const expected = before.view - dx * 0.0075;
  await expect
    .poll(async () => Math.abs(angle((await pose(page)).view, expected)))
    .toBeLessThan(0.02);
}

async function turn(page: Page, dx: number, origin: Pose, stone: Stone) {
  const before = await pose(page);
  await drag(page, dx);
  await expect
    .poll(async () => Math.abs(angle((await pose(page)).cameraYaw, before.cameraYaw)))
    .toBeGreaterThan(0.4);
  const after = await pose(page);
  expectStationary(after, origin, stone);
  return after;
}

function expectStationary(after: Pose, origin: Pose, stone: Stone) {
  expect(distance(after, origin)).toBeLessThan(0.02);
  expect(Math.abs(after.foot - origin.foot)).toBeLessThan(0.02);
  expectClear([after], stone, origin.relocations);
  expect(after.eye.y >= stone.top + 0.05 || gap(after.eye, stone) >= 0.12).toBe(true);
}

async function attach(info: TestInfo, data: unknown) {
  await info.attach("chemistry-plinth-poses", {
    body: JSON.stringify(data),
    contentType: "application/json",
  });
}

test.use({ viewport: { width: 1360, height: 800 } });

for (const quality of ["high", "low"] as const) {
  test.describe(`08-C ${quality}`, () => {
    test("东侧石台止步、静止转镜、后退和双向擦过", async ({ page }, info) => {
      test.setTimeout(105000);
      await open(page, eastRoad, quality);
      const start = await pose(page);
      expect(distance(start, eastRoad)).toBeLessThan(0.04);
      const walked = await pressStone(page, east, ["w"], start.relocations);
      expect(walked.stopped.x).toBeLessThan(start.x - 9);
      await photo(page, info, "east-stone");
      const center = await pose(page);
      const left = await turn(page, -84, walked.stopped, east);
      await photo(page, info, "east-left");
      const right = await turn(page, 168, walked.stopped, east);
      await photo(page, info, "east-right");
      const beforeCenter = await pose(page);
      await drag(page, -84);
      // The camera can orbit and keep looking along nearly the same line to
      // frame the avatar. Verify it returns to the original eye and heading.
      await expect
        .poll(async () => distance((await pose(page)).eye, center.eye))
        .toBeLessThan(0.18);
      const centered = await pose(page);
      expect(distance(centered.eye, beforeCenter.eye)).toBeGreaterThan(0.28);
      expect(Math.abs(angle(centered.cameraYaw, center.cameraYaw))).toBeLessThan(0.1);
      expectStationary(centered, walked.stopped, east);
      await photo(page, info, "east-centered");
      const out = await retreat(page, east, walked.stopped);
      await photo(page, info, "east-retreat");

      const sprinted = await pressStone(page, east, ["Shift", "w"], start.relocations);
      const grazes = [];
      let previous = sprinted.stopped;
      for (const direction of [1, -1]) {
        const c = Math.cos(east.yaw);
        const s = Math.sin(east.yaw);
        // Move along the edge with a small inward component on both passes.
        const heading = Math.atan2(c * direction - s * 0.19, s * direction + c * 0.19);
        await drag(page, Math.round(-angle(heading, previous.view) / 0.0075));
        const moving = await whilePressed(page, ["w"], () => frames(page, 650));
        const stopped = await pose(page);
        expectClear([...moving, stopped], east, start.relocations);
        expect((local(stopped, east).u - local(previous, east).u) * direction).toBeGreaterThan(0.5);
        expect(gap(stopped, east)).toBeLessThan(0.65);
        grazes.push({ direction, moving, stopped });
        previous = stopped;
      }
      await photo(page, info, "east-graze");
      await attach(info, {
        start,
        walked,
        center,
        left,
        right,
        beforeCenter,
        centered,
        out,
        sprinted,
        grazes,
      });
    });

    test("反面短阶可走，门前右侧花池止步后可退回", async ({ page }, info) => {
      test.setTimeout(85000);
      await open(page, rearApproach, quality);
      const start = await pose(page);
      expect(distance(start, rearApproach)).toBeLessThan(0.04);
      await whilePressed(page, ["w"], () =>
        page.waitForFunction(
          ({ x, z, foot }) => {
            const g = window.game;
            return (
              !!g.footSupport && g.height >= foot && Math.hypot(g.player.x - x, g.player.z - z) < 1
            );
          },
          { ...doorStep, foot: start.foot + 0.45 },
          { timeout: 12000 },
        ),
      );
      const stair = await pose(page);
      expect(stair.support).toBe(true);
      expect(stair.foot - start.foot).toBeGreaterThan(0.45);
      expectClear([stair], planter, start.relocations);
      await photo(page, info, "rear-short-stair");
      const blocked = await pressStone(page, planter, ["Shift", "w"], start.relocations);
      // The pilot must stay in third person at the pier, including the
      // frames while still pressing against the edge. Checking feet alone
      // would miss an eye placed inside the column.
      for (const frame of [...blocked.contact, blocked.stopped]) {
        expect(frame.hidden).toBe(false);
        expect(distance(frame, frame.eye)).toBeGreaterThan(0.2);
      }
      await photo(page, info, "rear-planter");
      const out = await retreat(page, planter, blocked.stopped);
      await photo(page, info, "rear-retreat");
      await attach(info, { start, stair, blocked, out });
    });

    test("旧穿模存档在附近复原并保留探索记录", async ({ page }, info) => {
      test.setTimeout(105000);
      await open(page, eastOld, quality);
      const eastStart = await pose(page);
      expectClear([eastStart], east, eastStart.relocations);
      expect(distance(eastStart, eastOld)).toBeLessThan(3);
      expect(eastStart.visits).toEqual(savedVisits);
      await photo(page, info, "east-old-save");
      await page.evaluate(
        ({ key, state }) => {
          localStorage.setItem(key, JSON.stringify({ revision: 99, state }));
        },
        { key: saveKey, state: save(rearOld) },
      );
      await page.reload();
      await ready(page, quality);
      const rearStart = await pose(page);
      expectClear([rearStart], planter, rearStart.relocations);
      expect(distance(rearStart, rearOld)).toBeLessThan(3);
      expect(rearStart.visits).toEqual(savedVisits);
      await photo(page, info, "rear-old-save");
      await attach(info, { eastStart, rearStart });
    });
  });
}
