import { expect, test, type Page } from "@playwright/test";
import { schoolDoors, schools } from "../src/school-plan";
import { visitSchool } from "../src/school-walk";
import { initial, saveKey } from "../src/navigation";

const central = schools.find((p) => p.clock)!;
const stair = central.stair;
const board = (page: Page) => page.locator("#world");
async function ready(page: Page) {
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 20000 });
  await expect(board(page)).toHaveAttribute("data-mode", "walk", { timeout: 20000 });
}
const pose = (page: Page) =>
  board(page).evaluate((el) => ({
    point: el.dataset.position!.split(",").map(Number),
    rise: Number(el.dataset.rise),
    room: el.dataset.room,
    level: el.dataset.level,
  }));
async function until(page: Page, axis: number, value: number, sign: number) {
  await page.waitForFunction(
    ({ axis, value, sign }) => {
      const pos = document
        .querySelector<HTMLCanvasElement>("#world")!
        .dataset.position!.split(",")
        .map(Number);
      return sign * (pos[axis]! - value) >= 0;
    },
    { axis, value, sign },
    { timeout: 11500 },
  );
}
async function drive(page: Page, key: string, axis: number, to: number, sign = 1) {
  await page.keyboard.down(key);
  try {
    await until(page, axis, to, sign);
  } finally {
    await page.keyboard.up(key);
  }
}

test("climb, save at the half landing, reach the second gallery and descend on foot", async ({
  page,
}) => {
  test.setTimeout(62000);
  const suits: string[] = [];
  page.on("request", (req) => {
    if (/\/(egret|lanyu|changfeng)-/.test(new URL(req.url()).pathname)) suits.push(req.url());
  });
  await page.goto("/?place=stairs&view=first&prefetch=0");
  await ready(page);
  await expect(board(page)).toHaveAttribute("data-view", "first");
  await expect(page.locator("#place")).toHaveText("楼梯间");
  await drive(page, "w", 1, stair.landing - 0.3);
  const mid = await pose(page);
  expect(mid.rise).toBeCloseTo(1.825, 3);
  await page.reload();
  await ready(page);
  expect(await pose(page)).toEqual(mid);
  await expect(board(page)).toHaveAttribute("data-view", "first");
  expect(suits).toEqual([]);
  await drive(page, "a", 0, stair.down - 0.23);
  await drive(page, "s", 1, central.face + 1.68, -1);
  await expect(page.locator("#terrain")).toHaveText("2 层");
  await expect(board(page)).toHaveAttribute("data-rise", "3.650");
  await page.keyboard.press("f");
  await expect(page.locator("#ribbon")).toContainText("遮挡");
  await expect(board(page)).toHaveAttribute("data-mode", "walk");
  await drive(page, "w", 1, stair.landing - 0.29);
  await drive(page, "d", 0, stair.up + 0.2, -1);
  await drive(page, "s", 1, central.face + 1.68, -1);
  await expect(board(page)).toHaveAttribute("data-rise", "0.000");
});
test("enter through a real classroom door, walk the rear aisle, return to the gallery and reopen the map", async ({
  page,
}) => {
  test.setTimeout(45000);
  const r = central.rooms.find((r) => r.left > stair.b && r.left < stair.b + 1)!;
  const [, x] = schoolDoors(r);
  const s = { ...initial(), x, z: central.face + 1.3, yaw: Math.PI, visited: ["garden"] };
  await page.addInitScript(
    ({ key, save }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
    },
    { key: saveKey, save: { ...s, v: 1 } },
  );
  await page.goto("/?prefetch=0");
  await ready(page);
  await drive(page, "w", 1, (r.front + r.back) / 2 - 0.22);
  await expect(page.locator("#place")).toHaveText("教室");
  expect((await pose(page)).point[0]).toBeCloseTo(x, 1);
  await page.reload();
  await ready(page);
  await expect(board(page)).toHaveAttribute("data-room", "classroom");
  await drive(page, "s", 1, r.front - 0.76, -1);
  await expect(page.locator("#place")).toHaveText("乐诚堂外廊");
  await page.locator("#map").click();
  await page.locator('.stations button[data-id="garden"]').click();
  await page.locator("#passage").click();
  await expect(page.locator("#place")).toHaveText("架空连廊");
  await drive(page, "w", 1, central.face - 1.15, -1);
  expect((await pose(page)).room).toBe("");
});
test("manual entry takes priority, loads furniture only nearby and keeps a bounded set across visits", async ({
  page,
}) => {
  test.setTimeout(47000);
  const reads: string[] = [];
  page.on("request", (r) => {
    if (/\/school-interior(?:-.*\.js|\.ts)/.test(r.url())) reads.push(r.url());
  });
  await page.goto("/?place=gate&prefetch=0");
  await ready(page);
  expect(reads).toHaveLength(0);
  await expect(board(page)).toHaveAttribute("data-classrooms", "0");
  await page.locator("#map").click();
  await page.locator('.stations button[data-id="clock"]').click();
  await page.locator("#classroom").click();
  await expect(page.locator("#place")).toHaveText("教室");
  expect(reads).toHaveLength(1);
  await expect(board(page)).toHaveAttribute("data-classrooms", /^[1-5]$/);
  await page.keyboard.press("l");
  await expect(board(page)).toHaveAttribute("data-time", "dusk");
  await page.keyboard.press("b");
  await expect(board(page)).toHaveAttribute("data-mode", "bird");
  await page.locator("#back").click();
  await expect(board(page)).toHaveAttribute("data-room", "classroom");
  await page.locator("#map").click();
  await page.locator('.stations button[data-id="gate"]').click();
  await page.locator("#jump").click();
  await expect(board(page)).toHaveAttribute("data-classrooms", "0");
  expect(reads).toHaveLength(1);
});
test("guided departure uses both flights instead of snapping to the ground", async ({ page }) => {
  test.setTimeout(60000);
  await page.goto("/?place=classroom&floor=2&prefetch=0");
  await ready(page);
  await expect(board(page)).toHaveAttribute("data-level", "2");
  await page.locator("#map").click();
  await page.locator('.stations button[data-id="garden"]').click();
  await page.locator("#walk-to").click();
  await expect(board(page)).toHaveAttribute("data-mode", "guided");
  await expect(board(page)).toHaveAttribute("data-rise", "1.825", { timeout: 22000 });
  await expect(board(page)).toHaveAttribute("data-room", "stairs");
  await expect(board(page)).toHaveAttribute("data-mode", "walk", { timeout: 25000 });
  await expect(board(page)).toHaveAttribute("data-place", "garden");
  await expect(board(page)).toHaveAttribute("data-rise", "0.000");
});

test("the directory can lead a player up the switchback and through the chosen classroom door", async ({
  page,
}) => {
  test.setTimeout(50000);
  await page.goto("/?place=stairs&wing=lecheng-middle&prefetch=0");
  await ready(page);
  await page.locator("#map").click();
  await page.locator("#buildings").click();
  const follow = page.getByRole("button", { name: "步行带路" });
  await expect(follow).toHaveAttribute("aria-pressed", "false");
  await follow.click();
  await expect(follow).toHaveAttribute("aria-pressed", "true");
  await page.selectOption("#visit-wing", "lecheng-middle");
  await page.selectOption("#visit-floor", "2");
  await page.locator("#visit-room").click();
  await expect(board(page)).toHaveAttribute("data-mode", "guided");
  await expect(page.locator("#district")).toHaveText("前往 2 层教室");
  await expect(board(page)).toHaveAttribute("data-rise", "1.825", { timeout: 13000 });
  await page.keyboard.press("g");
  await expect(page.locator("#guide")).toHaveAttribute("aria-label", "继续漫游");
  const half = await pose(page);
  await page.waitForTimeout(300);
  expect(await pose(page)).toEqual(half);
  await page.locator("#guide").click();
  await expect(board(page)).toHaveAttribute("data-mode", "guided");
  await expect(board(page)).toHaveAttribute("data-mode", "walk", { timeout: 19000 });
  await expect(board(page)).toHaveAttribute("data-room", "classroom");
  await expect(board(page)).toHaveAttribute("data-level", "2");
  await page.reload();
  await ready(page);
  await expect(board(page)).toHaveAttribute("data-room", "classroom");
  await expect(board(page)).toHaveAttribute("data-level", "2");
  await page.locator("#map").click();
  await page.locator("#buildings").click();
  await follow.click();
  await page.selectOption("#visit-floor", "3");
  await page.locator("#visit-stairs").click();
  await expect(board(page)).toHaveAttribute("data-mode", "guided");
  await page.keyboard.press("s");
  await expect(board(page)).toHaveAttribute("data-mode", "walk");
  await expect(board(page)).toHaveAttribute("data-level", "2");
  await expect(page.locator("#guide")).toHaveAttribute("aria-label", "自动漫游");
});

test.describe("compact school", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test("touch from whitebox, enter a classroom, choose stairs and take the first flight using the stick", async ({
    page,
  }) => {
    test.setTimeout(52000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/sky-view?place=clock&prefetch=0");
    await expect(board(page)).toHaveAttribute("data-model", "white");
    await page.locator("#classroom").tap();
    await ready(page);
    await expect(page.locator("#place")).toHaveText("教室");
    await expect(board(page)).toHaveAttribute("data-classrooms", /^[1-3]$/);
    expect((await pose(page)).point[0]).toBeCloseTo(visitSchool("classroom")!.x, 1);
    await page.locator("#map").tap();
    await page.locator('.stations button[data-id="garden"]').tap();
    await page.locator("#stairs").tap();
    await expect(page.locator("#place")).toHaveText("楼梯间");
    const stick = (await page.locator("#stick").boundingBox())!;
    const x = stick.x + stick.width / 2,
      y = stick.y + stick.height / 2;
    const input = await page.context().newCDPSession(page);
    await input.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    try {
      await input.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: y - 45 }],
      });
      await until(page, 1, stair.landing - 0.34, 1);
    } finally {
      await input.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
    expect((await pose(page)).rise).toBeCloseTo(1.825, 3);
    await page.reload();
    await ready(page);
    expect((await pose(page)).rise).toBeCloseTo(1.825, 3);
    expect(errors).toEqual([]);
  });
});

test("an older save at a new gallery post resumes nearby and keeps its stamp history", async ({
  page,
}) => {
  const { rise, ...saved } = initial();
  const old = { v: 1, ...saved, x: 55, z: -37, visited: ["gate", "clock", "garden"], dusk: true };
  await page.addInitScript(
    ({ key, old }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(old));
    },
    { key: saveKey, old },
  );
  await page.goto("/?prefetch=0");
  await ready(page);
  const restored = await pose(page);
  const adjustment = Math.hypot(restored.point[0]! - old.x, restored.point[1]! - old.z);
  expect(adjustment).toBeGreaterThan(0);
  expect(adjustment).toBeLessThan(1);
  expect(restored.rise).toEqual(rise);
  await expect(board(page)).toHaveAttribute("data-time", "dusk");
  await page.keyboard.press("l");
  await expect
    .poll(async () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).rise, saveKey))
    .toEqual(0);
  const updated = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), saveKey);
  expect(updated.visited).toEqual(expect.arrayContaining(old.visited));
  await page.reload();
  await ready(page);
  expect((await pose(page)).point).toEqual(restored.point);
});

test.describe("classroom selection", () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  test("choose a lesson on a phone and return to the same room after reloading", async ({
    page,
  }) => {
    const loads: string[] = [];
    page.on("request", (req) => loads.push(new URL(req.url()).pathname));
    await page.goto("/?view=first&prefetch=0");
    await ready(page);
    const directory = async () => {
      await page.locator("#map").tap();
      await page.locator("#buildings").tap();
    };
    await directory();
    const wing = page.getByLabel("教学楼翼");
    const level = page.getByLabel("选择楼层");
    const topic = page.getByLabel("选择本层课题");
    await wing.selectOption("lecheng-north");
    await expect(topic.locator("option")).toHaveCount(4);
    await level.selectOption("2");
    await expect(topic.locator("option")).toHaveCount(5);
    await expect(topic).toHaveValue("3");
    await topic.selectOption({ label: "英语 · 定语从句中的关系词" });
    await expect(topic).toHaveValue("2");
    expect(
      loads.some((path) => /\/(class-lessons|school-interior|lesson-reader)-/.test(path)),
    ).toBe(false);
    const size = await topic.boundingBox();
    expect(size?.height).toBeGreaterThanOrEqual(44);
    await page.locator("#visit-room").tap();
    await expect(board(page)).toHaveAttribute("data-room", "classroom");
    await expect(board(page)).toHaveAttribute("data-level", "2");
    await page.reload();
    await ready(page);
    await page.getByRole("button", { name: "查看板书" }).tap();
    await expect(page.getByRole("dialog", { name: "定语从句中的关系词" })).toBeVisible();
    await page.getByRole("button", { name: "返回教室" }).tap();
    await directory();
    await expect(wing).toHaveValue("lecheng-north");
    await expect(level).toHaveValue("2");
    await expect(topic).toHaveValue("2");
    await wing.selectOption("international");
    await expect(topic.locator("option")).toHaveCount(3);
    await expect(topic.locator("option:checked")).toHaveText("数学 · 正弦函数的周期");
  });
});

test("a room deep link, a guided move next door and a clean saved route", async ({ page }) => {
  test.setTimeout(45000);
  await page.goto("/?place=classroom&wing=lecheng-north&floor=5&room=5&view=first&prefetch=0");
  await ready(page);
  const read = page.getByRole("button", { name: "查看板书" });
  await read.click();
  await expect(page.getByRole("dialog", { name: "等高线与坡度" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator("#map").click();
  await page.locator("#buildings").click();
  await expect(page.locator("#visit-topic")).toHaveValue("5");
  await page.getByRole("button", { name: "步行带路" }).click();
  await page.locator("#visit-topic").selectOption("4");
  await page.locator("#visit-room").click();
  await expect(board(page)).toHaveAttribute("data-mode", "guided");
  const search = new URL(page.url()).searchParams;
  for (const key of ["place", "wing", "floor", "room"]) expect(search.has(key)).toBe(false);
  expect(search.get("prefetch")).toBe("0");
  await expect(board(page)).toHaveAttribute("data-mode", "walk", { timeout: 18000 });
  await expect(board(page)).toHaveAttribute("data-level", "5");
  await read.click();
  await expect(page.getByRole("dialog", { name: "公共事务中的协商" })).toBeVisible();
});
