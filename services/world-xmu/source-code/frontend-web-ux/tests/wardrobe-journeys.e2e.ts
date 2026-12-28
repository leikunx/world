import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import type { Character, Experience } from "../../backend-service/characters";
import { stored } from "./local-progress";

const phone = { width: 390, height: 844 };
const landscape = { width: 844, height: 390 };
const tap = (control: Locator, touch: boolean) => (touch ? control.tap() : control.click());
const wardrobeFor = (page: Page) => page.locator("#wardrobe");
const choose = (wardrobe: Locator, character: Character) =>
  wardrobe.locator(`button[data-character="${character}"]`);
const task = (wardrobe: Locator, experience: Experience) =>
  wardrobe.locator(`button[data-experience="${experience}"]`);

function position(page: Page) {
  return page.evaluate(() => {
    const { player, car, driving, view, pitch, daylight, flightY } = window.game.snapshot();
    return { player, car, driving, view, pitch, daylight, flightY };
  });
}

type Position = Awaited<ReturnType<typeof position>>;
type Contact = { id: number; x: number; y: number };

async function touchControls(page: Page) {
  const session = await page.context().newCDPSession(page);
  return (type: "touchStart" | "touchMove" | "touchEnd", ...touchPoints: Contact[]) =>
    session.send("Input.dispatchTouchEvent", { type, touchPoints });
}

async function centerOf(control: Locator) {
  await expect(control).toBeVisible();
  const box = (await control.boundingBox())!;
  return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
}

async function arrive(page: Page, touch = false) {
  await page.goto("/?prefetch=0");
  await expect(page.locator("#hud")).toBeVisible({ timeout: 20000 });
  const start = (await position(page)).player;
  const moved = () =>
    page.waitForFunction(
      ({ x, z }) => Math.hypot(window.game.player.x - x, window.game.player.z - z) > 4,
      start,
    );
  if (touch) {
    const send = await touchControls(page);
    const stick = { id: 1, ...(await centerOf(page.locator("#stick"))) };
    await send("touchStart", stick);
    try {
      await send("touchMove", { ...stick, y: stick.y - 40 });
      await moved();
    } finally {
      await send("touchEnd");
    }
  } else {
    await page.keyboard.down("w");
    try {
      await moved();
    } finally {
      await page.keyboard.up("w");
    }
  }
  await page.waitForFunction(() => window.game.speed === 0);
}

async function openWardrobe(page: Page, touch = false) {
  await tap(page.locator("#pause"), touch);
  await tap(page.locator("#wardrobeOpen"), touch);
  const wardrobe = wardrobeFor(page);
  await ready(wardrobe);
  return wardrobe;
}

const ready = (wardrobe: Locator) =>
  expect(wardrobe).toHaveAttribute("data-state", "ready", { timeout: 15000 });
const progress = (wardrobe: Locator, count: number, total: number) =>
  expect(wardrobe.locator(".lookMissionTitle b")).toHaveText(`${count} / ${total}`, {
    timeout: 20000,
  });

async function persisted(page: Page, experiences: readonly Experience[]) {
  await expect
    .poll(async () => (await stored(page))?.state?.experiences ?? [])
    .toEqual(experiences);
}

async function checkpoint(page: Page, info: TestInfo, step: string, home: Position) {
  const current = await position(page);
  const save = (await stored(page))?.state;
  const path = info.outputPath("position.jsonl");
  await mkdir(dirname(path), { recursive: true });
  await appendFile(
    path,
    JSON.stringify({ step, home, current, experiences: save?.experiences }) + "\n",
  );
  expect(current, step).toEqual(home);
}

function screenshot(page: Page, info: TestInfo, step: string) {
  return page.screenshot({ path: info.outputPath(step + ".jpg"), quality: 90 });
}

async function modelPixels(
  page: Page,
  clip: { x: number; y: number; width: number; height: number },
) {
  const image = await page.screenshot({ clip });
  return page.evaluate(async (encoded) => {
    const bytes = Uint8Array.from(atob(encoded), (byte) => byte.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const sample = new OffscreenCanvas(36, 36).getContext("2d")!;
    sample.drawImage(bitmap, 0, 0, 36, 36);
    bitmap.close();
    return Array.from(sample.getImageData(0, 0, 36, 36).data);
  }, image.toString("base64"));
}

function difference(reference: number[], current: number[]) {
  return (
    reference.reduce((sum, channel, index) => sum + Math.abs(channel - current[index]!), 0) /
    reference.length
  );
}

async function reachable(control: Locator) {
  await expect(control).toBeVisible();
  // The fox can cross the view between two animation frames as the hint turns the lens.
  await expect
    .poll(() =>
      control.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const x = box.left + box.width / 2;
        const y = box.top + box.height / 2;
        return (
          box.width > 0 &&
          box.height > 0 &&
          box.left >= 0 &&
          box.top >= 0 &&
          box.right <= innerWidth &&
          box.bottom <= innerHeight &&
          element.contains(document.elementFromPoint(x, y))
        );
      }),
    )
    .toBe(true);
}

const diagnostics = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const entries: string[] = [];
  diagnostics.set(page, entries);
  page.on("console", (entry) => {
    if (entry.type() === "warning" || entry.type() === "error") entries.push(entry.text());
  });
  page.on("requestfailed", (request) =>
    entries.push(`${request.failure()?.errorText} ${new URL(request.url()).pathname}`),
  );
  page.on("response", (response) => {
    if (response.status() >= 400)
      entries.push(`HTTP ${response.status()} ${new URL(response.url()).pathname}`);
  });
});

test.afterEach(async ({ page }, info) => {
  const path = info.outputPath("browser.json");
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(diagnostics.get(page) ?? [], null, 2) + "\n");
  expect(await page.pageErrors()).toEqual([]);
});

test("两段机甲环绕进度各自保存，解锁三人，关闭试穿保留原装扮", async ({ page }, info) => {
  test.setTimeout(120000);
  await arrive(page);
  const wardrobe = await openWardrobe(page);
  const home = await position(page);
  const journey = page.locator("#journey");
  const use = wardrobe.locator("#wardrobeUse");
  for (const character of ["changfeng", "linling"] as const) {
    await choose(wardrobe, character).click();
    await ready(wardrobe);
    await expect(use).toBeDisabled();
  }
  await progress(wardrobe, 0, 2);
  await task(wardrobe, "lake").click();
  await expect(journey.getByRole("heading")).toHaveText("芙蓉湖");
  await expect(journey.getByRole("progressbar")).toHaveJSProperty("max", 6);
  await expect
    .poll(() => journey.getByRole("progressbar").evaluate((bar: HTMLProgressElement) => bar.value))
    .toBeGreaterThan(0);
  await journey.getByRole("button", { name: "退出" }).click();
  await ready(wardrobe);
  await progress(wardrobe, 0, 2);
  await persisted(page, []);
  await checkpoint(page, info, "环绕中途退出", home);

  await task(wardrobe, "field").click();
  await expect(journey.getByRole("heading")).toHaveText("上弦场");
  await expect(journey.getByRole("progressbar")).toHaveJSProperty("max", 6);
  await screenshot(page, info, "01-field-orbit");
  await progress(wardrobe, 1, 2);
  await expect(task(wardrobe, "field")).toHaveAttribute("data-done", "true");
  await expect(use).toBeDisabled();
  await persisted(page, ["field"]);
  await checkpoint(page, info, "完整看过上弦场", home);

  await page.reload();
  await expect(page.locator("#hud")).toBeVisible({ timeout: 20000 });
  await openWardrobe(page);
  await choose(wardrobe, "changfeng").click();
  await ready(wardrobe);
  await progress(wardrobe, 1, 2);
  await expect(use).toBeDisabled();
  await checkpoint(page, info, "重载后保留上弦场", home);
  await task(wardrobe, "lake").click();
  await expect(journey.getByRole("heading")).toHaveText("芙蓉湖");
  await screenshot(page, info, "02-lake-orbit");
  await ready(wardrobe);
  await progress(wardrobe, 2, 2);
  await expect(wardrobe.locator(".lookProgress")).toHaveText("已解锁 5 / 13");
  await persisted(page, ["field", "lake"]);
  await checkpoint(page, info, "完整看过芙蓉湖", home);

  await choose(wardrobe, "linling").click();
  await expect(use).toBeEnabled();
  await wardrobe.locator('button[data-skin="1"]').click();
  await ready(wardrobe);
  await expect(page.locator("#world")).toHaveAttribute("data-outfit", "海盐橙");
  await wardrobe.locator("#wardrobeClose").click();
  await expect(page.locator("#menu")).toBeVisible();
  expect((await stored(page))?.state?.styles).toBeUndefined();
  await checkpoint(page, info, "取消凛翎试穿", home);

  await page.locator("#wardrobeOpen").click();
  for (const [character, active] of [
    ["changfeng", "Changfeng"],
    ["ironman", "Ironman"],
    ["linling", "Linling"],
  ] as const) {
    await choose(wardrobe, character).click();
    await expect(use).toBeEnabled();
    await use.click();
    await expect(page.locator("#world")).toHaveAttribute("data-hero", active);
    await expect.poll(async () => (await stored(page))?.state?.character).toBe(character);
    await checkpoint(page, info, `使用 ${character}`, home);
    if (character !== "linling") await openWardrobe(page);
  }
  await expect(page.locator("#world")).toHaveAttribute("data-outfit", "霜翎");
  await screenshot(page, info, "03-linling-equipped");
});

test.describe("手机体验", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: phone });

  test("取景可重拍，只有确认照片才计入两人解锁", async ({ page }, info) => {
    test.setTimeout(120000);
    await arrive(page, true);
    const wardrobe = await openWardrobe(page, true);
    const home = await position(page);
    const journey = page.locator("#journey");
    const use = wardrobe.locator("#wardrobeUse");
    const confirm = journey.getByRole("button", { name: "确认照片" });
    const frame = journey.locator(".wardrobeCameraFrame");
    const shutter = journey.getByRole("button", { name: "拍摄", exact: true });
    async function takePhoto() {
      for (let attempt = 0; attempt < 4; attempt++) {
        await expect(journey.locator(".wardrobeCameraFrame[data-ready]")).toBeVisible({
          timeout: 15000,
        });
        await shutter.tap();
        await expect(journey.getByRole("status")).toHaveText(/确认这张照片|这张没拍好/);
        if (await confirm.isVisible()) return;
      }
      await expect(confirm).toBeVisible();
    }

    await choose(wardrobe, "linyu").tap();
    await ready(wardrobe);
    await expect(use).toBeDisabled();
    await task(wardrobe, "swan").tap();
    await expect(journey.getByRole("heading")).toContainText("黑天鹅");
    const center = await centerOf(frame);
    const send = await touchControls(page);
    const zoom = journey.getByRole("slider", { name: "变焦" });
    await send(
      "touchStart",
      { id: 1, x: center.x - 30, y: center.y },
      { id: 2, x: center.x + 30, y: center.y },
    );
    await send(
      "touchMove",
      { id: 1, x: center.x - 65, y: center.y },
      { id: 2, x: center.x + 65, y: center.y },
    );
    await send("touchEnd");
    await expect.poll(async () => Number(await zoom.inputValue())).toBeGreaterThan(1);
    await journey.getByRole("button", { name: "回正" }).tap();
    await expect(zoom).toHaveValue("1");
    await takePhoto();
    await persisted(page, []);
    await checkpoint(page, info, "黑天鹅照片等待确认", home);
    await journey.getByRole("button", { name: "重拍" }).tap();
    await expect(confirm).toBeHidden();
    await takePhoto();
    await reachable(confirm);
    await screenshot(page, info, "01-swan-review-portrait");
    await confirm.tap();
    await progress(wardrobe, 1, 2);
    await expect(use).toBeDisabled();
    await persisted(page, ["swan"]);
    await checkpoint(page, info, "确认黑天鹅照片", home);

    await task(wardrobe, "kite").tap();
    await expect(journey.getByRole("heading")).toContainText("白城沙滩");
    await page.setViewportSize(landscape);
    await reachable(shutter);
    await takePhoto();
    await persisted(page, ["swan"]);
    await checkpoint(page, info, "白城风筝照片等待确认", home);
    await reachable(confirm);
    await screenshot(page, info, "02-kite-review-landscape");
    await confirm.tap();
    await progress(wardrobe, 2, 2);
    await expect(use).toBeEnabled();
    await persisted(page, ["swan", "kite"]);
    await checkpoint(page, info, "确认白城风筝照片", home);
    await choose(wardrobe, "zhiqing").tap();
    await expect(use).toBeEnabled();
    await reachable(use);
    await use.tap();
    await expect(page.locator("#world")).toHaveAttribute("data-hero", "Zhiqing");
    await checkpoint(page, info, "使用夏知晴", home);
  });

  test("五处寻狐可查提示并点亮凤凰花，横屏触控目标不被遮挡", async ({ page }, info) => {
    test.setTimeout(120000);
    await arrive(page, true);
    const wardrobe = await openWardrobe(page, true);
    const home = await position(page);
    const journey = page.locator("#journey");
    const use = wardrobe.locator("#wardrobeUse");
    const find = wardrobe.getByRole("button", { name: "去寻狐" });
    const hint = journey.getByRole("button", { name: "提示" });
    const target = journey.getByRole("button", { name: "点亮找到的狐影" });
    const riddles = [
      ["fox0", "sanjia", "三家村广场"],
      ["fox1", "law", "法学院"],
      ["fox2", "arts", "艺术学院"],
      ["fox3", "haiyun", "海韵园"],
      ["fox4", "apartments", "海韵学生公寓"],
    ] as const;
    await choose(wardrobe, "qitang").tap();
    await ready(wardrobe);
    await expect(use).toBeDisabled();
    await find.tap();
    await expect(journey).toHaveAttribute("data-fox-quest", "sanjia");
    await reachable(hint);
    await hint.tap();
    await journey.getByRole("button", { name: "退出寻踪" }).tap();
    await progress(wardrobe, 0, 5);
    await persisted(page, []);
    await checkpoint(page, info, "看过提示后退出狐影", home);
    const completed: Experience[] = [];
    for (const [step, id, place] of riddles) {
      await task(wardrobe, step).tap();
      await expect(task(wardrobe, step)).toHaveAttribute("aria-pressed", "true");
      await find.tap();
      await expect(journey).toHaveAttribute("data-fox-quest", id);
      if (step === "fox2") await page.setViewportSize(landscape);
      await journey.getByRole("button", { name: "向左看" }).tap();
      await reachable(hint);
      await hint.tap();
      await expect(hint).toHaveAttribute("aria-pressed", "true");
      await expect(journey.locator("[data-fox-status]")).toContainText(place);
      await reachable(target);
      const box = (await target.boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      await screenshot(page, info, `${completed.length + 1}-${id}`);
      await target.tap();
      await progress(wardrobe, completed.length + 1, 5);
      await expect(task(wardrobe, step)).toHaveAttribute("data-done", "true");
      completed.push(step);
      await persisted(page, completed);
      await checkpoint(page, info, `点亮${place}`, home);
    }
    await expect(use).toBeEnabled();
    await choose(wardrobe, "yanfei").tap();
    await expect(use).toBeEnabled();
    await reachable(use);
    await screenshot(page, info, "06-pair-unlocked-landscape");
    await use.tap();
    await expect(page.locator("#world")).toHaveAttribute("data-hero", "Yanfei");
    await checkpoint(page, info, "使用晏绯", home);
  });
});

for (const touch of [false, true]) {
  test.describe(touch ? "触控衣柜预览" : "桌面衣柜预览", () => {
    test.use(
      touch
        ? { hasTouch: true, isMobile: true, viewport: phone, reducedMotion: "reduce" }
        : { viewport: { width: 1024, height: 600 }, reducedMotion: "reduce" },
    );

    test("拖动和转一圈可旋转，试飞和站立切换保持实时预览", async ({ page }, info) => {
      test.setTimeout(75000);
      await arrive(page, touch);
      const wardrobe = await openWardrobe(page, touch);
      const home = await position(page);
      const canvas = wardrobe.locator("#wardrobeStage");
      const spin = wardrobe.getByRole("button", { name: "转一圈" });
      const fly = wardrobe.locator("#wardrobeFly");
      const center = await centerOf(canvas);
      const box = (await canvas.boundingBox())!;
      // Exclude the overlaid toolbar and captions from the model comparison.
      const modelFrame = () =>
        modelPixels(page, {
          x: Math.round(box.x + box.width * 0.15),
          y: Math.round(box.y + box.height * 0.17),
          width: Math.round(box.width * 0.7),
          height: Math.round(box.height * 0.64),
        });
      const initial = await modelFrame();
      if (touch) {
        const send = await touchControls(page);
        await send("touchStart", { id: 1, ...center });
        await send("touchMove", { id: 1, x: center.x + 85, y: center.y });
        await send("touchEnd");
      } else {
        await page.mouse.move(center.x, center.y);
        await page.mouse.down();
        await page.mouse.move(center.x + 85, center.y, { steps: 6 });
        await page.mouse.up();
      }
      await expect.poll(async () => difference(initial, await modelFrame())).toBeGreaterThan(2);
      await screenshot(page, info, "01-manual-rotation");
      const turned = await modelFrame();
      await tap(spin, touch);
      await expect.poll(async () => difference(turned, await modelFrame())).toBeGreaterThan(2);
      await screenshot(page, info, "02-auto-rotation");
      await expect.poll(async () => difference(turned, await modelFrame())).toBeLessThan(1);
      await tap(fly, touch);
      await expect(fly).toHaveAttribute("aria-pressed", "true");
      await expect(fly).toHaveText("站立");
      await expect.poll(async () => difference(turned, await modelFrame())).toBeGreaterThan(2);
      await screenshot(page, info, "03-preview-flying");
      if (touch) {
        await page.setViewportSize(landscape);
        await reachable(fly);
        await expect(fly).toHaveAttribute("aria-pressed", "true");
        // A WebGL resize clears the buffer. The first landscape frame must
        // still contain the pilot, not just the light studio background.
        const wide = (await canvas.boundingBox())!;
        const pixels = await modelPixels(page, {
          x: Math.round(wide.x + wide.width * 0.32),
          y: Math.round(wide.y + wide.height * 0.22),
          width: Math.round(wide.width * 0.36),
          height: Math.round(wide.height * 0.55),
        });
        const dark = pixels.filter((v, i) => i % 4 === 0 && v < 90);
        expect(dark.length).toBeGreaterThan(25);
        await screenshot(page, info, "04-preview-flying-landscape");
      }
      await tap(fly, touch);
      await expect(fly).toHaveAttribute("aria-pressed", "false");
      await expect(fly).toHaveText("试飞");
      if (touch) {
        // Safari's bars can leave just over two rows for a locked character.
        await page.setViewportSize(phone);
        const mech = choose(wardrobe, "changfeng");
        await mech.tap();
        const suit = wardrobe.locator('[data-skin="3"]');
        await suit.tap();
        await expect(wardrobe).toHaveAttribute("data-state", "ready");
        await page.setViewportSize({ width: 874, height: 338 });
        for (const choice of [mech, suit]) {
          await expect(choice).toHaveAttribute("aria-pressed", "true");
          await expect(choice).toBeInViewport({ ratio: 0.99 });
        }
        await expect(wardrobe.locator("#wardrobeUse")).toBeDisabled();
        await screenshot(page, info, "05-locked-short-safari");
      }
      await tap(wardrobe.locator("#wardrobeClose"), touch);
      await expect(page.locator("#menu")).toBeVisible();
      await expect(page.locator("#world")).toHaveAttribute("data-outfit", "海盐橙");
      await checkpoint(page, info, "退出试飞预览", home);
    });
  });
}
