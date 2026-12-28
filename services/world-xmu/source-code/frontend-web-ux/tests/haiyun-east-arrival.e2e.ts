import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

const key = "seaside-E07";
const name = "窄巷南口 · 西侧长楼外";
const otherOffer = /E06|窄巷北口 · 横楼外/;
const southRow = { x: 1154.4, z: 513.79, yaw: 1.32 };
// R22's on-foot screenshot validates the south facade independently of the
// old Passport landing in the gap north of its building.
const door = { x: 1153.2005, z: 450.2386, y: 8.543, yaw: 0.08 };
const forecourt = { x: 1153.5154, z: 454.166 };
const oldGap = { x: 1147.77, z: 401.4 };

const activate = (locator: Locator, touch: boolean) => (touch ? locator.tap() : locator.click());
const distance = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);
const offer = (page: Page) => page.locator("#stampNow");

function observe(page: Page) {
  return page.evaluate(({ x: doorX, y, z: doorZ }) => {
    const { game, walkCamera: camera } = window;
    const { x, z } = game.player;
    const project = (height: number) => {
      const { x, y, z } = camera.position.clone().set(doorX, height, doorZ).project(camera);
      return [x, y, z] as const;
    };
    return {
      ...game.player,
      view: game.view,
      pitch: game.pitch,
      speed: game.speed,
      walking: game.walkingOnGround && !game.falling,
      clear: game.clearFootstep(x, z),
      relocations: game.relocations,
      camera: camera.position.toArray(),
      cameraDrop: camera.getWorldDirection(camera.position.clone()).y,
      boom: Math.hypot(camera.position.x - x, camera.position.z - z),
      door: project(y + 1.15),
      sill: project(y - 0.06),
    };
  }, door);
}

type Pose = Awaited<ReturnType<typeof observe>>;

function passportSites(page: Page) {
  return page.evaluate(() => {
    const { marks = [] } = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return (marks as { site: string }[]).map(({ site }) => site);
  });
}

function framing(pose: Pose) {
  const [doorX, doorY, doorZ] = pose.door;
  const [sillX, sillY, sillZ] = pose.sill;
  return (
    pose.boom > 1.5 &&
    Math.abs(pose.cameraDrop) < 0.35 &&
    Math.abs(doorX) < 0.35 &&
    Math.abs(doorY) < 0.48 &&
    Math.abs(sillX) < 0.45 &&
    Math.abs(sillY) < 0.68 &&
    doorZ > -1 &&
    doorZ < 1 &&
    sillZ > -1 &&
    sillZ < 1
  );
}

function capture(page: Page, info: TestInfo, phase: string) {
  return page.screenshot({ path: info.outputPath(phase + ".jpg"), scale: "css", quality: 90 });
}

async function touchDrag(
  page: Page,
  at: { x: number; y: number },
  dy: number,
  hold?: () => Promise<void>,
) {
  const session = await page.context().newCDPSession(page);
  const finger = { ...at, id: 1 };
  try {
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [finger] });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ ...finger, y: finger.y + dy }],
    });
    await hold?.();
  } finally {
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await session.detach();
  }
}

async function lookDown(page: Page, touch: boolean) {
  const box = (await page.locator("#world").boundingBox())!;
  const point = { x: box.x + box.width / 2, y: box.y + box.height * 0.42 };
  if (touch) return touchDrag(page, point, 100);
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  try {
    await page.mouse.move(point.x, point.y + 100);
  } finally {
    await page.mouse.up();
  }
}

async function move(page: Page, touch: boolean, forward: boolean, stopAt: number) {
  const hold = async () => {
    const check = await page.waitForFunction(
      ({ door, forward, stopAt, wrong }) => {
        const { x, z } = window.game.player;
        const depth = (x - door.x) * Math.sin(door.yaw) + (z - door.z) * Math.cos(door.yaw);
        const button = document.querySelector<HTMLButtonElement>("#stampNow")!;
        const prompt = button.hidden ? "" : (button.textContent ?? "");
        if (new RegExp(wrong).test(prompt) || (forward ? depth <= stopAt : depth >= stopAt))
          return { depth, prompt };
      },
      { door, forward, stopAt, wrong: otherOffer.source },
      { timeout: 12_000 },
    );
    const seen = await check.jsonValue();
    await check.dispose();
    expect(seen?.prompt ?? "").not.toMatch(otherOffer);
  };
  if (touch) {
    const stick = page.locator("#stick");
    await expect(stick).toBeVisible();
    const box = (await stick.boundingBox())!;
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await touchDrag(page, center, box.width * (forward ? -0.42 : 0.42), hold);
  } else {
    const control = forward ? "w" : "s";
    await page.keyboard.down(control);
    try {
      await hold();
    } finally {
      await page.keyboard.up(control);
    }
  }
  await page.waitForFunction(() => window.game.speed === 0);
}

for (const touch of [false, true]) {
  test.describe(touch ? "竖屏触控" : "桌面键盘", () => {
    test.use({
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1124, height: 662 },
      reducedMotion: "no-preference",
    });

    test("23 · 护照传送到 E07 南门外，回正后步行离开", async ({ page }, info) => {
      test.setTimeout(105_000);
      const poses: Record<string, Pose> = {};
      try {
        await seedSave(page, {
          ...new Game().snapshot(),
          player: southRow,
          view: southRow.yaw,
          pitch: 0.42,
        });
        await page.addInitScript(() => {
          localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
        });
        await page.goto("/?prefetch=0&quality=" + (touch ? "mobile" : "balanced"));
        const world = page.locator("#world");
        await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 55_000 });
        await expect(page.locator("#onlineOpen")).toHaveText("单人");
        const start = (poses.start = await observe(page));
        expect(distance(start, southRow)).toBeLessThan(0.3);
        expect(await passportSites(page)).toEqual([]);

        await activate(page.locator("#passportOpen"), touch);
        const panel = page.locator("#campusPanel");
        await panel.getByRole("searchbox", { name: "搜索打卡点" }).fill("E07");
        const card = panel.locator(".cp-ticket").filter({ hasText: name });
        await expect(card).toHaveCount(1);
        await activate(card, touch);
        await expect(panel.getByText(name, { exact: true })).toBeVisible();
        await expect(panel.getByRole("button", { name: "步行导航", exact: true })).toBeVisible();
        await expect(panel.getByRole("button", { name: "传送并打卡", exact: true })).toHaveCount(0);
        await activate(panel.getByRole("button", { name: "传送到楼外", exact: true }), touch);

        await expect(panel).toBeHidden({ timeout: 25_000 });
        const notice = page.locator("#notice");
        await expect(notice).toBeVisible();
        await expect(notice).toContainText(/已(?:抵达|到).*西侧长楼外/);
        await expect(page.locator("#location")).toHaveText(name);
        await expect(world).toHaveAttribute("data-travel", "walk");
        await expect.poll(async () => framing(await observe(page))).toBe(true);
        const arrived = (poses.arrived = await observe(page));
        expect(distance(arrived, forecourt)).toBeLessThan(0.55);
        expect(distance(arrived, oldGap)).toBeGreaterThan(45);
        expect(arrived).toMatchObject({
          walking: true,
          clear: true,
          relocations: start.relocations + 1,
        });
        await expect(offer(page)).toHaveAccessibleName("打卡 · " + name);
        await expect(page.locator("#stampSuccess")).toBeHidden();
        expect(await passportSites(page)).toEqual([]);
        await capture(page, info, "E07-arrival");

        await expect(notice).toBeHidden({ timeout: 10_000 });
        const steady = (poses.steady = await observe(page));
        expect(distance(steady, arrived)).toBeLessThan(0.1);
        expect(framing(steady)).toBe(true);
        await expect(offer(page)).toHaveAccessibleName("打卡 · " + name);
        expect(await passportSites(page)).toEqual([]);
        await capture(page, info, "E07-after-banner");

        await lookDown(page, touch);
        await expect
          .poll(async () => (await observe(page)).pitch - steady.pitch)
          .toBeGreaterThan(0.3);
        await activate(page.locator("#center"), touch);
        await expect.poll(async () => framing(await observe(page))).toBe(true);
        const reset = (poses.reset = await observe(page));
        expect(distance(reset, arrived)).toBeLessThan(0.1);
        expect(reset.relocations).toBe(arrived.relocations);
        await expect(offer(page)).toHaveAccessibleName("打卡 · " + name);
        await capture(page, info, "E07-reset");

        await move(page, touch, true, 2.9);
        const first = (poses.first = await observe(page));
        expect(distance(first, arrived)).toBeGreaterThan(0.8);
        expect(distance(first, door)).toBeLessThan(distance(arrived, door));
        expect(first).toMatchObject({
          walking: true,
          clear: true,
          relocations: arrived.relocations,
        });
        await expect(offer(page)).toHaveAccessibleName("打卡 · " + name);
        expect(await passportSites(page)).toEqual([]);
        await activate(offer(page), touch);
        await expect(page.locator("#stampSuccess")).toContainText(name + " · 仅本机");
        await expect.poll(() => passportSites(page)).toEqual([key]);
        await expect(offer(page)).toHaveAccessibleName("已打卡 · " + name);
        await capture(page, info, "E07-first-step");

        await move(page, touch, false, 10);
        const out = (poses.out = await observe(page));
        expect(distance(out, arrived)).toBeGreaterThan(5);
        expect(out).toMatchObject({ walking: true, clear: true, relocations: arrived.relocations });
        await expect(offer(page)).not.toContainText(otherOffer);
        await expect(offer(page)).not.toContainText(name);
        expect(await passportSites(page)).toEqual([key]);
        await capture(page, info, "E07-egress");
      } finally {
        await info.attach("E07-poses", {
          body: JSON.stringify(poses, null, 2),
          contentType: "application/json",
        });
      }
    });
  });
}
