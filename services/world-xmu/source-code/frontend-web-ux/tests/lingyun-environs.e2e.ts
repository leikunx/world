import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { directoryPlaces, walkStart } from "../src/pages/home/campus-index";
import { Game } from "../src/pages/home/game";
import { qualityKey } from "../src/shared/game-quality";
import { seedSave } from "./local-progress";

const gates = [
  [371, "凌云北路东院门", "C67", "游戏内闭门", /南端/],
  [372, "凌云六舍西院门", "C131", "游戏内闭门", /上坡岔口/],
  [373, "凌云四舍东院门", "C71", "游戏内闭门", /北端/],
] as const;
const services = [
  ["b393344", "凌云上片区便民服务站", "勤业6", "物业办公室"],
  ["b393364", "凌云下片区便民服务站", "凌云2", "安防岗亭"],
] as const;
const qinyeSix = { x: -351.2, z: -462.2, yaw: -4.55790232 };
const street = { x: -342.7, z: -393.3, yaw: 2.76 };
const stair = { x: -329.48, z: -347.57, yaw: -1.3 };
const westGate = { x: -340.2, z: -385.29, facingX: -335.365, facingZ: -384.25 };
const cafeteriaTitle = "凌云餐厅区域 · 店面未核";
const cafeteria = { key: "p389989", search: "凌云餐厅" };
const cafeteriaExterior = walkStart(directoryPlaces.find((place) => place.key === cafeteria.key)!);

async function start(page: Page, player = qinyeSix, url = "/?prefetch=0") {
  const game = new Game();
  game.player = { ...player };
  game.view = player.yaw;
  game.daylight = 0;
  game.character = "qingxian";
  game.outfit = 0;
  await seedSave(page, game.snapshot());
  await page.addInitScript((key) => {
    if (location.protocol !== "http:") return;
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    localStorage.setItem(key, "high");
  }, qualityKey);
  await page.goto(url);
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await page.waitForFunction(() => !!window.game && !!window.walkCamera);
}

async function openDirectory(page: Page) {
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await expect(page.locator("#bird")).toBeVisible();
}

async function select(page: Page, query: string, key: string) {
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(query);
  await page.locator(`#birdList button[data-key="${key}"]`).click();
}

function progress(page: Page) {
  return page.evaluate(() => ({
    visited: Array.from(window.game.visited).sort((a, b) => a - b),
    marks: JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}").marks ?? [],
    relocations: window.game.relocations,
  }));
}

async function evidence(page: Page, info: TestInfo, name: string) {
  const pose = await page.evaluate(() => {
    const game = window.game;
    const camera = window.walkCamera;
    return {
      ...game.player,
      height: game.height,
      view: game.view,
      pitch: game.pitch,
      camera: camera.position.toArray(),
      direction: camera.getWorldDirection(camera.position.clone()).toArray(),
      location: document.getElementById("location")?.textContent,
      destination: document.getElementById("destination")?.textContent,
      stamp: document.getElementById("stampNow")?.textContent,
    };
  });
  await page.screenshot({ path: info.outputPath(name + ".png"), scale: "css" });
  await info.attach(name + "-pose", {
    contentType: "application/json",
    body: JSON.stringify(pose),
  });
  return pose;
}

async function follow(page: Page) {
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 22000 });
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("w");
  try {
    await expect(target).toHaveAttribute("data-route", "", { timeout: 33000 });
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
}

test.use({ viewport: { width: 1124, height: 662 }, reducedMotion: "no-preference" });

test("凌云院门可按门名和编号查找，六舍西院门从街侧查看", async ({ page }, info) => {
  test.setTimeout(115000);
  await start(page, street);
  const before = await progress(page);
  await openDirectory(page);
  for (const [id, name, alias, status, detour] of gates) {
    for (const query of [name, String(id), alias]) {
      await select(page, query, "courtyard-" + id);
      await expect(page.locator("#birdName")).toHaveText(name);
      await expect(page.locator("#birdKind")).toContainText(status);
      await expect(page.locator("#birdAlias")).toContainText(detour);
    }
    await evidence(page, info, `courtyard-${id}-directory`);
  }
  await select(page, "凌云六舍西院门", "courtyard-372");
  await follow(page);
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
  await expect
    .poll(() =>
      page.evaluate(({ facingX, facingZ }) => {
        const camera = window.walkCamera;
        const forward = camera.getWorldDirection(camera.position.clone());
        const x = facingX - camera.position.x;
        const z = facingZ - camera.position.z;
        return (
          (forward.x * x + forward.z * z) / (Math.hypot(forward.x, forward.z) * Math.hypot(x, z))
        );
      }, westGate),
    )
    .toBeGreaterThan(0.9);
  const pose = await evidence(page, info, "sixth-courtyard-west-street");
  expect(Math.hypot(pose.x - westGate.x, pose.z - westGate.z)).toBeLessThan(0.75);
  expect(Math.hypot(pose.x - street.x, pose.z - street.z)).toBeGreaterThan(6);
  const heading = Math.atan2(westGate.facingX - pose.x, pose.z - westGate.facingZ);
  expect(Math.cos(pose.view - heading)).toBeGreaterThan(0.92);
  expect(await progress(page)).toEqual(before);
  await expect(page.locator("#stampSuccess")).toBeHidden();
});

test("凌云北路东院门在下阶前提示从南端绕行", async ({ page }, info) => {
  test.setTimeout(65000);
  await start(page, stair);
  const hint = page
    .locator("#hud")
    .getByText(/台阶下的院门在游戏内关闭.*南端/)
    .first();
  await expect(hint).toBeVisible();
  const pose = await evidence(page, info, "north-courtyard-above-stairs");
  expect(Math.hypot(pose.x - stair.x, pose.z - stair.z)).toBeLessThan(0.35);
  expect(pose.height).toBeGreaterThan(25);
});

test("两张凌云便民服务站卡只提供关联楼外参考与校方出处", async ({ page }, info) => {
  test.setTimeout(90000);
  await start(page);
  await openDirectory(page);
  for (const [key, name, building, detail] of services) {
    await select(page, name, key);
    await expect(page.locator("#birdName")).toHaveText(name);
    await expect(page.locator("#birdAlias")).toContainText(new RegExp(building + ".*" + detail));
    await expect(page.locator("#birdKind")).toContainText("待核");
    await expect(page.locator("#birdWalk")).toContainText(building + "楼外");
    await expect(page.locator("#birdPoint")).toContainText(building + "楼外");
    await expect(page.locator("#birdSource")).toHaveAttribute("href", /hqjt\.xmu\.edu\.cn/);
    await evidence(page, info, `${building}-service-reference`);
  }
});

for (const entry of ["搜索", "图签", "勤业6步行"] as const) {
  test(`凌云餐厅从${entry}抵达同一楼外参照，保持店面未核`, async ({ page }, info) => {
    test.setTimeout(115000);
    const pin = entry === "图签";
    await start(page, qinyeSix, pin ? "/?place=思明鸟瞰&site=凌云餐厅&prefetch=0" : "/?prefetch=0");
    const before = await progress(page);
    if (pin) await page.locator(`#birdLabels button[data-key="${cafeteria.key}"]`).click();
    else {
      await openDirectory(page);
      await select(page, cafeteria.search, cafeteria.key);
    }
    await expect(page.locator("#birdName")).toHaveText(cafeteriaTitle);
    await expect(page.locator("#birdAlias")).toContainText("店面未核");
    await evidence(page, info, "cafeteria-reference");
    if (entry === "勤业6步行") await follow(page);
    else await page.locator("#birdWalk").click();
    await expect(page.locator("#hud")).toBeVisible();
    await expect(page.locator("#location")).toContainText("勤业4");
    await expect(page.locator("#destination")).toContainText("店面未核");
    await expect(page.locator("#notice")).not.toContainText("已抵达 · 凌云餐厅");
    await expect(page.locator("#stampSuccess")).toBeHidden();
    await expect(page.locator("#stampNow")).not.toContainText("凌云餐厅");
    const after = await progress(page);
    expect(after.marks).toEqual(before.marks);
    expect(after.visited).toEqual(before.visited);
    if (entry === "勤业6步行") expect(after.relocations).toBe(before.relocations);
    const pose = await evidence(page, info, "cafeteria-outside");
    expect(Math.hypot(pose.x - cafeteriaExterior.x, pose.z - cafeteriaExterior.z)).toBeLessThan(
      0.8,
    );
    expect(Math.hypot(pose.x - qinyeSix.x, pose.z - qinyeSix.z)).toBeGreaterThan(10);
  });
}
