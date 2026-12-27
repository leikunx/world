import { expect, test, type Locator, type Page } from "@playwright/test";
import { chemistryFronts } from "../src/pages/home/chemistry-fronts";
import { hallKey, hallLocal, hallStairs } from "../src/pages/home/chemistry-plan";
import { Game } from "../src/pages/home/game";
import { luDoor, luStart } from "../src/pages/home/lu-approach";
import { seedSave } from "./local-progress";

const stops = [
  { key: "b382392", name: "卢嘉锡楼", angle: 0, walk: luStart, door: luDoor },
  ...chemistryFronts.map(({ key, name, walk: [x, z], look }, index) => ({
    key,
    name,
    angle: index + 2,
    walk: { x: x!, z: z! },
    door: { x: look[0]!, z: look[1]! },
  })),
];
type Stop = (typeof stops)[number];
const bearings = ["东南", "东", "东南"];

const reviewPose = {
  player: { x: -1121.09, z: -469.76, yaw: 2.94 },
  view: 2.9350783601969592,
  pitch: -0.1841440745629352,
};

const picker = (page: Page) => page.locator("#sceneGuide #chemistryPicker");
const card = (page: Page, stop: Stop) => picker(page).locator(`button[data-key="${stop.key}"]`);
const press = (button: Locator, touch: boolean) => (touch ? button.tap() : button.click());

async function checkTarget(button: Locator, touch: boolean) {
  await expect(button).toBeInViewport({ ratio: 1 });
  const target = await button.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    const hit = document.elementFromPoint(x + width / 2, y + height / 2);
    return { width, height, hit: element.contains(hit) };
  });
  expect(target.hit).toBe(true);
  if (touch) {
    expect(target.width).toBeGreaterThanOrEqual(44);
    expect(target.height).toBeGreaterThanOrEqual(44);
  }
}

async function checkCards(page: Page, touch: boolean) {
  await expect(picker(page)).toBeVisible();
  const rows = picker(page).locator("button[data-key]");
  await expect(rows).toHaveCount(3);
  expect(stops.map(({ key }) => key)).toEqual(["b382392", "b382394", "b387933"]);
  const fingerprints: string[] = [];
  for (const [index, stop] of stops.entries()) {
    const row = rows.nth(index);
    await expect(row).toHaveAttribute("data-key", stop.key);
    await expect(row).toContainText(stop.name);
    await expect(row.locator(".chemistry-access")).toHaveText(/仅外观/);
    await expect(row.locator(".chemistry-direction")).toHaveText(
      new RegExp("^(?:朝)?" + bearings[index] + "(?:方向)?$"),
    );
    const distance = row.locator(".chemistry-distance");
    await expect(distance).toHaveText(/步行约\s*\d+\s*米/, { timeout: 30_000 });
    const metres = Number((await distance.innerText()).match(/\d+/)![0]);
    const straightLine = Math.hypot(
      stop.walk.x - reviewPose.player.x,
      stop.walk.z - reviewPose.player.z,
    );
    expect(metres + 2).toBeGreaterThanOrEqual(straightLine);
    await checkTarget(row, touch);

    const thumbnail = row.locator("img");
    await expect(thumbnail).toBeVisible();
    const picture = await thumbnail.evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 12;
      canvas.height = 8;
      const context = canvas.getContext("2d")!;
      context.drawImage(img, 0, 0, canvas.width, canvas.height);
      const pixels = Array.from(context.getImageData(0, 0, canvas.width, canvas.height).data);
      return {
        local: new URL(img.currentSrc).origin === location.origin,
        width: img.naturalWidth,
        height: img.naturalHeight,
        tones: new Set(pixels).size,
        fingerprint: pixels.join(","),
      };
    });
    expect(picture.local).toBe(true);
    expect(picture.width).toBeGreaterThan(12);
    expect(picture.height).toBeGreaterThan(8);
    expect(picture.tones).toBeGreaterThan(12);
    fingerprints.push(picture.fingerprint);
  }
  expect(new Set(fingerprints).size).toBe(3);
}

function passportMarks(page: Page) {
  return page.evaluate(() => {
    const passport = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return (passport.marks ?? []).map(({ site }: { site: string }) => site) as string[];
  });
}

async function selectStop(page: Page, touch: boolean, stop: Stop, angle: number) {
  await press(card(page, stop), touch);
  const guide = page.locator("#sceneGuide");
  await expect(guide).toHaveAttribute("data-angle", String(stop.angle));
  for (let next = stop.angle + 1; next <= angle; next++) {
    await press(page.locator("#nextView"), touch);
    await expect(guide).toHaveAttribute("data-angle", String(next));
  }
  await expect(picker(page).locator('button[aria-pressed="true"]')).toHaveAttribute(
    "data-key",
    stop.key,
  );
  await expect(page.locator("#caption")).toContainText(angle + 1 + " / 6");
  await expect(page.locator("#sceneName")).toHaveText(stop.name);
}

async function land(page: Page, touch: boolean, stop: Stop) {
  const before = await passportMarks(page);
  const walk = page.locator("#visitSite");
  await checkTarget(walk, false);
  await press(walk, touch);
  await expect(page.locator("#viewfinder")).toBeHidden({ timeout: 30_000 });
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#location")).toHaveText(stop.name);
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
  const foot = await page.evaluate(({ x, z }) => {
    const g = window.game;
    const p = g.player;
    const bearing = Math.atan2(x - p.x, p.z - z);
    return {
      x: p.x,
      z: p.z,
      outdoors: g.walkingOnGround && !g.underground && !g.footSupport?.floor,
      clear: g.clearFootstep(p.x, p.z),
      facesDoor: Math.cos(g.view - bearing),
    };
  }, stop.door);
  expect(foot.outdoors).toBe(true);
  expect(foot.clear).toBe(true);
  expect(Math.hypot(foot.x - stop.walk.x, foot.z - stop.walk.z)).toBeLessThan(0.35);
  expect(foot.facesDoor).toBeGreaterThan(0.985);
  if (stop.key === hallKey) {
    const { u, v } = hallLocal(foot.x, foot.z);
    expect(Math.abs(u)).toBeLessThan(0.35);
    expect(v).toBeGreaterThan(hallStairs.foot + 3);
    await expect(page.locator("#destination")).toContainText(/长梯.*平台.*仅外观/);
  }

  // The passport has evaluated the new position by the time it offers a stamp.
  await expect(page.locator("#stampNow b")).toHaveText("打卡 · " + stop.name, {
    timeout: 20_000,
  });
  expect(await passportMarks(page)).toEqual(before);
}

async function reopenChemistry(page: Page, touch: boolean) {
  await press(page.locator("#pause"), touch);
  await press(page.locator("#collegeTour"), touch);
  await page.locator("#placeStudy").selectOption("college-chem");
  await expect(picker(page)).toBeVisible();
}

for (const touch of [false, true]) {
  test.describe(touch ? "375px touch chemistry guide" : "desktop chemistry guide", () => {
    test.use({
      isMobile: touch,
      hasTouch: touch,
      viewport: touch ? { width: 375, height: 667 } : { width: 1360, height: 800 },
    });
    test("picture cards lead to six views and three exterior walks without stamping", async ({
      page,
    }, info) => {
      test.setTimeout(150_000);
      await page.addInitScript(() => {
        localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
      });
      await seedSave(page, { ...new Game().snapshot(), ...reviewPose });
      await page.goto("/?college=chem");
      await expect(page.locator("#sceneGuide")).toBeVisible({ timeout: 45_000 });
      await expect(page.locator("#placeStudy")).toHaveValue("college-chem");
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 45_000,
      });
      await checkCards(page, touch);

      await press(page.locator("#nextScene"), touch);
      await expect(page.locator("#placeStudy")).toHaveValue("college-sbd");
      await expect(picker(page)).toBeHidden();
      await press(page.locator("#prevScene"), touch);
      await expect(page.locator("#placeStudy")).toHaveValue("college-chem");
      await expect(picker(page)).toBeVisible();

      const visits = [
        { stop: stops[0]!, angle: 0, suffix: "" },
        { stop: stops[0]!, angle: 1, suffix: "-overview" },
        { stop: stops[1]!, angle: 2, suffix: "" },
        { stop: stops[2]!, angle: 3, suffix: "" },
        { stop: stops[2]!, angle: 4, suffix: "-link" },
        { stop: stops[2]!, angle: 5, suffix: "-aerial" },
      ];
      for (const [index, { stop, angle, suffix }] of visits.entries()) {
        await test.step(stop.name + " · " + (angle + 1) + " / 6", async () => {
          if (index) await reopenChemistry(page, touch);
          await selectStop(page, touch, stop, angle);
          const image = stop.key + suffix;
          await page.screenshot({ path: info.outputPath(image + "-guide.jpg"), quality: 90 });
          await land(page, touch, stop);
          await page.screenshot({ path: info.outputPath(image + "-walk.jpg"), quality: 90 });
        });
      }
    });
  });
}
