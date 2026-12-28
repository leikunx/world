import { writeFile } from "node:fs/promises";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { lakeFlight } from "../src/pages/home/lake-flight";
import { seedSave, stored } from "./local-progress";

function start() {
  const game = new Game();
  game.walkTo({ x: -744.4, z: 84.8 }, -2.87, 0.08);
  game.view = 0.24;
  game.character = "ironman";
  game.experiences = ["lake", "field"];
  game.styles = { ironman: 0 };
  return game.snapshot();
}

function observe(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (
      /Shader Error|INVALID_OPERATION|context lost|program not valid|VALIDATE_STATUS|GL_INVALID|THREE.WebGLProgram/i.test(
        m.text(),
      )
    )
      errors.push(m.text());
  });
  return errors;
}
async function capture(page: Page, info: TestInfo, name: string) {
  await page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 93 });
  await writeFile(
    info.outputPath(name + ".json"),
    JSON.stringify(
      await page.evaluate(() => {
        const game = window.game;
        const camera = Reflect.get(window, "walkCamera");
        return {
          viewport: [innerWidth, innerHeight, devicePixelRatio],
          mode: document.querySelector<HTMLCanvasElement>("#world")?.dataset,
          frame: game.armor.frame,
          pose: game.snapshot(),
          projection: camera?.projectionMatrix?.elements,
          transform: camera?.matrixWorld?.elements,
        };
      }),
    ),
  );
}
async function ready(page: Page) {
  await expect(page.locator("#hud")).toBeVisible({ timeout: 25000 });
  await expect(page.locator("#world")).toHaveAttribute("data-hero", "Ironman", { timeout: 15000 });
  await expect(page.locator("#world")).not.toHaveAttribute("data-gate", "loading", {
    timeout: 20000,
  });
}
async function usable(page: Page) {
  const missing = await page.locator("#actions button:visible").evaluateAll((buttons) =>
    buttons.flatMap((b) => {
      const { x, y, width, height, right, bottom } = b.getBoundingClientRect();
      const topmost = document.elementFromPoint(x + width / 2, y + height / 2);
      return x < 0 || y < 0 || right > innerWidth || bottom > innerHeight || !b.contains(topmost)
        ? [b.id]
        : [];
    }),
  );
  expect(missing).toEqual([]);
}

for (const mobile of [false, true]) {
  test.describe(mobile ? "触屏" : "键鼠", () => {
    test.use({
      isMobile: mobile,
      hasTouch: mobile,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    });
    test("角色装扮把未解锁的钢铁侠排在蓝羽之后，晴弦头像仍用原图", async ({ page }) => {
      await page.goto("/?prefetch=0");
      await expect(page.locator("#hud")).toBeVisible({ timeout: 25000 });
      await page.locator("#pause").click();
      await page.locator("#wardrobeOpen").click();
      const cast = page.locator(".lookCast button");
      await expect(cast).toHaveCount(13);
      await expect(cast.nth(0)).toHaveAttribute("data-character", "lanyu");
      await expect(cast.nth(1)).toHaveAttribute("data-character", "ironman");
      await expect(cast.nth(1)).toBeInViewport();
      await expect(cast.nth(1).locator(".lookLock")).toBeVisible();
      await expect(cast.nth(1).locator("i")).toHaveCSS("background-size", "cover");
      await expect(cast.nth(2)).toHaveAttribute("data-character", "qingxian");
      await expect(cast.nth(2).locator("i")).toHaveCSS("background-position", /^33\.33\d*% 0%$/);
    });
    test("064 • 触胸、取消、骑乘、变身、复飞、卸甲和切人", async ({ page }, info) => {
      test.setTimeout(120000);
      const errors = observe(page);
      const world = page.locator("#world");
      const armor = page.locator("#armor");
      const use = (key: string, button: string) =>
        mobile ? page.locator(button).tap() : page.keyboard.press(key);
      const change = () => use("t", "#armor");
      const fly = () => use("f", "#flight");
      await seedSave(page, start());
      await page.goto("/?prefetch=0");
      await ready(page);
      await expect(world).toHaveAttribute("data-outfit", "黑衫");
      await expect(armor).toHaveAccessibleName("着甲");
      await usable(page);
      await capture(page, info, "01-shirt");
      await fly();
      await expect(page.locator("#flight")).toContainText("取消");
      await fly();
      expect(await page.evaluate(() => window.game.preparingFlight)).toBe(false);
      await expect(armor).toHaveAccessibleName("卸甲");
      await change();
      await page.waitForFunction(() => !window.game.armor.changing);
      await change();
      await page.waitForFunction(() => window.game.armor.frame >= 25);
      await capture(page, info, "02-touch");
      await page.waitForFunction(() => window.game.armor.frame >= 47);
      await capture(page, info, "03-panels");
      await page.waitForFunction(() => window.game.armor.frame === 72);
      await expect(world).toHaveAttribute("data-outfit", "红金战甲");
      await capture(page, info, "04-shell");
      await use("b", "#bike");
      await expect(world).toHaveAttribute("data-pose", "Bike");
      await capture(page, info, "05-bike");
      await use("v", "#perspective");
      await page.waitForFunction(() => window.game.firstPerson);
      // The initial shot looks back at the rider. Align travel with our
      // gaze before checking that the arms are inside the field of view.
      await page.keyboard.down("w");
      try {
        await page.waitForFunction(() => {
          const g = window.game;
          return g.speed > 2 && Math.cos(g.player.yaw - g.view) > 0.95;
        });
        await capture(page, info, "06-cockpit");
      } finally {
        await page.keyboard.up("w");
      }
      await use("v", "#perspective");
      await fly();
      await expect(world).toHaveAttribute("data-travel", "wing");
      await expect(armor).toBeHidden();
      await page.waitForFunction(() => window.game.height > 17);
      await use("b", "#bike");
      await expect(world).toHaveAttribute("data-travel", "jet");
      await expect(world).toHaveAttribute("data-pose", "Hover");
      await usable(page);
      await capture(page, info, "07-hover");
      await fly();
      await expect(world).toHaveAttribute("data-pose", "Drop");
      await expect(world).toHaveAttribute("data-canopy", "closed");
      await fly();
      await expect(world).toHaveAttribute("data-pose", "Hover");
      expect(await page.evaluate(() => window.game.armor.frame)).toBe(72);
      await page.waitForFunction(() => window.game.height > 16);
      await fly();
      await expect(world).toHaveAttribute("data-travel", "walk", { timeout: 12000 });
      await page.waitForFunction(() => window.game.armor.frame === 17);
      await expect(armor).toHaveAccessibleName("着甲");
      await expect(world).toHaveAttribute("data-outfit", "黑衫");
      if (mobile) {
        await page.setViewportSize({ width: 740, height: 360 });
        await usable(page);
        await capture(page, info, "08-landscape");
      }
      await fly();
      await expect(page.locator("#flight")).toContainText("取消");
      await expect(world).toHaveAttribute("data-travel", "jet", { timeout: 10000 });
      await page.waitForFunction(() => window.game.height > 18);
      await fly();
      await expect(world).toHaveAttribute("data-travel", "walk", { timeout: 12000 });
      await page.waitForFunction(() => !window.game.armor.changing);
      await change();
      await page.locator("#pause").click();
      await page.locator("#wardrobeOpen").click();
      await expect(page.locator("#wardrobe")).toHaveAttribute("data-state", "ready", {
        timeout: 15000,
      });
      await expect(page.locator(".lookSkins button")).toHaveText(["黑衫", "红金战甲"]);
      await expect(page.locator(".lookCast button")).toHaveCount(13);
      await expect(page.locator(".lookCast button").nth(1)).toHaveAttribute("aria-pressed", "true");
      await capture(page, info, "09-wardrobe");
      await page.locator('[data-skin="0"]').click();
      await page.locator("#wardrobeFly").click();
      await expect(page.locator("#wardrobeFly")).toHaveAttribute("aria-pressed", "true");
      await page.locator("#wardrobeSpin").click();
      await page.waitForFunction(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))),
          ),
      );
      await page.locator("#wardrobeFly").click();
      await page.locator("#wardrobeFace").click();
      // The preview has an independent 30 Hz renderer. Wait for a complete
      // idle blend and zoom before sampling the portrait.
      await expect(page.locator("#wardrobeFace")).toHaveAttribute("aria-pressed", "true");
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            const start = performance.now();
            function draw(t: number) {
              if (t - start >= 350) resolve();
              else requestAnimationFrame(draw);
            }
            requestAnimationFrame(draw);
          }),
      );
      await capture(page, info, "10-portrait");
      await page.locator('[data-character="lanyu"]').click();
      await page.locator("#wardrobeUse").click();
      await expect(world).toHaveAttribute("data-hero", "Lanyu");
      await expect(armor).toBeHidden();
      await page.keyboard.press("t");
      await expect(world).toHaveAttribute("data-outfit", "海盐橙");
      await expect.poll(async () => (await stored(page))?.state?.styles?.ironman).toBe(1);
      expect(errors).toEqual([]);
    });
  });
}

test("284 • 湖上加速、自由视角与画质重载", async ({ page }, info) => {
  test.setTimeout(100000);
  const errors = observe(page);
  await seedSave(page, { ...lakeFlight(start()), styles: { ironman: 1 }, firstPerson: false });
  await page.goto("/?prefetch=0");
  await ready(page);
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-pose", "Hover");
  await capture(page, info, "11-lake");
  const before = await page.evaluate(() => window.game.view);
  await page.mouse.move(900, 350);
  await page.mouse.down();
  await page.mouse.move(635, 230, { steps: 12 });
  await page.mouse.up();
  await expect
    .poll(async () => Math.abs((await page.evaluate(() => window.game.view)) - before))
    .toBeGreaterThan(0.1);
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(() => window.game.speed > 32);
    await expect(world).toHaveAttribute("data-pose", "Glide");
    // Confirm the pose after the actual 180 ms animation blend.
    const start = await page.evaluate(() => ({ ...window.game.player }));
    await page.waitForFunction(
      ({ x, z }) => Math.hypot(window.game.player.x - x, window.game.player.z - z) > 13,
      start,
    );
    await capture(page, info, "12-boost");
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await expect(world).toHaveAttribute("data-pose", "Hover");
  for (const low of [true, false]) {
    await page.locator("#pause").click();
    const button = page.locator(low ? "#qualityLow" : "#qualityHigh");
    await expect(button).toBeVisible();
    if ((await button.getAttribute("aria-pressed")) === "true")
      await page.locator("#resume").click();
    else await Promise.all([page.waitForEvent("load"), button.click()]);
    await ready(page);
    await expect(world).toHaveAttribute("data-quality", low ? "mobile" : "high");
    await expect(world).toHaveAttribute("data-outfit", "红金战甲");
    await expect(world).toHaveAttribute("data-travel", "jet");
    await capture(page, info, low ? "13-low" : "14-high");
  }
  expect(errors).toEqual([]);
});

test("064 • 展厅自由环绕、两种形态、五个机位与可逆回放，无需原片", async ({ page }, info) => {
  test.setTimeout(60000);
  const errors = observe(page);
  const media: string[] = [];
  page.on("request", (req) => {
    if (req.resourceType() === "media" || req.url().includes("1228-")) media.push(req.url());
  });
  const requests: string[] = [];
  page.on("request", (r) => requests.push(new URL(r.url()).pathname));
  await seedSave(page, start());
  await page.goto("/?showroom=ironman");
  await expect(page.locator("#hud, #welcome")).toHaveCount(0);
  const before = await stored(page);
  const canvas = page.locator("canvas");
  await expect(canvas).toHaveAttribute("data-frame", "74", { timeout: 15000 });
  const forms = page.locator("[data-form]");
  await expect(forms).toHaveCount(2);
  const cameras = page.locator("[data-focus]");
  await expect(cameras).toHaveCount(5);
  for (const button of await cameras.all()) {
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
  }
  await page.getByRole("button", { name: "全身", exact: true }).click();
  await page.getByRole("button", { name: "黑衫", exact: true }).click();
  await expect(canvas).toHaveAttribute("data-frame", "0");
  await page.mouse.move(650, 280);
  await page.mouse.down();
  await page.mouse.move(375, 380, { steps: 12 });
  await page.mouse.up();
  await page.mouse.wheel(0, -120);
  await page.screenshot({ path: info.outputPath("15-orbit.jpg") });
  const cursor = page.getByRole("slider", { name: "回放帧" });
  for (const n of [0, 25, 31, 36, 47, 58, 65, 70, 74, 115, 169, 197, 215, 247, 197, 25, 0]) {
    await cursor.fill(String(n));
    await expect(canvas).toHaveAttribute("data-frame", String(n));
  }
  await page.getByRole("button", { name: "下一帧" }).click();
  await expect(canvas).toHaveAttribute("data-frame", "1");
  await page.getByRole("button", { name: "上一帧" }).click();
  await expect(canvas).toHaveAttribute("data-frame", "0");
  expect(media).toEqual([]);
  expect(requests.filter((p) => p.endsWith(".glb") || p.startsWith("/api/"))).toEqual([
    "/assets/ironman.glb",
  ]);
  expect(await stored(page)).toEqual(before);
  await page.goto("/ironman.html");
  await expect(canvas).toHaveAttribute("data-frame", "74", { timeout: 15000 });
  expect(errors).toEqual([]);
});

test.describe("触屏展厅", () => {
  test.use({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  test("064 • 转屏前后近看面甲、人脸，切换灯光与动作", async ({ page }, info) => {
    test.setTimeout(100000);
    const errors = observe(page);
    await page.goto("/?showroom=ironman");
    const canvas = page.locator("canvas");
    await expect(canvas).toHaveAttribute("data-frame", "74", { timeout: 15000 });
    const lights = page.locator("#lights");
    await lights.tap();
    await expect(lights).toHaveAttribute("aria-pressed", "true");
    const screen = page.locator("#screen");
    if (await screen.isVisible()) {
      await screen.tap();
      await page.waitForFunction(() => document.fullscreenElement);
      await screen.tap();
      await page.waitForFunction(() => !document.fullscreenElement);
    }
    for (const [width, height] of [
      [390, 844],
      [740, 360],
      [320, 568],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction((w) => innerWidth === w, width);
      await lights.tap();
      for (const plated of [true, false]) {
        await page.locator(plated ? '[data-form="1"]' : '[data-form="0"]').tap();
        await expect(canvas).toHaveAttribute("data-frame", plated ? "74" : "0", { timeout: 10000 });
        const head = page.locator('[data-focus="head"]');
        await head.tap();
        await expect(head).toHaveAttribute("aria-pressed", "true");
        await expect(canvas).toHaveAttribute("data-view", "head");
        const obscured = await page.locator("button:visible").evaluateAll((nodes) =>
          nodes.flatMap((b) => {
            const { x, y, width, height, right, bottom } = b.getBoundingClientRect();
            return x < -0.5 ||
              y < -0.5 ||
              right > innerWidth + 0.5 ||
              bottom > innerHeight + 0.5 ||
              !b.contains(document.elementFromPoint(x + width / 2, y + height / 2))
              ? [b.getAttribute("aria-label") || b.id || b.textContent?.trim()]
              : [];
          }),
        );
        await page.screenshot({
          path: info.outputPath(width + (plated ? "-helmet" : "-civilian") + ".jpg"),
          quality: 92,
        });
        expect.soft(obscured).toEqual([]);
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    for (const pose of ["Walk", "Run", "Hover", "Glide", "Idle"]) {
      await page.locator('button[data-pose="' + pose + '"]').tap();
      await expect(canvas).toHaveAttribute("data-pose", pose);
      if (pose === "Hover" || pose === "Glide")
        await expect(canvas).toHaveAttribute("data-frame", "74");
    }
    expect(errors).toEqual([]);
  });
});
