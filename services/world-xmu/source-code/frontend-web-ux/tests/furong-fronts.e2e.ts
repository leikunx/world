import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { qualityKey } from "../src/shared/game-quality";
import { seedSave } from "./local-progress";

const twelve = { key: "b389893", name: "芙蓉12", x: -358.53, z: -184.92, yaw: 2.94 };
const ten = { key: "b389895", name: "芙蓉10", x: -345.21, z: -127.26, yaw: -0.2 };
const four = { key: "b382476", name: "芙蓉4", x: -433.06, z: -129.4 };
const ziqin = { key: "b382472", name: "自钦楼", x: -468.8963, z: -140.7016 };
const serviceName = "芙蓉片区便民服务站";
const cafeName = "自钦楼一楼咖啡厅";
const fourDetail = { x: -421.11, z: -122.89, yaw: 0.52606802 };
const plaza = { x: -445.18, z: -130.82, yaw: -4.89379551 };
const arcades = { x: -491.06, z: -271.19, yaw: 1.79967911 };
const hideHud = "#hud { visibility: hidden !important; }";

type Point = { x: number; z: number };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

async function start(page: Page, player: Point & { yaw: number }, pitch = -0.04) {
  const game = new Game();
  game.player = { x: player.x, z: player.z, yaw: player.yaw };
  game.view = player.yaw;
  game.pitch = pitch;
  game.daylight = 0;
  game.character = "qingxian";
  game.outfit = 0;
  await seedSave(page, game.snapshot());
  await page.addInitScript((key) => {
    if (location.protocol !== "http:") return;
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    localStorage.setItem(key, "high");
  }, qualityKey);
  await page.goto("/?prefetch=0");
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-quality", "high");
  await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 45000 });
  await expect(page.locator("#hud")).toBeVisible();
  await page.waitForFunction(
    () =>
      !!window.game &&
      !!window.walkCamera &&
      performance.getEntriesByName("xmu-playable").length > 0,
  );
  const landed = await page.evaluate(() => window.game.player);
  expect(distance(landed, player)).toBeLessThan(0.5);
}

async function directory(page: Page) {
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await expect(page.locator("#bird")).toBeVisible();
}

async function select(page: Page, query: string, key: string) {
  await page.locator("#birdSearch").fill(query);
  await page.locator(`#birdList button[data-key="${key}"]`).click();
}

function state(page: Page) {
  return page.evaluate(() => {
    const game = window.game;
    const camera = window.walkCamera;
    return {
      ...game.player,
      height: game.height,
      view: game.view,
      pitch: game.pitch,
      camera: camera.position.toArray(),
      direction: camera.getWorldDirection(camera.position.clone()).toArray(),
      floor: game.footSupport?.floor ?? 0,
      daylight: game.daylight,
      relocations: game.relocations,
      marks: JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}").marks ?? [],
      location: document.getElementById("location")?.textContent,
      destination: document.getElementById("destination")?.textContent,
      stamp: document.getElementById("stampNow")?.textContent,
    };
  });
}

async function evidence(page: Page, info: TestInfo, name: string, clean = false) {
  const pose = await state(page);
  await page.screenshot({
    path: info.outputPath(name + ".png"),
    scale: "css",
    style: clean ? hideHud : undefined,
  });
  await info.attach(name + "-pose", {
    contentType: "application/json",
    body: JSON.stringify(pose),
  });
  return pose;
}

async function walk(page: Page) {
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 22000 });
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await expect(target).toHaveAttribute("data-route", "", { timeout: 42000 });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  await page.waitForFunction(() => window.game.speed === 0);
}

async function face(page: Page, point: Point) {
  await expect
    .poll(() =>
      page.evaluate(({ x, z }) => {
        const camera = window.walkCamera;
        const axis = camera.getWorldDirection(camera.position.clone());
        const dx = x - camera.position.x;
        const dz = z - camera.position.z;
        return (axis.x * dx + axis.z * dz) / (Math.hypot(axis.x, axis.z) * Math.hypot(dx, dz));
      }, point),
    )
    .toBeGreaterThan(0.88);
}

async function drag(page: Page, dx: number, dy: number) {
  await page.mouse.move(440, 310);
  await page.mouse.down();
  try {
    await page.mouse.move(440 + dx, 310 + dy, { steps: 9 });
  } finally {
    await page.mouse.up();
  }
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        requestAnimationFrame(() => requestAnimationFrame(() => done()));
      }),
  );
}

async function frame(page: Page, yaw: number, pitch: number) {
  const current = await state(page);
  const turn = current.view - yaw;
  const dx = Math.round(Math.atan2(Math.sin(turn), Math.cos(turn)) / 0.0075);
  const dy = Math.round((pitch - current.pitch) / 0.005);
  if (dx || dy) await drag(page, dx, dy);
}

test.use({ viewport: { width: 1124, height: 662 }, reducedMotion: "no-preference" });

test("从芙蓉12按便民服务站的指引走到芙蓉10楼外", async ({ page }, info) => {
  test.setTimeout(115000);
  await start(page, twelve);
  const before = await evidence(page, info, "furong-12-start");
  await directory(page);
  await select(page, serviceName, ten.key);
  await expect(page.locator("#birdName")).toHaveText(serviceName);
  await expect(page.locator("#birdAlias")).toContainText("芙蓉10安防岗亭");
  await expect(page.locator("#birdPoint")).toHaveText("导航到芙蓉10楼外");
  await expect(page.locator("#birdSource")).toHaveAttribute("href", /hqjt\.xmu\.edu\.cn/);
  await evidence(page, info, "furong-service-reference");
  await walk(page);
  await expect(page.locator("#location")).toContainText("芙蓉10");
  await expect(page.locator("#destination")).toContainText("服务站入口待核");
  await expect(page.locator("#stampNow")).toBeHidden();
  await expect(page.locator("#stampSuccess")).toBeHidden();
  await face(page, { x: -346.85, z: -135.33 });
  const arrival = await evidence(page, info, "furong-10-exterior");
  expect(distance(arrival, ten)).toBeLessThan(0.8);
  expect(distance(before, arrival)).toBeGreaterThan(45);
  expect(arrival.relocations).toBe(before.relocations);
  expect(arrival.marks).toEqual(before.marks);
});

test("由芙蓉10连续步行到四号楼入口及自钦楼台阶外", async ({ page }, info) => {
  test.setTimeout(145000);
  await start(page, ten);
  const before = await state(page);
  for (const building of [four, ziqin]) {
    await directory(page);
    await select(page, building.name, building.key);
    await expect(page.locator("#birdName")).toHaveText(building.name);
    if (building === four) await expect(page.locator("#birdAlias")).toContainText("黑色拱门");
    await walk(page);
    await expect(page.locator("#location")).toHaveText(building.name);
    if (building === four) await face(page, { x: -421.35, z: -133.68 });
    else await frame(page, -1.12129551, -0.14);
    const arrival = await evidence(
      page,
      info,
      building === four ? "furong-4-entrance" : "ziqin-steps",
      true,
    );
    expect(distance(arrival, building)).toBeLessThan(1);
    expect(arrival.floor).toBe(0);
    expect(arrival.relocations).toBe(before.relocations);
    expect(arrival.marks).toEqual(before.marks);
  }
});

test("自钦楼咖啡厅仅显示有日期和来源的旧招租资料", async ({ page }, info) => {
  test.setTimeout(90000);
  await start(page, plaza);
  await directory(page);
  for (const query of [cafeName, "自钦楼咖啡厅"]) {
    await page.locator("#birdSearch").fill(query);
    await page
      .locator("#birdList")
      .getByRole("button", { name: new RegExp(cafeName) })
      .click();
    await expect(page.locator("#birdName")).toHaveText(cafeName);
    await expect(page.locator("#birdKind")).toContainText("招租旧闻");
    await expect(page.locator("#birdAlias")).toContainText("2024 年 1 月 11 日");
    await expect(page.locator("#birdAlias")).toContainText("入口、现址及营业状态待核");
    await expect(page.locator("#birdSource")).toHaveAttribute(
      "href",
      "https://zchqc.xmu.edu.cn/info/1482/195281.htm",
    );
    for (const id of ["#birdWalk", "#birdPoint", "#birdScene"])
      await expect(page.locator(id)).toBeHidden();
  }
  await evidence(page, info, "ziqin-cafe-history");
  await select(page, ziqin.name, ziqin.key);
  await expect(page.locator("#birdName")).toHaveText(ziqin.name);
  await expect(page.locator("#birdPoint")).toBeVisible();
});

test("芙蓉宿舍楼群可按两种叫法查，住宅编号保持独立", async ({ page }, info) => {
  test.setTimeout(90000);
  await start(page, plaza);
  await directory(page);
  for (const query of ["芙蓉宿舍楼群", "芙蓉宿舍"]) {
    await select(page, query, "furong-dorm");
    await expect(page.locator("#birdName")).toHaveText("芙蓉宿舍楼群");
  }
  await evidence(page, info, "furong-dorms-directory");
  for (const [query, building] of [
    ["芙蓉十二号楼", twelve],
    ["芙蓉十号楼", ten],
    ["芙蓉4", four],
    ["芙蓉2", { key: "b382474", name: "芙蓉2" }],
  ] as const) {
    await select(page, query, building.key);
    await expect(page.locator("#birdName")).toHaveText(building.name);
    await expect(page.locator("#birdKind")).toContainText("楼外");
  }
});

test("芙蓉4报告门前机位保留白天和傍晚近景", async ({ page }, info) => {
  test.setTimeout(70000);
  await start(page, fourDetail, -0.14);
  await frame(page, fourDetail.yaw, -0.14);
  const sun = await evidence(page, info, "furong-4-reported-entrance", true);
  expect(distance(sun, fourDetail)).toBeLessThan(0.5);
  await page.keyboard.press("n");
  await expect.poll(async () => (await state(page)).daylight).toBe(1);
  await frame(page, fourDetail.yaw, -0.14);
  const dusk = await evidence(page, info, "furong-4-entrance-sunset", true);
  expect(distance(sun, dusk)).toBeLessThan(0.1);
});

test("从三家村广场的同一脚点看芙蓉4正面，再转身看自钦楼顶盖", async ({ page }, info) => {
  test.setTimeout(70000);
  await page.setViewportSize({ width: 960, height: 568 });
  await start(page, plaza, -0.185);
  await face(page, { x: -421.35, z: -133.68 });
  const furong = await evidence(page, info, "plaza-furong-4-front", true);
  await frame(page, -1.153, -0.185);
  await face(page, { x: -489.8, z: -151.1 });
  const reverse = await evidence(page, info, "plaza-ziqin-canopy", true);
  expect(distance(furong, plaza)).toBeLessThan(0.35);
  expect(distance(furong, reverse)).toBeLessThan(0.1);
  expect(reverse.relocations).toBe(furong.relocations);
});

test("芙蓉2连廊从街对面观察约十米并保留日落对照", async ({ page }, info) => {
  test.setTimeout(80000);
  await page.setViewportSize({ width: 960, height: 568 });
  await start(page, arcades, -0.325);
  await frame(page, arcades.yaw, -0.325);
  const first = await evidence(page, info, "furong-2-road-reference", true);
  await page.keyboard.down("d");
  try {
    await expect
      .poll(async () => distance(first, await state(page)), { timeout: 9000 })
      .toBeGreaterThan(8);
  } finally {
    await page.keyboard.up("d");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await frame(page, arcades.yaw, -0.325);
  const second = await evidence(page, info, "furong-2-road-alongside", true);
  expect(second.z - first.z).toBeGreaterThan(6);
  expect(Math.abs(second.x - first.x)).toBeLessThan(5);
  expect(second.relocations).toBe(first.relocations);
  await page.keyboard.press("n");
  await expect.poll(async () => (await state(page)).daylight).toBe(1);
  await frame(page, arcades.yaw, -0.325);
  const sunset = await evidence(page, info, "furong-2-road-sunset", true);
  expect(distance(second, sunset)).toBeLessThan(0.1);
  for (const [mode, name] of [
    [2, "night"],
    [3, "dawn"],
    [4, "afterglow"],
  ] as const) {
    await page.keyboard.press("n");
    await expect.poll(async () => (await state(page)).daylight).toBe(mode);
    if (mode === 3) continue;
    await frame(page, arcades.yaw, -0.325);
    const shot = await evidence(page, info, "furong-2-road-" + name, true);
    expect(distance(second, shot)).toBeLessThan(0.1);
    expect(shot.relocations).toBe(second.relocations);
  }
});
