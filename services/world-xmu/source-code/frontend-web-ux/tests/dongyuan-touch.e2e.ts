import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { dongyuanCourt, dongyuanPoint } from "../src/pages/home/dongyuan-court";
import { Game } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

const portrait = { width: 390, height: 844 };
const landscape = { width: 844, height: 390 };
const court = (page: Page) => page.locator('section[aria-label="东苑网球场"]');
const action = (page: Page, name: string) => court(page).locator(`[data-tennis="${name}"]`);
const start = dongyuanPoint(0, 10.25);
const position = () => {
  const { player, relocations } = window.game;
  return { ...player, relocations };
};

async function walkToServe(page: Page) {
  const stick = page.locator("#stick");
  await expect(stick).toBeVisible();
  const box = (await stick.boundingBox())!;
  const session = await page.context().newCDPSession(page);
  const center = { id: 1, x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [center] });
  try {
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ ...center, y: center.y - 48 }],
    });
    await page.waitForFunction(
      ({ x, z }) => Math.hypot(window.game.player.x - x, window.game.player.z - z) < 0.42,
      dongyuanCourt.players[1],
      { timeout: 12000 },
    );
  } finally {
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await session.detach();
  }
  await page.waitForFunction(() => window.game.speed === 0);
}

function layout(page: Page) {
  return court(page).evaluate((panel) => {
    const rect = panel.getBoundingClientRect();
    const overlap = (box: DOMRect) =>
      Math.min(rect.right, box.right) - Math.max(rect.left, box.left) > 1 &&
      Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top) > 1;
    const visible = (element: Element) =>
      element.getClientRects().length > 0 && getComputedStyle(element).visibility === "visible";
    const named = (element: Element) =>
      element.id || element.getAttribute("aria-label") || element.textContent;
    const controls = [
      ...document.querySelectorAll("#stick, #actions button, #onlineDock button, #pause"),
    ].filter(visible);
    const covered = controls
      .filter((element) => overlap(element.getBoundingClientRect()))
      .map(named);
    const tooSmall = [...panel.querySelectorAll("button")]
      .filter(visible)
      .filter((button) => {
        const box = button.getBoundingClientRect();
        return box.width < 44 || box.height < 44;
      })
      .map(named);
    const inaccessible = [...panel.querySelectorAll("button:enabled"), ...controls]
      .filter(visible)
      .filter((element) => {
        const box = element.getBoundingClientRect();
        const center = document.elementFromPoint(
          box.left + box.width / 2,
          box.top + box.height / 2,
        );
        return !center || !element.contains(center);
      })
      .map(named);

    const { game, walkCamera } = window;
    const p = game.player;
    const feet = [-0.16, 0, 0.16].map((width) => {
      const projected = walkCamera.position
        .clone()
        .set(p.x + Math.cos(p.yaw) * width, game.height + 0.05, p.z + Math.sin(p.yaw) * width)
        .project(walkCamera);
      return {
        x: ((1 + projected.x) * innerWidth) / 2,
        y: ((1 - projected.y) * innerHeight) / 2,
        z: projected.z,
      };
    });
    return {
      covered,
      tooSmall,
      inaccessible,
      panelInView:
        rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight,
      feetInView: feet.every(
        ({ x, y, z }) => x > 0 && y > 0 && x < innerWidth && y < innerHeight && Math.abs(z) < 1,
      ),
      feetCovered: feet.some(
        ({ x, y }) => x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom,
      ),
      feet,
      panel: rect.toJSON(),
    };
  });
}

async function inspect(page: Page, info: TestInfo, name: string) {
  await expect(court(page)).toBeInViewport({ ratio: 1 });
  await expect
    .poll(() => layout(page), { message: name })
    .toMatchObject({
      covered: [],
      tooSmall: [],
      inaccessible: [],
      panelInView: true,
      feetInView: true,
      feetCovered: false,
    });
  await info.attach(name, {
    body: JSON.stringify(await layout(page)),
    contentType: "application/json",
  });
  await page.screenshot({ path: info.outputPath(name + ".png"), scale: "css" });
}

async function serve(page: Page, aim: "left" | "right") {
  const target = court(page).locator(`[data-aim="${aim}"]`);
  await target.tap();
  await expect(target).toHaveAttribute("aria-pressed", "true");
  const strike = action(page, "strike");
  await expect(strike).toBeEnabled();
  await expect(strike).toContainText("发球");
  await strike.tap();
  await expect(court(page).locator(".dongyuan-tennis-score")).toHaveText("连击 1 · 最高 1");
}

test.use({ viewport: portrait, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });

test("12-B 网球触屏横竖屏都可入位、选落点和发球，暂停或结束回原地", async ({ page }, info) => {
  test.setTimeout(95000);
  const yaw = -dongyuanCourt.yaw;
  await seedSave(page, {
    ...new Game().snapshot(),
    player: { ...start, yaw },
    view: yaw,
    pitch: 0.14,
  });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("body")).toHaveClass(/mobile/);
  await expect(action(page, "practice")).toBeVisible({ timeout: 12000 });
  const from = await page.evaluate(position);
  await action(page, "practice").tap();
  await expect(action(page, "strike")).toBeDisabled();
  await walkToServe(page);
  const at = await page.evaluate(position);
  expect(Math.hypot(at.x - from.x, at.z - from.z)).toBeGreaterThan(2.5);
  expect(at.relocations).toBe(from.relocations);
  await inspect(page, info, "tennis-touch-portrait");
  await serve(page, "left");

  await page.getByRole("button", { name: "暂停", exact: true }).tap();
  await expect(page.locator("#menu")).toBeVisible();
  await expect(court(page)).toBeHidden();
  await page.locator("#resume").tap();
  await expect(action(page, "practice")).toBeVisible();
  await expect(action(page, "strike")).toBeHidden();
  expect(await page.evaluate(position)).toEqual(at);

  await page.setViewportSize(landscape);
  await action(page, "practice").tap();
  await expect(page.locator("#target")).toBeHidden();
  await inspect(page, info, "tennis-touch-landscape");
  await serve(page, "right");
  await action(page, "exit").tap();
  await expect(page.locator("#target")).toBeVisible();
  await expect(action(page, "practice")).toBeVisible();
  await expect(action(page, "strike")).toBeHidden();
  expect(await page.evaluate(position)).toEqual(at);
  expect(await page.pageErrors()).toEqual([]);
});
