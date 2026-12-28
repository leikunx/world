import { readFile } from "node:fs/promises";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { distance, Game, type Point } from "../src/pages/home/game";
import { sportsPoint } from "../src/pages/home/haiyun-sports-grade";
import { seedSave } from "./local-progress";

// The settled foot positions in R20's 20-lap-stats.json.
const line = { x: 1307.47, z: -602.84 };
const course = [
  { x: 1346.38, z: -557.33 },
  { x: 1360.98, z: -547.64 },
  { x: 1376.32, z: -547.17 },
  { x: 1388.85, z: -554.16 },
  { x: 1397.08, z: -567.1 },
  { x: 1397.61, z: -582.44 },
  { x: 1390.26, z: -595.72 },
  { x: 1343.76, z: -644.56 },
  { x: 1330.07, z: -653.48 },
  { x: 1314.81, z: -654.29 },
  { x: 1302.21, z: -647.73 },
  { x: 1293.03, z: -634.18 },
  { x: 1292.75, z: -619.19 },
  { x: 1299.88, z: -606.36 },
  { x: 1307.89, z: -602.64 },
];
const aim = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.z - to.z);
const heading = aim(line, course[0]!);
const pastLine = (meters: number): Point => ({
  x: line.x + meters * Math.sin(heading),
  z: line.z - meters * Math.cos(heading),
});
const wrap = (radians: number) => Math.atan2(Math.sin(radians), Math.cos(radians));
const format = /^\d{2}:\d{2}\.\d{2}$/;

function observe(page: Page) {
  return page.evaluate(() => {
    const { game } = window;
    return {
      ...game.player,
      height: game.height,
      view: game.view,
      walking: game.walkingOnGround,
      falling: game.falling,
      relocations: game.relocations,
      visited: [...game.visited],
      passport: localStorage.getItem("siming.passport.v1"),
      phase: document.getElementById("haiyunLap")?.dataset.phase,
      progress: document.querySelector<HTMLProgressElement>("#haiyunLapProgress")?.value,
      elapsed: document.getElementById("haiyunLapElapsed")?.textContent ?? "",
      delta: document.getElementById("haiyunLapDelta")?.textContent ?? "",
    };
  });
}

type Pose = Awaited<ReturnType<typeof observe>>;

async function begin(page: Page) {
  await seedSave(page, {
    ...new Game().snapshot(),
    player: { ...line, yaw: heading },
    view: heading,
  });
  await page.addInitScript(() =>
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
  );
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 55000,
  });
  await expect(page.locator("#location")).toHaveText("海韵北区田径场");
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  const start = await observe(page);
  expect(distance(start, line)).toBeLessThan(0.3);
  return start;
}

async function startLap(page: Page) {
  await expect(page.locator("#haiyunLapStart")).toBeVisible();
  await page.keyboard.press("e");
  await expect(page.locator("#haiyunLap")).toHaveAttribute("data-phase", "running");
  await expect(page.locator("#haiyunLapStatus")).toContainText("回到起点");
  await expect(page.locator("#haiyunLapPhoto")).toBeHidden();
}

async function look(page: Page, yaw: number) {
  const { width, height } = page.viewportSize()!;
  const x = Math.round(width * 0.5);
  const y = Math.round(height * 0.42);
  for (let attempt = 0; attempt < 3; attempt++) {
    const pixels = Math.round(-wrap(yaw - (await observe(page)).view) / 0.0075);
    if (!pixels) return;
    const passes = Math.ceil(Math.abs(pixels) / 120);
    for (let i = 0; i < passes; i++) {
      const dx = Math.round((pixels * (i + 1)) / passes) - Math.round((pixels * i) / passes);
      await page.mouse.move(x, y);
      await page.mouse.down();
      try {
        // A stationary click requests pointer lock. Preserve small drags as drags.
        if (Math.abs(dx) < 4) await page.mouse.move(x + Math.sign(dx) * 5, y);
        await page.mouse.move(x + dx, y);
      } finally {
        await page.mouse.up();
      }
    }
  }
  expect(Math.abs(wrap((await observe(page)).view - yaw))).toBeLessThan(0.008);
}

async function moveTo(page: Page, target: Point, sprint: boolean) {
  const start = await observe(page);
  const length = distance(start, target);
  await look(page, aim(start, target));
  const dx = (target.x - start.x) / length;
  const dz = (target.z - start.z) / length;
  try {
    if (sprint) await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    await page.waitForFunction(
      ({ start, length, dx, dz }) => {
        const { player, speed } = window.game;
        const progress = (player.x - start.x) * dx + (player.z - start.z) * dz;
        return progress >= Math.max(0.03, length - speed ** 2 / 58 - 0.06);
      },
      { start, length, dx, dz },
      { timeout: 35000 },
    );
  } finally {
    await page.keyboard.up("w");
    if (sprint) await page.keyboard.up("Shift");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  const end = await observe(page);
  expect(distance(end, target)).toBeLessThan(sprint ? 0.85 : 0.38);
  return end;
}

function elapsedSeconds(text: string) {
  expect(text).toMatch(format);
  const [minutes, seconds] = text.split(":").map(Number);
  return minutes! * 60 + seconds!;
}

async function capturePhoto(page: Page, info: TestInfo) {
  const button = page.locator("#haiyunLapPhoto");
  await expect(button).toHaveText("保存纪念照");
  const [download] = await Promise.all([page.waitForEvent("download"), button.click()]);
  expect(download.suggestedFilename()).toBe("海韵北区田径场-单圈纪念.png");
  expect(await download.failure()).toBeNull();
  const path = info.outputPath("haiyun-lap-photo.png");
  await download.saveAs(path);
  const data = await readFile(path);
  expect(data.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  expect(data.toString("ascii", 12, 16)).toBe("IHDR");
  expect([data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual([1280, 832]);
  const colors = await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 18;
    const ctx = canvas.getContext("2d")!;
    // Sample the rendered frame above the separate caption band.
    ctx.drawImage(image, 0, 0, image.width, 720, 0, 0, 32, 18);
    const pixels = ctx.getImageData(0, 0, 32, 18).data;
    const opaque = new Set<number>();
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] === 255)
        opaque.add((pixels[i]! << 16) | (pixels[i + 1]! << 8) | pixels[i + 2]!);
    }
    image.close();
    return opaque.size;
  }, data.toString("base64"));
  expect(colors).toBeGreaterThan(24);
  await info.attach("海韵田径场纪念照", { path, contentType: "image/png" });
}

test.use({ viewport: { width: 1280, height: 760 }, acceptDownloads: true });

test("20 · 沿实跑轨迹完成两圈，比较用时并保存游戏纪念照", async ({ page }, info) => {
  test.setTimeout(240000);
  const start = await begin(page);
  const laps: Pose[][] = [];
  try {
    await page.screenshot({ path: info.outputPath("01-lap-start.jpg"), quality: 90 });
    for (const lapIndex of [0, 1]) {
      await startLap(page);
      const poses = [await observe(page)];
      laps.push(poses);
      for (const [index, point] of course.entries()) {
        const final = index === course.length - 1;
        const target = final ? pastLine(lapIndex === 0 ? 1.65 : 3.25) : point;
        // Walk the long first straight once to produce a measurable pace difference.
        const sprint = lapIndex === 0 || index > 0;
        const sample = await test.step(`第 ${laps.length} 圈 · 第 ${index + 1} 段`, () =>
          moveTo(page, target, sprint));
        poses.push(sample);
        expect(sample).toMatchObject({
          walking: true,
          falling: false,
          relocations: start.relocations,
          visited: start.visited,
          passport: start.passport,
        });
        if (!final) {
          expect(sample.phase).toBe("running");
          expect(sample.progress).toBeGreaterThan(poses.at(-2)?.progress ?? 0);
        }
      }
      await expect(page.locator("#haiyunLap")).toHaveAttribute("data-phase", "complete");
      await expect(page.locator("#haiyunLapStatus")).toHaveText("一圈完成");
      await expect(page.locator("#haiyunLapElapsed")).toHaveText(format);
      poses.push(await observe(page));
      await page.screenshot({
        path: info.outputPath(`0${laps.length + 1}-lap-result.jpg`),
        quality: 90,
      });
      await expect(page.locator("#haiyunLapPhoto")).toBeVisible();
      if (lapIndex === 0) await expect(page.locator("#haiyunLapDelta")).toHaveText("首圈已记录");
    }
    const first = elapsedSeconds(laps[0]!.at(-1)!.elapsed);
    const second = elapsedSeconds(laps[1]!.at(-1)!.elapsed);
    expect(first).toBeGreaterThan(25);
    expect(second).toBeGreaterThan(first);
    const delta = /比上圈慢 ([\d.]+) 秒/.exec(laps[1]!.at(-1)!.delta);
    expect(delta).not.toBeNull();
    expect(Math.abs(Number(delta![1]) - (second - first))).toBeLessThan(0.02);
    await capturePhoto(page, info);
  } finally {
    await info.attach("haiyun-lap-observations", {
      body: JSON.stringify({ start, laps }, null, 2),
      contentType: "application/json",
    });
  }
});

test("20 · 从跑道进草地的捷径不计圈", async ({ page }, info) => {
  test.setTimeout(95000);
  const start = await begin(page);
  await startLap(page);
  const track = await moveTo(page, pastLine(7), false);
  expect(track.phase).toBe("running");
  expect(track.progress).toBeGreaterThan(0);
  const [x, z] = sportsPoint(32, 229);
  const [grass] = await Promise.all([
    moveTo(page, { x, z }, false),
    expect(page.locator("#notice")).toContainText("跑出了跑道，本圈未计入"),
  ]);
  await expect(page.locator("#haiyunLapPhoto")).toBeHidden();
  await expect(page.locator("#haiyunLapElapsed")).toBeHidden();
  expect(grass).toMatchObject({ walking: true, relocations: start.relocations });
  await info.attach("haiyun-grass-shortcut", {
    body: JSON.stringify({ start, track, grass }, null, 2),
    contentType: "application/json",
  });
});
