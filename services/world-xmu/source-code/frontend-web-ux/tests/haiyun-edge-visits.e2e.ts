import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game, distance, type Point } from "../src/pages/home/game";
import { haiyunEdgeStop } from "../src/pages/home/haiyun-edge-stops";
import { terrainHeight } from "../src/pages/home/relief";
import { seedSave } from "./local-progress";

type Landmark = Point & { y: number };

// The court's west-side hoop and the arts building's west wall are visible
// in 24-final-look and 24-extreme-look. Use independent landmarks in the view test.
const visits = [
  {
    id: "46280",
    key: "osm-693346280",
    name: "校外 · 科技中学篮球场外",
    alias: "厦门市科技中学篮球场",
    hint: ["朝东", "球架", "归档", "私人", "仅供场外查看"],
    start: { x: 1515.8, z: 482.9 },
    landmark: { x: 1540.96, z: 480.67, y: terrainHeight(1547.6, 468.8) + 3.47 },
  },
  {
    id: "70438",
    key: "osm-1289670438",
    name: "校外 · 小白鹭艺术中心楼外",
    alias: "小白鹭艺术中心",
    hint: ["西侧草地", "朝东", "红墙", "归档", "仅供楼外查看"],
    start: { x: 1515.8, z: 610.4 },
    landmark: { x: 1558, z: 616.2, y: terrainHeight(1584, 626.6) + 1.7 },
  },
] as const;

type Visit = (typeof visits)[number];

test.use({ viewport: { width: 850, height: 502 } });

function observe(page: Page, landmark: Landmark) {
  return page.evaluate(({ x, y, z }) => {
    const { game, walkCamera: camera } = window;
    const image = camera.position.clone().set(x, y, z).project(camera);
    return {
      ...game.player,
      height: game.height,
      walking: game.walkingOnGround,
      boating: game.boating,
      relocations: game.relocations,
      notice: document.getElementById("notice")?.textContent ?? "",
      mode: document.getElementById("english")?.textContent ?? "",
      image: { x: image.x, y: image.y, z: image.z },
    };
  }, landmark);
}

type Pose = Awaited<ReturnType<typeof observe>>;

function capture(page: Page, info: TestInfo, name: string) {
  return page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 90, scale: "css" });
}

function assertWalking(pose: Pose, relocations: number) {
  expect(pose).toMatchObject({ walking: true, boating: false, relocations });
  expect(pose.height).toBeGreaterThan(5);
  expect(pose.mode).not.toContain("水上摩托");
  expect(pose.notice).not.toMatch(/登上摩托艇|已靠岸/);
}

function passportSites(page: Page) {
  return page.evaluate(() => {
    const passport = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return ((passport.marks ?? []) as { site: string }[]).map(({ site }) => site).sort();
  });
}

async function chooseVisit(page: Page, visit: Visit, info: TestInfo) {
  await page.locator("#pause").click();
  const followView = page.locator("#followView");
  if ((await followView.getAttribute("aria-pressed")) !== "true") await followView.click();
  await page.locator("#birdOpen").click();
  const search = page.getByRole("searchbox", { name: "搜索校园地点" });
  const row = page.locator(`#birdList button[data-key="${visit.key}"]`);
  await search.fill(visit.id);
  await expect(row).toHaveCount(1);
  await expect(row).toBeVisible();
  await search.fill(visit.alias);
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(visit.name);
  await row.click();
  await expect(page.locator("#birdName")).toHaveText(visit.name);
  const hint = page.locator("#birdAlias");
  for (const term of visit.hint) await expect(hint).toContainText(term);
  await expect(hint).not.toContainText("西岸观景点");
  const navigate = page.locator("#birdPoint");
  await expect(navigate).toHaveText(/步行导航|导航到.*外/);
  await capture(page, info, visit.id + "-directory");
  await navigate.click();
  await expect(page.locator("#bird")).toBeHidden();
}

async function walkWhile(page: Page, until: () => Promise<unknown>) {
  await page.keyboard.down("w");
  try {
    await until();
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
}

async function waitForView(page: Page, landmark: Landmark) {
  await expect
    .poll(async () => {
      const { image } = await observe(page, landmark);
      return Math.abs(image.z) < 1 ? Math.max(Math.abs(image.x), Math.abs(image.y)) : Infinity;
    })
    .toBeLessThan(0.6);
}

for (const visit of visits) {
  test(`24 · 搜索并步行跟随至 ${visit.name}（${visit.id}）`, async ({ page }, info) => {
    test.setTimeout(105_000);
    const poses: Pose[] = [];
    try {
      const east = Math.PI / 2;
      await seedSave(page, {
        ...new Game().snapshot(),
        player: { ...visit.start, yaw: east },
        view: east,
        pitch: 0.025,
      });
      await page.addInitScript(() =>
        localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
      );
      await page.goto("/?prefetch=0&quality=balanced");
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 50_000,
      });
      await expect(page.locator("#onlineOpen")).toHaveText("单人");
      const initial = await observe(page, visit.landmark);
      poses.push(initial);
      expect(distance(initial, visit.start)).toBeLessThan(0.3);
      expect(initial.x).toBeLessThan(1520);
      // Restoring the seeded save resets the initial location once.
      assertWalking(initial, 1);
      const initialPassport = await passportSites(page);

      await chooseVisit(page, visit, info);
      const guide = page.locator("#target");
      await expect(guide).toHaveAttribute("data-route", "ready", { timeout: 30_000 });
      await expect(guide).toContainText(visit.name);
      expect(distance(await observe(page, visit.landmark), initial)).toBeLessThan(0.15);
      await guide.click();
      await expect(guide).toHaveAttribute("aria-pressed", "true");

      await walkWhile(page, () =>
        expect
          .poll(
            async () => {
              const pose = await observe(page, visit.landmark);
              poses.push(pose);
              return pose.notice;
            },
            { timeout: 35_000, intervals: [85] },
          )
          .toMatch(/^(已抵达|已到).*校外/),
      );
      await expect(page.locator("#notice")).toContainText(visit.name);
      await expect(guide).not.toHaveAttribute("aria-pressed", "true");
      await waitForView(page, visit.landmark);
      const arrived = await observe(page, visit.landmark);
      poses.push(arrived);
      for (const sample of poses) assertWalking(sample, initial.relocations);
      expect(arrived.x).toBeGreaterThan(1521);
      expect(arrived.x).toBeLessThan(visit.landmark.x - 5);
      expect(distance(arrived, initial)).toBeGreaterThan(7);
      const stop = haiyunEdgeStop(visit.key);
      expect(stop).toBeDefined();
      expect(distance(arrived, stop!.walk)).toBeLessThan(0.75);
      await expect(page.locator("#stampNow")).toBeHidden();
      expect(await passportSites(page)).toEqual(initialPassport);
      await capture(page, info, visit.id + "-arrived");

      // The next ordinary W input was where the reviewer dropped below the map.
      await walkWhile(page, () =>
        page.waitForFunction((x) => window.game.player.x > x + 1, arrived.x, {
          timeout: 8_000,
        }),
      );
      const firstStep = await observe(page, visit.landmark);
      poses.push(firstStep);
      assertWalking(firstStep, initial.relocations);
      expect(firstStep.x).toBeLessThan(visit.landmark.x - 5);
      await expect(page.locator("#stampNow")).toBeHidden();
      expect(await passportSites(page)).toEqual(initialPassport);
      await capture(page, info, visit.id + "-first-step");
    } finally {
      await info.attach("east-edge-walk-poses", {
        body: JSON.stringify(poses, null, 2),
        contentType: "application/json",
      });
    }
  });
}
