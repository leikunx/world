import { appendFile } from "node:fs/promises";
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { characters, required } from "../../backend-service/characters";
import { isSaveData } from "../../backend-service/save";
import { Game } from "../src/pages/home/game";
import { qualityKey } from "../src/shared/game-quality";
import { seedSave, stored } from "./local-progress";

const surfers = [
  ["linyu", "Linyu", "薄荷"],
  ["zhiqing", "Zhiqing", "海盐"],
] as const;

// This is the same persisted preference as choosing “切换单人”.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (location.protocol === "http:" && localStorage.getItem("siming.campus.v1") === null)
      localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
});

async function ready(page: Page, quality: "high" | "mobile") {
  await page.addInitScript(
    ({ key, value }) => {
      if (location.protocol === "http:") localStorage.setItem(key, value);
    },
    { key: qualityKey, value: quality === "high" ? "high" : "low" },
  );
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible({ timeout: 30000 });
  await expect(page.locator("#world")).toHaveAttribute("data-quality", quality);
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
}

function shot(page: Page, info: TestInfo, phase: string) {
  return page.screenshot({ path: info.outputPath(`${phase}.png`), scale: "css" });
}

async function captureBoard(page: Page, info: TestInfo, phase: string, stage: Locator) {
  const canvas = (await stage.boundingBox())!;
  const toolbar = (await page.locator(".lookTools").boundingBox())!;
  const x = Math.ceil(canvas.x + canvas.width * 0.25);
  const y = Math.ceil(canvas.y + canvas.height * 0.61);
  const width = Math.floor(canvas.x + canvas.width * 0.75) - x;
  const height = Math.floor(Math.min(canvas.y + canvas.height, toolbar.y)) - y;
  await expect
    .poll(
      async () => {
        const image = (await shot(page, info, phase)).toString("base64");
        return page.evaluate(
          async ({ image, x, y, width, height }) => {
            const bytes = Uint8Array.from(atob(image), (value) => value.charCodeAt(0));
            const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
            const sample = new OffscreenCanvas(width, height).getContext("2d")!;
            sample.drawImage(bitmap, x, y, width, height, 0, 0, width, height);
            bitmap.close();
            const { data } = sample.getImageData(0, 0, width, height);
            let pixels = 0,
              left = width,
              right = 0,
              lastRow = -1;
            // Sample the mint rail, below the costume and above the toolbar.
            for (let row = 0; row < height; row++) {
              for (let column = 0; column < width; column++) {
                const index = (row * width + column) * 4;
                const red = data[index]!,
                  green = data[index + 1]!,
                  blue = data[index + 2]!;
                if (green < 140 || green - red < 33 || green - blue < 7) continue;
                pixels++;
                left = Math.min(left, column);
                right = Math.max(right, column);
                lastRow = row;
              }
            }
            return pixels >= 14 && right - left >= 13 && height - 1 - lastRow >= 7;
          },
          { image, x, y, width, height },
        );
      },
      { message: `visible board clear of the controls in ${phase}`, timeout: 12000 },
    )
    .toBe(true);
}

async function flightShot(page: Page, info: TestInfo, phase: string) {
  const state = await page.evaluate(() => {
    const game = window.game;
    return {
      ...game.player,
      height: game.height,
      speed: game.speed,
      view: game.view,
      pitch: game.pitch,
      boosted: game.boosted,
      flying: game.flying,
      falling: game.falling,
      clearance: game.falling ? game.touchdownClearance : undefined,
    };
  });
  await shot(page, info, phase);
  await appendFile(info.outputPath("flight.jsonl"), JSON.stringify({ phase, ...state }) + "\n");
  return state;
}

async function hold(page: Page, keys: string[], run: () => Promise<void>) {
  for (const key of keys) await page.keyboard.down(key);
  try {
    await run();
  } finally {
    for (const key of keys.slice().reverse()) await page.keyboard.up(key);
  }
}

async function orbitHover(page: Page) {
  const from = await page.evaluate(() => window.game.view);
  await page.mouse.move(905, 340);
  await page.mouse.down();
  try {
    await page.mouse.move(785, 369, { steps: 4 });
  } finally {
    await page.mouse.up();
  }
  await page.waitForFunction((view) => Math.abs(window.game.view - view) > 0.65, from);
}

for (const [character, hero, skin] of surfers) {
  test(`${characters[character]}的浪板在实际漫游中悬停、加速、转向和落地`, async ({
    page,
  }, info) => {
    test.setTimeout(65000);
    await page.setViewportSize({ width: 1360, height: 800 });
    const initial = { ...new Game().snapshot(), character, experiences: [...required.sea] };
    expect(isSaveData(initial)).toBe(true);
    await seedSave(page, initial);
    await ready(page, "high");
    const world = page.locator("#world");
    await expect(world).toHaveAttribute("data-hero", hero);
    await expect(world).toHaveAttribute("data-outfit", skin);
    await expect(world).toHaveAttribute("data-travel", "walk");
    const ground = await page.evaluate(() => window.game.height);

    await page.keyboard.press("f");
    await expect(world).toHaveAttribute("data-travel", "jet");
    await expect(page.locator("#english")).toContainText("浪板");
    await page.waitForFunction((y) => {
      const game = window.game;
      return game.flying && !game.inMotion && !game.firstPerson && game.height > y + 8;
    }, ground);
    await expect(world).toHaveAttribute("data-pose", "Hover");
    const hovering = await flightShot(page, info, "01-hover-rear");
    expect(hovering.speed).toBe(0);
    await orbitHover(page);
    await flightShot(page, info, "02-hover-side");
    await page.keyboard.press("c");

    await hold(page, ["Space"], async () => {
      await page.waitForFunction((y) => window.game.height > y + 31, ground);
    });
    await hold(page, ["Shift", "w"], async () => {
      await page.waitForFunction(({ x, z }) => {
        const game = window.game;
        return (
          game.boosted && game.speed > 30 && Math.hypot(game.player.x - x, game.player.z - z) > 4
        );
      }, hovering);
      await expect(world).toHaveAttribute("data-pose", "Glide");
      await flightShot(page, info, "03-boost");
    });

    for (const [key, direction, phase] of [
      ["a", -1, "04-bank-left"],
      ["d", 1, "05-bank-right"],
    ] as const) {
      await hold(page, ["w", key], async () => {
        await page.waitForFunction((side) => {
          const { player, speed, view } = window.game;
          const turn = Math.atan2(Math.sin(player.yaw - view), Math.cos(player.yaw - view));
          return turn * side > 0.24 && speed > 10;
        }, direction);
        await flightShot(page, info, phase);
      });
    }

    await page.waitForFunction(() => window.game.speed === 0);
    await page.keyboard.press("f");
    await expect(world).toHaveAttribute("data-pose", "Drop");
    await flightShot(page, info, "06-descent");
    await page.waitForFunction(() => {
      const game = window.game;
      return game.falling && game.touchdownClearance < 11;
    });
    await flightShot(page, info, "07-landing-approach");
    await page.waitForFunction(() => !window.game.flying && window.game.canopy === 0, null, {
      timeout: 15000,
    });
    await expect(world).toHaveAttribute("data-travel", "walk");
    await expect(world).toHaveAttribute("data-pose", "Idle");
    await flightShot(page, info, "08-touchdown");
    const save = await page.evaluate(() => {
      const game = window.game;
      return { state: game.snapshot(), blocked: game.solid(game.player.x, game.player.z, 0.34) };
    });
    expect(save.blocked).toBe(false);
    expect(isSaveData(save.state)).toBe(true);
    expect(save.state.experiences).toEqual([...required.sea]);
    expect(await page.pageErrors()).toEqual([]);
  });
}

test.describe("手机浪板预览与照片解锁", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("两位角色均可放大试飞，天鹅和风筝确认后才解锁", async ({ page }, info) => {
    test.setTimeout(120000);
    await ready(page, "mobile");
    const home = await page.evaluate(() => ({ ...window.game.player }));
    await page.locator("#pause").tap();
    await page.locator("#wardrobeOpen").tap();
    const wardrobe = page.locator("#wardrobe");
    const use = wardrobe.locator("#wardrobeUse");
    const canvas = wardrobe.locator("#wardrobeStage");
    const fly = wardrobe.locator("#wardrobeFly");
    const choose = (character: string) => wardrobe.locator(`button[data-character="${character}"]`);
    const previewReady = () =>
      expect(wardrobe).toHaveAttribute("data-state", "ready", { timeout: 15000 });
    const cdp = await page.context().newCDPSession(page);
    for (const [character] of surfers) {
      await choose(character).tap();
      await previewReady();
      await expect(use).toBeDisabled();
      await fly.tap();
      await expect(fly).toHaveAttribute("aria-pressed", "true");
      await expect(canvas).toBeVisible();
      await captureBoard(page, info, `${character}-mobile-preview-full`, canvas);
      const box = (await canvas.boundingBox())!;
      const x = Math.round(box.x + box.width / 2);
      const y = Math.round(box.y + box.height * 0.57);
      const contact = (half: number) => [
        { id: 1, x: x - half, y },
        { id: 2, x: x + half, y },
      ];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: contact(42) });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: contact(57) });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await captureBoard(page, info, `${character}-mobile-preview-zoom`, canvas);
      await fly.tap();
      await expect(fly).toHaveAttribute("aria-pressed", "false");
    }
    await cdp.detach();

    const journey = page.locator("#journey");
    const shutter = journey.getByRole("button", { name: "拍摄", exact: true });
    const confirm = journey.getByRole("button", { name: "确认照片" });
    const progress = () => page.evaluate(() => [...window.game.experiences]);
    const completed: string[] = [];
    for (const [id, scene] of [
      ["swan", "黑天鹅"],
      ["kite", "白城沙滩"],
    ] as const) {
      const mission = wardrobe.locator(`button[data-experience="${id}"]`);
      await mission.tap();
      await expect(journey.getByRole("heading")).toContainText(scene);
      if (id === "kite") await page.setViewportSize({ width: 844, height: 390 });
      for (let attempt = 0; attempt < 4; attempt++) {
        await expect(journey.locator(".wardrobeCameraFrame[data-ready]")).toBeVisible({
          timeout: 15000,
        });
        await shutter.tap();
        await expect(journey.getByRole("status")).toHaveText(/确认这张照片|这张没拍好/);
        if (await confirm.isVisible()) break;
      }
      await expect(confirm).toBeVisible();
      expect(await progress()).toEqual(completed);
      await shot(page, info, `${id}-photo-review`);
      await confirm.tap();
      completed.push(id);
      await expect(mission).toHaveAttribute("data-done", "true");
      await expect.poll(async () => (await stored(page))?.state?.experiences).toEqual(completed);
      if (id === "swan") await expect(use).toBeDisabled();
    }
    for (const [character] of surfers) {
      await choose(character).tap();
      await previewReady();
      await expect(use).toBeEnabled();
    }
    await use.tap();
    await expect(page.locator("#world")).toHaveAttribute("data-hero", "Zhiqing");
    expect(await page.evaluate(() => window.game.player)).toEqual(home);
    expect(await page.pageErrors()).toEqual([]);
  });
});
