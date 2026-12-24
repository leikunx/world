import { expect, test, type Page } from "@playwright/test";
const saveKey = "world-changsha-mingde.walk.v1";
const scene = (page: Page) => page.locator("#world");
async function ready(page: Page, path = "/?prefetch=0") {
  await page.goto(path);
  await expect(scene(page)).toHaveAttribute("data-mode", "walk", { timeout: 18000 });
}
async function jump(page: Page, id: string) {
  await page.locator("#map").click();
  await page.locator('.stations [data-id="' + id + '"]').click();
  await page.locator("#jump").click();
}
const position = (page: Page) =>
  scene(page).evaluate((c) => c.dataset.position!.split(",").map(Number));
const saved = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), saveKey);

test("a held transfer can be cancelled without a late teleport or duplicate download", async ({
  page,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((done) => {
    release = done;
  });
  let count = 0;
  await page.route("**/assets/lakeside-*.glb", async (route) => {
    count++;
    await gate;
    await route.continue();
  });
  try {
    await ready(page);
    await jump(page, "lake");
    const button = page.locator("#cancel-change");
    await expect(button).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(button).toBeHidden();
    await jump(page, "lake");
    await button.click();
    await jump(page, "clock");
    await expect(scene(page)).toHaveAttribute("data-place", "clock");
    release();
    await expect(scene(page)).toHaveAttribute("data-zones", /north/);
    await expect(scene(page)).toHaveAttribute("data-place", "clock");
    await jump(page, "lake");
    await expect(scene(page)).toHaveAttribute("data-place", "lake");
    expect(count).toBe(1);
  } finally {
    release();
  }
});

test("pausing past the halfway point and taking a photograph retain the guided destination", async ({
  page,
}) => {
  await ready(page);
  await page.keyboard.press("g");
  await expect(scene(page)).toHaveAttribute("data-mode", "guided");
  await expect.poll(async () => (await position(page))[0]!, { timeout: 15000 }).toBeLessThan(136);
  await page.keyboard.press("g");
  await expect(page.locator("#guide")).toHaveAccessibleName("继续漫游");
  await expect(scene(page)).toHaveAttribute("data-mode", "walk");
  await expect(scene(page)).toHaveAttribute("data-place", "clock");
  await page.locator("#guide").click();
  await page.keyboard.press("Shift+Slash");
  await expect(page.locator("#dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#dialog")).toBeHidden();
  await expect(scene(page)).toHaveAttribute("data-mode", "guided");
  await expect(page.locator("#district")).toContainText("前往 乐诚堂");
  await page.locator("#photo").click();
  await page.locator("#resume").click();
  await expect(scene(page)).toHaveAttribute("data-mode", "guided");
  await expect(page.locator("#district")).toContainText("前往 乐诚堂");
  await expect(page.locator("#progress")).toHaveText("2/10", { timeout: 8000 });
});

test("visits and position survive a light-only save from an older tab", async ({
  page,
  context,
}) => {
  await ready(page);
  const old = await context.newPage();
  try {
    await ready(old);
    await page.bringToFront();
    for (const id of ["gym", "lake", "clock"]) {
      await jump(page, id);
      await expect(scene(page)).toHaveAttribute("data-place", id);
    }
    await expect.poll(async () => (await saved(page))?.visited?.length).toBe(3);
    const pos = await position(page);
    await old.bringToFront();
    await expect(old.locator("#progress")).toHaveText("3/10");
    await old.keyboard.press("l");
    await expect.poll(async () => (await saved(old))?.dusk).toBe(true);
    await page.bringToFront();
    await ready(page);
    await expect(scene(page)).toHaveAttribute("data-time", "dusk");
    await expect(page.locator("#progress")).toHaveText("3/10");
    expect(await position(page)).toEqual(pos);
  } finally {
    await old.close();
  }
});

test("moving after a preset link keeps the updated pose on reload and retains request options", async ({
  page,
}) => {
  await ready(page, "/?place=lake&time=dusk&prefetch=0");
  const start = await position(page);
  await page.keyboard.down("s");
  await expect.poll(async () => (await position(page))[0]!).toBeGreaterThan(start[0]! + 1);
  await page.keyboard.up("s");
  await page.keyboard.press("l");
  await expect(page).toHaveURL(/\/\?prefetch=0$/);
  await expect(scene(page)).toHaveAttribute("data-time", "day");
  const after = await position(page);
  await page.reload();
  await expect(scene(page)).toHaveAttribute("data-mode", "walk");
  await expect(scene(page)).toHaveAttribute("data-time", "day");
  expect(await position(page)).toEqual(after);
});

test("a blocked take-off stays under the arcade without fetching other districts", async ({
  page,
}) => {
  await page.addInitScript(
    (key) =>
      localStorage.setItem(
        key,
        JSON.stringify({
          v: 1,
          x: 61.6,
          z: -63.2,
          yaw: 0,
          pitch: 0,
          altitude: 0,
          dusk: false,
          flying: false,
          visited: [],
        }),
      ),
    saveKey,
  );
  const kits: string[] = [];
  page.on("request", (req) => {
    if (/\.glb$/.test(req.url())) kits.push(req.url());
  });
  await ready(page);
  await page.keyboard.press("f");
  await expect(page.locator("#ribbon")).toContainText("有遮挡");
  await expect(scene(page)).toHaveAttribute("data-mode", "walk");
  expect(await position(page)).toEqual([61.6, -63.2, 0]);
  expect(kits).toHaveLength(1);
  expect(kits[0]).toContain("architecture-");
});
