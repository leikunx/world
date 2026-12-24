import { expect, test, type Page } from "@playwright/test";

// A clear patch of East Plaza. Its bearing is deliberately off both axes.
const plaza = "pose=118,0,-37,0.84,1.21,80&labels=0&prefetch=0";
const world = (page: Page) => page.locator("#world");
async function open(page: Page, path: string, model = "white") {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(path);
  await expect(world(page)).toHaveAttribute("data-model", model, { timeout: 16000 });
  await expect(page.locator("#boot")).toHaveCount(0);
}
async function checkArrival(page: Page, flight: boolean) {
  await expect(world(page)).toHaveAttribute("data-mode", flight ? "flight" : "walk", {
    timeout: 16000,
  });
  await expect(world(page)).toHaveAttribute(
    "data-position",
    "118.00,-37.00," + (flight ? "18" : "0") + ".00",
  );
  await expect(world(page)).toHaveAttribute("data-heading", "-0.840");
}

test("sky ground picking adjusts only the temporary point and loads the walker on confirmation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const walked: string[] = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (/\/(game|navigation|landing)(?:-.*\.js|\.ts)$/.test(path)) walked.push(path);
  });
  await open(page, "/sky-view?" + plaza);
  const saved = () => page.evaluate(() => JSON.stringify(localStorage));
  const state = await saved(),
    url = page.url(),
    pose = await world(page).getAttribute("data-pose");
  const land = page.locator("#landHere");
  await page.keyboard.press("g");
  await expect(land).toBeFocused();
  await expect(land).toHaveAttribute("href", "/?land=118,-37,-0.84");
  await page.keyboard.press("ArrowRight");
  await expect(land).not.toHaveAttribute("href", "/?land=118,-37,-0.84");
  await page.keyboard.press("Escape");
  await expect(page.locator("#groundPicker")).toBeHidden();
  await page.mouse.click(720, 450);
  await expect(land).toHaveAttribute("href", "/?land=118,-37,-0.84");
  await expect(world(page)).toHaveAttribute("data-pose", pose!);
  expect(await saved()).toBe(state);
  expect(page.url()).toBe(url);
  expect(walked).toEqual([]);
  await land.click();
  await checkArrival(page, false);
});

test.describe("compact sky controls", () => {
  test.use({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
  test("the sandbox supports tap, reposition, cancel and fly with an unchanged bearing", async ({
    page,
  }) => {
    await open(page, "/sky_view?mode=sandsandbox&" + plaza, "sandbox");
    await page.locator("#sky-more").tap();
    await page.getByRole("button", { name: "自选落点" }).tap();
    const fly = page.locator("#flyHere");
    await expect(fly).toHaveAttribute("href", "/?fly=118,-37,-0.84");
    const pin = await page.locator("#landingPin").boundingBox();
    const x = pin!.x + pin!.width / 2,
      y = pin!.y + pin!.height / 2;
    for (const [a, b] of [
      [14, 15],
      [307, 548],
    ] as const) {
      await page.touchscreen.tap(a, b);
      await expect(fly).not.toHaveAttribute("href", "/?fly=118,-37,-0.84");
      await expect(page.locator("#landingMenu")).toBeInViewport({ ratio: 1 });
    }
    await page.locator("#cancelPoint").tap();
    await expect(page.locator("#sky-more")).toBeVisible();
    await page.touchscreen.tap(x, y);
    await expect(fly).toHaveAttribute("href", "/?fly=118,-37,-0.84");
    await fly.tap();
    await checkArrival(page, true);
  });
  test("all three dormitory entrances fit beside the original view link", async ({ page }) => {
    await open(page, "/sky-view?place=dorm&prefetch=0");
    for (const [id, place] of [
      ["hallDoor", "hall-dorm-north"],
      ["middleDorm", "hall-dorm-middle"],
      ["southDorm", "hall-dorm-south"],
    ] as const) {
      const door = page.locator("#" + id);
      await expect(door).toHaveAttribute("href", "/?place=" + place);
      await expect(door).toBeInViewport({ ratio: 1 });
    }
    await expect(page.locator("#enter")).toHaveAttribute("href", /place=dorm/);
    await expect(page.locator("#enter")).toBeInViewport({ ratio: 1 });
    expect(
      await page
        .locator("#detail")
        .evaluate((n) => n.scrollHeight <= n.clientHeight && n.scrollWidth <= n.clientWidth),
    ).toBe(true);
  });
});

test("legacy directory offers the same selector and retains the building camera and entrance", async ({
  page,
}) => {
  await open(page, "/campus?" + plaza);
  await page.locator("#browse").click();
  await page.locator("#pointHere").click();
  await expect(page.locator("#landHere")).toHaveAttribute("href", "/?land=118,-37,-0.84");
  await page.locator("#cancelPoint").click();
  await page.locator("#places").selectOption("arts");
  await expect(page.locator("#enter")).toHaveAttribute("href", /place=arts/);
  await expect(page.locator("#hallDoor")).toHaveAttribute("href", "/?place=hall-arts");
  await page.locator("#hallDoor").click();
  await expect(world(page)).toHaveAttribute("data-mode", "walk", { timeout: 16000 });
});

test("a sloped ray reaches the sunken pitch and the map edge cannot start a walk", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, "/sky-view?pose=-106.6,0,-64.2,0,0.78539816,80&labels=0&prefetch=0");
  await page.keyboard.press("g");
  // At 45 degrees the 2.845 m drop displaces the intersection north by the same amount.
  await expect(page.locator("#landHere")).toHaveAttribute("href", "/?land=-106.6,-67.045,0");
  await open(page, "/sky-view?view=district&pose=970,0,260,0,1.5708,100&labels=0&prefetch=0");
  await page.keyboard.press("g");
  await expect(page.locator("#landHere")).toHaveAttribute("href", "/?land=970,260,0");
  await page.mouse.click(1180, 400);
  await expect(page.locator("#landingHint")).toContainText("超出地图范围");
  await expect(page.locator("#landingMenu a[href]")).toHaveCount(0);
  await page.mouse.click(640, 400);
  await expect(page.locator("#flyHere")).toHaveAttribute("href", "/?fly=970,260,0");
});
