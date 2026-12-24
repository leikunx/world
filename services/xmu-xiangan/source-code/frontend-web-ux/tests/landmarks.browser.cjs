const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    channel: "msedge",
    args: process.platform === "darwin" ? [] : ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 900, height: 600 } });
    p.setDefaultTimeout(120000);
    const hits = [],
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message) && console.log(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 180));
    });
    p.on("response", (r) => {
      if (r.url().endsWith(".bin")) {
        const id = r.url().split("/").pop().split("-")[0];
        if (!["base", "texture", "module", "bench", "preview", "lake"].includes(id)) hits.push(id);
        if (!r.ok()) errors.push(r.url());
      }
    });
    await p.addInitScript(() =>
      Object.defineProperty(navigator, "connection", { value: { saveData: true } }),
    );
    await p.goto("http://127.0.0.1:3037/campus?mode=sandbox");
    await p.waitForSelector("body[data-ready]");
    assert.deepEqual(hits, ["dewang", "dewang"]);
    await p.reload();
    await p.waitForSelector("body[data-ready]");
    const cache = await p.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((e) => e.name.endsWith(".bin"))
        .map((e) => e.transferSize),
    );
    console.log("repeat", cache.length, cache.filter((size) => size === 0).length);
    assert(cache.length > 0 && cache.every((size) => size === 0));
    assert.deepEqual(hits.splice(0, 2), ["dewang", "dewang"]);
    await p.selectOption("#site", { label: "德旺图书馆" });
    await p.click("#atrium");
    await p.waitForSelector("body.atrium-view");
    await p.click("#atrium");
    await p.click("#libraryWalk");
    await p.waitForSelector("body.playing[data-mode=walk]");
    await p.click("#map");
    await p.getByRole("button", { name: "小巨蛋 · 学生广场" }).click();
    await p.waitForLoadState("networkidle");
    if (process.env.CAPTURE_DIR)
      await p.screenshot({ path: process.env.CAPTURE_DIR + "/stage.jpg" });
    for (const label of [
      "思源餐厅",
      "爱秋体育馆（综合体育馆）",
      "佘明培游泳馆",
      "林积灿楼（学生活动中心）",
      "一期运动场",
      "思源餐厅",
    ]) {
      await p.selectOption("#site", { label });
      await p.waitForTimeout(1200);
      if (process.env.CAPTURE_DIR)
        await p.screenshot({ path: process.env.CAPTURE_DIR + "/" + label + ".jpg" });
      console.log(label, hits.join(","));
    }
    await p.waitForLoadState("networkidle");
    assert.deepEqual(errors, []);
    assert.deepEqual(hits.sort(), [
      "aiqiu",
      "aiqiu",
      "dewang",
      "dewang",
      "lin",
      "lin",
      "lin",
      "petal",
      "petal",
      "petal",
      "petal",
      "pool",
      "pool",
      "siyuan",
      "siyuan",
      "stadium",
      "stadium",
    ]);
  } finally {
    await b.close();
  }
})();
