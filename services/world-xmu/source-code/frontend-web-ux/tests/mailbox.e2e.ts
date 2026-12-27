import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

const approach = { x: -1144.12, z: -340.43 };
const booth = (page: Page) => page.locator('#target[data-route="mailbox"]');
const dialog = (page: Page) => page.getByRole("dialog", { name: "厦大信箱" });
const status = (page: Page) => page.locator("#mailboxStatus");

async function startAtMailbox(page: Page) {
  const game = new Game();
  expect(game.walkTo(approach, -0.35, 0)).toBe(true);
  await seedSave(page, game.snapshot());
  await page.goto("/?quality=balanced&prefetch=0");
  await page.waitForFunction(() => !!window.game?.player);
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
}

async function openMailbox(page: Page, touch = false) {
  await expect(booth(page)).toBeVisible();
  if (touch) await booth(page).tap();
  else await page.keyboard.press("g");
  await expect(dialog(page)).toBeVisible();
}

function position(page: Page) {
  return page.evaluate(() => {
    const { x, z } = window.game.player;
    return { x, z, relocations: window.game.relocations };
  });
}

function previewHash(page: Page) {
  return page.locator("#mailboxImage").evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    const bytes = await (await fetch(image.src)).arrayBuffer();
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
  });
}

test("a personal campus photograph survives reload, gives walking directions and can be removed", async ({
  page,
}) => {
  test.setTimeout(120000);
  await startAtMailbox(page);
  await openMailbox(page);
  await expect(dialog(page)).toContainText("仅保存在此浏览器");
  await expect(status(page)).toContainText("在「校园取景」保存一张");
  await expect(page.locator("#mailboxSave")).toBeHidden();
  const before = await position(page);
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  await expect(booth(page)).toBeFocused();
  expect(await position(page)).toEqual(before);

  await page.locator("#pause").click();
  await page.locator("#photos").click();
  await page.locator("#placeStudy").selectOption("scene-yifu");
  await page.locator("#nextView").click();
  await expect(page.locator("#caption")).toContainText("2 / 4");
  await expect(page.locator("#sceneName")).toHaveText("逸夫楼");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#savePhoto").click(),
  ]);
  const bytes = await readFile((await download.path())!);
  const hash = createHash("sha256").update(bytes).digest("hex");
  await page.locator("#endView").click();
  await openMailbox(page);
  await expect(page.locator("#mailboxPlace")).toHaveText("逸夫楼");
  expect(await previewHash(page)).toBe(hash);

  const note = "下次再来看逸夫楼。";
  await page.locator("#mailboxNote").fill(note);
  await page.evaluate(() => {
    const add = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function (this: IDBObjectStore, ...args) {
      if (this.transaction.db.name === "siming-mailbox")
        throw new DOMException("Storage full", "QuotaExceededError");
      return add.apply(this, args);
    };
    window.addEventListener(
      "mailbox-test-restore-storage",
      () => {
        IDBObjectStore.prototype.add = add;
      },
      { once: true },
    );
  });
  await page.locator("#mailboxSave").click();
  await expect(status(page)).toContainText("明信片未保存");
  await expect(page.locator("#mailboxNote")).toHaveValue(note);
  await expect(page.locator("#mailboxRevisit")).toBeHidden();
  expect(await previewHash(page)).toBe(hash);
  await page.locator("#mailboxClose").click();
  await openMailbox(page);
  await expect(page.locator("#mailboxNote")).toHaveValue(note);
  await page.evaluate(() => window.dispatchEvent(new Event("mailbox-test-restore-storage")));
  await page.locator("#mailboxSave").click();
  await expect(status(page)).toHaveText("明信片已保存。");
  await expect(page.locator("#mailboxMessage")).toHaveText(note);

  await page.reload();
  await openMailbox(page);
  await expect(page.locator("#mailboxMessage")).toHaveText(note);
  expect(await previewHash(page)).toBe(hash);
  const reloaded = await position(page);
  await page.locator("#mailboxRevisit").click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.locator("#notice")).toContainText("指向 · 逸夫楼");
  await expect(page.locator("#target")).toHaveAttribute("data-route", "ready");
  await expect(page.locator("#target")).toContainText("逸夫楼");
  expect(await position(page)).toEqual(reloaded);
  await page.locator("#pause").click();
  await page.getByRole("button", { name: "取消导航" }).click();
  await openMailbox(page);

  await page.locator("#mailboxRemove").click();
  await expect(page.locator("#mailboxKeep")).toBeFocused();
  await page.locator("#mailboxKeep").click();
  await expect(page.locator("#mailboxMessage")).toHaveText(note);
  await page.locator("#mailboxRemove").click();
  await page.locator("#mailboxDelete").click();
  await expect(status(page)).toHaveText("明信片已删除。");
  await expect(page.locator("#mailboxImage")).toBeHidden();
  await page.reload();
  await openMailbox(page);
  await expect(status(page)).toContainText("在「校园取景」保存一张");
  await expect(page.locator("#mailboxRevisit")).toBeHidden();
});

test.describe("narrow touch screen", () => {
  test.use({ viewport: { width: 320, height: 480 }, isMobile: true, hasTouch: true });

  test("can open and leave the mailbox when browser storage cannot be read", async ({ page }) => {
    test.setTimeout(75000);
    await page.addInitScript(() => {
      const open = IDBFactory.prototype.open;
      IDBFactory.prototype.open = function (this: IDBFactory, name, version) {
        if (name === "siming-mailbox") throw new DOMException("Storage denied", "SecurityError");
        return open.call(this, name, version);
      };
    });
    await startAtMailbox(page);
    const before = await position(page);
    await openMailbox(page, true);
    await expect(status(page)).toHaveText("无法读取此浏览器的信箱。");
    await expect(page.locator("#mailboxClose")).toBeInViewport();
    await expect(page.locator("#mailboxSave")).toBeHidden();
    await page.locator("#mailboxClose").tap();
    await expect(dialog(page)).toBeHidden();
    await expect(booth(page)).toBeFocused();
    expect(await position(page)).toEqual(before);
  });
});
