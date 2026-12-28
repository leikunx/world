import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import type { PerspectiveCamera } from "three";
import { Game } from "../src/pages/home/game";
import { dragonBoat } from "../src/pages/home/mural-catalog";
import {
  borePoint,
  boreStation,
  muralY,
  ribHeight,
  wallPoint,
} from "../src/pages/home/mural-space";
import { tunnelFloor } from "../src/pages/home/relief";
import { seedSave } from "./local-progress";

declare global {
  interface Window {
    walkCamera: PerspectiveCamera;
  }
}

const painting = wallPoint(dragonBoat, 0.5, muralY);
const facing = (x: number, z: number) => Math.atan2(painting[0] - x, z - painting[2]);
const low = muralY - dragonBoat.height / 2;
const high = muralY + dragonBoat.height / 2;
const rows = [low, high];
for (let i = 0; ribHeight(i) < high; i++) {
  if (ribHeight(i) > low) rows.push(ribHeight(i));
}
const edges = rows.flatMap((y) => [wallPoint(dragonBoat, 0, y), wallPoint(dragonBoat, 1, y)]);
const controls = [
  "#muralPicker",
  "#muralStoryOpen",
  "#savePhoto",
  "#visitSite",
  "#muralViewControls [aria-pressed=true]",
];

function shot(page: Page) {
  return page.evaluate(
    ({ edges, controls }) => {
      const camera = window.walkCamera;
      const canvas = document.querySelector<HTMLCanvasElement>("#world")!;
      const viewport = canvas.getBoundingClientRect();
      const top = Math.max(
        ...["#sceneGuide", "#photoTools"].map(
          (id) => document.querySelector(id)!.getBoundingClientRect().bottom,
        ),
      );
      const bottom = Math.min(
        ...["#viewfinder", "#lenses"].map(
          (id) => document.querySelector(id)!.getBoundingClientRect().top,
        ),
      );
      const pts = edges.map(([x, y, z]) => camera.position.clone().set(x, y, z).project(camera));
      const px = pts.map((point) => (point.x + 1) / 2);
      const py = pts.map((point) => (1 - point.y) / 2);
      const art = {
        left: Math.min(...px),
        right: Math.max(...px),
        top: Math.min(...py),
        bottom: Math.max(...py),
      };
      return {
        x: camera.position.x,
        z: camera.position.z,
        art,
        pixels: [canvas.width, canvas.height],
        visible:
          Math.abs(camera.aspect - viewport.width / viewport.height) < 0.02 &&
          art.left > 0 &&
          art.right < 1 &&
          viewport.top + art.top * viewport.height > top &&
          viewport.top + art.bottom * viewport.height < bottom &&
          pts.every((point) => Math.abs(point.z) <= 1),
        clickable: controls.every((id) => {
          const element = document.querySelector(id)!;
          const box = element.getBoundingClientRect();
          return element.contains(
            document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2),
          );
        }),
      };
    },
    { edges, controls },
  );
}

async function expectShot(page: Page, station: number) {
  await expect
    .poll(async () => {
      const frame = await shot(page);
      return {
        art: frame.visible,
        controls: frame.clickable,
        offset: Math.abs(boreStation(frame.x, frame.z) - station) < 0.04,
      };
    })
    .toEqual({ art: true, controls: true, offset: true });
}

async function expectDownloadedFrame(page: Page, touch: boolean) {
  const shutter = page.getByRole("button", { name: "保存照片" });
  await expect(shutter).toBeEnabled();
  const { art, pixels } = await shot(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    touch ? shutter.tap() : shutter.click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/厦大龙舟队\.png$/);
  expect(await download.failure()).toBeNull();
  const data = await readFile((await download.path())!);
  expect(data.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  expect(data.toString("ascii", 12, 16)).toBe("IHDR");
  expect([data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual(pixels);
  const painted = await page.evaluate(
    async ({ data, art }) => {
      const png = Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
      const image = await createImageBitmap(new Blob([png], { type: "image/png" }));
      const canvas = document.createElement("canvas");
      canvas.width = 32;
      canvas.height = 18;
      const ctx = canvas.getContext("2d")!;
      const width = (art.right - art.left) * image.width;
      const height = (art.bottom - art.top) * image.height;
      ctx.drawImage(
        image,
        art.left * image.width + width * 0.2,
        art.top * image.height + height * 0.2,
        width * 0.6,
        height * 0.6,
        0,
        0,
        canvas.width,
        canvas.height,
      );
      const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const colors = new Set<number>();
      for (let i = 0; i < rgba.length; i += 4) {
        if (rgba[i + 3] === 255) colors.add((rgba[i]! << 16) | (rgba[i + 1]! << 8) | rgba[i + 2]!);
      }
      image.close();
      return colors.size;
    },
    { data: data.toString("base64"), art },
  );
  expect(painted).toBeGreaterThan(24);
}

for (const touch of [false, true]) {
  test.describe(touch ? "touch" : "keyboard", () => {
    test.use({
      viewport: touch ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      isMobile: touch,
      hasTouch: touch,
    });
    test("view the dragon boat, save the painted frame and walk from the selected side", async ({
      page,
    }, info) => {
      test.setTimeout(100000);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (
          message.type() === "error" ||
          /GL_INVALID_OPERATION|Shader Error|INVALID_PROGRAM/.test(message.text())
        )
          errors.push(message.text().slice(0, 1900));
      });
      const game = new Game();
      const start = { x: 303.4, z: -151.9 };
      expect(game.teleport(start, facing(start.x, start.z), 0)).toBe(true);
      expect(game.underground).toBe(true);
      await seedSave(page, game.snapshot());
      await page.goto("/?prefetch=0");
      const world = page.locator("#world");
      const visit = page.locator("#muralVisit");
      const view = page.locator("#viewfinder");
      const activate = (selector: string) =>
        touch ? page.locator(selector).tap() : page.locator(selector).click();
      await expect(visit).toBeVisible({ timeout: 45000 });
      await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 45000 });
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              window.game.underground &&
              Math.hypot(window.game.player.x - 303.4, window.game.player.z + 151.9) < 0.1,
          ),
        )
        .toBe(true);
      await page.screenshot({ path: info.outputPath("near-boat.png"), scale: "css" });
      expect(errors).toEqual([]);
      if (touch) await visit.tap();
      else await page.keyboard.press("h");
      await expect(view).toBeVisible({ timeout: 45000 });
      await expect(world).toHaveAttribute("data-mural-number", String(dragonBoat.number), {
        timeout: 45000,
      });
      await expect(page.locator("#caption")).toContainText("厦大龙舟队");
      await expect(view).toHaveAttribute("data-mural-offset", "0");
      await expectShot(page, dragonBoat.station);

      await activate("#muralStoryOpen");
      const story = page.getByRole("dialog", { name: "厦大龙舟队" });
      await expect(story).toBeVisible();
      await expect(story).toContainText("红金龙头");
      await expect(story.locator('time[datetime="2017-11-24"]')).toBeVisible();
      await expect(story.getByRole("link", { name: /C54/ })).toHaveAttribute(
        "href",
        "https://www.meipian.cn/xvmq6u4",
      );
      await expect(story).toContainText("未核实");
      if (touch) await story.getByRole("button", { name: "返回取景" }).tap();
      else await page.keyboard.press("Escape");
      await expect(story).toBeHidden();
      await expect(view).toBeVisible();

      const offset = touch ? 1 : -1;
      const station = dragonBoat.station - offset * dragonBoat.side * (dragonBoat.width / 2 + 0.65);
      const side = `#muralViewControls [data-mural-position="${offset}"]`;
      await activate(side);
      await expect(page.locator(side)).toHaveAttribute("aria-pressed", "true");
      await expect(view).toHaveAttribute("data-mural-offset", String(offset));
      await expectShot(page, station);
      if (touch) {
        await page.setViewportSize({ width: 844, height: 390 });
        await expectShot(page, station);
        await page.setViewportSize({ width: 390, height: 844 });
        await expectShot(page, station);
      }
      await page.screenshot({ path: info.outputPath("selected-frame.png"), scale: "css" });
      await expectDownloadedFrame(page, touch);
      expect(errors).toEqual([]);

      const [x, , z] = borePoint(station, -dragonBoat.side * 2.4, 0);
      const yaw = facing(x, z);
      await activate("#visitSite");
      await expect(view).toBeHidden();
      await expect
        .poll(() =>
          page.evaluate(
            ({ x, z, yaw, floor }) => {
              const game = window.game;
              const delta = game.view - yaw;
              return (
                game.underground &&
                game.walkingOnGround &&
                Math.abs(game.height - floor) < 0.03 &&
                Math.hypot(game.player.x - x, game.player.z - z) < 0.1 &&
                Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) < 0.02
              );
            },
            { x, z, yaw, floor: tunnelFloor },
          ),
        )
        .toBe(true);
    });
  });
}

test("a cold guide request immediately after resume survives the queued dialog close", async ({
  page,
}) => {
  const game = new Game();
  const start = { x: 303.33446568, z: -153.99428453 };
  expect(game.teleport(start, facing(start.x, start.z), 0)).toBe(true);
  await seedSave(page, game.snapshot());
  await page.goto("/?prefetch=0");
  await expect(page.locator("#muralVisit")).toBeVisible({ timeout: 45000 });
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await page.locator("#pause").click();
  await expect(page.locator("#menu")).toBeVisible();
  // A fast key press can precede the next animation frame and its dialog close event.
  await page.evaluate(() => {
    document.getElementById("resume")!.click();
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyH", key: "h" }));
  });
  await expect(page.locator("#viewfinder")).toBeVisible({ timeout: 9000 });
  await expect(page.locator("#caption")).toContainText("厦大龙舟队");
});
