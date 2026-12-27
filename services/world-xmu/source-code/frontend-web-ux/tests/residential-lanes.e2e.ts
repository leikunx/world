import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game, type Point } from "../src/pages/home/game";
import {
  dananKindergartenKey,
  kindergartenForecourt,
  kindergartenSign,
  kindergartenStreet,
} from "../src/pages/home/kindergarten-approach";
import { laneFronts } from "../src/pages/home/lane-front";
import { seedSave } from "./local-progress";

const kindergarten = {
  key: dananKindergartenKey,
  name: "厦大幼儿园（大南）",
  walk: [kindergartenForecourt.x, kindergartenForecourt.z] as const,
  look: [kindergartenSign.x, kindergartenSign.z] as const,
};
const danan = [laneFronts.b391093!, laneFronts.b391091!, laneFronts.b391095!];
const duxing = [laneFronts.b391075!, laneFronts.b391077!, laneFronts.b391080!];
const lingfeng = { x: -583.21, z: -749.96, yaw: -2.44327 };

type Destination = {
  key: string;
  name: string;
  look: readonly [number, number];
  walk: readonly [number, number];
};

type Stop = Point & { yaw: number };

const stamps = (page: Page) =>
  page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return ((saved.marks ?? []) as { site: string }[]).map(({ site }) => site).sort();
  });

async function start(page: Page, player: Stop, touch = false) {
  await seedSave(page, { ...new Game().snapshot(), player, view: player.yaw, daylight: 0 });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0&quality=" + (touch ? "mobile" : "balanced"));
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#hud")).toBeVisible();
  const arrived = await page.evaluate(() => window.game.player);
  expect(Math.hypot(arrived.x - player.x, arrived.z - player.z)).toBeLessThan(1);
  expect(await stamps(page)).toEqual([]);
}

async function choose(page: Page, place: Destination, touch = false) {
  const activate = (locator: ReturnType<Page["locator"]>) =>
    touch ? locator.tap() : locator.click();
  await activate(page.locator("#pause"));
  await activate(page.locator("#birdOpen"));
  const search = page.getByRole("searchbox", { name: "搜索校园地点" });
  await search.fill(place === kindergarten ? "幼儿园" : place.name);
  if (place === kindergarten)
    await expect(page.locator("#birdList button").filter({ hasText: "白城" })).toHaveCount(1);
  const result = page.locator(`#birdList button[data-key="${place.key}"]`);
  await expect(result).toHaveCount(1);
  await activate(result);
  await expect(page.locator("#birdName")).toHaveText(place.name);
  const before = await page.evaluate(() => window.game.relocations);
  await activate(page.locator("#birdPoint"));
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30000 });
  await expect(target).toContainText(place.name);
  expect(await page.evaluate(() => window.game.relocations)).toBe(before);
  if (touch) await target.tap();
  else await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
}

async function move(page: Page, until: () => Promise<unknown>, touch = false) {
  if (!touch) {
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    try {
      await until();
    } finally {
      await page.keyboard.up("w");
      await page.keyboard.up("Shift");
    }
    return;
  }

  const stick = (await page.locator("#stick").boundingBox())!;
  const x = Math.ceil(stick.x + stick.width / 2) + 0.5;
  const y = Math.ceil(stick.y + stick.height / 2) + 0.5;
  const session = await page.context().newCDPSession(page);
  try {
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y, id: 1 }],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: y - stick.width * 0.38, id: 1 }],
    });
    await until();
  } finally {
    try {
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } finally {
      await session.detach();
    }
  }
}

async function streetExit(page: Page, info: TestInfo, touch = false) {
  await move(
    page,
    () =>
      page.waitForFunction(
        ({ court, street }) => {
          const { x, z } = window.game.player;
          const dx = street.x - court.x;
          const dz = street.z - court.z;
          const length = Math.hypot(dx, dz);
          const ahead = ((x - street.x) * dx + (z - street.z) * dz) / length;
          const across = ((x - street.x) * dz - (z - street.z) * dx) / length;
          return ahead > -1 && Math.abs(across) < 4;
        },
        { court: kindergartenForecourt, street: kindergartenStreet },
        { timeout: 30000 },
      ),
    touch,
  );
  await page.waitForFunction(() => window.game.speed === 0);
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
  expect(await stamps(page)).toEqual([]);
  await page.screenshot({ path: info.outputPath("kindergarten-street.png"), scale: "css" });
}

async function arrive(page: Page, place: Destination, info: TestInfo, touch = false) {
  const target = page.locator("#target");
  await move(
    page,
    // A route can be recalculated between ticks. Wait for the actual
    // destination before releasing W or the stick, including on a slow frame.
    () =>
      expect(page.locator("#notice")).toContainText("已抵达 · " + place.name, { timeout: 60000 }),
    touch,
  );
  await expect(target).not.toHaveAttribute("aria-pressed", "true");
  await page.waitForFunction(() => window.game.speed === 0);
  await expect(page.locator("#location")).toHaveText(place.name);
  await expect(page.locator("#destination")).toContainText(
    place === kindergarten ? "园门外" : "住宅 · 仅外观",
  );
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await expect
    .poll(
      () =>
        page.evaluate(([x, z]) => {
          const { player, view } = window.game;
          const yaw = Math.atan2(x - player.x, player.z - z);
          const camera = window.walkCamera;
          const direction = camera.matrixWorld.elements;
          const dx = x - camera.position.x;
          const dz = z - camera.position.z;
          const fx = -direction[8]!;
          const fz = -direction[10]!;
          const alignment = (fx * dx + fz * dz) / (Math.hypot(fx, fz) * Math.hypot(dx, dz));
          return Math.min(Math.cos(view - yaw), alignment);
        }, place.look),
      { timeout: 10000 },
    )
    .toBeGreaterThan(0.985);
  const pose = await page.evaluate(() => {
    const g = window.game;
    const { x, z } = g.player;
    return { x, z, solid: g.solid(x, z, 0.26), view: g.view, pitch: g.pitch };
  });
  expect(Math.hypot(pose.x - place.walk[0], pose.z - place.walk[1])).toBeLessThan(2);
  expect(pose.solid).toBe(false);
  await expect(page.locator("#stampSuccess")).toBeHidden();
  expect(await stamps(page)).toEqual([]);
  await page.screenshot({ path: info.outputPath(`${place.key}-arrival.png`), scale: "css" });
  await info.attach(`${place.key}-pose`, {
    body: JSON.stringify(pose),
    contentType: "application/json",
  });
  return pose;
}

test.describe("residential lanes by keyboard", () => {
  test.use({ viewport: { width: 1360, height: 800 }, reducedMotion: "no-preference" });

  test("walk from Lingfeng 01 to the kindergarten and exit towards Danan residences 15, 14 and 16", async ({
    page,
  }, info) => {
    test.setTimeout(170000);
    await start(page, lingfeng);
    await choose(page, kindergarten);
    await arrive(page, kindergarten, info);
    await choose(page, danan[0]!);
    await streetExit(page, info);
    const poses = [await arrive(page, danan[0]!, info)];
    for (const home of danan.slice(1)) {
      await choose(page, home);
      poses.push(await arrive(page, home, info));
    }
    expect(new Set(poses.map(({ x, z }) => `${x.toFixed(1)},${z.toFixed(1)}`)).size).toBe(3);
  });

  test("walk to each of Duxing 1, 2 and 3 from the lane", async ({ page }, info) => {
    test.setTimeout(120000);
    const { walk, look } = danan[2]!;
    await start(page, {
      x: walk[0],
      z: walk[1],
      yaw: Math.atan2(look[0] - walk[0], walk[1] - look[1]),
    });
    for (const home of duxing) {
      await choose(page, home);
      await arrive(page, home, info);
    }
  });
});

test.describe("residential lanes on a narrow touchscreen", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 375, height: 664 },
    reducedMotion: "no-preference",
  });

  test("select the Danan kindergarten by touch, then follow the forecourt exit to the street", async ({
    page,
  }, info) => {
    test.setTimeout(100000);
    const { x, z } = kindergartenStreet;
    await start(
      page,
      { x, z, yaw: Math.atan2(kindergarten.look[0] - x, z - kindergarten.look[1]) },
      true,
    );
    await choose(page, kindergarten, true);
    await arrive(page, kindergarten, info, true);
    await choose(page, danan[0]!, true);
    await streetExit(page, info, true);
    await expect(page.locator("#target")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#target")).toContainText(danan[0]!.name);
  });
});
