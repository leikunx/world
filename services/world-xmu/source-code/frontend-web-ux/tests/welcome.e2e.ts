import { expect, test, type Page } from "@playwright/test";
import type { Down } from "@libraries/xmu-multiplayer/protocol";

test.use({ storageState: { cookies: [], origins: [] } });

const ready = (page: Page) =>
  expect(page.locator("#loadMessage")).toHaveText("校园已就绪，请确认昵称", { timeout: 20000 });
const playable = (page: Page) =>
  page.waitForFunction(() => performance.getEntriesByName("xmu-playable").length === 1);
const field = (page: Page) => page.getByLabel("游戏昵称", { exact: true });
const currentName = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("siming.campus.v1") ?? "{}").me?.name);

test("HTML accepts a name before the first game module and holds it through a model retry", async ({
  page,
}) => {
  const entry = Promise.withResolvers<void>();
  const model = Promise.withResolvers<void>();
  let attempts = 0;
  await page.route("**/src/entry-client.tsx*", async (route) => {
    await entry.promise;
    await route.continue();
  });
  await page.route("**/assets/lanyu.glb", async (route) => {
    if (++attempts === 1) return route.fulfill({ body: "truncated" });
    await model.promise;
    await route.continue();
  });
  try {
    await page.goto("/?prefetch=0", { waitUntil: "commit" });
    const name = field(page);
    await expect(name).toBeEditable();
    await expect(page.locator("#nameHint")).toContainText(/其他玩家.*昵称.*游玩点打卡.*昵称/);
    await expect(page.locator("#world")).toHaveCount(0);
    const original = await page.locator("#welcome").elementHandle();
    await expect(page.locator("#confirmedName")).toBeHidden();
    await name.fill("   ");
    await name.press("Enter");
    await expect(page.getByRole("alert")).toBeVisible();
    await name.fill("  海风  26  ");
    await name.dispatchEvent("compositionstart");
    await page
      .locator("#nicknameForm")
      .evaluate((form) => (form as HTMLFormElement).requestSubmit());
    await expect(name).toBeEditable();
    await name.dispatchEvent("compositionend");
    await name.press("Enter");
    await expect(page.locator("#confirmedName")).toBeVisible();
    await expect(name).toHaveValue("海风 26");
    await expect(name).not.toBeEditable();
    entry.resolve();
    await expect.poll(() => attempts).toBe(2);
    await expect(page.locator("#resourceCount")).toHaveText("(2/3)");
    expect(await original!.evaluate((node) => node === document.getElementById("welcome"))).toBe(
      true,
    );
    await expect(page.locator("#status")).toBeHidden();
    await expect(page.locator("#hud")).toBeHidden();
    expect(await page.evaluate(() => performance.getEntriesByName("xmu-playable").length)).toBe(0);
  } finally {
    entry.resolve();
    model.resolve();
  }
  await playable(page);
  await expect(page.locator("#welcome")).toHaveCount(0);
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#world")).toHaveAttribute("data-outfit", "海盐橙");
  await expect.poll(() => currentName(page)).toBe("海风 26");
  expect(attempts).toBe(2);
});

test("loading first leaves editing in place, no hotkeys, online presence or stamp before entry", async ({
  page,
}) => {
  const calls: string[] = [];
  const messages: Down[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/campus/")) calls.push(req.url());
  });
  page.on("websocket", (ws) => {
    if (new URL(ws.url()).pathname === "/api/campus/live")
      ws.on("framereceived", ({ payload }) => messages.push(JSON.parse(String(payload))));
  });
  await page.goto("/?prefetch=0", { waitUntil: "commit" });
  const name = field(page);
  await name.fill("白鹭");
  await ready(page);
  await expect(name).toBeFocused();
  await expect(page.locator("#resourceCount")).toHaveText("(3/3)");
  await page.keyboard.type("wmef");
  await expect(name).toHaveValue("白鹭wmef");
  expect(
    await page.evaluate(() => [window.game.driving, window.game.flying, window.game.speed]),
  ).toEqual([false, false, 0]);
  expect(calls).toEqual([]);
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.getByRole("button", { name: "确认昵称" }).click();
  await playable(page);
  await expect(page.locator("#onlineOpen.connected")).toBeVisible();
  expect(messages.find((m) => m.type === "hello")?.me.name).toBe("白鹭wmef");
  await page.locator("#stampNow").click();
  await expect(page.locator("#stampSuccess")).toContainText("你已成功打卡大南校门");
  await page.locator("#stampNow").click();
  await expect
    .poll(() => messages.filter((m) => m.type === "stats").at(-1)?.report.latest[0]?.name)
    .toBe("白鹭wmef");
  await expect(page.locator("#campusPanel")).toContainText("白鹭wmef");
  await page.reload();
  await playable(page);
  await expect(page.locator("#welcome")).toHaveCount(0);
  await expect.poll(() => currentName(page)).toBe("白鹭wmef");
});

test("editing a remembered nickname pauses automatic entry and preserves a solo check-in", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("siming.campus.v1"))
      localStorage.setItem(
        "siming.campus.v1",
        JSON.stringify({ me: { id: "ABCD012345", name: "老同学" }, enabled: false }),
      );
  });
  const hold = Promise.withResolvers<void>();
  await page.route(
    "**/assets/siming.glb",
    async (route) => {
      await hold.promise;
      await route.continue();
    },
    { times: 1 },
  );
  try {
    await page.goto("/?prefetch=0", { waitUntil: "commit" });
    await expect(field(page)).toHaveValue("老同学");
    await page.getByRole("button", { name: "修改", exact: true }).click();
    await field(page).fill("芙蓉湖畔");
  } finally {
    hold.resolve();
  }
  await ready(page);
  await expect(field(page)).toHaveValue("芙蓉湖畔");
  await field(page).press("Enter");
  await playable(page);
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  await page.locator("#stampNow").click();
  await expect(page.locator("#stampSuccess")).toContainText("仅本机");
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("siming.passport.v1")!).marks[0].name,
    ),
  ).toBe("芙蓉湖畔");
  await page.reload();
  await playable(page);
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
});

test("a friend sees the confirmed nickname and a later edit keeps the original stamp", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(60000);
  const friend = await browser.newPage({ baseURL });
  try {
    await page.goto("/?prefetch=0");
    await field(page).fill("凤凰花");
    await field(page).press("Enter");
    await expect(page.locator("#onlineOpen.connected")).toBeVisible({ timeout: 20000 });
    const id = await page.evaluate(
      () => JSON.parse(localStorage.getItem("siming.campus.v1")!).me.id,
    );
    await page.locator("#stampNow").click();
    await expect(page.locator("#stampSuccess")).toContainText("你已成功打卡大南校门");
    await friend.goto("/?prefetch=0&meet=" + id);
    await field(friend).fill("鹭岛同学");
    await field(friend).press("Enter");
    await expect(friend.locator(".friend-tag")).toHaveText("凤凰花", { timeout: 20000 });

    const hold = Promise.withResolvers<void>();
    await page.route(
      "**/assets/siming.glb",
      async (route) => {
        await hold.promise;
        await route.continue();
      },
      { times: 1 },
    );
    try {
      await page.reload({ waitUntil: "commit" });
      await page.getByRole("button", { name: "修改", exact: true }).click();
      await field(page).fill("海边漫步");
      await field(page).press("Enter");
    } finally {
      hold.resolve();
    }
    await playable(page);
    await expect(friend.locator(".friend-tag")).toHaveText("海边漫步", { timeout: 20000 });
    await expect.poll(() => currentName(page)).toBe("海边漫步");
    expect(
      await page.evaluate(() => JSON.parse(localStorage.getItem("siming.campus.v1")!).me.id),
    ).toBe(id);
    await page.locator("#stampNow").click();
    await expect(page.locator("#campusPanel")).toContainText("凤凰花");
  } finally {
    await friend.close();
  }
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test("tap to confirm a name after the visual viewport shrinks for the keyboard", async ({
    page,
  }) => {
    await page.goto("/?prefetch=0");
    await field(page).tap();
    await field(page).fill("海风");
    await ready(page);
    const covered = await page.evaluate(() => {
      const view = visualViewport!;
      Object.defineProperties(view, {
        height: { configurable: true, value: 365 },
        offsetTop: { configurable: true, value: 95 },
      });
      view.dispatchEvent(new Event("resize"));
      return ["nickname", "confirmNickname", "resourceProgress"].filter((id) => {
        const node = document.getElementById(id)!;
        const rect = node.getBoundingClientRect();
        return (
          rect.top < 95 ||
          rect.bottom > 460 ||
          !node.contains(
            document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2),
          )
        );
      });
    });
    expect(covered).toEqual([]);
    await page.getByRole("button", { name: "确认昵称" }).tap();
    await playable(page);
    await page.locator("#enter").tap();
    await expect(page.locator("#vehicle")).toBeVisible();
  });
});
