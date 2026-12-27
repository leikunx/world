import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game, distance } from "../src/pages/home/game";
import { oldHallVisit } from "../src/pages/home/old-halls-front";
import { taiwanKey, taiwanVisit } from "../src/pages/home/taiwan-front";
import { seedSave } from "./local-progress";

// Street-side start of the recorded walk to 同安二.
const start = { x: -1092.27, z: -351.51, yaw: -11.4856074 };
const stops = [
  { key: "b382380", name: "同安二", label: "雨棚外 · 仅外观" },
  { key: taiwanKey, name: "台湾研究院", label: "红门外" },
  { key: "b382371", name: "同安一", label: "拱廊外 · 仅外观" },
  { key: "b380569", name: "囊萤楼", label: "雨棚外 · 仅外观" },
];

type Stop = (typeof stops)[number];
type Front = NonNullable<ReturnType<typeof oldHallVisit>>;
const angleGap = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

function pose(page: Page) {
  return page.evaluate(() => {
    const { game, walkCamera } = window;
    const camera = walkCamera.matrixWorld.elements;
    return {
      ...game.player,
      view: game.view,
      pitch: game.pitch,
      ground: game.walkingOnGround,
      floor: game.footSupport?.floor ?? 0,
      relocations: game.relocations,
      eye: { x: walkCamera.position.x, z: walkCamera.position.z },
      cameraYaw: Math.atan2(-camera[8]!, camera[10]!),
    };
  });
}

async function faceDoor(page: Page, front: Front) {
  await page.waitForFunction(
    ({ look: [x, z], pitch }) => {
      const { game, walkCamera } = window;
      const { player } = game;
      const { position, matrixWorld } = walkCamera;
      const bearing = Math.atan2(x - player.x, player.z - z);
      const eyeBearing = Math.atan2(x - position.x, position.z - z);
      const cameraYaw = Math.atan2(-matrixWorld.elements[8]!, matrixWorld.elements[10]!);
      return (
        Math.cos(game.view - bearing) > 0.993 &&
        Math.cos(player.yaw - bearing) > 0.993 &&
        Math.cos(cameraYaw - eyeBearing) > 0.96 &&
        Math.abs(game.pitch - pitch) < 0.04
      );
    },
    front,
    { timeout: 7000 },
  );
}

async function walkTo(page: Page, stop: Stop, front: Front, info: TestInfo) {
  const before = await pose(page);
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(stop.name);
  await page.locator(`#birdList button[data-key="${stop.key}"]`).click();
  await expect(page.locator("#birdName")).toHaveText(stop.name);
  await expect(page.locator("#birdKind")).toContainText(stop.label);
  await page.locator("#birdPoint").click();

  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30000 });
  await expect(target).toContainText(stop.name);
  await expect(target).toHaveAttribute("aria-pressed", "false");
  expect(distance(await pose(page), before)).toBeLessThan(0.03);

  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#notice")).toHaveText("已抵达 · " + stop.name, {
      timeout: 45000,
    });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  await page.waitForFunction(() => Math.abs(window.game.speed) < 0.05);
  await faceDoor(page, front);

  await expect(page.locator("#location")).toHaveText(stop.name);
  await expect(page.locator("#destination")).toContainText(stop.name);
  await expect(page.locator("#destination")).toContainText("仅外观");
  await expect(page.locator("#center")).toHaveAccessibleName("面向" + stop.name);
  await expect(page.locator("#stampNow")).toHaveAccessibleName("打卡 · " + stop.name);
  await expect(page.locator("#stampSuccess")).toBeHidden();

  const at = await pose(page);
  expect(distance(at, before)).toBeGreaterThan(15);
  expect(distance(at, { x: front.walk[0], z: front.walk[1] })).toBeLessThan(0.65);
  expect(at).toMatchObject({ ground: true, floor: 0, relocations: before.relocations });
  await page.screenshot({ path: info.outputPath(stop.key + "-arrival.jpg"), quality: 90 });
  return at;
}

async function inspectTaiwan(page: Page, front: Front) {
  const arrived = await pose(page);
  await page.mouse.move(640, 410);
  await page.mouse.down();
  try {
    await page.mouse.move(772, 410, { steps: 8 });
  } finally {
    await page.mouse.up();
  }
  const turned = await pose(page);
  expect(angleGap(turned.view, arrived.view)).toBeGreaterThan(0.15);
  await expect(page.locator("#notice")).toBeHidden({ timeout: 7000 });
  expect(angleGap((await pose(page)).view, turned.view)).toBeLessThan(0.04);
  await page.getByRole("button", { name: "面向台湾研究院" }).click();
  await faceDoor(page, front);
  expect(distance(await pose(page), arrived)).toBeLessThan(0.03);
}

test.use({ viewport: { width: 1360, height: 800 }, reducedMotion: "no-preference" });

test("09-B 步行到同安二、台湾研究院、同安一和囊萤楼的独立外门", async ({ page }, info) => {
  test.setTimeout(180000);
  const game = new Game();
  game.character = "qingxian";
  await seedSave(page, { ...game.snapshot(), player: start, view: start.yaw, daylight: 0 });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0&quality=high");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#world")).toHaveAttribute("data-quality", "high");
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  expect(distance(await pose(page), start)).toBeLessThan(0.35);

  await page.locator("#pause").click();
  const follow = page.locator("#followView");
  if ((await follow.getAttribute("aria-pressed")) !== "true") await follow.click();
  await expect(follow).toHaveAttribute("aria-pressed", "true");
  await page.locator("#resume").click();

  const arrivals: Record<string, Awaited<ReturnType<typeof pose>>> = {};
  for (const stop of stops) {
    const front = taiwanVisit(stop.key) ?? oldHallVisit(stop.key);
    if (!front) throw new Error("Missing outdoor entrance for " + stop.name);
    await test.step(stop.name, async () => {
      arrivals[stop.key] = await walkTo(page, stop, front, info);
      if (stop.key === taiwanKey) await inspectTaiwan(page, front);
    });
  }
  expect(
    await page.evaluate(() => {
      const passport = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
      return passport.marks ?? [];
    }),
  ).toEqual([]);
  await info.attach("western-doors-poses", {
    contentType: "application/json",
    body: JSON.stringify(arrivals),
  });
});
