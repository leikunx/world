import assert from "node:assert/strict";
import { scene, save } from "./browser.mjs";

const read = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("nju-suzhou:progress-v1")));
const frame = (p) => p.evaluate(() => window.njuReview.renderer.info.render.frame);
async function photo(page) {
  await page.click("#photo");
  await page.waitForSelector('#content img[src^="data:image/jpeg"]');
  await page.click("#close");
  await page.waitForSelector("dialog[open]", { state: "hidden" });
}
export async function sharedProgress({ base, open }) {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  const first = await open();
  await first.goto("/?place=01&audit=1&prefetch=0");
  await scene(first, "game");
  await first.waitForLoadState("networkidle");
  assert.deepEqual((await read(first)).stamps, ["01"]);
  await first.waitForTimeout(700);
  const initialFrames = await frame(first);

  const second = await first.context().newPage();
  await second.goto("/?place=04&audit=1&prefetch=0");
  await scene(second, "game");
  await second.waitForLoadState("networkidle");
  await photo(second);
  const visit = await save(second);
  const two = await read(second);
  console.log("Tab 2 photographed the library", two);
  assert.deepEqual(two.stamps, ["01", "04"]);
  assert.deepEqual(two.photos, ["04"]);
  const count = await first.innerText("#count");
  const changed = (await frame(first)) - initialFrames;
  console.log("While tab 2 explored, tab 1 showed", count, "and rendered", changed, "frames");
  await first.bringToFront();
  // The next save must work even when a backgrounded tab misses an event.
  await first.evaluate(() => {
    window.addEventListener("storage", (e) => e.stopImmediatePropagation(), {
      capture: true,
      once: true,
    });
  });
  await second.evaluate(() => {
    const key = "nju-suzhou:progress-v1";
    const data = JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key, JSON.stringify({ ...data, best: 26.1 }));
  });
  await photo(first);
  const both = await read(first);
  console.log("Tab 1 photographed North Building", both);
  assert.deepEqual(both.stamps, ["01", "04"]);
  assert.deepEqual(both.photos, ["04", "01"]);
  assert.equal(both.best, 26.1);
  assert.equal(count, "2 / 20");
  assert.equal(changed, 0);
  assert.deepEqual(await save(first), visit);
  await second.bringToFront();
  await second.click("#progress");
  await second.waitForSelector("dialog[open]");
  assert.match(await second.innerText("#content"), /明信片 2 \/ 20/);
  assert.match(await second.innerText("#content"), /26\.10 秒/);
  await second.click("#close");
  await first.bringToFront();
  await first.click("#map");
  await scene(first, "sandbox");
  await first.click("#whitebox");
  await scene(first, "whitebox");
  assert.deepEqual(await read(first), both);
  assert.deepEqual(await save(first), visit);
  await first.reload();
  await scene(first, "whitebox");
  await first.click("#back");
  await scene(first, "game");
  assert.equal(await first.innerText("#count"), "2 / 20");
  assert.deepEqual(await read(first), both);
  assert.deepEqual(await save(first), visit);
  console.log("Two tabs preserved progress, time and position without waking an idle scene");
  await first.context().close();
}
