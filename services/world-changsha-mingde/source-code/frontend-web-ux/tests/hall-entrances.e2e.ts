import { expect, test, type Page } from "@playwright/test";

async function ready(page: Page) {
  await expect(page.locator("#world")).toHaveAttribute("data-mode", "walk", { timeout: 16000 });
  await expect(page.locator("#boot")).toHaveCount(0);
}

async function cross(page: Page, key: string, axis: 0 | 1, boundary: number, sign: number) {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(
      ({ axis, boundary, sign }) => {
        const coords = document.querySelector<HTMLElement>("#world")!.dataset.position!.split(",");
        return (Number(coords[axis]) - boundary) * sign >= 0;
      },
      { axis, boundary, sign },
      { timeout: 15000 },
    );
  } finally {
    await page.keyboard.up(key);
  }
}
async function furniture(page: Page) {
  return page.evaluate(() =>
    performance.getEntriesByType("resource").flatMap((e) => {
      const part =
        /\/(hall-exhibit|hall-plaza|dorm-interior|gym-equipment)(?:-.*\.js|\.ts)(?:\?|$)/.exec(
          e.name,
        );
      return part ? [part[1]] : [];
    }),
  );
}
test("the plaza hall and exhibition load their own furnishings only on approach", async ({
  page,
}) => {
  test.setTimeout(65000);
  const hallFiles: string[] = [];
  const stacks: string[] = [];
  page.on("request", (r) => {
    if (/\/library-room(?:-[\w-]+)?\.(?:ts|js)$/.test(new URL(r.url()).pathname))
      stacks.push(r.url());
    const match = /\/(sizhen|inscription-reader)(?:-[\w-]+)?\.(?:js|ts)$/.exec(
      new URL(r.url()).pathname,
    );
    if (match) hallFiles.push(match[1]!);
  });
  await page.goto("/?prefetch=0&place=gate");
  await ready(page);
  expect(await furniture(page)).toEqual([]);
  expect(stacks).toHaveLength(0);
  await page.goto("/?prefetch=0&place=hall-library");
  await ready(page);
  expect(await furniture(page)).toEqual(["hall-plaza"]);
  expect(hallFiles).toEqual([]);
  expect(stacks).toHaveLength(1);
  stacks.length = 0;
  await page.goto("/?prefetch=0&place=hall-sizhen");
  await ready(page);
  expect(await furniture(page)).toEqual(["hall-plaza"]);
  expect(hallFiles).toEqual(["sizhen"]);
  expect(stacks).toHaveLength(0);
  const action = page.getByRole("button", { name: "读木刻" });
  await expect(action).not.toBeVisible();
  await cross(page, "w", 1, 7.2, 1);
  await expect(action).toBeVisible();
  expect(hallFiles).toEqual(["sizhen"]);
  const position = await page.locator("#world").getAttribute("data-position");
  await page.keyboard.press("j");
  const sheet = page.getByRole("dialog", { name: "四箴堂木刻" });
  await expect(sheet).toContainText("蔡元培题跋");
  expect(hallFiles).toEqual(["sizhen", "inscription-reader"]);
  await page.keyboard.press("ArrowRight");
  await expect(sheet).toContainText("龙璋");
  await page.keyboard.press("ArrowRight");
  await expect(sheet).toContainText("胡元倓");
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await action.click();
  await expect(sheet).toContainText("蔡元培题跋");
  await page.keyboard.press("j");
  await expect(sheet).toHaveCount(0);
  expect(await page.locator("#world").getAttribute("data-position")).toBe(position);
  await cross(page, "s", 1, -3.58, -1);
  await expect(action).not.toBeVisible();
  await page.goto("/?prefetch=0&place=hall-arts");
  await ready(page);
  expect(await furniture(page)).toEqual(["hall-exhibit"]);
  await cross(page, "w", 1, 48.42, 1);
  await page.keyboard.press("f");
  await expect(page.locator("#world")).toHaveAttribute("data-mode", "walk");
  await cross(page, "s", 1, 41.9, -1);
});

for (const version of ["", "&edition=memory", "&edition=2012"]) {
  test(
    "四箴堂 loads only the visible exhibition on first paint and after a turn " +
      (version || "current"),
    async ({ page }) => {
      test.setTimeout(60000);
      const cases: string[] = [];
      page.on("request", (r) => {
        const path = new URL(r.url()).pathname;
        if (/\/gallery-cast-.*\.bin$/.test(path)) cases.push(path);
      });
      await page.goto("/?place=005&view=first&prefetch=0" + version);
      await ready(page);
      if (version) expect(cases.length).toBeGreaterThan(0);
      else expect(cases).toEqual([]);
      expect(new Set(cases).size).toBe(cases.length);
      const expected = [...cases].sort();
      expect(await furniture(page)).toEqual(["hall-plaza"]);
      await expect(page.getByRole("button", { name: "读木刻" })).not.toBeVisible();
      cases.length = 0;
      await page.goto("/?land=111,-22,0&view=first&prefetch=0" + version);
      await ready(page);
      const world = page.locator("#world");
      const start = "111.00,-22.00,0.00";
      await expect(world).toHaveAttribute("data-position", start);
      expect(await furniture(page)).toEqual([]);
      expect(cases).toEqual([]);
      await page.keyboard.down("ArrowRight");
      try {
        await page.waitForFunction(
          () =>
            Math.cos(Number(document.querySelector<HTMLElement>("#world")!.dataset.heading)) <
            -0.99,
        );
      } finally {
        await page.keyboard.up("ArrowRight");
      }
      await expect.poll(() => cases.slice().sort()).toEqual(expected);
      await expect(world).toHaveAttribute("data-position", start);
      await expect.poll(() => furniture(page)).toEqual(["hall-plaza"]);
      expect(cases.slice().sort()).toEqual(expected);
    },
  );
}

test("the gym and both levels of the stand can be reached on foot", async ({ page }) => {
  test.setTimeout(56000);
  await page.goto("/?prefetch=0&place=hall-gym");
  await ready(page);
  expect(await furniture(page)).toEqual([]);
  await cross(page, "w", 1, 23.4, 1);
  await expect.poll(() => furniture(page)).toEqual(["gym-equipment"]);
  await expect(page.locator("#world")).toHaveAttribute("data-teams", "true");
  await cross(page, "s", 1, 1.4, -1);
  await page.goto("/?prefetch=0&place=hall-rostrum");
  await ready(page);
  await cross(page, "w", 1, -77.39, -1);
  await cross(page, "a", 0, -158.4, -1);
  await page.keyboard.press("f");
  await expect(page.locator("#world")).toHaveAttribute("data-mode", "walk");
  await cross(page, "d", 0, -154.09, 1);
  await cross(page, "s", 1, -66.84, 1);
});

test.describe("compact gallery", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test("walk through a residence with touch, reload inside and return to the courtyard", async ({
    page,
  }) => {
    test.setTimeout(47000);
    await page.goto("/?prefetch=0&place=hall-dorm-middle");
    await ready(page);
    expect(await furniture(page)).toEqual(["dorm-interior"]);
    const input = await page.context().newCDPSession(page);
    async function hold(reverse: boolean) {
      const rect = await page.locator("#stick").boundingBox();
      const x = rect!.x + rect!.width / 2,
        y = rect!.y + rect!.height / 2;
      await input.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      try {
        await input.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x, y: y + (reverse ? 44 : -44) }],
        });
        await page.waitForFunction(
          (back) => {
            const z = Number(
              document.querySelector<HTMLElement>("#world")!.dataset.position!.split(",")[1],
            );
            return back ? z < 73 : z > 84.12;
          },
          reverse,
          { timeout: 13000 },
        );
      } finally {
        await input.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      }
    }
    await hold(false);
    await page.locator("#flight").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-mode", "walk");
    await page.reload();
    await ready(page);
    expect(await furniture(page)).toEqual(["dorm-interior"]);
    const z = await page
      .locator("#world")
      .evaluate((el) => Number(el.dataset.position!.split(",")[1]));
    expect(z).toBeGreaterThan(84);
    await hold(true);
  });
});

test("023 enter from the south gate square on the arc axis, then walk back to level ground", async ({
  page,
}) => {
  test.setTimeout(65000);
  await page.goto("/?prefetch=0&place=hall-arts-front&view=first");
  await ready(page);
  const w = page.locator("#world");
  await expect.poll(() => furniture(page)).toEqual(["hall-exhibit"]);
  await expect(w).toHaveAttribute("data-surface", "0.095");
  const start = (await w.getAttribute("data-position"))!.split(",").map(Number);
  expect(start[0]).toBeCloseTo(9.617, 1);
  expect(start[1]).toBeCloseTo(72.083, 1);
  await cross(page, "w", 0, 20.74, 1);
  await expect(w).toHaveAttribute("data-surface", "0.935");
  await page.keyboard.press("f");
  await expect(w).toHaveAttribute("data-mode", "walk");
  await page.goto("/?prefetch=0");
  await ready(page);
  await expect(w).toHaveAttribute("data-surface", "0.935");
  await cross(page, "s", 0, 13.19, -1);
  await expect(w).toHaveAttribute("data-surface", "0.095");
  expect(await page.pageErrors()).toEqual([]);
});
