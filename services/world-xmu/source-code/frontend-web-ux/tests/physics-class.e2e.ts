import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { distance, Game, type Point } from "../src/pages/home/game";
import { physicsRoom, physicsSeat } from "../src/pages/home/physics-seat-plan";
import { apartments } from "../src/pages/home/public-places";
import { seedSave, stored } from "./local-progress";
import { walkControls } from "./walk-controls";

// 18-desk-look.json. The board-side crossing and aisle were verified with walking collisions.
const doorway = { x: 1119.08, z: -309 };
const crossingV = -10.1;
const {
  floorY,
  player: { seat, stand },
} = physicsSeat;
const visited = [0, 2, 11, 18];

function schoolCoordinates(point: Point) {
  const dx = point.x - apartments.x;
  const dz = point.z - apartments.z;
  const c = Math.cos(apartments.yaw);
  const s = Math.sin(apartments.yaw);
  return { u: dx * c - dz * s, v: dx * s + dz * c };
}

function observe(page: Page) {
  return page.evaluate(() => {
    const { game, walkCamera } = window;
    const { x, y, z } = walkCamera.position;
    return {
      player: { ...game.player },
      view: game.view,
      pitch: game.pitch,
      roomView: game.roomView,
      seated: game.seated,
      floor: game.footSupport?.floor,
      eye: { x, y, z },
      relocations: game.relocations,
      save: game.snapshot(),
    };
  });
}

async function shot(page: Page, info: TestInfo, name: string) {
  const path = info.outputPath(name + ".png");
  await page.screenshot({ path });
  await info.attach(name, { path, contentType: "image/png" });
}

for (const touch of [false, true]) {
  test.describe(touch ? "竖屏触控" : "桌面键鼠", () => {
    test.use({
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1360, height: 800 },
    });

    test("203 靠窗坐下、翻开练习册、订正并起身原路返回", async ({ page }, info) => {
      test.setTimeout(140000);
      const activate = (control: Locator) => (touch ? control.tap() : control.click());
      const yaw = -apartments.yaw;
      await seedSave(page, {
        ...new Game().snapshot(),
        player: { ...doorway, yaw },
        view: yaw,
        pitch: 0.1485,
        walkLevel: physicsRoom.floor,
        visited,
        furongTunnelCrossed: true,
      });
      await page.goto("/?prefetch=0&quality=" + (touch ? "low" : "high"));
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 45000,
      });
      await expect(page.locator("#english")).toContainText("203 教室");
      await expect.poll(async () => (await observe(page)).floor).toBe(physicsRoom.floor);
      const start = await observe(page);
      expect(distance(start.player, doorway)).toBeLessThan(0.12);
      expect(start.save.visited).toEqual(expect.arrayContaining(visited));
      expect(start.save.furongTunnelCrossed).toBe(true);

      const sit = page.locator("#physicsSit");
      const standUp = page.locator("#physicsStand");
      const book = page.locator("#physicsBook");
      const board = page.locator("#physicsBoard");
      const dialog = page.getByRole("dialog", { name: "位移与时间" });
      await expect(sit).toBeHidden();
      if (touch) await page.locator("#perspective").tap();
      else await page.keyboard.press("v");
      await expect.poll(async () => (await observe(page)).roomView).toBe(true);
      await shot(page, info, "reviewed-203-doorway");

      const move = await walkControls(page, apartments, touch);
      const aisleCoordinates = schoolCoordinates(stand);
      const entryCoordinates = schoolCoordinates(doorway);
      // Offset the walking helper's 0.24 m braking margin so it stops in reach of the seat.
      const pad = 0.18;
      await move("s", crossingV + pad);
      await move("d", aisleCoordinates.u + pad);
      await move("s", aisleCoordinates.v + pad);
      await expect(sit).toBeVisible();
      await expect(sit).toContainText("靠窗坐下");
      const aisle = await observe(page);
      expect(distance(aisle.player, stand)).toBeLessThan(0.42);
      expect(aisle.relocations).toBe(start.relocations);
      expect(aisle.save.visited).toEqual(start.save.visited);

      await activate(sit);
      await expect(standUp).toBeVisible();
      await expect(standUp).toContainText("起身");
      await expect.poll(async () => (await observe(page)).eye.y).toBeCloseTo(floorY + 1.22, 2);
      const seated = await observe(page);
      expect(seated.seated).toBe(true);
      expect(seated.relocations).toBe(aisle.relocations);
      expect(distance(seated.player, seat)).toBeLessThan(0.02);
      expect(distance(seated.eye, seat)).toBeLessThan(0.02);
      const savedAisle = {
        player: aisle.player,
        view: aisle.view,
        pitch: aisle.pitch,
        walkLevel: physicsRoom.floor,
        visited: start.save.visited,
        furongTunnelCrossed: true,
      };
      expect(seated.save).toMatchObject(savedAisle);
      await expect
        .poll(async () => (await stored(page))?.state, { timeout: 10000 })
        .toMatchObject(savedAisle);
      await expect(book).toContainText("看向练习册");
      await expect(page.locator("#stick")).toBeHidden();
      await shot(page, info, "seated-board");
      await activate(page.locator("#physicsWindow"));
      await shot(page, info, "seated-window");
      await activate(page.locator("#physicsPeer"));
      await shot(page, info, "seated-reader");

      await activate(book);
      await expect(book).toContainText("翻开练习册");
      await expect(dialog).toBeHidden();
      const bookView = await observe(page);
      expect(bookView.player).toEqual(seated.player);
      expect(bookView.pitch).toBeGreaterThan(seated.pitch + 0.2);
      await shot(page, info, "seated-book");
      await activate(book);
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText("203 教室 · 大学物理 · 游戏练习");
      await expect(dialog.getByRole("img", { name: "振子的位移随时间变化" })).toBeVisible();
      const firstChoice = "在正向最大位移处，暂时静止";
      await expect(dialog.getByRole("radio", { name: firstChoice })).toBeFocused();
      if (touch) await dialog.getByText(firstChoice, { exact: true }).tap();
      else await page.keyboard.press("Space");
      await expect(dialog.getByRole("radio", { name: firstChoice })).toBeChecked();
      const check = dialog.getByRole("button", { name: "检查答案" });
      const status = dialog.getByRole("status");
      await activate(check);
      await expect(status).toHaveAttribute("data-result", "retry");
      await expect(status).toContainText("曲线的最高点在第 0 秒");
      await shot(page, info, "exercise-retry");

      await activate(dialog.getByText("经过平衡位置，向负方向运动", { exact: true }));
      await activate(check);
      await expect(status).toHaveAttribute("data-result", "correct");
      await expect(status).toContainText("速度为负");
      await shot(page, info, "exercise-correct");
      if (touch) await dialog.getByRole("button", { name: "合上练习册" }).tap();
      else await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(page.locator("#menu")).toBeHidden();
      await expect(book).toBeFocused();
      const afterExercise = await observe(page);
      expect(afterExercise).toMatchObject({ seated: true, player: seated.player });
      expect(afterExercise.save).toMatchObject(savedAisle);

      await expect(board).toContainText("看向黑板");
      await activate(board);
      await expect(book).toContainText("看向练习册");
      await activate(standUp);
      await expect(sit).toBeVisible();
      await expect(standUp).toBeHidden();
      const standing = await observe(page);
      expect(standing).toMatchObject({
        seated: false,
        player: aisle.player,
        view: aisle.view,
        pitch: aisle.pitch,
        roomView: aisle.roomView,
        floor: physicsRoom.floor,
      });
      expect(standing.save).toMatchObject(savedAisle);
      await shot(page, info, "stood-at-aisle");

      await move("w", crossingV - pad);
      await move("a", entryCoordinates.u - pad);
      await move("w", entryCoordinates.v - pad);
      await expect(sit).toBeHidden();
      const returned = await observe(page);
      expect(distance(returned.player, doorway)).toBeLessThan(0.3);
      expect(returned.relocations).toBe(standing.relocations);
      expect(returned.save.visited).toEqual(start.save.visited);
      expect(returned.save.furongTunnelCrossed).toBe(true);
      await shot(page, info, "returned-203-doorway");
      await info.attach("203-poses-and-saves", {
        body: JSON.stringify({ start, aisle, seated, bookView, afterExercise, standing, returned }),
        contentType: "application/json",
      });
    });
  });
}

test("西门来访者可在 203 复制教室路线，再循指引到座位", async ({ page }, info) => {
  test.setTimeout(90000);
  const yaw = -apartments.yaw;
  await seedSave(page, {
    ...new Game().snapshot(),
    player: { ...doorway, yaw },
    view: yaw,
    pitch: 0.1485,
    walkLevel: physicsRoom.floor,
    visited,
    furongTunnelCrossed: true,
  });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    let calls = 0;
    Object.defineProperty(navigator, "clipboard", {
      value: {
        async writeText(text: string) {
          if (calls++) throw new DOMException("denied", "NotAllowedError");
          document.body.dataset.invitation = text;
        },
      },
    });
  });
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  const start = await observe(page);
  await page.locator("#physicsInvite").click({ timeout: 8000 });
  const modal = page.getByRole("dialog", { name: "厦园同行" });
  const copy = modal.getByRole("button", { name: "复制 203 教室邀请" });
  await copy.click();
  const shared = await page.locator("body").getAttribute("data-invitation");
  expect(shared).toContain("大学物理");
  expect(shared).toContain("曾厝垵学生公寓教学楼 2 楼 203 教室");
  expect(shared).toContain("海韵学生公寓西门");
  expect(shared).toContain("双塔拱门");
  expect(shared).toContain("中央楼梯");
  expect(shared).toContain("/?scene=haiyun-courts&angle=1");
  expect(shared).not.toContain("meet=");
  await copy.click();
  const manual = modal.getByRole("textbox", { name: "203 教室邀请内容" });
  await expect(manual).toBeFocused();
  await expect(manual).toHaveValue(shared!);
  await shot(page, info, "203-manual-invitation");
  await modal.getByRole("button", { name: "关闭厦园同行" }).click();
  await page.locator("#physicsRoute").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 12000 });
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  const samples: Awaited<ReturnType<typeof observe>>[] = [];
  await page.keyboard.down("w");
  try {
    await expect
      .poll(
        async () => {
          samples.push(await observe(page));
          return page.locator("#notice").textContent();
        },
        { intervals: [80], timeout: 15000 },
      )
      .toMatch(/已(到|抵达).*203 窗边座位/);
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await expect(page.locator("#physicsSit")).toBeVisible();
  // G eases the last few degrees of body rotation after braking.
  // Compare the pose before and after the seat at the same settled heading.
  await page.waitForFunction(
    () => {
      const game = window.game;
      return game.speed === 0 && game.view === game.player.yaw;
    },
    undefined,
    { timeout: 5000 },
  );
  const reached = await observe(page);
  expect(distance(reached.player, stand)).toBeLessThan(0.42);
  expect(reached.relocations).toBe(start.relocations);
  expect(samples.length).toBeGreaterThan(1);
  for (const sample of samples) {
    expect(sample.floor).toBe(2);
    expect(sample.relocations).toBe(start.relocations);
  }
  await page.keyboard.press("e");
  await expect(page.locator("#physicsStand")).toBeVisible();
  await page.keyboard.press("h");
  await expect(page.locator("#physicsBook")).toContainText("翻开练习册");
  await page.keyboard.press("h");
  await expect(page.getByRole("dialog", { name: "位移与时间" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("e");
  await expect(page.locator("#physicsSit")).toBeVisible();
  expect((await observe(page)).player).toEqual(reached.player);
  await info.attach("203-route", {
    body: JSON.stringify({ start, samples, reached }),
    contentType: "application/json",
  });
});
