import { appendFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import {
  characters,
  required,
  type Character,
  type Styles,
} from "../../backend-service/characters";
import { Game } from "../src/pages/home/game";
import { seedSave, stored } from "./local-progress";

const roster = [
  ["lanyu", 1, "极光蓝", "喷气背包"],
  ["qingxian", 2, "晚霞", "喷气背包"],
  ["changfeng", 1, "曜金", "长风机甲"],
  ["linling", 2, "丹鹤", "凛翎机甲"],
  ["lingchuan", 1, "泊月", "御剑"],
  ["tingxue", 2, "暮雪", "御剑"],
  ["yanfei", 1, "桃暮", "折扇"],
  ["qitang", 2, "烟绯", "折扇"],
  ["chenzhou", 1, "寒潮", "黑翼"],
  ["yelan", 2, "绛夜", "黑翼"],
  ["linyu", 1, "海潮", "浪板"],
  ["zhiqing", 2, "芋霞", "浪板"],
  ["ironman", 1, "红金战甲", "红金战甲"],
] as const satisfies readonly [Character, number, string, string][];

type Look = (typeof roster)[number];
const experiences = Object.values(required).flat();
const avatarModels = new Set([
  ...Object.keys(characters).flatMap((name) => [name, name + "-lite"]),
  "egret",
]);
const menuFor = (page: Page) => page.locator("#menu");
const wardrobeFor = (page: Page) => page.locator("#wardrobe");
const characterButton = (wardrobe: Locator, character: Character) =>
  wardrobe.locator(`button[data-character="${character}"]`);
const skinButton = (wardrobe: Locator, index: number) =>
  wardrobe.locator(`button[data-skin="${index}"]`);

async function openWardrobe(page: Page) {
  await page.locator("#pause").click();
  await menuFor(page).locator("#wardrobeOpen").click();
  const wardrobe = wardrobeFor(page);
  await expect(wardrobe).toHaveAttribute("data-state", "ready", { timeout: 15000 });
  return wardrobe;
}

async function selectedSkin(wardrobe: Locator, [, index, name]: Look) {
  const swatch = skinButton(wardrobe, index);
  await expect(swatch).toHaveAttribute("aria-pressed", "true");
  await expect(swatch).toHaveText(name);
}

async function currentLook(wardrobe: Locator, look: Look) {
  const active = characterButton(wardrobe, look[0]);
  await expect(active).toHaveAttribute("aria-pressed", "true");
  await expect(active).toContainText("使用中");
  await selectedSkin(wardrobe, look);
}

async function apply(page: Page, wardrobe: Locator, look: Look) {
  await selectedSkin(wardrobe, look);
  const use = wardrobe.locator("#wardrobeUse");
  await expect(use).toBeEnabled({ timeout: 15000 });
  await use.click();
  await expect(wardrobe).toBeHidden();
  await expect(menuFor(page)).toBeHidden();
  await equipped(page, look);
}

async function equipped(page: Page, [character, , name]: Look) {
  const world = page.locator("#world");
  const hero = character[0]!.toUpperCase() + character.slice(1);
  await expect(world).toHaveAttribute("data-hero", hero);
  await expect(world).toHaveAttribute("data-outfit", name);
  expect(await page.evaluate(() => window.game.character)).toBe(character);
}

async function walk(page: Page) {
  const world = page.locator("#world");
  await page.keyboard.down("w");
  try {
    await expect(world).toHaveAttribute("data-pose", "Run");
  } finally {
    await page.keyboard.up("w");
  }
  await expect(world).toHaveAttribute("data-pose", "Idle");
}

async function takeOff(page: Page, flightName: string) {
  const world = page.locator("#world");
  const ground = await page.evaluate(() => window.game.height);
  await page.keyboard.press("f");
  await expect(world).toHaveAttribute("data-travel", "jet");
  await expect(world).toHaveAttribute("data-pose", "Hover");
  await expect(page.locator("#english")).toContainText(flightName);
  await page.waitForFunction((y) => window.game.height > y + 5, ground, { timeout: 10000 });
}

async function fly(page: Page, info: TestInfo, [character, , , flightName]: Look) {
  const world = page.locator("#world");
  await takeOff(page, flightName);
  await page.keyboard.down("w");
  try {
    await expect(world).toHaveAttribute("data-pose", "Glide");
    await page.screenshot({ path: info.outputPath(`${character}-glide.jpg`), quality: 85 });
  } finally {
    await page.keyboard.up("w");
  }
  await page.keyboard.press("f");
  await expect(world).toHaveAttribute("data-pose", "Drop");
  await expect(world).toHaveAttribute("data-travel", "walk", { timeout: 15000 });
  await expect(world).toHaveAttribute("data-pose", "Idle");
}

test("十三位角色的非默认配色、步行与飞行可在逐个读档和换角后使用", async ({ page }, info) => {
  test.setTimeout(240000);
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(25000);
  const report = info.outputPath("roster.jsonl");
  await mkdir(dirname(report), { recursive: true });
  const models: string[] = [];
  const failures: string[] = [];
  let plannedNavigation = false;
  page.on("framenavigated", (frame) => {
    if (frame !== page.mainFrame()) return;
    if (!plannedNavigation) {
      const message = `Unexpected page navigation: ${new URL(frame.url()).pathname}`;
      failures.push(message);
      console.warn(message);
    }
    plannedNavigation = false;
  });
  page.on("request", (request) => {
    const model = /^\/assets\/([^/]+)\.glb$/.exec(new URL(request.url()).pathname)?.[1];
    if (model && avatarModels.has(model)) models.push(model);
  });
  page.on("response", (response) => {
    if (response.status() >= 400 && /\.glb$/.test(new URL(response.url()).pathname))
      failures.push(`${response.status()} ${new URL(response.url()).pathname}`);
  });

  await seedSave(page, { ...new Game().snapshot(), experiences });
  plannedNavigation = true;
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible({ timeout: 20000 });
  await expect(page.locator("#world")).toHaveAttribute("data-outfit", "海盐橙");
  await walk(page);
  expect(models, "角色装扮打开前的模型请求").toEqual(["lanyu"]);
  await appendFile(report, JSON.stringify({ stage: "initial", models: [...models] }) + "\n");

  const styles: Styles = {};
  let outfit = 0;
  let mechSkin = 0;
  for (const look of roster) {
    const [character, index, name, flightName] = look;
    await test.step(characters[character] + " · " + name, async () => {
      const wardrobe = await openWardrobe(page);
      await expect(wardrobe.locator(".lookProgress")).toHaveText("已解锁 13 / 13");
      if (character === "lanyu") expect(models).toEqual(["lanyu"]);
      const previous = await page.locator("#world").getAttribute("data-outfit");
      const before = models.length;
      await characterButton(wardrobe, character).click();
      await skinButton(wardrobe, index).click();
      await expect(page.locator("#world")).toHaveAttribute("data-outfit", previous!);
      await apply(page, wardrobe, look);
      // The current rig is already available. The two mechanical rigs each
      // use a single tier. All other new fittings precede the gameplay model.
      const expected =
        character === "lanyu"
          ? []
          : character === "changfeng" || character === "ironman"
            ? [character]
            : [character + "-lite", character];
      expect(models.slice(before), characters[character] + "试穿与使用").toEqual(expected);
      if (character === "lanyu") outfit = index;
      else if (character === "changfeng") mechSkin = index;
      else styles[character] = index;
      await expect
        .poll(async () => (await stored(page))?.state)
        .toMatchObject({
          outfit,
          experiences,
          ...(mechSkin ? { mechSkin } : {}),
          ...(Object.keys(styles).length ? { styles } : {}),
        });
      expect((await stored(page))?.state?.character).toBe(
        character === "lanyu" ? undefined : character,
      );
      await openWardrobe(page);
      await currentLook(wardrobe, look);
      await wardrobe.locator("#wardrobeClose").click();
      await menuFor(page).locator("#resume").click();

      models.length = 0;
      plannedNavigation = true;
      await page.reload();
      await expect(page.locator("#hud")).toBeVisible({ timeout: 20000 });
      await equipped(page, look);
      await walk(page);
      expect(models, `${characters[character]}读档时的模型请求`).toEqual([character]);
      await openWardrobe(page);
      await currentLook(wardrobe, look);
      await wardrobe.locator("#wardrobeClose").click();
      await menuFor(page).locator("#reset").click();
      await equipped(page, look);
      await fly(page, info, look);
      if (character === "ironman") {
        await expect(page.locator("#world")).toHaveAttribute("data-outfit", "黑衫");
        // Confirm explicitly selecting the armor again also survives switching away.
        await page.keyboard.press("t");
        await equipped(page, look);
      }
      expect(models, `${characters[character]}飞行后的模型请求`).toEqual([character]);
      await appendFile(
        report,
        JSON.stringify({
          stage: "reloaded-and-flown",
          character,
          name,
          index,
          flightName,
          models: [...models],
        }) + "\n",
      );
    });
  }

  // Switching back must preserve every stored finish without selecting the skin again.
  for (const look of roster) {
    const [character, index, name, flightName] = look;
    await test.step("换回" + characters[character], async () => {
      const wardrobe = await openWardrobe(page);
      await characterButton(wardrobe, character).click();
      await apply(page, wardrobe, look);
      await walk(page);
      await takeOff(page, flightName);
      await page.locator("#pause").click();
      await menuFor(page).locator("#reset").click();
      if (character === "ironman") styles.ironman = 0;
      await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
      await appendFile(
        report,
        JSON.stringify({ stage: "switched-back-and-flown", character, name, index, flightName }) +
          "\n",
      );
    });
  }

  await page.locator("#pause").click();
  await menuFor(page).locator("#save").click();
  expect((await stored(page))?.state).toMatchObject({ experiences, outfit, mechSkin, styles });
  expect(failures).toEqual([]);
  expect(await page.pageErrors()).toEqual([]);
});
