const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 760 } });
    page.setDefaultTimeout(150000);
    const errors = [];
    page.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    await page.goto("http://127.0.0.1:3037/campus?mode=sandbox");
    await page.waitForSelector("body[data-ready]");
    async function save(name) {
      if (process.env.CAPTURE_DIR)
        await page.screenshot({ path: process.env.CAPTURE_DIR + "/" + name + ".jpg" });
      console.log(name);
    }
    const cold = await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((e) => e.name.endsWith(".bin"))
        .map((e) => e.name),
    );
    assert(cold.length > 0);
    await page.reload();
    await page.waitForSelector("body[data-ready]");
    const warm = await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((e) => e.name.endsWith(".bin"))
        .map((e) => [e.name, e.transferSize]),
    );
    assert.deepEqual(warm.map(([url]) => url).sort(), cold.sort());
    assert(warm.every(([, size]) => size === 0));
    console.log("Cached chunks", warm.length);
    await page.selectOption("#site", { label: "八闽园" });
    await save("bamin-overview");
    await page.click("#contours");
    await save("bamin-contours");
    await page.click("#contours");
    await page.getByRole("button", { name: "八闽园入口", exact: true }).click();
    await save("bamin-stone");
    await page.mouse.move(520, 355);
    await page.mouse.wheel(0, 1000);
    await page.waitForTimeout(800);
    await save("bamin-junction");
    await page.selectOption("#site", { label: "新工科研发大楼" });
    await save("bamin-engineering");
    await page.selectOption("#site", { label: "八闽园" });
    await page.click("#visit");
    await page.waitForSelector("body.playing[data-mode=fly]");
    await save("bamin-fly");
    await page.click("#map");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.selectOption("#site", { label: "八闽园" });
    await save("bamin-mobile");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
