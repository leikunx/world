import { expect, test, type Page, type Route } from "@playwright/test";
import { spawn } from "../src/pages/home/geography";
import { cars } from "../src/pages/home/cars";
import { carEditions, type CarModel } from "../../backend-service/save";
import { stored } from "./local-progress";

const body = /\/garage-car(?:\.ts|-[\w-]+\.js)(?:\?.*)?$/;
const gate = async (page: Page) => {
  await page.goto("/");
  await expect(page.locator("#world")).toHaveAttribute("data-car-model", "gt3", { timeout: 15000 });
  await expect(page.locator("#welcome")).toHaveCount(0);
  await expect(page.locator("#garageOpen")).toBeVisible();
};
const inspect = async (page: Page, id: CarModel) => {
  await page.locator(`#garage [data-car="${id}"]`).click();
  await expect(page.locator("#garage h3")).toHaveText(cars[id].label);
  await expect(page.locator("#garage .take")).toBeEnabled();
};
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

test("the first E after a displayed X switch boards the selected body, even before the next frame", async ({
  page,
}) => {
  await gate(page);
  const world = page.locator("#world");
  // Watch the label itself. Waiting for a rendered frame here can mask a
  // race between a HUD change and attachment of the ready-to-drive car.
  for (const model of ["electric", "gt3", "electric", "gt3"] as const) {
    const previous = await page.locator("#carName").textContent();
    const changed = page.evaluate(
      (previous) =>
        new Promise((resolve) => {
          const name = document.getElementById("carName")!;
          const check = () => {
            if (name.textContent === previous) return;
            observer.disconnect();
            resolve({
              label: name.textContent,
              selected: window.game.carModel,
              body: document.getElementById("world")!.dataset.carModel,
            });
          };
          const observer = new MutationObserver(check);
          observer.observe(name, { childList: true, subtree: true, characterData: true });
          check();
        }),
      previous,
    );
    await page.keyboard.press("x");
    const observed = await changed;
    await page.keyboard.press("e");
    const result = await page.evaluate(() => ({
      driving: window.game.driving,
      notice: document.getElementById("notice")?.textContent,
    }));
    console.log("switch and board", observed, result);
    expect.soft(observed).toEqual({ label: cars[model].label, selected: model, body: model });
    expect(result.driving).toBe(true);
    await expect(world).toHaveAttribute("data-travel", "car");
    await page.keyboard.press("e");
    await expect(world).toHaveAttribute("data-travel", "walk");
  }
});

test("cancel during the first garage download immediately returns both controls", async ({
  page,
}) => {
  const moduleURL = /\/garage(?:\.ts|-[\w-]+\.js)(?:\?.*)?$/;
  let hold!: (route: Route) => void;
  const pending = new Promise<Route>((resolve) => (hold = resolve));
  await page.route(moduleURL, (r) => hold(r));
  await gate(page);
  await page.keyboard.press("j");
  const slow = await pending;
  const garage = page.locator("#garage");
  await expect(garage).toContainText("正在打开车库");
  await garage.getByRole("button", { name: "取消" }).click();
  try {
    await expect(garage).toHaveCount(0);
    await expect(page.locator("#garageOpen")).toBeEnabled();
    await expect(page.locator("#changeCar")).toBeEnabled();
    await page.keyboard.press("x");
    await expect(page.locator("#world")).toHaveAttribute("data-car-model", "electric");
  } finally {
    await slow.continue();
  }
  await page.keyboard.press("j");
  await expect(page.locator("#garage .identity h3")).toHaveText(cars.electric.label);
  await expect(page.locator("#garage[open]")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(garage).toHaveCount(0);
});

test("a direct garage visit is lazy, previews the actual car, cancels without changing the save and remembers a driver's seat", async ({
  page,
}) => {
  let loads = 0;
  page.on("request", (r) => {
    if (body.test(r.url())) loads++;
  });
  await gate(page);
  const world = page.locator("#world");
  expect(loads).toBe(0);
  await page.keyboard.press("j");
  await expect(page.locator("#garage [data-car]")).toHaveCount(26);
  await inspect(page, "solis");
  expect(loads).toBe(1);
  const pixels = () =>
    page.locator("#garage canvas").evaluate((node: HTMLCanvasElement) => {
      const raw = node.getContext("2d")!.getImageData(0, 0, node.width, node.height).data;
      let count = 0,
        hash = 0;
      for (let i = 3; i < raw.length; i += 16)
        if (raw[i]! > 128) {
          count++;
          hash = (hash * 31 + raw[i - 1]!) | 0;
        }
      return { count, hash };
    });
  const view = await pixels();
  expect(view.count).toBeGreaterThan(500);
  await page.getByRole("button", { name: "车尾", exact: true }).click();
  await expect.poll(async () => (await pixels()).hash).not.toBe(view.hash);
  await page.keyboard.press("e");
  await page.keyboard.press("Escape");
  await expect(page.locator("#garage")).toHaveCount(0);
  await expect(world).toHaveAttribute("data-travel", "walk");
  await expect(world).toHaveAttribute("data-car-model", "gt3");
  await page.locator("#garageOpen").click();
  await inspect(page, "gale");
  await page.locator("#garage .take").click();
  await expect(world).toHaveAttribute("data-car-model", "gale");
  await expect(page.locator("#carName")).toHaveText(cars.gale.label);
  await expect.poll(async () => (await stored(page))?.state?.carModel).toBe("gale");
  expect((await stored(page))?.state?.car).toEqual(spawn.car);
  await page.keyboard.press("e");
  await expect(world).toHaveAttribute("data-travel", "car");
  await expect(page.locator("#garageOpen")).toBeHidden();
  await page.keyboard.press("v");
  await expect.poll(async () => (await stored(page))?.state?.hoodView).toBe(true);
  await page.reload();
  await expect(world).toHaveAttribute("data-car-model", "gale", { timeout: 15000 });
  await expect(world).toHaveAttribute("data-travel", "car");
  await expect(page.locator("#perspective")).toContainText("跟车视角");
  await page.keyboard.press("e");
  await expect(page.locator("#garageOpen")).toBeVisible();
});

test("leaving a car hands the view control back to walking and then to the bike", async ({
  page,
}) => {
  await gate(page);
  const world = page.locator("#world");
  const view = page.locator("#perspective");
  const saved = () => page.evaluate(() => window.game.snapshot());
  await page.keyboard.press("e");
  await expect(world).toHaveAttribute("data-travel", "car");
  await page.keyboard.press("v");
  await expect(view).toContainText("跟车视角");
  expect(await saved()).toMatchObject({ driving: true, hoodView: true });

  await page.keyboard.press("e");
  await expect(world).toHaveAttribute("data-travel", "walk");
  await expect(view).toBeVisible();
  await expect(view).toContainText("第一人称");
  await view.click();
  await expect(view).toContainText("第三人称");
  const walking = await saved();
  expect(walking.roomView).toBe(true);
  expect(walking).not.toHaveProperty("hoodView");
  expect(walking).not.toHaveProperty("firstPerson");
  await page.keyboard.press("v");
  await expect(view).toContainText("第一人称");
  expect(await saved()).not.toHaveProperty("roomView");

  await page.keyboard.press("b");
  await expect(world).toHaveAttribute("data-travel", "bike");
  await expect(view).toContainText("第一人称");
  await page.keyboard.press("v");
  await expect(view).toContainText("第三人称");
  const bike = await saved();
  expect(bike).toMatchObject({ biking: true, firstPerson: true });
  expect(bike).not.toHaveProperty("roomView");
  expect(bike).not.toHaveProperty("hoodView");
  await page.keyboard.press("b");
  await expect(world).toHaveAttribute("data-travel", "walk");
  await expect(view).toContainText("第一人称");
  await page.keyboard.press("e");
  await expect(world).toHaveAttribute("data-travel", "car");
  await expect(view).toContainText("车头视角");
  const returned = await saved();
  expect(returned).not.toHaveProperty("firstPerson");
  expect(returned).not.toHaveProperty("roomView");
  expect(returned).not.toHaveProperty("hoodView");
});

test("changing category never confirms a hidden car, including after a slow preview", async ({
  page,
}) => {
  let hold!: (route: Route) => void;
  const pending = new Promise<Route>((resolve) => (hold = resolve));
  await page.route(body, (r) => hold(r));
  await gate(page);
  await page.keyboard.press("j");
  const garage = page.locator("#garage");
  const chosen = garage.locator("[data-car][aria-pressed=true]");
  await garage.locator("[data-car=solis]").click();
  const request = await pending;
  try {
    await garage.getByRole("button", { name: "超跑", exact: true }).click();
    await expect(garage.locator("[data-car]:visible")).toHaveCount(6);
    await expect(chosen).toBeVisible();
    await expect(chosen).toHaveAttribute("data-car", "gale");
    await expect(garage.locator(".take")).toBeDisabled();
  } finally {
    await request.continue();
  }
  await expect(garage.locator(".take")).toBeEnabled();
  await expect(garage.locator("h3")).toHaveText(cars.gale.label);
  await chosen.focus();
  for (const [key, id] of [
    ["End", "pulsar"],
    ["Home", "gale"],
    ["ArrowDown", "zenit"],
    ["ArrowLeft", "rift"],
  ] as const) {
    await page.keyboard.press(key);
    await expect(chosen).toHaveAttribute("data-car", id);
    await expect(chosen).toBeFocused();
  }
  await garage.getByRole("button", { name: "全部", exact: true }).click();
  await expect(chosen).toHaveAttribute("data-car", "rift");
  await expect(chosen).toBeInViewport({ ratio: 0.95 });
  await garage.locator(".take").click();
  await expect(page.locator("#world")).toHaveAttribute("data-car-model", "rift");
  await expect.poll(async () => (await stored(page))?.state?.carModel).toBe("rift");
});

test("a late preview cannot replace the parked car after Escape and boarding", async ({ page }) => {
  let hold!: (route: Route) => void;
  const pending = new Promise<Route>((resolve) => (hold = resolve));
  await page.route(body, (r) => hold(r));
  await gate(page);
  await page.keyboard.press("j");
  await page.locator("#garage [data-car=rift]").click();
  const request = await pending;
  await expect(page.locator("#garage .take")).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(page.locator("#garage")).toHaveCount(0);
  await page.keyboard.press("e");
  await request.continue();
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-travel", "car");
  await page.keyboard.press("e");
  await page.keyboard.press("j");
  await inspect(page, "astrag");
  await page.locator("#garage .cancel").click();
  await expect(world).toHaveAttribute("data-car-model", "gt3");
});

test("a failed garage download leaves the parked car intact and the retry works without a reload", async ({
  page,
}) => {
  let failed = 0;
  await page.route(body, (r) => {
    failed++;
    return r.abort("failed");
  });
  await gate(page);
  const world = page.locator("#world");
  await page.keyboard.press("j");
  await page.locator("#garage [data-car=astrag]").click();
  const retry = page.locator("#garage .retry");
  await expect(retry).toBeVisible();
  expect(failed).toBeGreaterThan(0);
  await expect(world).toHaveAttribute("data-car-model", "gt3");
  await expect(page.locator("#garage .take")).toBeDisabled();
  await expect(page.locator("#garage output")).toContainText("已保留原车");
  await page.unroute(body);
  await retry.click();
  await expect(page.locator("#garage .take")).toBeEnabled({ timeout: 8000 });
  await page.locator("#garage .take").click();
  await expect(world).toHaveAttribute("data-car-model", "astrag");
  await page.keyboard.press("e");
  await expect(world).toHaveAttribute("data-travel", "car");
});

test("all 24 editions can be selected and entered in the running scene", async ({ page }) => {
  test.setTimeout(90000);
  await gate(page);
  const world = page.locator("#world");
  for (const id of carEditions) {
    await page.keyboard.press("j");
    await inspect(page, id);
    await page.locator("#garage .take").click();
    await expect(world).toHaveAttribute("data-car-model", id);
    await expect(page.locator("#carName")).toHaveText(cars[id].label);
    await page.keyboard.press("e");
    await expect(world).toHaveAttribute("data-travel", "car");
    await page.keyboard.press("e");
    await expect(page.locator("#garageOpen")).toBeVisible();
  }
});

test.describe("mobile garage", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } });
  test("touch filters keep the preview, choice and parked car separate", async ({ page }) => {
    await gate(page);
    await page.locator("#garageOpen").tap();
    const garage = page.locator("#garage");
    const chosen = garage.locator("[data-car][aria-pressed=true]");
    for (const [group, id] of [
      ["豪华", "meridian"],
      ["敞篷", "alba"],
      ["双门", "astrag"],
      ["超跑", "gale"],
    ] as const) {
      await garage.getByRole("button", { name: group, exact: true }).tap();
      await expect(chosen).toBeInViewport({ ratio: 0.95 });
      await expect(chosen).toHaveAttribute("data-car", id);
      await expect(garage.locator("h3")).toHaveText(cars[id].label);
      await expect(garage.locator(".take")).toBeEnabled();
      await expect(page.locator("#world")).toHaveAttribute("data-car-model", "gt3");
    }
    await garage.locator("[data-car=pulsar]").tap();
    await garage.getByRole("button", { name: "全部", exact: true }).tap();
    await expect(chosen).toBeInViewport({ ratio: 0.95 });
    await expect(chosen).toHaveAttribute("data-car", "pulsar");
    await garage.locator(".cancel").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-car-model", "gt3");
  });
  test("touch, scroll, rotate, choose, board and exit", async ({ page }) => {
    await gate(page);
    const world = page.locator("#world");
    for (const [width, height, id] of [
      [320, 568, "swift"],
      [667, 375, "meridian"],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.locator("#garageOpen").tap();
      await page.locator(`#garage [data-car="${id}"]`).tap();
      await expect(page.locator("#garage .take")).toBeEnabled();
      await page.locator("#garage .take").tap();
      await expect(world).toHaveAttribute("data-car-model", id);
      await page.locator("#enter").tap();
      await expect(world).toHaveAttribute("data-travel", "car");
      await page.locator("#enter").tap();
      await expect(world).toHaveAttribute("data-travel", "walk");
    }
  });

  test("on rotation the selected car, angles and confirmation remain reachable", async ({
    page,
  }) => {
    await gate(page);
    await page.locator("#garageOpen").tap();
    const garage = page.locator("#garage");
    await garage.locator("[data-car=arcadia]").tap();
    await expect(garage.locator(".take")).toBeEnabled();
    for (const [width, height] of [
      [320, 568],
      [667, 312],
      [568, 320],
      [390, 844],
      [844, 390],
      [320, 330],
      [360, 320],
      [320, 312],
      [480, 255],
      [460, 284],
      [768, 1024],
      [1024, 768],
    ] as const) {
      await page.setViewportSize({ width, height });
      await garage.getByRole("button", { name: "侧面", exact: true }).tap();
      await page.waitForFunction(() => {
        const image = document.querySelector<HTMLCanvasElement>("#garage canvas")!;
        return Math.abs(image.width / image.height - image.clientWidth / image.clientHeight) < 0.1;
      });
      const report = await garage.evaluate((panel) => {
        const buttons = panel.querySelectorAll<HTMLButtonElement>(
          ".angles button,.filters button,.dismiss,.take,.cancel",
        );
        const missed = [...buttons].filter((b) => {
          const r = b.getBoundingClientRect();
          return !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        });
        const c = panel.querySelector("canvas")!;
        const list = panel.querySelector(".inventory")!;
        const pressed = list.querySelector<HTMLButtonElement>("[aria-pressed=true]")!;
        const a = list.getBoundingClientRect();
        const b = pressed.getBoundingClientRect();
        return {
          width: innerWidth,
          height: innerHeight,
          canvas: [c.clientWidth, c.clientHeight],
          id: pressed.dataset.car,
          inView: Math.round(Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)),
          missed: missed.map((button) => button.textContent),
          overflow: panel.scrollWidth - panel.clientWidth,
        };
      });
      console.log("C24_ROTATION", JSON.stringify(report));
      expect.soft(report.missed).toEqual([]);
      expect.soft(report.id).toBe("arcadia");
      expect.soft(report.overflow).toBeLessThanOrEqual(1);
      expect.soft(report.inView).toBeGreaterThanOrEqual(32);
      expect.soft(report.canvas[1]).toBeGreaterThanOrEqual(48);
    }
    await garage.locator(".take").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-car-model", "arcadia");
  });
});
