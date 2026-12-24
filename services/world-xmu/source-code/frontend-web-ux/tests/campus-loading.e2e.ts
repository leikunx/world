import { expect, test, type Page } from "@playwright/test";

// Release each response explicitly so the checks are independent of local disk speed.
async function hold(page: Page, file: string) {
  let release!: () => void;
  const wait = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/assets/" + file, async (route) => {
    await wait;
    await route.continue();
  });
  return release;
}

test("the live overview keeps the selected camera, zoom and layers as detail arrives", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const index = await hold(page, "projections.json");
  const buildings = await hold(page, "siming.glb");
  const terrain = await hold(page, "campus-site.glb");
  const requests: string[] = [];
  page.on("request", (r) => requests.push(new URL(r.url()).pathname));
  await page.goto("/campus.html?mode=sandbox", { waitUntil: "domcontentloaded" });
  const canvas = page.locator("#viewer");
  await expect(canvas).toHaveAttribute("data-stage", "overview");
  await expect(page.locator("#status")).toBeHidden();
  expect(requests).not.toContain("/assets/campus-site.glb");
  await page.screenshot({ path: info.outputPath("overview.png") });
  await page.locator("#trees").click();
  await page.locator("#cutaway").click();
  await page.locator("#browse").click();
  await page.getByRole("button", { name: "颂恩楼", exact: true }).click();
  await page.locator("#next").click();
  const scale = page.locator("#scale");
  const before = await scale.getAttribute("style");
  await page.locator("#plus").click();
  const zoom = await scale.getAttribute("style");
  expect(zoom).not.toBe(before);
  const bearing = await page.locator("#north svg").getAttribute("style");
  index();
  await expect(page.locator("#osm")).toHaveText("156122776");
  await expect(page.locator("#angle")).toHaveText(/^机位 2 /);
  buildings();
  await expect(canvas).toHaveAttribute("data-stage", "buildings");
  await page.locator("#perimeter").click();
  terrain();
  await expect(canvas).toHaveAttribute("data-stage", "ready", { timeout: 20000 });
  await expect(page.locator("#stream")).toBeHidden();
  await expect(page.locator("#trees")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#cutaway")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#perimeter")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#angle")).toHaveText(/^机位 2 /);
  expect(await page.locator("#north svg").getAttribute("style")).toBe(bearing);
  expect(await scale.getAttribute("style")).toBe(zoom);
  expect(requests).not.toContain("/assets/campus-white.glb");
  expect(errors).toEqual([]);
});

test("failed detail can be retried and a late model cannot switch modes", async ({ page }) => {
  // Exhaust the initial request and both automatic retries so this
  // exercises the visitor's retry button, independent of the network.
  let attempts = 0;
  await page.route("**/assets/siming.glb", (route) => {
    attempts++;
    return attempts <= 3 ? route.abort() : route.continue();
  });
  await page.goto("/campus.html?mode=sandbox");
  const canvas = page.locator("#viewer");
  await expect(canvas).toHaveAttribute("data-stage", "error");
  expect(attempts).toBe(3);
  await expect(page.locator("#status")).toBeHidden();
  await page.locator("#lake").click();
  const zoom = await page.locator("#scale").getAttribute("style");
  const terrain = await hold(page, "campus-site.glb");
  await page.getByRole("button", { name: "重试" }).click();
  await expect(canvas).toHaveAttribute("data-stage", "buildings");
  expect(attempts).toBe(4);
  expect(await page.locator("#scale").getAttribute("style")).toBe(zoom);
  await page.locator("#white").click();
  await expect(canvas).toHaveAttribute("data-stage", "ready");
  const response = page.waitForResponse("**/assets/campus-site.glb");
  terrain();
  await (await response).finished();
  await expect(page.locator("#white")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#trees")).toBeHidden();
  await page.locator("#color").click();
  await expect(canvas).toHaveAttribute("data-stage", "ready", { timeout: 20000 });
  await expect(canvas).toHaveAttribute("data-tree-instances", /^[1-9]\d*$/);
  await expect(page.locator("#retry")).toBeHidden();
});

test("restoring WebGL repaints terrain that finished loading in the background", async ({
  page,
}) => {
  const terrain = await hold(page, "campus-site.glb");
  await page.goto("/campus.html?mode=sandbox");
  const canvas = page.locator("#viewer");
  await expect(canvas).toHaveAttribute("data-stage", "buildings");
  await page.locator("#plus").click();
  const zoom = await page.locator("#scale").getAttribute("style");
  const lost = await canvas.evaluateHandle(async (element) => {
    const gl = (element as HTMLCanvasElement).getContext("webgl2")!;
    const extension = gl.getExtension("WEBGL_lose_context")!;
    const event = new Promise<void>((resolve) =>
      element.addEventListener("webglcontextlost", () => resolve(), { once: true }),
    );
    extension.loseContext();
    await event;
    return extension;
  });
  terrain();
  await expect(canvas).toHaveAttribute("data-stage", "ready", { timeout: 20000 });
  const painted = await canvas.evaluate(
    (element, extension) =>
      new Promise<boolean>((resolve) => {
        element.addEventListener(
          "webglcontextrestored",
          () => {
            // Inspect the framebuffer before the browser discards it. A restored
            // but unpainted buffer is black until the next mouse or touch event.
            const gl = (element as HTMLCanvasElement).getContext("webgl2")!;
            const pixel = new Uint8Array(4);
            gl.readPixels(
              gl.drawingBufferWidth >> 1,
              gl.drawingBufferHeight >> 1,
              1,
              1,
              gl.RGBA,
              gl.UNSIGNED_BYTE,
              pixel,
            );
            resolve(pixel[0]! + pixel[1]! + pixel[2]! > 0);
          },
          { once: true },
        );
        extension.restoreContext();
      }),
    lost,
  );
  expect(painted).toBe(true);
  expect(await page.locator("#scale").getAttribute("style")).toBe(zoom);
});

test("campus feedback opens the game editor without forwarding the view or private URL", async ({
  page,
}) => {
  await page.goto("/sky-view?mode=sandbox&gate=danan&other=private#local");
  await expect(page.locator("#name")).toHaveText("大南校门");
  const report = page.getByRole("link", { name: "反馈问题" });
  await expect(report).toHaveAttribute("href", "/?feedback=1");
  for (const [width, height] of [
    [1280, 800],
    [781, 600],
    [390, 844],
    [360, 800],
    [320, 568],
    [568, 320],
    [375, 320],
    [320, 320],
  ] as const) {
    await page.setViewportSize({ width, height });
    const layout = await page.locator("header").evaluate((header) => {
      const buttons = [...header.querySelectorAll("button, a")];
      return {
        fits: header.scrollWidth <= header.clientWidth,
        blocked: buttons
          .filter((button) => {
            const box = button.getBoundingClientRect();
            return !button.contains(
              document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2),
            );
          })
          .map((button) => button.id || button.textContent),
      };
    });
    expect(layout, `${width} × ${height}`).toEqual({ fits: true, blocked: [] });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const original = page.url();
  const popup = page.waitForEvent("popup");
  await report.click();
  const editor = await popup;
  await expect(editor.locator("#issueMessage")).toBeVisible({ timeout: 15000 });
  await expect(editor).toHaveURL(new URL("/?feedback=1", original).href);
  expect(await editor.evaluate(() => !window.opener && !document.referrer)).toBe(true);
  await editor.close();
  await expect(page).toHaveURL(original);
  await expect(page.locator("#name")).toHaveText("大南校门");
  await page.goto("/campus.html?other=private");
  await expect(report).toHaveAttribute("href", "/?feedback=1");
});
