import { expect, test, type Page, type Route } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { seedSave, stored } from "./local-progress";

async function hold(page: Page, pattern: RegExp) {
  let accept!: (route: Route) => void;
  const pending = new Promise<Route>((resolve) => (accept = resolve));
  await page.route(pattern, (r) => accept(r), { times: 1 });
  return { pending };
}

test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

test.describe("touch lifecycle", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("simulated visibility changes release both hands and preserve the driver", async ({
    page,
  }) => {
    await seedSave(page, { ...new Game().snapshot(), carModel: "swift", visited: [0, 2] });
    await page.goto("/");
    const world = page.locator("#world");
    await expect(world).toHaveAttribute("data-car-model", "swift", { timeout: 15000 });
    await page.locator("#enter").tap();
    await expect(world).toHaveAttribute("data-travel", "car");
    const cdp = await page.context().newCDPSession(page);
    const stick = (await page.locator("#stick").boundingBox())!;
    const gas = (await page.locator("#gas").boundingBox())!;
    const brake = (await page.locator("#boost").boundingBox())!;
    const centre = (r: typeof gas) => ({ id: 2, x: r.x + r.width / 2, y: r.y + r.height / 2 });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [
        { id: 1, x: stick.x + stick.width * 0.27, y: stick.y + stick.height / 2 },
        centre(gas),
      ],
    });
    try {
      await page.waitForFunction(() => window.game.speed > 2 && window.game.steer < -0.2);
      await expect(page.locator("#gas")).toHaveClass(/held/);
      // Playwright emulates a focused tab even after bringToFront on a
      // second tab. Exercise the DOM handlers across two actual frames.
      const samples = await page.evaluate(async () => {
        const g = window.game;
        const sample = () => ({
          hidden: document.hidden,
          speed: g.speed,
          car: { ...g.car },
          driver: g.driving,
          model: g.carModel,
        });
        const frames = [];
        try {
          Object.defineProperty(document, "hidden", { configurable: true, value: true });
          document.dispatchEvent(new Event("visibilitychange"));
          frames.push(sample());
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
        } finally {
          Reflect.deleteProperty(document, "hidden");
          document.dispatchEvent(new Event("visibilitychange"));
        }
        return [...frames, sample()];
      });
      console.log("C24_SIMULATED_VISIBILITY", JSON.stringify(samples));
      expect(samples).toMatchObject([
        { hidden: true, driver: true, model: "swift" },
        { hidden: false, driver: true, model: "swift" },
      ]);
      expect(samples[0]!.car).toEqual(samples[1]!.car);
      await expect(page.locator("#gas")).not.toHaveClass(/held/);
      await expect(page.locator("#stick div")).toHaveCSS("transform", "none");
      await page.waitForFunction(
        (speed) => Math.abs(window.game.steer) < 0.01 && window.game.speed < speed,
        samples[0]!.speed,
        { timeout: 5000 },
      );
    } finally {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [centre(brake)],
    });
    await page.waitForFunction(() => window.game.speed === 0);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.locator("#enter").tap();
    await expect(world).toHaveAttribute("data-travel", "walk");
    await expect.poll(async () => (await stored(page))?.state?.carModel).toBe("swift");
    expect((await stored(page))?.state?.visited).toEqual(expect.arrayContaining([0, 2]));
  });
});

test("a delayed X switch cannot replace the car once its owner walks away", async ({ page }) => {
  const { pending } = await hold(page, /\/vehicle\.ts(?:\?.*)?$/);
  await page.goto("/");
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-car-model", "gt3", { timeout: 15000 });
  // The first frame can already show the car while the welcome screen
  // still consumes key presses. Send X once the game owns the keyboard.
  await expect(page.locator("#welcome")).toHaveCount(0);
  await expect(page.locator("#changeCar")).toBeVisible();
  await page.keyboard.press("x");
  await expect(page.locator("#changeCar")).toHaveAttribute("aria-busy", "true");
  const request = await pending;
  try {
    await expect(page.locator("#changeCar")).toBeDisabled();
    await page.keyboard.down("w");
    await expect(page.locator("#garageOpen")).toBeHidden();
    await page.waitForFunction(() => !window.game.canEnter);
  } finally {
    await page.keyboard.up("w");
    await request.continue();
  }
  await expect(page.locator("#changeCar")).toBeEnabled();
  await expect(world).toHaveAttribute("data-car-model", "gt3");
  expect(await page.evaluate(() => window.game.carModel)).toBe("gt3");
  await page.reload();
  await expect(world).toHaveAttribute("data-travel", "walk", { timeout: 15000 });
  expect((await stored(page))?.state?.carModel).toBe("gt3");
});

test("a moving driver resumes stationary at the final pagehide pose, including during a slow transfer", async ({
  page,
}) => {
  await seedSave(page, { ...new Game().snapshot(), carModel: "arcadia", visited: [0, 2] });
  await page.goto("/");
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-car-model", "arcadia", { timeout: 15000 });
  await page.keyboard.press("e");
  await expect(world).toHaveAttribute("data-travel", "car");
  await page.keyboard.press("v");
  await page.waitForFunction(() => window.game.hoodView);
  const { pending } = await hold(page, /\/garage-car\.ts(?:\?.*)?$/);
  await page.evaluate(() => {
    window.addEventListener(
      "pagehide",
      () => {
        const g = window.game;
        sessionStorage.setItem(
          "test.moving",
          JSON.stringify({ car: g.car, speed: g.speed, model: g.carModel }),
        );
      },
      { once: true },
    );
  });
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(() => window.game.speed > 4);
    await page.reload({ waitUntil: "commit" });
  } finally {
    await page.keyboard.up("w");
  }
  const late = await pending;
  try {
    await expect(world).toHaveAttribute("data-travel", "car", { timeout: 15000 });
    await expect(world).toHaveAttribute("data-car-preview", "arcadia");
    const before = await page.evaluate(() => JSON.parse(sessionStorage.getItem("test.moving")!));
    const record = await stored(page);
    const fresh = await page.evaluate(() => {
      const g = window.game;
      return {
        car: g.car,
        speed: g.speed,
        driver: g.driving,
        hood: g.hoodView,
        model: g.carModel,
        visited: [...g.visited],
      };
    });
    console.log("C24_MOVING", JSON.stringify({ before, fresh, revision: record?.revision }));
    expect(before.speed).toBeGreaterThan(4);
    expect(before.model).toBe("arcadia");
    expect(record?.state?.car).toEqual(before.car);
    expect(record?.state?.driving).toBe(true);
    expect(record?.state?.carModel).toBe("arcadia");
    expect(fresh).toMatchObject({
      car: before.car,
      speed: 0,
      driver: true,
      hood: true,
      model: "arcadia",
    });
    expect(fresh.visited).toEqual(expect.arrayContaining([0, 2]));
    await page.keyboard.down("w");
    try {
      await page.waitForFunction(() => window.game.speed > 1);
    } finally {
      await page.keyboard.up("w");
    }
  } finally {
    await late.continue();
  }
  await expect(world).toHaveAttribute("data-car-model", "arcadia");
  await expect(world).not.toHaveAttribute("data-car-preview", "arcadia");
  await expect(world).toHaveAttribute("data-travel", "car");
  await page.keyboard.down("Space");
  await page.waitForFunction(() => window.game.speed === 0);
  await page.keyboard.up("Space");
  await page.keyboard.press("e");
  await expect(world).toHaveAttribute("data-travel", "walk");
});

test.describe("returning driver at the nickname prompt", () => {
  test.use({
    storageState: { cookies: [], origins: [] },
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });

  test("the selected preview can drive before the detailed body has arrived", async ({ page }) => {
    const state = new Game().snapshot();
    const road = { x: -650, z: -514, yaw: 1.972 };
    await seedSave(page, {
      ...state,
      carModel: "astrag",
      car: road,
      view: road.yaw,
      driving: true,
    });
    const files: string[] = [];
    const kit = /\/garage-(?:car|design|panels)(?:\.ts|-[\w-]+\.js)(?:\?.*)?$/;
    const body = /\/garage-car(?:\.ts|-[\w-]+\.js)(?:\?.*)?$/;
    page.on("request", (request) => {
      if (kit.test(request.url())) files.push(request.url());
    });
    const { pending } = await hold(page, body);
    await page.goto("/?prefetch=0", { waitUntil: "commit" });
    const world = page.locator("#world");
    await expect(page.locator("#loadMessage")).toHaveText("校园已就绪，请确认昵称", {
      timeout: 30000,
    });
    expect(files).toEqual([]);
    await expect(world).toHaveAttribute("data-car-preview", "astrag");
    await page.getByLabel("游戏昵称").fill("白鹭洲");
    await page.getByLabel("游戏昵称").press("Enter");
    await expect.poll(() => files.filter((file) => body.test(file)).length).toBe(1);
    const request = await pending;
    try {
      await expect(world).toHaveAttribute("data-travel", "car");
      await expect(world).toHaveAttribute("data-car-preview", "astrag");
      await page.keyboard.down("w");
      try {
        await page.waitForFunction(() => window.game.speed > 1);
      } finally {
        await page.keyboard.up("w");
      }
      expect(await page.evaluate(() => window.game.carModel)).toBe("astrag");
    } finally {
      await request.continue();
    }
    await expect(world).toHaveAttribute("data-car-model", "astrag", { timeout: 15000 });
    await expect(world).not.toHaveAttribute("data-car-preview", "astrag");
    await expect(world).toHaveAttribute("data-travel", "car");
    expect(files.filter((file) => body.test(file))).toHaveLength(1);
    expect(await page.evaluate(() => window.game.car)).not.toEqual(road);
  });
});
