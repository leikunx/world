// Invoke from an owning service with the built client and its Playwright install.
// Keep profiles and test messages on a private loopback server.
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const local = createRequire(resolve("package.json"));
const { chromium, expect } = local("@playwright/test");
const service = local("./package.json").name;
const campus = service.replace(/^world-xmu-/, "");
assert(["xiangan", "zhangzhou", "malaysia"].includes(campus));
const data = await mkdtemp(join(tmpdir(), service + "-companions-"));
const server = spawn("bun", ["--no-env-file", "source-code/development-automation/preview.ts"], {
  stdio: ["ignore", "pipe", "inherit"],
  env: {
    ...process.env,
    PORT: "0",
    HOST: "127.0.0.1",
    WORLD_XMU_DATA_DIRECTORY: data,
    ["WORLD_XMU_" + campus.toUpperCase() + "_DATA_DIRECTORY"]: data,
  },
});
const finished = once(server, "exit");
let browser;
const errors = [];
const wait = expect.configure({ timeout: 25000 });
const button = (page, name) => page.getByRole("button", { name, exact: true });
try {
  const [line] = await Promise.race([
    once(server.stdout, "data"),
    finished.then(() => {
      throw Error("Preview exited");
    }),
    delay(20000, undefined, { ref: false }).then(() => {
      throw Error("Preview timed out");
    }),
  ]);
  const url = new URL(String(line).trim().split(" ").at(-1));
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal((await (await fetch(new URL("/api/campus/health", url))).json()).campus, campus);
  browser = await chromium.launch({ channel: "chrome" });
  async function open(phone, path) {
    const page = await browser.newPage({
      baseURL: url.href,
      hasTouch: phone,
      isMobile: phone,
      viewport: phone ? { width: 375, height: 812 } : { width: 1024, height: 600 },
    });
    page.setDefaultTimeout(35000);
    const frames = [],
      sessions = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push([r.url(), r.status()]);
      if (r.url().endsWith("/api/campus/session"))
        sessions.push([
          r.request().headers().prefer,
          r.status(),
          r.headers()["preference-applied"],
        ]);
    });
    page.on("websocket", (ws) => {
      if (ws.url().endsWith("/api/campus/live"))
        ws.on("framereceived", ({ payload }) => frames.push(JSON.parse(String(payload))));
    });
    await page.goto(path);
    await wait(page.locator("#onlineOpen.connected")).toBeVisible();
    assert.deepEqual(sessions, [["return=minimal", 204, "return=minimal"]]);
    return { page, frames };
  }
  const { page: host } = await open(false, "/?prefetch=0");
  assert.equal(
    await host.evaluate(() =>
      performance.getEntriesByType("resource").some((r) => r.name.includes("/campus-chat-")),
    ),
    false,
  );
  await host.locator("#onlineOpen").click();
  await host.getByLabel("玩家昵称").fill("木棉同学");
  await button(host, "改名").click();
  await wait(host.locator("#campusPanel output")).toContainText("已更新");
  const id = (await host.locator(".cp-id").innerText()).split(" ").at(-1);
  assert.match(id, /^[0-9A-F]{10}$/);
  await host.locator(".cp-close").click();
  const { page: friend, frames } = await open(true, "/?prefetch=0&meet=" + id);
  await wait(host.locator("#onlineOpen")).toContainText("2 在线");
  await wait(friend.locator(".friend-tag")).toHaveText("木棉同学");
  await friend.locator("#onlineOpen").tap();
  await wait(friend.locator(".cp-directory")).toContainText("邀请人 · 木棉同学");
  assert.equal(new URL(friend.url()).searchParams.has("meet"), false);
  const search = friend.getByLabel("查找玩家");
  for (const text of ["木棉", id.toLowerCase()]) {
    await search.fill(text);
    await wait(friend.locator(".cp-row")).toContainText("木棉同学");
  }
  await button(friend, "固定").tap();
  await wait(button(friend, "取消固定")).toBeVisible();
  await friend.locator(".cp-close").tap();
  await friend.reload();
  await wait(friend.locator("#onlineOpen.connected")).toBeVisible();
  await friend.locator("#onlineOpen").tap();
  await wait(button(friend, "取消固定")).toBeVisible();
  await button(friend, "隐藏").tap();
  await wait(friend.locator(".friend-tag")).toHaveCount(0);
  await button(friend, "恢复显示").tap();
  await wait(button(friend, "去找 TA")).toBeVisible();
  await button(friend, "固定").tap();
  await friend.locator(".cp-close").tap();
  await host.keyboard.down("w");
  try {
    await wait
      .poll(() => frames.some((m) => m.type === "steps" && m.updates.some((step) => step[5] > 0)))
      .toBe(true);
  } finally {
    await host.keyboard.up("w");
  }
  await friend.locator("#onlineOpen").tap();
  await button(friend, "去找 TA").tap();
  await wait(friend.locator("#campusPanel")).toBeHidden();
  await host.locator("#chatOpen").click();
  await wait(host.locator(".cc-people")).toContainText("发给 1 人");
  const greeting = "一起去图书馆吗？🌳";
  await host.getByLabel("聊天内容").fill(greeting);
  await host.getByLabel("聊天内容").press("Enter");
  await wait(friend.locator("#chatOpen b")).toHaveText("1");
  await friend.locator("#chatOpen").tap();
  await wait(friend.locator(".cc-line")).toContainText(greeting);
  const answer = "校门见！";
  await friend.getByLabel("聊天内容").fill(answer);
  await friend.locator(".cc-send:enabled").tap();
  await wait(host.locator(".cc-line").last()).toContainText(answer);
  await friend.locator(".cc-close").tap();
  await friend.locator("#onlineOpen").tap();
  await button(friend, "切换单人").tap();
  await wait(host.locator("#onlineOpen")).toContainText("1 在线");
  await wait(host.locator(".friend-tag")).toHaveCount(0);
  await button(friend, "加入联机").tap();
  await wait(button(friend, "取消固定")).toBeVisible();
  await wait(host.locator("#onlineOpen")).toContainText("2 在线");
  assert.deepEqual(errors, []);
  console.log(
    service,
    "passed invite, lookup, pin, hide, motion, travel, two-way text, solo and rejoin",
  );
} catch (e) {
  console.error(service, errors);
  throw e;
} finally {
  await browser?.close();
  server.kill("SIGTERM");
  await finished;
  await rm(data, { recursive: true, force: true });
}
