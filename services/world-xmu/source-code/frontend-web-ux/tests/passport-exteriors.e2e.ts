import { expect, test } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

const start = { x: -1206.11, z: -202.88, yaw: 0.38911 };
const displayName = "明培体育馆西侧楼外";
const passportKey = "siming.passport.v1";
const oldBook = {
  marks: [
    {
      site: "osm-1213243560",
      at: 1766400000000,
      together: true,
      online: false,
      name: "旧存档旅客",
    },
    { site: "osm-560035870", at: 1766400000010, together: false },
    { site: "b380564", at: 1766400000020, together: false },
  ],
  title: "同窗旅人",
  color: 3,
};

test.use({ viewport: { width: 375, height: 664 }, isMobile: true, hasTouch: true });

test("legacy exterior stamps remain searchable on a portrait phone", async ({ page }) => {
  test.setTimeout(65000);
  await seedSave(page, { ...new Game().snapshot(), player: start, view: start.yaw });
  await page.addInitScript(
    ({ passportKey, oldBook }) => {
      localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
      localStorage.setItem(passportKey, JSON.stringify(oldBook));
    },
    { passportKey, oldBook },
  );
  await page.goto("/?prefetch=0&quality=mobile");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#location")).toHaveText(displayName);
  await expect(page.locator("#stampNow")).toBeHidden();
  expect(await page.evaluate(() => window.game.rewardFinish)).toBe(3);

  await page.locator("#passportOpen").tap();
  const panel = page.locator("#campusPanel");
  const tickets = panel.locator(".cp-tickets");
  const primary = panel.getByRole("button", { name: "主要地点", exact: true });
  const references = panel.getByRole("button", { name: "楼外记录 2/74", exact: true });
  const progress = panel.getByRole("progressbar", { name: "收集进度" });
  const card = tickets.getByRole("button", { name: new RegExp(displayName) });
  await expect(primary).toHaveAttribute("aria-pressed", "true");
  await expect(progress).toHaveJSProperty("max", 540);
  await expect(progress).toHaveJSProperty("value", 1);
  await expect(card).toHaveCount(0);
  await expect(panel.getByRole("heading", { name: "就在身边" })).toHaveCount(0);

  const search = panel.getByRole("searchbox", { name: "搜索打卡点" });
  for (const query of [
    "演武建筑 · 43560",
    "43560",
    "１２１３２４３５６０",
    displayName,
    "王清明游泳馆东北侧楼外",
  ]) {
    await search.fill(query);
    await expect(card).toHaveCount(1);
    await expect(card).not.toContainText("演武建筑 · 43560");
  }
  await references.tap();
  await expect(references).toHaveAttribute("aria-pressed", "true");
  await expect(search).toHaveValue("");
  await panel.getByRole("button", { name: "已打卡", exact: true }).tap();
  await expect(tickets.locator(".cp-ticket")).toHaveCount(2);
  await expect(card).toBeVisible();
  expect(
    await panel.locator("section").evaluate((section) => section.scrollWidth),
  ).toBeLessThanOrEqual(
    await panel.locator("section").evaluate((section) => section.clientWidth + 1),
  );

  await card.tap();
  await expect(panel).toContainText("王清明游泳馆东北侧");
  await expect(panel).toContainText("编号 43560");
  await expect(panel).toContainText("旧存档旅客");
  await panel.getByRole("button", { name: "点击打卡", exact: true }).tap();
  await expect(panel.getByRole("status")).toContainText(displayName + " · 仅本机 · 楼外记录 2/74");
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), passportKey)).toEqual(
    oldBook,
  );
});

test("roadside location clues show old passport history without new stamp actions", async ({
  page,
}) => {
  test.setTimeout(65000);
  const arrival = { x: -1449.89, z: -798.06, yaw: 0.66055 };
  const saved = {
    title: oldBook.title,
    color: oldBook.color,
    marks: [
      { site: "osm-409154038", at: 1766400000000, together: false, name: "旧存档旅客" },
      { site: "osm-1110997838", at: 1766400000010, together: true, name: "旧存档旅客" },
      oldBook.marks[2]!,
    ],
  };
  await seedSave(page, { ...new Game().snapshot(), player: arrival, view: arrival.yaw });
  await page.addInitScript(
    ({ passportKey, saved }) => {
      localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
      localStorage.setItem(passportKey, JSON.stringify(saved));
    },
    { passportKey, saved },
  );
  await page.goto("/?prefetch=0&quality=mobile");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#location")).toHaveText("红顶楼西北侧 · 浅色平顶楼外");
  await expect(page.locator("#stampNow")).toBeHidden();
  await expect(page.locator("#passportOpen")).toBeVisible();
  expect(await page.evaluate(() => window.game.rewardFinish)).toBe(3);
  await page.locator("#passportOpen").tap();
  const panel = page.locator("#campusPanel");
  await expect(panel.getByRole("progressbar", { name: "收集进度" })).toHaveJSProperty("value", 1);
  await expect(panel.getByRole("button", { name: "楼外记录 2/74" })).toBeVisible();

  const search = panel.getByRole("searchbox", { name: "搜索打卡点" });
  for (const [number, name] of [
    ["54038", "演武片区 · 路边红顶楼外"],
    ["97838", "红顶楼西北侧 · 浅色平顶楼外"],
  ] as const) {
    await search.fill("演武建筑 · " + number);
    await panel.locator(".cp-ticket").filter({ hasText: name }).tap();
    await expect(panel).toContainText("编号 " + number);
    await expect(panel).toContainText("旧存档旅客");
    await expect(panel).toContainText("首次打卡");
    await expect(
      panel.getByRole("button", { name: /点击打卡|再盖一枚|传送并打卡|邀请合影/ }),
    ).toHaveCount(0);
    if (number === "97838")
      await expect(panel.getByRole("button", { name: "拍明信片" })).toBeVisible();
    await panel.getByRole("button", { name: "‹ 返回" }).tap();
  }
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), passportKey)).toEqual(
    saved,
  );
});
