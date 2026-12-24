import { expect, test, type Page } from "@playwright/test";

const world = (page: Page) => page.locator("#world");
const read = (page: Page, name: string) => world(page).getAttribute("data-" + name);
async function enter(page: Page, path = "/?prefetch=0") {
  await page.goto(path);
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 20000 });
  await expect(world(page)).toHaveAttribute("data-mode", "walk");
}
async function hold(page: Page, key: string, until: () => Promise<void>) {
  await page.keyboard.down(key);
  try {
    await until();
  } finally {
    await page.keyboard.up(key);
  }
}
const coord = (page: Page, n: number) =>
  world(page).evaluate((e, n) => Number(e.dataset.position!.split(",")[n]), n);

test("the arrival, a walker, the two cameras, pointer lock, a jump and a change of suit work together", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page, "/");
  await expect(world(page)).toHaveAttribute("data-camera", "third");
  await expect(world(page)).toHaveAttribute("data-actor", "changfeng");
  await expect.poll(async () => Number(await read(page, "walkers"))).toBeGreaterThan(0);
  const position = await read(page, "position"),
    heading = await read(page, "heading");
  await page.mouse.click(600, 359);
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe("world");
  await page.mouse.move(675, 373, { steps: 5 });
  await expect(world(page)).not.toHaveAttribute("data-heading", heading!);
  await page.keyboard.press("Escape");
  await expect.poll(() => page.evaluate(() => document.pointerLockElement)).toBeNull();
  await page.keyboard.press("c");
  await expect(world(page)).toHaveAttribute("data-heading", heading!);
  await page.keyboard.press("v");
  await expect(world(page)).toHaveAttribute("data-camera", "first");
  await expect(world(page)).toHaveAttribute("data-actor", "none");
  await page.keyboard.press("Space");
  await page.waitForFunction(
    () => Number(document.querySelector<HTMLElement>("#world")?.dataset.jump) > 0.32,
  );
  await expect(world(page)).toHaveAttribute("data-jump", "0.000");
  await page.keyboard.press("x");
  await expect(world(page)).toHaveAttribute("data-suit", "lanyu");
  await page.locator("#viewpoint").click();
  await expect(world(page)).toHaveAttribute("data-actor", "lanyu", { timeout: 10000 });
  await expect(world(page)).toHaveAttribute("data-position", position!);
  await page.reload();
  await expect(world(page)).toHaveAttribute("data-actor", "lanyu", { timeout: 20000 });
  await page.locator("#viewpoint").click();
  await page.reload();
  await expect(world(page)).toHaveAttribute("data-camera", "first", { timeout: 20000 });
  expect(errors).toEqual([]);
});

test("first person defers all characters, pedals and drives, and returns from a flight at the same point", async ({
  page,
}) => {
  test.setTimeout(50000);
  const urls: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    // Vite serves ?import as a URL-only JS module. Count actual model bytes
    // in both the dev server and the built, content-hashed split assets.
    if (!url.searchParams.has("import")) urls.push(url.pathname);
  });
  await enter(page, "/?view=first&prefetch=0");
  await expect(world(page)).toHaveAttribute("data-camera", "first");
  const suits = () => urls.filter((n) => /\/(egret|lanyu|changfeng)[.-]/.test(n));
  expect(suits()).toEqual([]);
  for (const [key, mode] of [
    ["b", "bike"],
    ["e", "car"],
  ] as const) {
    const start = await coord(page, 0);
    await page.keyboard.press(key);
    await expect(world(page)).toHaveAttribute("data-transport", mode);
    await hold(page, "w", () => expect.poll(() => coord(page, 0)).toBeLessThan(start - 2));
    const heading = await read(page, "heading");
    await hold(page, "d", () => expect(world(page)).not.toHaveAttribute("data-heading", heading!));
    await page.keyboard.press("c");
    await page.keyboard.press(key);
    await expect(world(page)).toHaveAttribute("data-transport", "walk");
  }
  expect(suits()).toEqual([]);
  await enter(page, "/?place=gate&prefetch=0&view=first");
  await expect(world(page)).toHaveAttribute("data-transport", "walk");
  const where = await read(page, "position");
  await page.keyboard.press("f");
  await expect(world(page)).toHaveAttribute("data-mode", "flight", { timeout: 15000 });
  await hold(page, "e", () => expect.poll(() => coord(page, 2)).toBeGreaterThan(13));
  await hold(page, "q", () => expect.poll(() => coord(page, 2)).toBeLessThan(12));
  await page.keyboard.press("f");
  await expect(world(page)).toHaveAttribute("data-position", where!);
  await page.keyboard.press("v");
  await expect(world(page)).toHaveAttribute("data-actor", "changfeng", { timeout: 10000 });
  expect(suits().some((n) => n.includes("changfeng"))).toBe(true);
  expect(suits().some((n) => /egret|lanyu/.test(n))).toBe(false);
});

test("the chase camera retracts at a wall and reopens without changing the saved preference", async ({
  page,
}) => {
  await enter(page, "/?place=classroom&view=third&floor=5&prefetch=0");
  await expect(world(page)).toHaveAttribute("data-room", "classroom");
  await expect(world(page)).toHaveAttribute("data-level", "5");
  await expect(world(page)).toHaveAttribute("data-view", "third");
  await expect(world(page)).toHaveAttribute("data-camera", "first");
  await page.locator("#help").click();
  await page.locator("#home").click();
  await expect(world(page)).toHaveAttribute("data-camera", "third");
  await expect.poll(async () => Number(await read(page, "boom"))).toBeGreaterThan(4);
});

test("a saved postcard survives reopening the browser tab and removal requires confirmation", async ({
  page,
}) => {
  await enter(page);
  await page.keyboard.press("p");
  await page.locator("#save-card").click();
  await expect(page.locator("#save-card")).toHaveText(/已收藏/);
  await page.reload();
  await expect(page.locator("#boot")).toHaveCount(0);
  await page.locator("#pause").click();
  await page.locator("#postcards").click();
  await expect(page.locator("#card-list button")).toHaveText(/东门/);
  await page.locator("#card-list button").click();
  await expect(page.locator("#shot")).toHaveAttribute("src", /^data:image\/jpeg/);
  await page.locator("#forget-card").click();
  await expect(page.locator("#forget-card")).toHaveText("确认移除");
  await page.locator("#forget-card").click();
  await expect(page.locator("#card-list")).toHaveText(/按 P/);
});

test("a camera link survives an aerial detour and reload without changing the saved view", async ({
  page,
}) => {
  const param = (name: string) => new URL(page.url()).searchParams.get(name);
  await enter(page);
  await page.keyboard.press("v");
  await expect(world(page)).toHaveAttribute("data-view", "first");
  await enter(page, "/?place=gate&view=third&prefetch=0");
  await expect(world(page)).toHaveAttribute("data-view", "third");
  await page.locator("#bird").click();
  await expect(world(page)).toHaveAttribute("data-mode", "bird");
  expect(param("view")).toBe("bird");
  await page.locator("#back").click();
  await expect(world(page)).toHaveAttribute("data-mode", "walk");
  expect(param("place")).toBeNull();
  expect(param("view")).toBe("third");
  expect(param("prefetch")).toBe("0");
  await page.reload();
  await expect(world(page)).toHaveAttribute("data-view", "third");
  await enter(page);
  await expect(world(page)).toHaveAttribute("data-view", "first");
  await enter(page, "/?place=gate&view=first&prefetch=0");
  await page.locator("#viewpoint").click();
  await page.keyboard.press("l");
  await expect(world(page)).toHaveAttribute("data-time", "dusk");
  expect(param("view")).toBeNull();
  await page.reload();
  await expect(world(page)).toHaveAttribute("data-view", "third");
});

test.describe("mobile travel", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("change cameras, ride, select a wing, read the board and walk to the west terrace", async ({
    page,
  }) => {
    await enter(page);
    const tap = (key: string) => page.locator(key).tap();
    await tap("#viewpoint");
    await expect(world(page)).toHaveAttribute("data-camera", "first");
    await tap("#bike");
    await expect(world(page)).toHaveAttribute("data-transport", "bike");
    await tap("#bike");
    await tap("#car");
    await expect(world(page)).toHaveAttribute("data-transport", "car");
    await tap("#car");
    await tap("#viewpoint");
    await expect(world(page)).toHaveAttribute("data-camera", "third");
    await tap("#map");
    await tap("#buildings");
    await page.locator("#visit-wing").selectOption("chengde-south");
    await page.locator("#visit-floor").selectOption("5");
    await tap("#visit-room");
    await expect(world(page)).toHaveAttribute("data-level", "5");
    await tap("#activity");
    await expect(page.locator("dialog[open]")).toContainText("等高线与坡度");
    await page.keyboard.press("Escape");
    await tap("#map");
    await tap("#buildings");
    await tap("[data-entry=terrace]");
    await expect(world(page)).toHaveAttribute("data-surface", "-2.845");
  });
});
