import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const url = process.argv[3]
  ? pathToFileURL(process.argv[3])
  : new URL("../../../../not-code/验收/首测/index.html", import.meta.url);
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1280, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 846 } });
    const bad = [];
    page.on("pageerror", (e) => bad.push(e.message));
    page.on("request", (r) => {
      if (!r.url().startsWith("file:")) bad.push(r.url());
    });
    await page.goto(url.href);
    const body = page.locator("body");
    const first = process.argv[4] ?? "18.9477";
    assert.equal((await page.locator(".scores p:first-child b").innerText()).split(/\s/)[0], first);
    assert.match(await body.innerText(), /19\.0854/);
    const rows = page.locator("[data-place]:visible");
    assert.equal(await rows.count(), 242);
    assert.equal(await page.locator(".facts li").count(), 2212);
    assert.equal(await page.locator("#routes tbody tr").count(), 59);
    const shot = async (tag) => {
      if (process.argv[2])
        await page.screenshot({ path: join(process.argv[2], tag + width + ".png") });
    };
    await shot("baseline");
    if ((await page.locator("#routes thead tr").first().locator("th").count()) === 5) {
      assert(
        await page
          .locator(".eyebrow span")
          .evaluateAll((spans) =>
            spans.every((s) => s.offsetHeight <= parseFloat(getComputedStyle(s).lineHeight) + 1),
          ),
      );
      await page.locator('nav a[href="#routes"]').click();
      assert(
        await page
          .locator("#routes .scroll")
          .evaluateAll((areas) => areas.every((area) => area.scrollWidth <= area.clientWidth + 1)),
      );
      await shot("routes");
    }
    await page.locator('nav a[href="#places"]').click();
    await page.locator("#query").fill("音乐厅");
    const music = page.locator('[data-place="013"]');
    await music.locator("button").click();
    assert(await page.locator("#facts-013").isVisible());
    assert.match(await page.locator("#facts-013").innerText(), /VT175/);
    await shot("music");
    await page.locator("#clear").click();
    await page.locator("#area").selectOption("局部");
    assert.equal(await rows.count(), 148);
    await page.locator("#area").selectOption("导向");
    assert.equal(await rows.count(), 34);
    await page.locator("#clear").click();
    await page.locator("#state").selectOption("failed");
    const failed = await page
      .locator("[data-place]")
      .evaluateAll((items) => items.filter((item) => Number(item.dataset.failed) > 0).length);
    assert.equal(await rows.count(), failed);
    await page.locator("#query").fill("没有该地点");
    assert.equal(await rows.count(), 0);
    await page.locator("#clear").click();
    assert.equal(await rows.count(), 242);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(bad, []);
    console.log(
      "Offline verified",
      width,
      await rows.count(),
      "places, 2212 assertions, 59 route legs",
    );
    await page.close();
  }
} finally {
  await browser.close();
}
