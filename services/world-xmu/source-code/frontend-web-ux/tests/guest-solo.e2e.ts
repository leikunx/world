import { expect, test, type Page } from "@playwright/test";
import { stored } from "./local-progress";

async function mode(page: Page, action: "切换单人" | "加入联机") {
  await page.locator("#onlineOpen").click();
  await page.getByRole("button", { name: action, exact: true }).click();
  await page.getByRole("button", { name: "关闭厦园同行", exact: true }).click();
}

async function changeAndSave(page: Page, driving: boolean) {
  const revision = (await stored(page))?.revision ?? 0;
  await page.keyboard.press("e");
  await expect
    .poll(async () => {
      const latest = await stored(page);
      return !!latest && latest.revision > revision && latest.state?.driving === driving;
    })
    .toBe(true);
}

test("the only player keeps local progress across solo play, reload and rejoining", async ({
  page,
}) => {
  test.setTimeout(70000);
  const online = page.locator("#onlineOpen.connected");
  const saves: string[] = [];
  const players: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/save") saves.push(request.method());
  });
  page.on("websocket", (socket) => {
    if (new URL(socket.url()).pathname !== "/api/campus/live") return;
    socket.on("framereceived", ({ payload }) => {
      const message = JSON.parse(String(payload));
      if (message.type === "hello") players.push(message.me.id);
    });
  });
  await page.goto("/?prefetch=0");
  await expect(online).toHaveText("1 在线", { timeout: 25000 });
  await mode(page, "切换单人");
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  await changeAndSave(page, true);
  const previous = await stored(page);
  await page.reload();
  await expect(page.locator("#onlineOpen")).toHaveText("单人", { timeout: 25000 });
  await expect(page.locator("#vehicle")).toBeVisible();
  expect(await stored(page)).toEqual(previous);
  await changeAndSave(page, false);
  await mode(page, "加入联机");
  await expect(online).toHaveText("1 在线", { timeout: 15000 });
  await changeAndSave(page, true);
  expect(players).toHaveLength(2);
  expect(players[0] === players[1]).toBe(true);
  expect(saves).toEqual([]);
});
