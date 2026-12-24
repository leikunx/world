import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { exercise, shot, info, save, scene, keys } from "./browser.mjs";
const waitFor = (p, name, value) => p.locator("body[data-" + name + '="' + value + '"]').waitFor();
const find = (p, name) => p.getByRole("button", { name, exact: true });
const select = async (p, term) => {
  await p.click("#search");
  await p.fill('input[type="search"]', term);
  await p.keyboard.press("Enter");
  await p.waitForSelector("#card:not([hidden])");
};
const point = async (p, id) => {
  const r = await p.locator(id).boundingBox();
  assert(r, id);
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};
const touch = (cdp, type, ...touchPoints) =>
  cdp.send("Input.dispatchTouchEvent", { type: "touch" + type, touchPoints });
async function checkButtons(p, ids) {
  for (const id of ids) {
    const valid = await p.locator("#" + id).evaluate((el) => {
      const b = el.getBoundingClientRect(),
        x = b.x + b.width / 2,
        y = b.y + b.height / 2;
      return (
        b.width > 0 &&
        b.height > 0 &&
        x >= 0 &&
        y >= 0 &&
        x < innerWidth &&
        y < innerHeight &&
        el.contains(document.elementFromPoint(x, y))
      );
    });
    assert(valid, "Control covered or outside the viewport: " + id);
  }
}
async function release(p, ms = 450) {
  await p.waitForTimeout(ms);
  const first = await save(p);
  await p.waitForTimeout(320);
  assert.deepEqual(await save(p), first);
  return first;
}
await exercise(async ({ open }) => {
  const p = await open();
  await p.goto("/");
  await scene(p, "game");
  await p.waitForTimeout(750);
  await checkButtons(p, [
    "map",
    "photo",
    "view",
    "progress",
    "bike",
    "car",
    "fly",
    "pause",
    "bearing",
  ]);
  await p.keyboard.press("v");
  await waitFor(p, "camera", "first");
  await shot(p, "first-person");
  await p.keyboard.press("v");
  await waitFor(p, "camera", "third");
  await p.keyboard.press("Space");
  await waitFor(p, "animation", "Hover");
  await p.waitForTimeout(250);
  await shot(p, "jump");
  await waitFor(p, "animation", "Idle");
  for (const [k, mode] of [
    ["b", "bike"],
    ["e", "car"],
    ["f", "fly"],
  ]) {
    await p.keyboard.press(k);
    await waitFor(p, "mode", mode);
    await keys(p, "w", 600);
    await p.waitForTimeout(1400);
    await shot(p, mode);
    const loc = await save(p);
    assert.equal(loc.mode, mode);
    assert(loc.z < 571);
    if (mode === "fly") {
      await keys(p, "Space", 420);
      await p.waitForTimeout(1400);
      assert((await save(p)).height > 84);
    }
  }
  await p.keyboard.press("t");
  await p.waitForTimeout(400);
  await shot(p, "dusk");
  await p.click("#light");
  await p.click("#pause");
  await find(p, "蓝羽机甲").click();
  await find(p, "流畅 · 60 帧").click();
  await p.click("#close");
  await waitFor(p, "actor", "lanyu");
  const flying = await release(p, 1300);
  await p.click("#map");
  await scene(p, "sandbox");
  await p.click("#whitebox");
  await scene(p, "whitebox");
  await select(p, "镜心湖");
  await p.click("#angle");
  await p.waitForTimeout(500);
  assert.deepEqual(await save(p), flying);
  await p.click("#back");
  await scene(p, "game");
  await waitFor(p, "mode", "fly");
  assert.deepEqual(await save(p), flying);
  await p.reload();
  await scene(p, "game");
  await waitFor(p, "actor", "lanyu");
  assert.equal((await save(p)).mode, "fly");
  await p.click("#map");
  await scene(p, "sandbox");
  await select(p, "beidalou");
  await p.click("#land");
  await scene(p, "game");
  assert.equal(await p.innerText("#where"), "北大楼");
  await p.waitForTimeout(980);
  await shot(p, "north-building");
  await p.click("#photo");
  await p.waitForSelector('#content img[src^="data:image/jpeg"]');
  await find(p, "我的相册").click();
  await p.waitForSelector(".album img");
  await p.click("#close");
  await p.keyboard.press("m");
  await scene(p, "sandbox");
  await select(p, "大礼堂");
  await p.click("#guide");
  await scene(p, "game");
  await waitFor(p, "journey", "guide");
  await p.waitForFunction(() => !document.getElementById("task").innerText.includes("规划路线"));
  console.log("Wayfinding", await p.innerText("#task"));
  assert.match(await p.innerText("#task"), /步行指引/);
  await p.click("#map");
  await scene(p, "sandbox");
  await p.waitForSelector("#courseLine[d]", { state: "attached" });
  await p.click("#resume");
  await scene(p, "game");
  await waitFor(p, "journey", "guide");
  const plans = await p.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((e) => e.name.includes("/paths-"))
      .map((e) => e.encodedBodySize),
  );
  assert.equal(plans.length, 1);
  assert(plans[0] > 0 && plans[0] < 100000);
  await p.keyboard.press("g");
  await p.keyboard.down("Shift");
  await p.keyboard.down("w");
  try {
    await p.waitForSelector("body:not([data-journey])", { timeout: 50000 });
  } finally {
    await p.keyboard.up("w");
    await p.keyboard.up("Shift");
  }
  await p.waitForTimeout(750);
  assert.equal(await p.innerText("#where"), "大礼堂");
  // A destination label alone can appear several metres early, on the
  // other side of the planted island on the approach to the colonnade.
  const hall = JSON.parse(
    readFileSync(new URL("../../../data/places.json", import.meta.url), "utf8"),
  ).find((place) => place.key === "02");
  const arrival = await save(p);
  assert.equal(arrival.mode, "walk");
  assert(Math.hypot(arrival.x - hall.landing.x, arrival.z - hall.landing.z) < 0.75);
  assert(Math.abs(arrival.yaw - hall.framing.yaw) < 0.001);
  assert(Math.abs(arrival.pitch - hall.framing.pitch) < 0.001);
  assert(arrival.z < hall.z && Math.cos(arrival.yaw) < -0.9, "Face the north colonnade");
  await shot(p, "arrived");
  console.log("Cameras, transports, progress and full route to auditorium passed", plans);
  await p.keyboard.press("j");
  await find(p, "乘观光车").click();
  await waitFor(p, "journey", "shuttle");
  await p.waitForSelector("#depart:visible", { timeout: 13000 });
  await shot(p, "shuttle");
  await p.click("#leave");
  await waitFor(p, "mode", "walk");
  await p.keyboard.press("j");
  await find(p, "南门计时").click();
  await waitFor(p, "journey", "race");
  await p.keyboard.press("h");
  await p.waitForSelector("dialog[open]");
  const hold = await p.innerText("#task");
  await p.waitForTimeout(1250);
  assert.equal(await p.innerText("#task"), hold);
  await p.click("#close");
  await p.keyboard.down("Shift");
  await p.keyboard.down("w");
  try {
    await p.getByRole("heading", { name: "抵达西区图书馆" }).waitFor({ timeout: 46000 });
  } finally {
    await p.keyboard.up("w");
    await p.keyboard.up("Shift");
  }
  await shot(p, "finish");
  const best = await p.evaluate(() => JSON.parse(localStorage.getItem("nju-suzhou:progress-v1")));
  assert(best.best > 20 && best.best < 47);
  for (const k of ["24", "s11", "04", "01"]) assert(best.stamps.includes(k), k);
  assert(best.photos.includes("01"));
  console.log("Race and stamps", best);
  await p.context().close();
  if (process.env.NJU_ENGINE === "webkit") return;
  const phone = await open(true);
  const cdp = await phone.context().newCDPSession(phone);
  await phone.goto("/sky_view?mode=sandbox");
  await scene(phone, "sandbox");
  await phone.waitForTimeout(900);
  await checkButtons(phone, [
    "search",
    "tour",
    "layers",
    "top",
    "plus",
    "back",
    "whitebox",
    "sandbox",
    "start",
  ]);
  await shot(phone, "phone-map");
  const mark = await point(phone, "#markers button:not([hidden]):not(#me) >> nth=0");
  const second = { x: mark.x > 190 ? mark.x - 62 : mark.x + 62, y: mark.y + 8 };
  const heading = (await info(phone)).scale;
  await touch(cdp, "Start", mark, second);
  for (let i = 1; i <= 12; i++)
    await touch(
      cdp,
      "Move",
      { ...mark, y: mark.y - i },
      { x: second.x + (second.x > mark.x ? i * 6 : -i * 6), y: second.y + i },
    );
  await touch(cdp, "End");
  await phone.waitForTimeout(480);
  assert.notEqual((await info(phone)).scale, heading);
  assert(await phone.locator("#card").isHidden());
  await phone.tap("#fit");
  await phone.waitForTimeout(300);
  await phone.locator("#markers button:visible:not(#me)").first().tap();
  await phone.waitForSelector("#card:visible");
  await checkButtons(phone, ["dismiss", "angle", "guide", "land"]);
  await phone.tap("#dismiss");
  await phone.tap("#start");
  await scene(phone, "game");
  await checkButtons(phone, [
    "pad",
    "map",
    "view",
    "jump",
    "sprint",
    "bike",
    "car",
    "fly",
    "light",
  ]);
  await phone.tap("#jump");
  await waitFor(phone, "animation", "Hover");
  await waitFor(phone, "animation", "Idle");
  const pad = await point(phone, "#pad");
  await touch(cdp, "Start", pad);
  await touch(cdp, "Move", { x: pad.x, y: pad.y - 49 });
  await phone.waitForTimeout(850);
  await touch(cdp, "End");
  const after = await release(phone, 800);
  assert(after.z < 571);
  await phone.tap("#view");
  await waitFor(phone, "camera", "first");
  await shot(phone, "phone-walk");
  await phone.setViewportSize({ width: 844, height: 390 });
  await phone.waitForTimeout(500);
  await checkButtons(phone, ["map", "pad", "view", "bike", "car", "fly"]);
  await phone.tap("#fly");
  await waitFor(phone, "mode", "fly");
  await phone.waitForTimeout(1300);
  await shot(phone, "phone-flight");
  await phone.tap("#map");
  await scene(phone, "sandbox");
  await checkButtons(phone, ["search", "layers", "top", "back", "tour", "pan", "rotate"]);
  for (const mode of ["pan", "rotate"]) {
    await phone.tap("#" + mode);
    assert.equal(await phone.getAttribute("#" + mode, "aria-pressed"), "true");
  }
  await shot(phone, "phone-landscape-map");
  await phone.setViewportSize({ width: 390, height: 844 });
  await phone.waitForTimeout(400);
  await phone.tap("#resume");
  await scene(phone, "game");
  await waitFor(phone, "mode", "fly");
  console.log("Touch, pinching on a marker, orientation and second input passed");
  await phone.context().close();
});
