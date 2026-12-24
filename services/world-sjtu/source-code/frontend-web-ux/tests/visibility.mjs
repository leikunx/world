// A drawn actor can still be invisible behind a branch. Compare actual
// frames with two finishes while the camera and character stay motionless.
import { chromium, webkit } from "@playwright/test";
import { PNG } from "pngjs";
import assert from "node:assert/strict";
import { readFileSync, appendFileSync } from "node:fs";
import { preview, visit, settle, state } from "./site.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const places = read("../../../data/places.json");
const sites = read("../../../test/dataset/索引.json").地点;
const args = process.argv.slice(2);
const targets = args.length
  ? args.map(Number)
  : sites.filter((s) => s.优先级 === "P0").map((s) => Number(s.编号));
const ids = new Set([339, ...targets]);
for (const id of ids) assert(Number.isInteger(id) && places[id - 1]);

// Ignore buttons, the compass and the notification above the character.
// A small RGB change due to antialiasing is not evidence of a visible suit.
function countPixels(a, b) {
  const { width, height } = a;
  assert.equal(width, b.width);
  assert.equal(height, b.height);
  let changed = 0;
  for (let y = Math.floor(0.43 * height); y < 0.88 * height; y++) {
    for (let x = Math.floor(0.23 * width); x < 0.77 * width; x++) {
      const n = 4 * (y * width + x);
      let delta = 0;
      for (let k = n; k < n + 3; k++) delta += Math.abs(a.data[k] - b.data[k]);
      if (delta >= 90) changed++;
    }
  }
  return changed;
}

const { out, site, stop } = await preview();
const failed = [];
async function checkBonnet(page, name, mobile) {
  await visit(page, site, "/?place=gate&pov=third");
  await settle(page);
  await page.keyboard.press("e");
  for (const [paint, label] of ["red", "white", "blue", "restored"].entries()) {
    if (label === "restored") {
      await page.waitForFunction(() => {
        const save = JSON.parse(localStorage.getItem("world-sjtu:walk:v1"));
        return save?.mode === "car" && save.third === false;
      });
      await visit(page, site, "/");
    } else {
      if (paint) await page.keyboard.press("x");
      await page.waitForSelector('body[data-actor="coupe"][data-paint="' + paint + '"]');
      await page.keyboard.press("v");
    }
    await page.waitForSelector('body[data-actor="cockpit"][data-camera="first"]');
    await settle(page);
    assert.equal((await state(page)).body.paint, String(Math.min(paint, 2)));
    const { data, width, height } = PNG.sync.read(
      await page.screenshot({
        scale: "css",
        path: out + "/" + name + "-bonnet-" + label + ".png",
      }),
    );
    // Sample a patch inside a fender at the default field of view. Its
    // position changes with the portrait cockpit's wider lens.
    const x = Math.floor(width * (mobile ? 0.12 : 0.74));
    const y = Math.floor(height * (mobile ? 0.565 : 0.7));
    const rgb = [0, 0, 0];
    for (let i = -5; i <= 5; i++)
      for (let j = -5; j <= 5; j++)
        for (let k = 0; k < 3; k++) rgb[k] += data[4 * ((y + j) * width + x + i) + k] / 121;
    const [r, g, b] = rgb;
    console.log(name, "bonnet", label, rgb.map(Math.round));
    if (label === "red") assert(r > g + 55 && r > b + 55);
    else if (label === "white")
      assert(Math.min(...rgb) > 145 && Math.max(...rgb) - Math.min(...rgb) < 45);
    else assert(b > r + 25 && b > g);
  }
}
async function checkKerb(page, name) {
  const c = 0.93295848427,
    s = 0.35998398107;
  const local = ({ x, y }) => [
    (x + 139.911) * c + (y - 365.971) * s,
    (y - 365.971) * c - (x + 139.911) * s,
  ];
  const start = async (v, back = false) => {
    // Stand on Wenjun Road and face toward the curb, or away from it.
    // Use the regular share link without writing to the running scene.
    const x = -139.911 + c * 48.2 - s * v,
      y = 365.971 + s * 48.2 + c * v;
    const yaw = back ? Math.atan2(-c, -s) : Math.atan2(c, s);
    const params = new URLSearchParams({
      x,
      y,
      yaw,
      pitch: -0.06,
      altitude: 0,
      mode: "walk",
      view: "third",
    });
    await visit(page, site, "/?" + params);
    await settle(page);
    const now = await state(page);
    assert.equal(now.body.actor, "changfeng");
    assert.equal(now.body.skin, "霜刃");
    const [a, b] = local(now);
    assert(Math.hypot(a - 48.2, b - v) < 0.005);
  };
  const move = async (key) => {
    await page.keyboard.down(key);
    try {
      const sample = await page.waitForFunction(() => {
        const s = window.sjtuStats();
        // Read collision and pose in one frame. Sliding along an angled
        // edge can clear the blocked flag again on the next frame.
        if (s.blocked || s.pace > 4.06)
          return {
            x: s.x,
            y: s.y,
            blocked: s.blocked,
            pace: s.pace,
            camera: document.body.dataset.camera,
          };
      });
      return sample.jsonValue();
    } finally {
      await page.keyboard.up(key);
    }
  };
  const shot = (label) =>
    page.screenshot({ scale: "css", path: out + "/" + name + "-curb-" + label + ".png" });
  for (const v of [31.8, 37.48, 42.6, 69.92, 75.4]) {
    await start(v);
    const hit = await move("w");
    const [u, at] = local(hit);
    console.log(name, "curb contact", v, u, at, hit.blocked, hit.pace);
    assert(hit.blocked && u > 49.6 && u < 50.34 && Math.abs(at - v) < 0.2);
    assert.equal(hit.camera, "third");
    if (v === 37.48) await shot("look");
  }
  for (const v of [34.64, 40.04, 72.66]) {
    await start(v);
    const gap = await move("w");
    const [u, at] = local(gap);
    assert(!gap.blocked && u > 52.22 && Math.abs(at - v) < 0.08);
  }
  for (const car of [false, true]) {
    if (car) {
      await visit(page, site, "/?place=dining3");
      await settle(page);
      await page.keyboard.press("e");
      await page.waitForSelector('body[data-actor="coupe"]');
    } else await start(37.48, true);
    const back = await move("s");
    assert(back.blocked && (car ? back.pace < 3.5 : Math.abs(local(back)[0] - 49.9) < 0.15));
    const warning = page.locator("#notice");
    assert(await warning.isVisible());
    assert.equal(await warning.textContent(), "后方有障碍，请换个方向");
    await shot(car ? "reverse" : "back");
  }
  console.log(name, "five parked cars, three gaps and both reverse stops on Wenjun Road OK");
}
async function check(engine) {
  const mobile = engine === webkit;
  const browser = await engine.launch(
    mobile ? {} : { channel: process.env.CHROME_CHANNEL || "chrome" },
  );
  const name = engine.name();
  try {
    const page = await browser.newPage(
      mobile
        ? {
            viewport: { width: 390, height: 844 },
            isMobile: true,
            hasTouch: true,
            deviceScaleFactor: 2,
          }
        : { viewport: { width: 1060, height: 660 } },
    );
    page.on("pageerror", (e) => failed.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") failed.push(m.text());
    });
    let reference = 0;
    // Reproduce the saved eye level at the end of the first R02 leg.
    // Arriving on foot retains the pitch from the small lakeside plaza.
    const views = [...ids].map((id) => ({ id, key: String(id) }));
    if (ids.has(155)) views.push({ id: 155, key: "155-lakeside" });
    for (const { id, key: shot } of views) {
      const [key, , title] = places[id - 1];
      const link =
        shot === "155-lakeside"
          ? "/?x=-394.9387&y=-318.91473&yaw=-0.846&pitch=-0.091&altitude=0&mode=walk"
          : "/?place=" + encodeURIComponent(key) + "&pov=third";
      await visit(page, site, link);
      await settle(page);
      const frame = async (finish, filename) => {
        await page.waitForSelector('body[data-skin="' + finish + '"][data-suit="changfeng"]');
        await settle(page);
        return PNG.sync.read(
          await page.screenshot({
            scale: "css",
            path: out + "/" + name + "-" + shot + "-" + filename + ".png",
          }),
        );
      };
      const before = await state(page);
      const frost = await frame("霜刃", "frost");
      await page.keyboard.press("t");
      const gold = await frame("曜金", "gold");
      const after = await state(page);
      for (const key of ["x", "y", "feet", "altitude", "yaw", "pitch", "pace", "speed", "fov"]) {
        assert(Number.isFinite(before[key]), key);
        assert.equal(after[key], before[key], key);
      }
      // WebKit can differ by a last bit when rebuilding the same camera
      // rotation. Check every derived coefficient, with the pose exact.
      for (const key of ["matrix", "projection"]) {
        assert.equal(after[key].length, 16);
        assert.equal(before[key].length, 16);
        after[key].forEach((v, i) => assert(Math.abs(v - before[key][i]) < 1e-12, key));
      }
      assert.equal(after.mode, "walk");
      const pixels = countPixels(frost, gold);
      if (id === 339) {
        reference = pixels;
        assert(reference > 1000, "Missing gate reference");
      }
      const result = {
        name,
        id,
        shot,
        title,
        camera: after.body.camera,
        actor: after.body.actor,
        pixels,
        ratio: pixels / reference,
      };
      console.log(JSON.stringify(result));
      appendFileSync(out + "/visibility.jsonl", JSON.stringify(result) + "\n");
      if (
        after.body.camera !== "third" ||
        after.body.actor !== "changfeng" ||
        pixels < reference * 0.5
      )
        failed.push(result);
      await page.keyboard.press("t");
      await page.waitForSelector('body[data-skin="潮汐"]');
      await page.keyboard.press("t");
      await page.waitForSelector('body[data-skin="霜刃"]');
    }
    if (!args.length || targets.includes(339)) await checkBonnet(page, name, mobile);
    if (ids.has(8)) await checkKerb(page, name);
  } finally {
    await browser.close();
  }
}
try {
  assert.equal(new URL(site).hostname, "127.0.0.1");
  if (process.env.SJTU_ENGINE !== "webkit") await check(chromium);
  if (process.env.SJTU_ENGINE !== "chromium") await check(webkit);
  assert.deepEqual(failed, []);
} finally {
  await stop();
}
