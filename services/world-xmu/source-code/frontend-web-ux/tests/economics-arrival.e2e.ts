import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game, distance, type Point } from "../src/pages/home/game";
import { gates } from "../src/pages/home/gates";
import { qunxianGateApproach, qunxianSideAxis } from "../src/pages/home/qunxian-passage";
import { seedSave } from "./local-progress";

const viewport = { width: 1360, height: 800 };
const station = { x: -1158.69, z: -482.45, yaw: -2.7796637537 };
const yixuan = { x: -991.7, z: -479.6, yaw: 0.1974 };
// R10 frontage survey. A rear-window navigation pin should fail this check.
const frontage = {
  stop: { x: -1078.85894, z: -490.00957 },
  door: { x: -1083.22112, z: -502.93953 },
  pitch: -0.465,
};
const economics = { name: "经济楼", key: "b382397" };
const qunxian = { name: "群贤校门", key: "b392867" };
const hall = { name: "亦玄馆", key: "b382400" };
const sanwei = { name: "经济楼三味咖啡屋", floor: "新楼五楼", key: economics.key };
const wang = { name: "经济楼王亚南书院咖啡屋", floor: "一楼图书馆外", key: economics.key };
const gate = gates.find((entry) => entry.id === "qunxian")!;
const angle = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
type Site = { name: string; key: string; floor?: string };

const noticeFor = (site: Site) =>
  site.floor ? "已到经济楼外参考点 · " + site.name + "暂未还原" : "已抵达 · " + site.name;

function observe(page: Page) {
  return page.evaluate(() => {
    const { game, walkCamera } = window;
    const m = walkCamera.matrixWorld.elements;
    return {
      ...game.player,
      view: game.view,
      pitch: game.pitch,
      relocations: game.relocations,
      walking: game.walkingOnGround,
      camera: { x: walkCamera.position.x, z: walkCamera.position.z },
      cameraYaw: Math.atan2(-m[8]!, m[10]!),
    };
  });
}

async function begin(page: Page, start: Point & { yaw: number }) {
  const game = new Game();
  game.character = "qingxian";
  await seedSave(page, { ...game.snapshot(), player: start, view: start.yaw, daylight: 0 });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0&quality=high");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  const loaded = await observe(page);
  expect(distance(loaded, start)).toBeLessThan(0.35);
  expect(loaded.walking).toBe(true);
  return loaded;
}

async function choose(page: Page, site: Site) {
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(site.name);
  await page.locator(`#birdList button[data-key="${site.key}"]`).click();
  await expect(page.locator("#birdName")).toHaveText(site.name);
  if (!site.floor) {
    await expect(page.locator("#birdAlias")).not.toContainText("咖啡屋");
    if (site.key === economics.key)
      await expect(page.locator("#birdKind")).toContainText("三拱门廊外 · 仅外观");
    return;
  }
  const alias = page.locator("#birdAlias");
  await expect(alias).toContainText(site.name);
  await expect(alias).toContainText(site.floor);
  await expect(alias).toContainText("入口未核定");
  await expect(alias).toContainText("入口及营业状态待核");
  await expect(alias).not.toContainText(site.name === sanwei.name ? wang.floor : sanwei.floor);
  await expect(page.locator("#birdKind")).toContainText("经济楼外参考点");
  await expect(page.locator("#birdSource")).toHaveAttribute("href", /153361\.htm$/);
  await expect(page.locator("#birdPoint")).toHaveText("导航到楼外");
  await expect(page.locator("#birdScene")).toBeHidden();
}

type Sample = Point & { time: number; relocations: number; walking: boolean };

function recordWalk(page: Page, arrival: string): Promise<Sample[]> {
  return page.evaluate(
    (arrival) =>
      new Promise<Sample[]>((resolve) => {
        const samples: Sample[] = [];
        const start = performance.now();
        const sample = (now: number) => {
          const { game } = window;
          const arrived = document.getElementById("notice")?.textContent?.trim() === arrival;
          if (arrived || now - (samples.at(-1)?.time ?? -Infinity) >= 80) {
            const { x, z } = game.player;
            samples.push({
              x,
              z,
              time: now,
              relocations: game.relocations,
              walking: game.walkingOnGround,
            });
          }
          if (!arrived && now - start < 92000) requestAnimationFrame(sample);
          else resolve(samples);
        };
        requestAnimationFrame(sample);
      }),
    arrival,
  );
}

async function walkTo(page: Page, info: TestInfo, site: Site, photo: string) {
  const start = await observe(page);
  await choose(page, site);
  if (site.floor)
    await page.screenshot({ path: info.outputPath(photo + "-directory.jpg"), quality: 90 });
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30000 });
  await expect(target).toHaveText(/步行\s+\d+\s*m/);
  const planned = Number((await target.innerText()).match(/步行\s+(\d+)\s*m/)?.[1]);
  expect(planned).toBeGreaterThan(0);
  expect(distance(await observe(page), start)).toBeLessThan(0.03);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  const arrival = noticeFor(site);
  const recorded = recordWalk(page, arrival);
  let samples: Sample[];
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#notice")).toHaveText(arrival, { timeout: 90000 });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
    samples = await recorded;
  }
  await page.waitForFunction(() => Math.abs(window.game.speed) < 0.05);
  const end = await observe(page);
  expect(distance(start, end)).toBeGreaterThan(15);
  expect(end).toMatchObject({ walking: true, relocations: start.relocations });
  expect(samples.length).toBeGreaterThan(5);
  expect(
    samples.every((sample) => sample.relocations === start.relocations && sample.walking),
  ).toBe(true);
  return { start, end, planned, samples };
}

function gateCrossing(samples: Sample[]) {
  const c = Math.cos(gate.yaw);
  const s = Math.sin(gate.yaw);
  const local = samples.map(({ x, z }) => {
    const dx = x - gate.x;
    const dz = z - gate.z;
    return { u: dx * c - dz * s, v: dx * s + dz * c };
  });
  const before = local.findIndex(
    (p, i) =>
      p.v > 0 && local[i + 1] && local[i + 1]!.v <= 0 && Math.abs(p.u - qunxianSideAxis) <= 2,
  );
  expect(before).toBeGreaterThanOrEqual(0);
  const a = local[before]!;
  const b = local[before + 1]!;
  const u = a.u + (b.u - a.u) * (a.v / (a.v - b.v));
  expect(Math.abs(u - qunxianSideAxis)).toBeLessThan(1.75);
  return u;
}

async function frontView(page: Page, info: TestInfo, photo: string, cafe?: string) {
  const { stop, door, pitch } = frontage;
  const bearing = (p: Point) => Math.atan2(door.x - p.x, p.z - door.z);
  await expect
    .poll(
      async () => {
        const at = await observe(page);
        return Math.max(
          angle(at.view, bearing(at)),
          angle(at.yaw, bearing(at)),
          angle(at.cameraYaw, bearing(at.camera)),
        );
      },
      { timeout: 8000 },
    )
    .toBeLessThan(0.22);
  const at = await observe(page);
  expect(distance(at, stop)).toBeLessThan(0.65);
  expect(Math.abs(at.pitch - pitch)).toBeLessThan(0.04);
  await expect(page.locator("#location")).toHaveText(cafe ? "经济楼外参考点" : "经济楼");
  if (cafe) {
    await expect(page.locator("#destination")).toContainText(cafe + "暂未还原");
    await expect(page.locator("#stampNow")).toBeHidden();
  } else await expect(page.locator("#destination")).toContainText("经济楼 · 三拱门廊外 · 仅外观");
  await page.screenshot({ path: info.outputPath(photo + "-front.jpg"), quality: 92 });
  return at;
}

async function dragLook(page: Page, dx: number, dy = 0) {
  await page.mouse.move(650, 390);
  await page.mouse.down();
  try {
    await page.mouse.move(650 + dx, 390 + dy, { steps: 8 });
  } finally {
    await page.mouse.up();
  }
}

async function keepManualView(page: Page, info: TestInfo) {
  const at = await observe(page);
  await dragLook(page, 130);
  const moved = await observe(page);
  expect(angle(moved.view, at.view)).toBeGreaterThan(0.22);
  await expect(page.locator("#notice")).toBeHidden({ timeout: 7000 });
  const after = await observe(page);
  expect(angle(after.view, moved.view)).toBeLessThan(0.04);
  expect(angle(after.cameraYaw, at.cameraYaw)).toBeGreaterThan(0.18);
  expect(distance(after, at)).toBeLessThan(0.03);
  expect(after.relocations).toBe(at.relocations);
  await page.screenshot({ path: info.outputPath("manual-view.jpg"), quality: 90 });
  return { at, moved, after };
}

async function evidence(page: Page, info: TestInfo, data: unknown) {
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}").marks ?? [],
    ),
  ).toEqual([]);
  await info.attach("route-poses", { body: JSON.stringify(data), contentType: "application/json" });
}

test.use({ viewport, reducedMotion: "no-preference" });

test("10-F 西村站直搜与经群贤门分段都走到同一三味咖啡楼外参考点", async ({
  browser,
  page,
  baseURL,
}, info) => {
  test.setTimeout(260000);
  const storageState = await page.context().storageState();
  const first = await begin(page, station);
  const direct = await walkTo(page, info, sanwei, "direct");
  const directGate = gateCrossing(direct.samples);
  const directFront = await frontView(page, info, "direct", sanwei.name);
  const manual = await keepManualView(page, info);
  await evidence(page, info, { first, direct, directGate, directFront, manual });
  await page.close();

  const segmentedContext = await browser.newContext({
    baseURL,
    storageState,
    viewport,
    reducedMotion: "no-preference",
  });
  try {
    const secondPage = await segmentedContext.newPage();
    const second = await begin(secondPage, station);
    expect(distance(first, second)).toBeLessThan(0.03);
    const gateLeg = await walkTo(secondPage, info, qunxian, "via-gate");
    const segmentedGate = gateCrossing(gateLeg.samples);
    expect(distance(gateLeg.end, qunxianGateApproach.inside.point)).toBeLessThan(0.65);
    await secondPage.screenshot({ path: info.outputPath("via-gate-campus-side.jpg"), quality: 90 });
    const lastLeg = await walkTo(secondPage, info, sanwei, "via-front");
    const segmentedFront = await frontView(secondPage, info, "via", sanwei.name);
    expect(distance(lastLeg.start, gateLeg.end)).toBeLessThan(0.03);
    expect(distance(directFront, segmentedFront)).toBeLessThan(0.9);
    const segmented = gateLeg.planned + lastLeg.planned;
    expect(direct.planned).toBeLessThan(700);
    expect(direct.planned).toBeLessThanOrEqual(segmented + 25);
    await evidence(secondPage, info, {
      second,
      gateLeg,
      segmentedGate,
      lastLeg,
      segmentedFront,
      segmented,
    });
  } finally {
    await segmentedContext.close();
  }
});

test("10-B 王亚南书院咖啡屋使用楼外参考，从亦玄馆返回经济楼正面", async ({ page }, info) => {
  test.setTimeout(200000);
  await begin(page, yixuan);
  const cafeLeg = await walkTo(page, info, wang, "wang");
  const cafe = await frontView(page, info, "wang", wang.name);
  const hallLeg = await walkTo(page, info, hall, "yixuan");
  expect(distance(hallLeg.end, yixuan)).toBeLessThan(2.2);
  await expect(page.locator("#location")).toHaveText(hall.name);
  const turn = yixuan.yaw - hallLeg.end.view;
  const shift = Math.round(-Math.atan2(Math.sin(turn), Math.cos(turn)) / 0.0075);
  await dragLook(page, shift, Math.round((-0.07 - hallLeg.end.pitch) / 0.005));
  await expect
    .poll(async () => angle((await observe(page)).cameraYaw, yixuan.yaw))
    .toBeLessThan(0.23);
  const hallFront = await observe(page);
  expect(distance(hallFront, hallLeg.end)).toBeLessThan(0.03);
  await page.screenshot({ path: info.outputPath("yixuan-front.jpg"), quality: 92 });
  const returnedLeg = await walkTo(page, info, economics, "economics");
  const returned = await frontView(page, info, "returned");
  expect(distance(cafe, returned)).toBeLessThan(0.9);
  await evidence(page, info, { cafeLeg, cafe, hallLeg, hallFront, returnedLeg, returned });
});
