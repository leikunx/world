import { expect, test, type Page } from "@playwright/test";
import { saveKey } from "../src/persistence";
import type { Pose } from "../src/geography";
import { assignment } from "../src/commute/jobs";
import { levelAt, commonView } from "../src/commute/levels";
import { offices, relative } from "../src/commute/offices";

const stage = (p: Page, name: string, timeout = 26000) =>
  expect(p.locator("#city")).toHaveAttribute("data-stage", name, { timeout });
const value = (p: Page, key: string) => p.locator("#city").getAttribute("data-" + key);
const pose = async (p: Page) => JSON.parse((await value(p, "pose"))!) as Pose & { height: number };
const act = (p: Page) => p.locator("#trip-action").click();
const other = (p: Page) => p.locator("#trip-other").click();
function monitor(page: Page) {
  const files: string[] = [],
    errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (req) => files.push(new URL(req.url()).pathname.split("/").at(-1)!));
  return {
    errors,
    has: (name: string) => files.some((f) => f.startsWith(name + "-") && f.endsWith(".js")),
  };
}
async function accelerate(page: Page) {
  await expect(page.locator("#trip-other")).toHaveText("快进");
  await other(page);
  await expect(page.locator("#trip-other")).toHaveText("4×");
  await other(page);
  await expect(page.locator("#trip-other")).toHaveText("12×");
}

test("cycling uses the dedicated model, yields to steering and reaches the park across the south bridge", async ({
  page,
}) => {
  test.setTimeout(265000);
  const trace = monitor(page);
  await page.goto("/?place=yinshanhu&prefetch=0");
  await stage(page, "origin");
  await page.locator("#commute").click();
  for (const name of ["metro", "rail-trip", "cycling", "bicycle", "office-visit", "workstation"])
    expect(trace.has(name), name).toBe(false);
  await page.locator('[data-method="cycle"]').click();
  await expect(page.locator('[data-to="ms-25"]')).toContainText("7.3 km");
  await page.locator('[data-to="ms-25"]').click();
  await stage(page, "cycle-board");
  expect(trace.has("cycling")).toBe(true);
  expect(trace.has("bicycle")).toBe(false);
  await act(page);
  await stage(page, "cycle");
  expect(await value(page, "travel")).toBe("cycle");
  expect(trace.has("bicycle")).toBe(true);
  expect(trace.has("travel")).toBe(false);
  const initial = await pose(page);
  await page.keyboard.down("w");
  try {
    await expect.poll(async () => initial.z - (await pose(page)).z).toBeGreaterThan(1);
  } finally {
    await page.keyboard.up("w");
  }
  await act(page);
  await expect(page.locator("#trip-action")).toHaveText("暂停");
  await page.keyboard.down("a");
  try {
    await expect(page.locator("#trip-action")).toHaveText("恢复领骑");
  } finally {
    await page.keyboard.up("a");
  }
  await other(page);
  await stage(page, "cycle-board");
  expect(await value(page, "travel")).toBe("walk");
  await act(page);
  await stage(page, "cycle");
  await act(page);
  await accelerate(page);
  await page.keyboard.press("m");
  await expect(page.locator("#atlas")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#trip-action")).toHaveText("领骑");
  const paused = await pose(page);
  await page.waitForTimeout(350);
  expect(await pose(page)).toEqual(paused);
  await act(page);
  await page.waitForFunction(
    () => {
      const q = JSON.parse(document.getElementById("city")!.dataset.pose!);
      return q.x > 8000 && q.x < 8570 && q.z > 7500 && q.z < 7800 && q.height > 1;
    },
    undefined,
    { timeout: 115000 },
  );
  await stage(page, "cycle-park", 130000);
  expect(trace.has("metro")).toBe(false);
  await act(page);
  await stage(page, "enter");
  expect(await value(page, "travel")).toBe("walk");
  expect(await value(page, "floor")).toBe("1F");
  expect(trace.has("workstation")).toBe(false);
  expect(trace.errors).toEqual([]);
});

test("a physical monitor accepts clicks and keys, and the player can change seats after standing", async ({
  page,
}) => {
  test.setTimeout(100000);
  await page.setViewportSize({ width: 1280, height: 720 });
  const trace = monitor(page);
  await page.goto("/?place=ms-25&prefetch=0");
  await stage(page, "enter");
  expect(trace.has("floor-art")).toBe(false);
  await other(page);
  await expect(page.locator(".floor-list button")).toHaveCount(9);
  await page.locator('[data-floor="4"]').click();
  await page.locator('[data-seat="D"]').click();
  await stage(page, "lift", 37000);
  await stage(page, "desk", 27000);
  expect(await value(page, "floor")).toBe("4F");
  expect(await value(page, "room")).toBe("新芽共创间");
  expect(trace.has("floor-art")).toBe(true);
  expect(trace.has("workstation")).toBe(false);
  await act(page);
  await stage(page, "seated");
  await expect(page.locator("#trip-action")).toBeEnabled();
  expect(trace.has("workstation")).toBe(true);
  // The first tab row on the actual perspective-projected monitor, below the HTML toolbar.
  await page.mouse.click(555, 260);
  await stage(page, "reading");
  expect(await value(page, "screen")).toBe("笔记");
  await page.keyboard.press("ArrowRight");
  expect(await value(page, "screen")).toBe("日程");
  await expect(page.locator("#screen-text")).toContainText("新芽共创间");
  await page.keyboard.press("Escape");
  await stage(page, "desk");
  await other(page);
  await page.locator('[data-seat="A"]').click();
  await expect(page.locator("#trip-info")).toContainText("A 座", { timeout: 21000 });
  await stage(page, "desk");
  await act(page);
  await stage(page, "seated");
  await expect(page.locator("#trip-action")).toBeEnabled();
  expect(await value(page, "seat")).toBe("A");
  await page.keyboard.press("t");
  await stage(page, "working");
  const l = levelAt("ms-25", 4)!;
  const { answer: correct, choices } = assignment(l, l.stations[0]!).job;
  await page.locator("#enlarge").click();
  await expect(page.locator("#screen-text")).toContainText("1. " + choices[0]);
  await expect(page.locator("#screen-text")).toContainText("2. " + choices[1]);
  await page.keyboard.press(String(2 - correct));
  await expect(page.locator("#city")).toHaveAttribute("data-work", "ms-25-retry");
  await page.keyboard.press(String(1 + correct));
  await stage(page, "done");
  await page.locator("#stand").click();
  await stage(page, "desk");
  await page.reload();
  await stage(page, "desk");
  expect((await pose(page)).level).toBe(4);
  expect(await value(page, "seat")).toBeNull();
  await other(page);
  await expect(page.locator('[data-seat="A"]')).toContainText("✓");
  await expect(page.locator('[data-seat="D"]')).not.toContainText("✓");
  await expect(page.locator('[data-floor="4"] i')).toHaveText("1/5");
  await page.locator("#exit-building").click();
  await stage(page, "back", 36000);
  expect((await pose(page)).level).toBeUndefined();
  expect(trace.errors).toEqual([]);
});

test("a floor visit faces its common area and the player can return there after working", async ({
  page,
}) => {
  test.setTimeout(118000);
  await page.setViewportSize({ width: 1280, height: 720 });
  const trace = monitor(page);
  const office = offices.zhongmeng;
  const room = levelAt(office.id, 5)!;
  const {
    stop,
    focus: [x, z],
  } = commonView(room);
  const verifyView = async () => {
    await stage(page, "floor", 34000);
    expect(await value(page, "room")).toBe(room.name);
    const current = await pose(page);
    const [u, v] = relative(current, office);
    expect(Math.hypot(u - stop[0], v - stop[1])).toBeLessThan(0.09);
    const yaw = office.angle + Math.atan2(x - u, v - z);
    expect(Math.cos(yaw - current.yaw)).toBeGreaterThan(0.999);
  };
  await page.goto("/?place=zhongmeng&prefetch=0");
  await stage(page, "enter");
  await other(page);
  await page.locator('[data-floor="5"]').click();
  await page.locator("#visit-floor").click();
  await stage(page, "lift", 42000);
  await verifyView();
  expect(trace.has("workstation")).toBe(false);
  await act(page);
  await stage(page, "desk");
  await act(page);
  await stage(page, "seated");
  await expect(page.locator("#trip-action")).toBeEnabled();
  await page.locator('[data-screen="日程"]').click();
  await expect(page.locator("#screen-text")).toContainText(room.name);
  await page.locator("#stand").click();
  await stage(page, "desk");
  await other(page);
  await expect(page.locator("#visit-floor")).toHaveText("逛本层公区");
  await page.locator("#visit-floor").click();
  await verifyView();
  expect(trace.errors).toEqual([]);
});

test.describe("touch travel", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("Zhongmeng basement dining, five time slots on a short screen and a return to the common area", async ({
    page,
  }) => {
    test.setTimeout(105000);
    const trace = monitor(page);
    const tap = (s: string) => page.locator(s).tap();
    await page.goto("/?place=zhongmeng&prefetch=0");
    await stage(page, "enter");
    await tap("#trip-other");
    await tap('[data-floor="-1"]');
    await expect(page.locator("#bay-info")).toContainText("下沉庭院");
    await tap("#visit-floor");
    const checkFloorActions = async () => {
      await expect(page.locator('#directions[data-stage="floor"]')).toBeVisible();
      const clear = await page.locator("#directions").evaluate((el) => {
        const card = el.getBoundingClientRect();
        const clearOf = (element: Element) => {
          const box = element.getBoundingClientRect();
          return (
            card.bottom <= box.top ||
            card.top >= box.bottom ||
            card.left >= box.right ||
            card.right <= box.left
          );
        };
        return (
          card.top >= innerHeight / 2 &&
          card.bottom <= innerHeight &&
          Array.from(document.querySelectorAll("#stick, #rides")).every(clearOf)
        );
      });
      expect(clear).toBe(true);
    };
    await stage(page, "floor", 55000);
    await checkFloorActions();
    expect(await value(page, "room")).toBe("庭院餐厅");
    expect(trace.has("workstation")).toBe(false);
    await tap("#trip-other");
    await tap('[data-seat="E"]');
    await stage(page, "desk");
    await tap("#trip-action");
    await stage(page, "seated");
    await expect(page.locator("#trip-action")).toBeEnabled();
    await tap("#enlarge");
    await tap('[data-screen="客流"]');
    await expect(page.locator("#screen-text")).toContainText("13 时");
    await page.setViewportSize({ width: 568, height: 320 });
    await expect
      .poll(() =>
        page.locator("#screen-text").evaluate((el) => {
          const panel = el.getBoundingClientRect();
          const top = document.querySelector("#computer-tools")!.getBoundingClientRect();
          const bottom = document.querySelector("#directions")!.getBoundingClientRect();
          return (
            panel.top > top.bottom &&
            panel.bottom < bottom.top &&
            el.scrollHeight <= el.clientHeight &&
            el.scrollWidth <= el.clientWidth
          );
        }),
      )
      .toBe(true);
    await tap("#stand");
    await stage(page, "desk");
    await tap("#trip-other");
    await tap("#visit-floor");
    await stage(page, "floor");
    await checkFloorActions();
    expect(await value(page, "floor")).toBe("B1");
    expect(trace.errors).toEqual([]);
  });

  test("Line 2 stops, keeps a safe surface save, and connects to the basement lift and PC", async ({
    page,
  }) => {
    test.setTimeout(235000);
    const trace = monitor(page);
    await page.goto("/?place=yinshanhu&prefetch=0");
    await stage(page, "origin");
    const tap = (s = "#trip-action") => page.locator(s).tap();
    await tap("#commute");
    await tap('[data-method="metro"]');
    await expect(page.locator('[data-to="ms-26"]')).toContainText("3 站");
    await expect(page.locator('[data-to="zhongmeng"]')).toContainText("2 站");
    await tap('[data-to="ms-26"]');
    await stage(page, "metro-access");
    expect(trace.has("metro")).toBe(true);
    expect(trace.has("rail-trip")).toBe(false);
    await tap();
    await accelerate(page);
    await stage(page, "metro-gate", 62000);
    await expect(page.locator("#trip-action")).toHaveText("进站");
    expect(trace.has("rail-trip")).toBe(true);
    await expect
      .poll(async () => page.evaluate((key) => localStorage.getItem(key), saveKey))
      .toBeTruthy();
    await tap();
    await stage(page, "metro-platform");
    expect((await pose(page)).height).toBe(-14);
    expect(await value(page, "station")).toBe("尹山湖");
    await tap();
    await stage(page, "metro-train");
    await tap();
    await expect(page.locator("#trip-action")).toHaveText("继续");
    const still = await pose(page);
    await page.waitForTimeout(330);
    expect(await pose(page)).toEqual(still);
    const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), saveKey);
    expect(saved.x).toBeLessThan(5812);
    expect(saved.under).toBeUndefined();
    await tap();
    for (const name of ["独墅湖南", "独墅湖邻里中心"]) {
      await stage(page, "metro-stop", 32000);
      expect(await value(page, "station")).toBe(name);
      await stage(page, "metro-train");
    }
    await stage(page, "metro-alight");
    expect(await value(page, "station")).toBe("月亮湾");
    await expect(page.locator("#trip-action")).toBeEnabled();
    await tap();
    await stage(page, "metro-exit");
    await tap();
    await stage(page, "metro-walk");
    expect(await value(page, "travel")).toBe("walk");
    const outside = await pose(page);
    expect(outside.x).toBeCloseTo(8970.877, 1);
    expect(outside.z).toBeCloseTo(5861.024, 1);
    await tap();
    await stage(page, "enter", 69000);
    await tap("#trip-other");
    await tap('[data-floor="-2"]');
    await tap('[data-seat="C"]');
    await stage(page, "lift");
    await stage(page, "desk", 28000);
    expect(await value(page, "floor")).toBe("B2");
    expect((await pose(page)).height).toBeCloseTo(-8.4, 2);
    await tap();
    await stage(page, "seated");
    await expect(page.locator("#trip-action")).toBeEnabled();
    await tap('[data-screen="客流"]');
    await stage(page, "reading");
    const text = page.locator("#screen-text");
    await expect(text).toContainText("示例数据");
    await tap("#enlarge");
    await expect(page.locator("#enlarge")).toHaveAttribute("aria-pressed", "true");
    const room = levelAt("ms-26", -2)!;
    const { values } = assignment(room, room.stations.find((s) => s.id === "C")!);
    const lines = (await text.innerText()).split("\n");
    expect(lines.slice(-5)).toEqual(values.map((n, i) => 9 + i + " 时　" + n + " 人"));
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [844, 390],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      const fit = await text.evaluate((node) => {
        const r = node.getBoundingClientRect();
        const header = document.querySelector("#computer-tools")!.getBoundingClientRect();
        const actions = document.querySelector("#directions")!.getBoundingClientRect();
        return (
          r.width >= 250 &&
          r.height >= 128 &&
          node.scrollWidth <= node.clientWidth &&
          header.bottom < r.top &&
          r.bottom < actions.top &&
          [header, r, actions].every((b) => b.left >= 0 && b.right <= innerWidth)
        );
      });
      expect(fit, width + " x " + height).toBe(true);
    }
    await tap('[data-screen="日程"]');
    await expect(text).toContainText(room.name);
    await tap("#enlarge");
    await expect(text).not.toHaveAttribute("data-large");
    await tap("#stand");
    await stage(page, "desk");
    await expect(text).toHaveCount(0);
    await page.reload();
    await stage(page, "desk");
    expect((await pose(page)).level).toBe(-2);
    for (const name of ["cycling", "bicycle", "travel"]) expect(trace.has(name), name).toBe(false);
    expect(trace.errors).toEqual([]);
  });
});

test("entering immediately on arrival keeps the floor view after the outdoor turn", async ({
  page,
}) => {
  test.setTimeout(85000);
  const trace = monitor(page);
  const office = offices["ms-26"];
  const level = levelAt(office.id, -1)!;
  const {
    focus: [x, z],
  } = commonView(level);
  await page.goto("/?place=ms-25&prefetch=0");
  await stage(page, "enter");
  await page.locator("#commute").click();
  await page.locator('[data-method="metro"]').click();
  await page.locator('[data-to="ms-26"]').click();
  await stage(page, "metro-walk");
  await act(page);
  await accelerate(page);
  // Begin the visit before the approach camera has settled at the curb.
  await page.waitForFunction(
    () => document.querySelector("#city")?.getAttribute("data-stage") === "enter",
  );
  await other(page);
  await page.locator('[data-floor="-1"]').click();
  await page.locator("#visit-floor").click();
  await stage(page, "lift", 37000);
  await stage(page, "floor");
  await page.waitForTimeout(850);
  const current = await pose(page);
  const [u, v] = relative(current, office);
  expect(await value(page, "floor")).toBe("B1");
  expect(Math.cos(office.angle + Math.atan2(x - u, v - z) - current.yaw)).toBeGreaterThan(0.999);
  expect(current.pitch).toBeCloseTo(-0.026, 2);
  expect(trace.has("rail-trip")).toBe(false);
  expect(trace.errors).toEqual([]);
});
