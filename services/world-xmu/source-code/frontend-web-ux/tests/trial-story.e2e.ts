import { expect, test, type Page } from "@playwright/test";
import type { Character } from "../../backend-service/characters";
import { angleDiff, Game } from "../src/pages/home/game";
import { line } from "../src/pages/home/trial-courses";
import { stories, type StoryId } from "../src/pages/home/trial-story";
import { seedSave, stored } from "./local-progress";

const pairs: Record<StoryId, readonly [Character, Character]> = {
  sword: ["lingchuan", "tingxue"],
  night: ["chenzhou", "yelan"],
};

async function flyThroughGates(page: Page) {
  const course = stories.sword.course;
  const canvas = (await page.locator("#world").boundingBox())!;
  const x = canvas.x + canvas.width / 2;
  const y = canvas.y + canvas.height / 2;
  for (const [index, gate] of course.gates.entries()) {
    const altitude = gate.altitude!;
    const height = await page.evaluate(() => window.game.height);
    if (Math.abs(altitude - height) > 1) {
      const rising = altitude > height;
      const lift = rising ? "Space" : "q";
      await page.keyboard.down(lift);
      await page.waitForFunction(
        ({ altitude, rising }) =>
          rising ? window.game.height >= altitude : window.game.height <= altitude,
        { altitude, rising },
      );
      await page.keyboard.up(lift);
    }

    const normal = line(course, index);
    const { view, subject } = await page.evaluate(() => ({
      view: window.game.view,
      subject: window.game.subject,
    }));
    const yaw = Math.atan2(gate.x + normal.x * 4 - subject.x, subject.z - gate.z - normal.z * 4);
    const drag = -angleDiff(yaw, view) / 0.0075;
    // Begin with a deliberate drag to avoid the canvas's stationary-click pointer lock.
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 30, y);
    await page.mouse.move(x + drag, y);
    await page.mouse.up();

    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    try {
      await expect(page.locator("#trialProgress")).toContainText(
        `${index + 1}/${course.gates.length}`,
        { timeout: 16000 },
      );
    } finally {
      await page.keyboard.up("w");
      await page.keyboard.up("Shift");
    }
    if (index === 5) await expect(page.locator("#world")).toHaveAttribute("data-travel", "jet");
  }
}

async function rideThroughTunnel(page: Page) {
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#trialProgress")).toContainText("8/8", { timeout: 45000 });
    await expect(page.locator("#trialGoal")).toContainText("隧道出口");
    await expect(page.locator("#world")).toHaveAttribute("data-travel", "jet", { timeout: 30000 });
    expect(await page.evaluate(() => window.game.underground)).toBe(false);
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
}

for (const id of ["sword", "night"] as const) {
  test(`${stories[id].title} returns to the same trip and unlocks both characters only after finishing`, async ({
    page,
  }, info) => {
    test.setTimeout(150000);
    const game = new Game();
    game.interact();
    for (let i = 0; i < 40; i++) game.tick(1 / 60, 0, 1, false, false);
    game.daylight = 1;
    game.visited.add(2);
    const home = game.snapshot();
    await seedSave(page, home);
    await page.goto("/");
    await expect(page.locator("#world")).toHaveAttribute("data-travel", "car", { timeout: 30000 });
    await expect(page.locator("#hud")).toBeVisible();
    await page.locator("#pause").click();
    await page.locator("#wardrobeOpen").click();

    const wardrobe = page.locator("#wardrobe");
    const use = wardrobe.locator("#wardrobeUse");
    const experience = wardrobe.locator(`[data-experience="${id}"]`);
    const body = page.locator("body");
    const roles = pairs[id].map((character) => wardrobe.locator(`[data-character="${character}"]`));
    await expect(wardrobe).toHaveAttribute("data-state", "ready", { timeout: 20000 });
    await roles[0]!.click();
    await expect(wardrobe).toHaveAttribute("data-state", "ready", { timeout: 20000 });
    await expect(wardrobe.locator(".lookProgress")).toHaveText("已解锁 2 / 13");
    await expect(use).toBeDisabled();
    for (const role of roles) await expect(role.locator(".lookLock")).toHaveCount(1);

    const start = async () => {
      await expect(experience).toHaveAttribute("data-done", "false");
      await experience.click();
      await expect(wardrobe).toBeHidden();
      await expect(page.locator("#trialPanel")).toHaveAccessibleName(stories[id].title);
      await page.locator("#trialStart").click();
      await expect(body).toHaveAttribute("data-trial-story", id, { timeout: 30000 });
      await expect(page.locator("#trialChrono")).toBeHidden();
    };

    await start();
    await page.locator("#pause").click();
    await expect(page.locator("#trialPanel")).toHaveAttribute("data-phase", "paused");
    await page.locator("#trialExit").click();
    await expect(wardrobe).toBeVisible();
    await expect(experience).toHaveAttribute("data-done", "false");
    for (const role of roles) await expect(role.locator(".lookLock")).toHaveCount(1);
    expect(await page.evaluate(() => window.game.snapshot())).toEqual(home);

    await start();
    await page.screenshot({ path: info.outputPath("route.png") });
    if (id === "sword") await flyThroughGates(page);
    else await rideThroughTunnel(page);

    await expect(wardrobe).toBeVisible({ timeout: 20000 });
    await expect(experience).toHaveAttribute("data-done", "true");
    await expect(wardrobe.locator(".lookProgress")).toHaveText("已解锁 4 / 13");
    await expect(body).not.toHaveAttribute("data-trial-story", id);
    for (const role of roles) {
      await expect(role.locator(".lookLock")).toHaveCount(0);
      await role.click();
      await expect(use).toBeEnabled({ timeout: 20000 });
    }
    expect(await page.evaluate(() => window.game.snapshot())).toEqual({
      ...home,
      experiences: [id],
    });
    await expect.poll(async () => (await stored(page))?.state?.experiences).toEqual([id]);
    await page.screenshot({ path: info.outputPath("unlocked.png") });
    expect(await page.pageErrors()).toEqual([]);
  });
}
