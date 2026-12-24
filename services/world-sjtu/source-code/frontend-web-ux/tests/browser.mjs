import { chromium, webkit } from "@playwright/test";
import assert from "node:assert/strict";
import { action, preview, visit, settle, state, capture } from "./site.mjs";
const { site, out, stop } = await preview();
const save = (page) => page.evaluate(() => localStorage.getItem("world-sjtu:walk:v1"));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
async function test(engine, touch) {
  const name = engine.name() + (touch ? "-touch" : "-desktop");
  const browser = await engine.launch(
    engine === chromium ? { channel: process.env.CHROME_CHANNEL || "chrome" } : {},
  );
  const p = await browser.newPage(
    touch
      ? {
          viewport: { width: 390, height: 844 },
          isMobile: true,
          hasTouch: true,
          deviceScaleFactor: 2,
        }
      : { viewport: { width: 1280, height: 800 } },
  );
  // Keep scheduled QA visits out of site analytics.
  if (site.startsWith("https:"))
    await p.addInitScript(() => Object.defineProperty(navigator, "doNotTrack", { value: "1" }));
  p.setDefaultTimeout(site.startsWith("https:") ? 60000 : 30000);
  p.setDefaultNavigationTimeout(45000);
  const errors = [],
    requests = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error" || /WebGL.*(FAIL|INVALID)|载入失败/.test(m.text()))
      errors.push(m.text());
  });
  p.on("request", (r) => requests.push(new URL(r.url()).pathname));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url()]);
  });
  const click = (text) => action(p, text);
  const snap = (title) => capture(p, out, name + "-" + title);
  const attr = async (key, value) =>
    p.waitForFunction(([key, value]) => document.body.dataset[key] === value, [key, value]);
  const waitMode = (mode) => attr("mode", mode);
  const hold = async (key, ms = 550) => {
    const a = await state(p);
    await p.keyboard.down(key);
    await p.waitForTimeout(ms);
    await p.keyboard.up(key);
    await p.waitForTimeout(80);
    return dist(a, await state(p));
  };
  const choose = async (text, siteName) => {
    await click("选择地点");
    await p.getByRole("searchbox").fill(text);
    await p.getByRole("dialog").getByRole("button", { name: siteName, exact: true }).click();
  };
  try {
    await visit(p, site, "/");
    const start = await state(p);
    console.log(
      name,
      "gate",
      start.body,
      await p.evaluate(() => performance.getEntriesByName("sjtu-playable")[0].startTime),
    );
    assert.equal(start.body.place, "gate");
    assert.equal(start.mode, "walk");
    assert(start.third);
    await attr("actor", "changfeng");
    await attr("skin", "霜刃");
    await attr("animation", "Idle");
    assert(requests.some((s) => /\/changfeng-.*\.glb$/.test(s)));
    assert(!requests.some((s) => /\/(lanyu|egret|paths|gallery|walkways)-/.test(s)));
    await settle(p);
    await snap("gate");
    const wardrobe = async () => {
      if (touch) {
        await click("暂停与设置");
        await click("角色与载具");
      } else await p.keyboard.press("h");
      await p.getByRole("dialog", { name: "角色与载具" }).waitFor();
    };
    await wardrobe();
    assert.equal(
      await p.getByRole("button", { name: "霜刃" }).getAttribute("aria-pressed"),
      "true",
    );
    await snap("wardrobe");
    await click("曜金");
    await attr("skin", "曜金");
    await snap("gold");
    await p.reload({ waitUntil: "commit" });
    await settle(p);
    await attr("actor", "changfeng");
    await attr("skin", "曜金");
    if (touch) {
      await wardrobe();
      await click("潮汐");
    } else await p.keyboard.press("t");
    await attr("skin", "潮汐");
    await snap("aqua");
    await wardrobe();
    await click("白鹭机甲");
    await attr("actor", "egret");
    await p.reload({ waitUntil: "commit" });
    await settle(p);
    await attr("actor", "egret");
    assert(
      !(await p.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .some((e) => /\/(changfeng|lanyu)-.*\.glb/.test(e.name)),
      )),
    );
    await wardrobe();
    await click("蓝羽");
    await attr("actor", "lanyu");
    await wardrobe();
    await click("霜刃");
    await attr("actor", "changfeng");
    await attr("skin", "霜刃");
    console.log(
      name,
      "Changfeng default, three finishes, two other suits and explicit saved choices OK",
    );
    if (touch) {
      const box = await p.locator(".stick").boundingBox();
      assert(box && box.width > 80);
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x, y - 45, { steps: 7 });
      await p.waitForTimeout(700);
      await p.mouse.up();
      assert(dist(start, await state(p)) > 0.65);
      await p.mouse.move(170, 355);
      await p.mouse.down();
      await p.mouse.move(123, 348, { steps: 5 });
      await p.mouse.up();
      assert(Math.abs(start.yaw - (await state(p)).yaw) > 0.05);
    } else {
      assert((await hold("w")) > 0.45);
      await p.keyboard.down("Shift");
      assert((await hold("w")) > 1.35);
      await p.keyboard.up("Shift");
      const z = (await state(p)).feet;
      await p.keyboard.press("Space");
      await p.waitForFunction((z) => window.sjtuStats().feet > z + 0.25, z);
      await p.waitForFunction((z) => Math.abs(window.sjtuStats().feet - z) < 0.01, z);
    }
    await click("切换视角 V");
    await attr("camera", "first");
    await click("切换视角 V");
    await attr("actor", "changfeng");
    await click("骑行");
    await waitMode("bike");
    await attr("animation", "Bike");
    await snap("bike");
    if (!touch) {
      assert((await hold("w")) > 0.5);
      await p.keyboard.press("t");
      await attr("skin", "曜金");
    }
    await click("驾驶");
    await attr("actor", "coupe");
    if (!touch) {
      assert((await hold("w", 875)) > 0.25);
      await p.keyboard.down("Space");
      await p.waitForFunction(() => Math.abs(window.sjtuStats().speed) < 0.04);
      await p.keyboard.up("Space");
      assert.equal((await state(p)).mode, "car");
      await p.keyboard.press("x");
      await attr("paint", "1");
    }
    await snap("coupe");
    await click("切换视角 V");
    await attr("actor", "cockpit");
    await snap("cockpit");
    await click("飞行");
    await waitMode("fly");
    await p.waitForFunction(() => window.sjtuStats().altitude >= 53);
    await click("切换视角 V");
    await attr("actor", "changfeng");
    await attr("animation", "Hover");
    if (touch) await p.setViewportSize({ width: 844, height: 390 });
    const up = await p.getByRole("button", { name: "上升", exact: true }).boundingBox();
    if (touch) {
      assert(up);
      await p.mouse.move(up.x + up.width / 2, up.y + up.height / 2);
      await p.mouse.down();
      await p.waitForTimeout(650);
      await p.mouse.up();
    } else await hold("Space", 650);
    assert((await state(p)).altitude > 60);
    await settle(p);
    await snap("flight");
    if (!touch) {
      await p.keyboard.down("Shift");
      await p.keyboard.down("w");
      await attr("animation", "Glide");
      await p.waitForTimeout(410);
      await snap("boost");
      await p.keyboard.up("w");
      await p.keyboard.up("Shift");
      await attr("animation", "Hover");
    }
    if (touch) await p.setViewportSize({ width: 390, height: 844 });
    await click("步行");
    await waitMode("walk");
    await click("切换时段 N");
    await attr("time", "1");
    if (touch) await click("暂停与设置");
    await click("漫游帮助");
    await p.getByRole("dialog").waitFor();
    await click("关闭");
    await choose("三餐", "第三餐饮大楼");
    await click("传送至门口");
    await attr("place", "dining3");
    await settle(p);
    const dining = await state(p);
    assert(Math.abs(dining.x + 106.58758) < 0.01);
    await snap("dining");
    await choose("主图", "主图书馆");
    await click("导航");
    await p.waitForFunction(() => window.sjtuStats().route === "library");
    await click("查看路线");
    await p.locator("dialog.large-map canvas").waitFor();
    await snap("map");
    await click("关闭");
    await click("取消导航");
    assert(requests.some((s) => s.includes("/paths-")));
    const before = await save(p);
    assert(before && dist(JSON.parse(before), dining) < 0.01);
    await click("拍照与原作机位 P");
    await click("查看 352 个原作机位");
    await p.locator(".shots button").first().waitFor();
    assert.equal(await p.locator(".shots button").count(), 352);
    await p.locator(".shots button").first().click();
    await waitMode("photo");
    await click("下一个机位");
    await p.waitForFunction(() => window.sjtuStats().shot === 1);
    await settle(p);
    await snap("gallery");
    await click("退出取景");
    await waitMode("walk");
    assert.equal(await save(p), before);
    // A shared view should not briefly start at the player's last location.
    // Check the first completed draw, and defer the avatar until exit.
    const visits = () => p.evaluate(() => localStorage.getItem("world-sjtu:visits:v1"));
    const pins = await visits();
    const firstRequest = requests.length;
    await visit(p, site, "/?camera=0");
    const shared = await state(p);
    assert.equal(shared.shot, 0);
    assert.equal(shared.body.mode, "photo");
    await settle(p);
    const albumRequests = requests.slice(firstRequest);
    assert(
      !albumRequests.some((s) =>
        /\/(floor|gate|rig|gltf|changfeng|lanyu|egret|radar|coupe)-/.test(s),
      ),
    );
    assert.equal(await save(p), before);
    assert.equal(await visits(), pins);
    await snap("shared-camera");
    await click("上一个机位");
    await p.waitForFunction(() => window.sjtuStats().shot === 351);
    assert.equal(new URL(p.url()).searchParams.get("camera"), "351");
    await settle(p);
    await p.reload({ waitUntil: "commit" });
    await settle(p);
    assert.equal((await state(p)).shot, 351);
    assert.equal(await save(p), before);
    await click("下一个机位");
    await p.waitForFunction(() => window.sjtuStats().shot === 0);
    assert.equal(await visits(), pins);
    await settle(p);
    // A long original caption must leave all four neighboring buttons usable.
    await click("选择机位");
    await p.getByRole("searchbox").fill("293");
    const long = "293 智慧能源 · 西院的红框与玻璃连廊";
    await click(long);
    await p.waitForFunction(() => window.sjtuStats().shot === 293);
    await settle(p);
    const picker = p.getByRole("button", { name: "选择机位", exact: true });
    assert.equal(await picker.getAttribute("title"), long);
    assert.equal(await picker.getAttribute("aria-describedby"), "active-camera");
    const size = p.viewportSize();
    for (const width of touch ? [320, 375, 390] : [size.width]) {
      if (touch) await p.setViewportSize({ ...size, width });
      const layout = await picker.evaluate((b) => {
        const text = b.querySelector("#active-camera");
        const box = b.getBoundingClientRect();
        const rect = text.getBoundingClientRect();
        const style = getComputedStyle(text);
        const buttons = Array.from(b.parentElement.querySelectorAll("button"));
        return {
          title: text.textContent,
          inside:
            rect.left >= box.left &&
            rect.right <= box.right &&
            (text.scrollWidth <= text.clientWidth ||
              (style.overflowX === "hidden" && style.textOverflow === "ellipsis")),
          targets: buttons.filter((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.left >= 0 &&
              r.right <= innerWidth &&
              el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
            );
          }).length,
        };
      });
      assert.deepEqual(layout, { title: long, inside: true, targets: 5 });
    }
    await snap("camera-name");
    await click("退出取景");
    await waitMode("walk");
    await settle(p);
    assert(!new URL(p.url()).searchParams.has("camera"));
    assert.equal(await save(p), before);
    assert(dist(dining, await state(p)) < 0.01);
    console.log(name, "shared camera first frame, wrapping, reload and saved return OK");
    await visit(p, site, "/");
    assert(dist(dining, await state(p)) < 0.01);
    assert(
      !(await p.evaluate(() =>
        performance.getEntriesByType("resource").some((r) => r.name.includes("/gate-")),
      )),
    );
    await settle(p);
    await attr("actor", "changfeng");
    await attr("skin", touch ? "霜刃" : "曜金");
    console.log(name, "travel, controls, routing, 352 shots, save OK");
    await visit(p, site, "/sky-view");
    await settle(p);
    const atlas = await state(p);
    assert(atlas.white);
    assert(!atlas.instances);
    assert(
      !(await p.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .some((r) => /\/floor-|\/walk-|\.glb$/.test(r.name)),
      )),
    );
    await snap("white");
    await p.mouse.move(213, 360);
    await p.mouse.down();
    await p.mouse.move(329, 308, { steps: 8 });
    await p.mouse.up();
    const turned = (await state(p)).camera;
    assert.notEqual(turned, atlas.camera);
    await click("全景沙盘");
    await attr("model", "sandbox");
    await settle(p);
    const color = await state(p);
    assert.equal(color.camera, turned);
    assert(color.instances > 0);
    await snap("sandbox");
    await click("放大");
    assert.notEqual((await state(p)).camera, turned);
    await click("校园地点");
    await p.getByRole("dialog").getByRole("button", { name: "思源湖", exact: true }).click();
    await attr("place", "lake");
    await settle(p);
    const lake = await state(p);
    assert.equal(lake.selected, 369);
    await click("换个角度");
    const other = await state(p);
    assert.notEqual(other.camera, lake.camera);
    await click("建筑白模");
    await attr("model", "whitebox");
    assert.equal((await state(p)).camera, other.camera);
    await p.waitForFunction(() => new URL(location.href).searchParams.get("place") === "lake");
    await p.reload({ waitUntil: "commit" });
    await settle(p);
    assert.equal((await state(p)).camera, other.camera);
    assert.equal(await save(p), before);
    await click("从这里漫游");
    await p.waitForURL((url) => url.pathname === "/", { waitUntil: "commit" });
    await attr("place", "lake");
    assert(Math.abs(JSON.parse(await save(p)).x + 448) < 0.01);
    await attr("actor", "changfeng");
    await settle(p);
    await snap("lake");
    await visit(p, site, "/campus");
    assert(!(await state(p)).white);
    await visit(p, site, "/sky-view?mode=sandbox&place=library");
    await settle(p);
    await snap("library-atlas");
    assert.equal((await state(p)).selected, 10);
    await click("返回漫游");
    await p.waitForURL((url) => url.pathname === "/", { waitUntil: "commit" });
    await attr("place", "lake");
    await visit(p, site, "/?pov=first");
    await settle(p);
    assert(!(await state(p)).third);
    assert(
      !(await p.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .some((e) => /\/(player|changfeng|rig|gltf|egret|lanyu)-/.test(e.name)),
      )),
    );
    // At Kaixuan Gate, the nearest single lane leads out of campus.
    await visit(p, site, "/?place=south-gate&mode=bike&pov=third");
    await waitMode("bike");
    await choose("主图", "主图书馆");
    await click("导航");
    await p.waitForFunction(() => window.sjtuStats().route === "library");
    await click("查看路线");
    await p.locator("dialog.large-map canvas").waitFor();
    await snap("one-way");
    for (const width of touch ? [320, 375, 390, 430, 520, 521, 680, 681, 390] : [1280]) {
      if (touch) await p.setViewportSize({ width, height: 844 });
      const pins = await p.locator(".map-layout .mark:visible").evaluateAll((buttons) =>
        buttons.map((b) => {
          const { left, top, right, bottom } = b.getBoundingClientRect();
          return { name: b.title, left, top, right, bottom };
        }),
      );
      assert.equal(pins.length, 8);
      for (const [i, a] of pins.entries())
        for (const b of pins.slice(i + 1))
          assert(
            a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top,
            `At ${width}px, ${a.name} overlaps ${b.name}`,
          );
    }
    await click("关闭");
    await click("取消导航");

    // This is the actual vehicle junction nearest the Zhiyuan Lake walk.
    await visit(p, site, "/?x=868.974&y=409.87&yaw=0&pitch=0&altitude=0&mode=car");
    await waitMode("car");
    await attr("actor", "coupe");
    await choose("致远湖", "致远湖 · 双桥和沿岸步道");
    await click("导航");
    await p.getByText("建议步行 · 约 97 m", { exact: true }).waitFor();
    await click("查看路线");
    await p.getByText(/虚线.*97 m.*建议下车步行/).waitFor();
    await snap("approach");
    await click("关闭");
    await click("步行");
    await waitMode("walk");
    await p.getByText("建议步行 · 约 97 m", { exact: true }).waitFor({ state: "hidden" });
    await p.waitForFunction(() => window.sjtuStats().route === "zhiyuan");
    await click("取消导航");
    console.log(name, "one-way departure, vehicle junction and walk transfer OK");
    assert(!requests.some((path) => /^\/api\/save/.test(path)));
    assert.deepEqual(errors, []);
    console.log(name, "atlas gestures, camera continuity, return on foot, legacy links OK");
  } catch (e) {
    console.error(
      e,
      name,
      "at",
      p.url(),
      await p
        .evaluate(() => [
          document.body.innerText.slice(0, 400),
          document.body.dataset,
          window.sjtuStats?.()?.failed,
        ])
        .catch(() => null),
      errors,
    );
    await snap("failure").catch(() => {});
    throw e;
  } finally {
    await browser.close();
  }
}
try {
  console.log("Test site", site, "Screenshots", out);
  if (process.env.SJTU_ENGINE !== "webkit") await test(chromium, false);
  if (process.env.SJTU_ENGINE !== "chromium") await test(webkit, true);
} finally {
  await stop();
}
