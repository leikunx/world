import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { seedSave, stored } from "./local-progress";

const portrait = { width: 390, height: 844 };
const landscape = { width: 844, height: 390 };
const lake = { x: -538.24, z: -245.4, yaw: -1.9395559215387594 };
const wardrobe = (page: Page) => page.locator("#wardrobe");
const camera = (page: Page) => page.locator("#journey");
const mission = (page: Page, id: "swan" | "kite") =>
  wardrobe(page).locator(`button[data-experience="${id}"]`);
const photo = (page: Page) => camera(page).locator("img[data-camera-original]");
const confirm = (page: Page) => camera(page).locator("[data-camera-confirm]");
const status = (page: Page) => camera(page).getByRole("status");

async function begin(page: Page, experiences: ("swan" | "kite")[] = []) {
  await seedSave(page, {
    ...new Game().snapshot(),
    player: lake,
    view: -1.1703208860032792,
    pitch: -0.06,
    experiences,
  });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0");
  await expect(page.locator("#hud")).toBeVisible({ timeout: 30000 });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
}

async function select(page: Page, name: "linyu" | "zhiqing") {
  await wardrobe(page).locator(`button[data-character="${name}"]`).tap();
  await expect(wardrobe(page)).toHaveAttribute("data-state", "ready", { timeout: 15000 });
}

async function openWardrobe(page: Page) {
  await page.locator("#pause").tap();
  await page.locator("#wardrobeOpen").tap();
  await select(page, "linyu");
}

function progress(page: Page, count: number) {
  return expect(wardrobe(page).locator(".lookMissionTitle b")).toHaveText(`${count} / 2`);
}

function persisted(page: Page, experiences: string[]) {
  return expect
    .poll(async () => (await stored(page))?.state?.experiences ?? [])
    .toEqual(experiences);
}

function foot(page: Page) {
  return page.evaluate(() => {
    const { x, z } = window.game.player;
    return { x, z, relocations: window.game.relocations };
  });
}

async function expose(page: Page) {
  const shutter = camera(page).getByRole("button", { name: "拍摄", exact: true });
  for (let attempt = 0; attempt < 4; attempt++) {
    await expect(camera(page).locator(".wardrobeCameraFrame[data-ready]")).toBeVisible({
      timeout: 15000,
    });
    await shutter.tap();
    await expect(status(page)).toHaveText(/确认这张照片|这张没拍好/);
    if (await confirm(page).isVisible()) break;
  }
  await expect(confirm(page)).toHaveText("确认照片");
  await expect(photo(page)).toBeVisible();
}

function fingerprint(image: Locator) {
  return image.evaluate(async (element: HTMLImageElement) => {
    await element.decode();
    const source = await fetch(element.currentSrc);
    const png = await source.blob();
    const width = element.naturalWidth;
    const height = element.naturalHeight;
    const context = new OffscreenCanvas(width, height).getContext("2d")!;
    context.drawImage(element, 0, 0);
    const rgba = context.getImageData(0, 0, width, height).data;
    const colors = new Set<number>();
    for (let row = 0; row < height; row += Math.max(1, Math.floor(height / 12))) {
      for (let col = 0; col < width; col += Math.max(1, Math.floor(width / 12))) {
        const index = 4 * (row * width + col);
        colors.add((rgba[index]! << 16) | (rgba[index + 1]! << 8) | rgba[index + 2]!);
      }
    }
    async function sha(bytes: ArrayBuffer | Uint8Array<ArrayBuffer>) {
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join(
        "",
      );
    }
    return {
      width,
      height,
      type: png.type,
      file: await sha(await png.arrayBuffer()),
      pixels: await sha(new Uint8Array(rgba)),
      colors: colors.size,
    };
  });
}

async function downloadOriginal(page: Page, info: TestInfo, name: string) {
  const current = await fingerprint(photo(page));
  expect(current.type).toBe("image/png");
  expect(current.colors).toBeGreaterThan(32);
  const save = camera(page).locator("[data-camera-download]");
  await expect(save).toHaveText("下载原图");
  const [download] = await Promise.all([page.waitForEvent("download"), save.tap()]);
  expect(download.suggestedFilename()).toMatch(/\.png$/i);
  const path = info.outputPath(name + ".png");
  await download.saveAs(path);
  const bytes = await readFile(path);
  expect(createHash("sha256").update(bytes).digest("hex")).toBe(current.file);
  return current;
}

async function fittedPhoto(image: Locator) {
  const geometry = () =>
    image.evaluate((element: HTMLImageElement) => {
      const frame = element.getBoundingClientRect();
      const natural = element.naturalWidth / element.naturalHeight;
      const contained = getComputedStyle(element).objectFit === "contain";
      let left = 0;
      let top = 0;
      let right = innerWidth;
      let bottom = innerHeight;
      for (let parent = element.parentElement; parent; parent = parent.parentElement) {
        const box = parent.getBoundingClientRect();
        const style = getComputedStyle(parent);
        if (style.overflowX !== "visible") {
          left = Math.max(left, box.left + parent.clientLeft);
          right = Math.min(right, box.left + parent.clientLeft + parent.clientWidth);
        }
        if (style.overflowY !== "visible") {
          top = Math.max(top, box.top + parent.clientTop);
          bottom = Math.min(bottom, box.top + parent.clientTop + parent.clientHeight);
        }
        // A modal lives in the top layer. Page ancestors outside the
        // dialog do not clip it (the full-screen game body has height 0).
        if (parent.matches("dialog:modal")) break;
      }
      const clipped =
        frame.left < left - 2 ||
        frame.right > right + 2 ||
        frame.top < top - 2 ||
        frame.bottom > bottom + 2;
      const fit = contained || Math.abs(frame.width / frame.height - natural) < 0.025;
      return { width: Math.min(frame.width, frame.height * natural), fit: fit && !clipped };
    });
  await expect.poll(async () => (await geometry()).fit).toBe(true);
  return (await geometry()).width;
}

async function reopen(page: Page, id: "swan" | "kite") {
  await mission(page, id).tap();
  await expect(camera(page)).toContainText("上次确认的照片");
  await expect(photo(page)).toBeVisible();
  await expect(camera(page).locator("[data-camera-shutter]")).toBeHidden();
  return fingerprint(photo(page));
}

async function leave(page: Page) {
  await camera(page).locator("[data-camera-leave]").tap();
  await expect(camera(page)).toBeHidden();
  await expect(wardrobe(page)).toBeVisible();
}

test.use({ hasTouch: true, isMobile: true, viewport: portrait });

test("12-E 天鹅原图可下载、放大和重开，风筝另存且取消重拍不覆盖", async ({ page }, info) => {
  test.setTimeout(150000);
  await begin(page);
  const start = await foot(page);
  expect(Math.hypot(start.x - lake.x, start.z - lake.z)).toBeLessThan(0.5);
  await openWardrobe(page);
  await progress(page, 0);
  await mission(page, "swan").tap();
  await expect(camera(page).getByRole("heading")).toContainText("黑天鹅");
  await expose(page);
  const swan = await downloadOriginal(page, info, "swan-original");
  await persisted(page, []);

  const enlarge = camera(page).locator("[data-camera-enlarge]");
  const fittedWidth = await fittedPhoto(photo(page));
  await expect(enlarge).toHaveAccessibleName("放大照片");
  await enlarge.tap();
  await expect(enlarge).toHaveAccessibleName("查看全图");
  await expect
    .poll(async () => (await photo(page).boundingBox())?.width ?? 0)
    .toBeGreaterThan(fittedWidth + 10);
  expect(await fingerprint(photo(page))).toEqual(swan);
  await page.screenshot({ path: info.outputPath("swan-review-enlarged.png") });
  await enlarge.tap();
  await expect(enlarge).toHaveAccessibleName("放大照片");
  await fittedPhoto(photo(page));
  await page.screenshot({ path: info.outputPath("swan-review-portrait.png") });
  await page.setViewportSize(landscape);
  await fittedPhoto(photo(page));
  expect(await fingerprint(photo(page))).toEqual(swan);
  await page.screenshot({ path: info.outputPath("swan-review-landscape.png") });
  await page.setViewportSize(portrait);
  await fittedPhoto(photo(page));
  await confirm(page).tap();
  await progress(page, 1);
  await persisted(page, ["swan"]);

  expect(await reopen(page, "swan")).toEqual(swan);
  await camera(page).locator("[data-camera-retake]").tap();
  await camera(page).getByRole("slider", { name: "变焦" }).press("ArrowRight");
  await expose(page);
  expect((await fingerprint(photo(page))).pixels).not.toBe(swan.pixels);
  await leave(page);
  expect(await reopen(page, "swan")).toEqual(swan);
  await leave(page);

  await mission(page, "kite").tap();
  await expect(camera(page).getByRole("heading")).toContainText("白城沙滩");
  await camera(page).getByRole("button", { name: "放线" }).tap();
  await expect(camera(page).getByRole("button", { name: "收线" })).toBeVisible();
  await expose(page);
  const kite = await fingerprint(photo(page));
  expect(kite.colors).toBeGreaterThan(32);
  expect(kite.pixels).not.toBe(swan.pixels);
  await confirm(page).tap();
  await progress(page, 2);
  await persisted(page, ["swan", "kite"]);
  expect(await foot(page)).toEqual(start);

  await page.reload();
  await expect(page.locator("#hud")).toBeVisible({ timeout: 30000 });
  await openWardrobe(page);
  await progress(page, 2);
  expect(await reopen(page, "swan")).toEqual(swan);
  await leave(page);
  expect(await reopen(page, "kite")).toEqual(kite);
  await info.attach("confirmed-originals", {
    body: JSON.stringify({ swan, kite }),
    contentType: "application/json",
  });
});

test("12-E 照片写入空间不足仍可下载原图并解锁装扮", async ({ page }, info) => {
  test.setTimeout(90000);
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (
      this: IDBObjectStore,
      ...args: Parameters<IDBObjectStore["put"]>
    ) {
      if (this.transaction.db.name === "siming-wardrobe-photos" && this.name === "confirmed") {
        throw new DOMException("Photo quota exceeded", "QuotaExceededError");
      }
      return put.apply(this, args);
    };
  });
  await begin(page, ["kite"]);
  await openWardrobe(page);
  const use = wardrobe(page).locator("#wardrobeUse");
  await progress(page, 1);
  await expect(use).toBeDisabled();
  await mission(page, "swan").tap();
  await expose(page);
  const swan = await fingerprint(photo(page));
  await confirm(page).tap();
  await expect(status(page)).toContainText("未能保存原图");
  await expect(confirm(page)).toHaveText("只记录完成");
  await persisted(page, ["kite"]);
  expect(await downloadOriginal(page, info, "swan-original-storage-blocked")).toEqual(swan);
  await confirm(page).tap();
  await progress(page, 2);
  await persisted(page, ["kite", "swan"]);
  await expect(use).toBeEnabled();
  await select(page, "zhiqing");
  await expect(use).toBeEnabled();
});
