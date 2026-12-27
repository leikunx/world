import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { lingyunFronts } from "../src/pages/home/lingyun-front";
import type { ResidenceFront } from "../src/pages/home/residence-front";
import { seedSave } from "./local-progress";

const lawn = { x: -461.76, z: -615.51, yaw: 1.75089378 };
const route = ["b394429", "b393381", "b394432"].map((key) => lingyunFronts[key]!);

function progress(page: Page) {
  return page.evaluate(() => ({
    locations: Array.from(window.game.visited).sort((a, b) => a - b),
    marks: JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}").marks ?? [],
    relocations: window.game.relocations,
    count: document.getElementById("count")!.textContent,
  }));
}

function watchSlope(page: Page) {
  return page.evaluateHandle(() => {
    const location = document.getElementById("location")!;
    const changes: { x: number; z: number; name: string; destination: string }[] = [];
    const record = () => {
      const name = location.textContent?.trim() ?? "";
      if (name === changes.at(-1)?.name) return;
      const { x, z } = window.game.player;
      const destination = document.getElementById("destination")!.textContent?.trim() ?? "";
      changes.push({ x, z, name, destination });
    };
    record();
    const observer = new MutationObserver(record);
    observer.observe(location, { childList: true, subtree: true, characterData: true });
    return {
      stop() {
        observer.disconnect();
        return changes;
      },
    };
  });
}

async function choose(page: Page, front: ResidenceFront) {
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(front.name);
  await page.locator(`#birdList button[data-key="${front.key}"]`).click();
  await expect(page.locator("#birdName")).toHaveText(front.name);
  await expect(page.locator("#birdKind")).toContainText("住宅 · 仅外观");
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 16000 });
  await expect(target).toContainText(front.name);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
}

async function walkTo(page: Page, front: ResidenceFront) {
  await choose(page, front);
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#notice")).toHaveText("已抵达 · " + front.name, { timeout: 38000 });
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await expect(page.locator("#location")).toHaveText(front.name);
  await expect(page.locator("#destination")).toContainText("住宅 · 仅外观");
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
}

async function photographEntrance(page: Page, front: ResidenceFront, info: TestInfo) {
  const alignment = () =>
    page.evaluate(([x, z]) => {
      const { player, view } = window.game;
      const camera = window.walkCamera;
      const matrix = camera.matrixWorld.elements;
      const dx = x - camera.position.x;
      const dz = z - camera.position.z;
      const fx = -matrix[8]!;
      const fz = -matrix[10]!;
      const sight = (fx * dx + fz * dz) / (Math.hypot(fx, fz) * Math.hypot(dx, dz));
      const bearing = Math.atan2(x - player.x, player.z - z);
      return Math.min(Math.cos(view - bearing), sight);
    }, front.look);
  await expect.poll(alignment, { timeout: 8000 }).toBeGreaterThan(0.98);

  const pose = await page.evaluate(() => {
    const game = window.game;
    return {
      ...game.player,
      view: game.view,
      pitch: game.pitch,
      floor: game.footSupport?.floor ?? 0,
    };
  });
  expect(Math.hypot(pose.x - front.walk[0], pose.z - front.walk[1])).toBeLessThan(0.65);
  expect(pose.floor).toBe(0);
  await page.screenshot({
    path: info.outputPath(front.name + "-porch.jpg"),
    scale: "css",
    quality: 90,
    style: "#hud { visibility: hidden !important; }",
  });
  await info.attach(front.name + "-pose", {
    contentType: "application/json",
    body: JSON.stringify(pose),
  });
}

test.use({ viewport: { width: 1360, height: 800 }, reducedMotion: "no-preference" });

test("walk uphill from Jingxian and face Lingyun porches 8, 5, and 9", async ({ page }, info) => {
  test.setTimeout(120000);
  await seedSave(page, { ...new Game().snapshot(), player: lawn, view: lawn.yaw, daylight: 0 });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#location")).toHaveText("敬贤");
  await page.locator("#pause").click();
  const setting = page.locator("#followView");
  if ((await setting.getAttribute("aria-pressed")) !== "true") await setting.click();
  await expect(setting).toHaveAttribute("aria-pressed", "true");
  await page.locator("#resume").click();
  const start = await page.evaluate(() => window.game.player);
  expect(Math.hypot(start.x - lawn.x, start.z - lawn.z)).toBeLessThan(0.35);
  const initial = await progress(page);

  for (const [index, front] of route.entries()) {
    await test.step("walk to " + front.name, async () => {
      if (index === 0) {
        const watch = await watchSlope(page);
        let changes;
        try {
          await walkTo(page, front);
        } finally {
          changes = await watch.evaluate((trail) => trail.stop());
          await watch.dispose();
          await info.attach("uphill-location-trail", {
            contentType: "application/json",
            body: JSON.stringify(changes),
          });
        }
        const labels = changes.map(({ name }) => name);
        expect(labels[0]).toBe("敬贤");
        expect(labels).not.toContain("大南校门");
        const campus = labels.indexOf("思明校区");
        const lingyun = labels.indexOf("凌云园区");
        expect(campus).toBeGreaterThan(0);
        expect(lingyun).toBeGreaterThan(campus);
        expect(labels.indexOf(front.name)).toBeGreaterThan(lingyun);
        const crossing = changes[campus]!;
        expect(crossing.x).toBeGreaterThan(-449);
        expect(crossing.x).toBeLessThan(-423);
        expect(crossing.destination).toContain(front.name);
      } else {
        await walkTo(page, front);
      }
      await photographEntrance(page, front, info);
      await expect(page.locator("#stampSuccess")).toBeHidden();
      expect(await progress(page)).toEqual(initial);
    });
  }
});
