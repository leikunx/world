import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { lingyunParkingApproach } from "../src/pages/home/campus-search-context";
import { Game } from "../src/pages/home/game";
import { lingyunFronts } from "../src/pages/home/lingyun-front";
import type { ResidenceFront } from "../src/pages/home/residence-front";
import { seedSave } from "./local-progress";

const nine = lingyunFronts.b394432!;
const ten = lingyunFronts[lingyunParkingApproach.placeKey]!;
const four = lingyunFronts.b393383!;

function passportSites(page: Page) {
  return page.evaluate(() => {
    const book = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return ((book.marks ?? []) as { site: string }[]).map(({ site }) => site).sort();
  });
}

async function followToPorch(page: Page, title: string) {
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 16000 });
  await expect(target).toContainText(title);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#notice")).toHaveText("已抵达 · " + title, { timeout: 38000 });
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
}

async function recordEntrance(page: Page, front: ResidenceFront, info: TestInfo) {
  const poseAtDoor = () =>
    page.evaluate(([x, z]) => {
      const { player, view, pitch, footSupport } = window.game;
      const camera = window.walkCamera;
      const matrix = camera.matrixWorld.elements;
      const dx = x - camera.position.x;
      const dz = z - camera.position.z;
      const fx = -matrix[8]!;
      const fz = -matrix[10]!;
      const sight = (fx * dx + fz * dz) / (Math.hypot(fx, fz) * Math.hypot(dx, dz));
      const bearing = Math.atan2(x - player.x, player.z - z);
      return {
        ...player,
        view,
        pitch,
        floor: footSupport?.floor ?? 0,
        alignment: Math.min(Math.cos(view - bearing), sight),
      };
    }, front.look);
  await expect
    .poll(async () => (await poseAtDoor()).alignment, { timeout: 8000 })
    .toBeGreaterThan(0.98);
  const pose = await poseAtDoor();
  expect(Math.hypot(pose.x - front.walk[0], pose.z - front.walk[1])).toBeLessThan(0.65);
  expect(pose.floor).toBe(0);
  await expect(page.locator("#location")).toHaveText(front.name);
  await expect(page.locator("#destination")).toContainText("住宅 · 仅外观");
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
  await info.attach(front.name + "-pose", {
    contentType: "application/json",
    body: JSON.stringify(pose),
  });
  await page.screenshot({
    path: info.outputPath(front.name + "-entrance.jpg"),
    scale: "css",
    quality: 90,
  });
}

test.use({ viewport: { width: 1360, height: 800 }, reducedMotion: "no-preference" });

test("walk from Lingyun 9 via the signed parking approach to Lingyun 10 and 4", async ({
  page,
}, info) => {
  test.setTimeout(150000);
  const [x, z] = nine.walk;
  const yaw = Math.atan2(nine.look[0] - x, z - nine.look[1]);
  await seedSave(page, { ...new Game().snapshot(), player: { x, z, yaw }, view: yaw, daylight: 0 });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#location")).toHaveText(nine.name);
  await page.locator("#pause").click();
  const followCamera = page.locator("#followView");
  if ((await followCamera.getAttribute("aria-pressed")) !== "true") await followCamera.click();
  await expect(followCamera).toHaveAttribute("aria-pressed", "true");
  await page.locator("#resume").click();
  const relocations = await page.evaluate(() => window.game.relocations);
  expect(await passportSites(page)).toEqual([]);

  const trail = await page.evaluateHandle(() => {
    const location = document.getElementById("location")!;
    const names = [location.textContent?.trim() ?? ""];
    const observer = new MutationObserver(() => {
      const name = location.textContent?.trim() ?? "";
      if (name !== names.at(-1)) names.push(name);
    });
    observer.observe(location, { childList: true, characterData: true, subtree: true });
    return {
      stop: () => {
        observer.disconnect();
        return names;
      },
    };
  });
  const openDirectory = async (query: string, front: ResidenceFront) => {
    await page.locator("#pause").click();
    await page.locator("#birdOpen").click();
    await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(query);
    const row = page.locator(`#birdList button[data-key="${front.key}"]`);
    await expect(row).toContainText(front.name);
    return row;
  };

  try {
    const row = await openDirectory("凌云十号停车场", ten);
    await expect(row).toContainText(lingyunParkingApproach.label);
    await expect(page.locator("#birdList button")).toHaveCount(1);
    await row.click();
    const marker = page.locator(`#birdLabels .selected[data-key="${ten.key}"]`);
    await expect(marker).toHaveText(lingyunParkingApproach.label);
    await expect(marker).toHaveAttribute("title", ten.name + " · " + lingyunParkingApproach.label);
    await marker.click();
    await expect(page.locator("#birdName")).toHaveText(ten.name);
    await expect(page.locator("#birdKind")).toContainText(lingyunParkingApproach.label);
    await expect(page.locator("#birdAlias")).toHaveText(lingyunParkingApproach.hint);
    await page.screenshot({
      path: info.outputPath("parking-directory.jpg"),
      scale: "css",
      quality: 90,
    });

    await followToPorch(page, ten.name + " · " + lingyunParkingApproach.label);
    await recordEntrance(page, ten, info);
    const stamp = page.locator("#stampNow");
    await expect(stamp).toHaveAccessibleName("打卡 · " + ten.name);
    expect(await passportSites(page)).toEqual([]);
    await stamp.click();
    await expect.poll(() => passportSites(page)).toEqual([ten.key]);

    await (await openDirectory(four.name, four)).click();
    await expect(page.locator("#birdKind")).toContainText("住宅 · 仅外观");
    await followToPorch(page, four.name);
    await recordEntrance(page, four, info);
    expect(await passportSites(page)).toEqual([ten.key]);
    expect(await page.evaluate(() => window.game.relocations)).toBe(relocations);
  } finally {
    const names = await trail.evaluate((snapshot) => snapshot.stop());
    await trail.dispose();
    await info.attach("parking-location-trail", {
      contentType: "application/json",
      body: JSON.stringify(names),
    });
    expect(names.some((name) => name.includes("校门"))).toBe(false);
  }
});
