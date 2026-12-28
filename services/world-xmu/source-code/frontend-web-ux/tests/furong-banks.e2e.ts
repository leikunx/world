import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Matrix4, Vector3 } from "three";
import { distance, Game, type Point } from "../src/pages/home/game";
import { campusBank, shopDoorHalfWidth } from "../src/pages/home/public-places";
import { seedSave } from "./local-progress";

const viewport = { width: 1124, height: 662 };
const starts = [
  { name: "街西端", x: -395, z: -84, yaw: 1.65 },
  { name: "街东端", x: -329, z: -89.5, yaw: -1.38 },
];
const branches = [
  {
    key: "p389958",
    name: "中国建设银行厦门南光支行",
    host: /芙蓉\s*6/,
    sign: "中国建设银行",
    room: "新生校园指引",
    fascia: "蓝色建行门头",
  },
  {
    key: "p389959",
    name: "中国工商银行（三家村支行）",
    host: /芙蓉\s*5/,
    sign: "中国工商银行",
    room: "柜台",
    fascia: "红色工行门头",
  },
];
type Bank = NonNullable<ReturnType<typeof campusBank>>;
const point = ([x, z]: [number, number]) => ({ x, z });

test.use({ viewport, reducedMotion: "no-preference" });

function pose(page: Page) {
  return page.evaluate(() => {
    const { game, walkCamera } = window;
    const m = walkCamera.matrixWorld.elements;
    return {
      ...game.player,
      cameraYaw: Math.atan2(-m[8]!, m[10]!),
      height: game.height,
      view: game.view,
      walking: game.walkingOnGround,
      relocations: game.relocations,
      projection: walkCamera.projectionMatrix.toArray(),
      inverse: walkCamera.matrixWorldInverse.toArray(),
    };
  });
}

async function startWalk(page: Page, start: Point & { yaw: number }) {
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  const game = new Game();
  game.character = "qingxian";
  const { x, z, yaw } = start;
  await seedSave(page, { ...game.snapshot(), player: { x, z, yaw }, view: yaw, daylight: 0 });
  await page.goto("/?prefetch=0&quality=high");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45_000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人", { timeout: 45_000 });
  expect(distance(await pose(page), start)).toBeLessThan(0.35);
}

async function follow(page: Page, branch: (typeof branches)[number], street: Point) {
  const start = await pose(page);
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(branch.name);
  await page.locator(`#birdList button[data-key="${branch.key}"]`).click();
  await expect(page.locator("#birdName")).toHaveText(branch.name);
  await expect(page.locator("#birdAlias")).toContainText(branch.fascia);
  const navigate = page.locator("#birdPoint");
  await expect(navigate).toHaveText("导航到银行台阶");
  await navigate.click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30_000 });
  await expect(target).toHaveAttribute("aria-pressed", "false");
  await expect(target).toContainText(/步行\s+\d+\s*m/);
  expect(distance(await pose(page), start)).toBeLessThan(0.03);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  let arrival: Awaited<ReturnType<typeof pose>>;
  try {
    await expect(page.locator("#notice")).toHaveText("已抵达 · " + branch.name, {
      timeout: 65_000,
    });
    arrival = await pose(page);
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  expect(distance(arrival, start)).toBeGreaterThan(15);
  expect(distance(arrival, street)).toBeLessThan(0.65);
  expect(arrival).toMatchObject({ walking: true, relocations: start.relocations });
  return arrival;
}

async function checkArrivalLayout(page: Page) {
  const boxes = await page.evaluate(() => {
    function box(id: string) {
      const node = document.getElementById(id)!;
      const { left, right, top, bottom, width } = node.getBoundingClientRect();
      return { left, right, top, bottom, width, fits: node.scrollWidth <= node.clientWidth + 1 };
    }
    return {
      name: box("place"),
      notice: box("notice"),
      help: box("help"),
      target: box("target"),
      actions: box("actions"),
      online: box("onlineDock"),
      tools: box("pause"),
    };
  });
  for (const field of [boxes.name, boxes.notice, boxes.help, boxes.target]) {
    expect(field.width).toBeGreaterThan(0);
    expect(field.fits).toBe(true);
  }
  expect(boxes.name.right).toBeLessThan(boxes.notice.left);
  expect(boxes.notice.right).toBeLessThan(boxes.tools.left);
  if (boxes.online.top < boxes.notice.bottom)
    expect(boxes.notice.right).toBeLessThan(boxes.online.left);
  expect(boxes.help.right).toBeLessThan(boxes.target.left);
  expect(boxes.actions.bottom).toBeLessThanOrEqual(boxes.target.top);
}

function position(bank: Bank, { x, z }: Point) {
  const dx = x - bank.door[0];
  const dz = z - bank.door[1];
  const c = Math.cos(bank.inwardYaw);
  const s = Math.sin(bank.inwardYaw);
  return { across: dx * c + dz * s, depth: dx * s - dz * c };
}

function signFrame(bank: Bank, snapshot: Awaited<ReturnType<typeof pose>>) {
  const matrix = new Matrix4()
    .fromArray(snapshot.projection)
    .multiply(new Matrix4().fromArray(snapshot.inverse));
  const c = Math.cos(bank.inwardYaw);
  const s = Math.sin(bank.inwardYaw);
  // The fascia in furong-shops.ts is 3.79 m outward of the doorway plane.
  const x = bank.door[0] - 3.79 * s;
  const z = bank.door[1] + 3.79 * c;
  const y = bank.floor + 2.98;
  const center = new Vector3(x, y, z).applyMatrix4(matrix);
  const door = new Vector3(bank.door[0], bank.floor + 1.4, bank.door[1]).applyMatrix4(matrix);
  const corners = [-4.575, 4.575].flatMap((u) =>
    [-0.358, 0.358].map((v) => new Vector3(x + u * c, y + v, z + u * s).applyMatrix4(matrix)),
  );
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  return {
    doorCentered: Math.abs(door.x) < 0.38 && Math.abs(door.y) < 0.82 && Math.abs(door.z) < 1,
    signCentered: Math.abs(center.x) < 0.38 && Math.abs(center.y) < 0.82 && Math.abs(center.z) < 1,
    letteringInFrame: corners.every(
      ({ x, y, z }) => Math.abs(x) < 0.99 && Math.abs(y) < 0.95 && Math.abs(z) < 1,
    ),
    letteringWide: ((Math.max(...xs) - Math.min(...xs)) * viewport.width) / 2 >= 130,
    letteringTall: ((Math.max(...ys) - Math.min(...ys)) * viewport.height) / 2 >= 12,
  };
}

function angle(a: number, b: number) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

async function face(page: Page, yaw: number) {
  const pixels = Math.round(angle((await pose(page)).view, yaw) / 0.0075);
  if (Math.abs(pixels) >= 4) {
    const x = viewport.width / 2;
    const y = viewport.height / 2;
    const steps = Math.min(8, Math.max(1, Math.floor(Math.abs(pixels) / 5)));
    await page.mouse.move(x, y);
    await page.mouse.down();
    try {
      await page.mouse.move(x + pixels, y, { steps });
    } finally {
      await page.mouse.up();
    }
  }
  expect(Math.abs(angle((await pose(page)).view, yaw))).toBeLessThan(0.04);
  await expect
    .poll(async () => Math.abs(angle((await pose(page)).cameraYaw, yaw)))
    .toBeLessThan(0.15);
}

async function move(
  page: Page,
  bank: Bank,
  key: "a" | "d" | "w",
  axis: "across" | "depth",
  goal: number,
  direction: number,
) {
  const { door, inwardYaw } = bank;
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(
      ({ door, yaw, axis, goal, direction }) => {
        const x = window.game.player.x - door[0];
        const z = window.game.player.z - door[1];
        const c = Math.cos(yaw);
        const s = Math.sin(yaw);
        const position = axis === "depth" ? x * s - z * c : x * c + z * s;
        return (position - goal) * direction >= 0;
      },
      { door, yaw: inwardYaw, axis, goal, direction },
      { timeout: 10_000 },
    );
  } finally {
    await page.keyboard.up(key);
  }
  await page.waitForFunction(() => Math.abs(window.game.speed) < 0.05);
  return pose(page);
}

function marks(page: Page) {
  return page.evaluate(() => {
    const book = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return (book.marks ?? []).map(({ site }: { site: string }) => site);
  });
}

async function throughDoor(
  page: Page,
  bank: Bank,
  branch: (typeof branches)[number],
  info: TestInfo,
) {
  const stamp = page.locator("#stampNow");
  const passport = await marks(page);
  const start = await pose(page);
  await face(page, bank.inwardYaw);
  const centered = position(bank, start).across;
  if (centered > 0.2) await move(page, bank, "a", "across", 0.1, -1);
  if (centered < -0.2) await move(page, bank, "d", "across", -0.1, 1);
  const entry = await move(page, bank, "w", "depth", -1.85, 1);
  expect(position(bank, entry).depth).toBeLessThan(-0.7);
  expect(Math.abs(position(bank, entry).across)).toBeLessThan(shopDoorHalfWidth - 0.35);
  await expect(stamp).toBeHidden();
  await expect(page.locator("#destination")).toContainText("向前穿过开口");
  await page.screenshot({ path: info.outputPath("entrance.jpg"), quality: 93 });

  const inside = await move(page, bank, "w", "depth", 0.6, 1);
  expect(position(bank, inside).depth).toBeGreaterThan(0.55);
  expect(Math.abs(position(bank, inside).across)).toBeLessThan(shopDoorHalfWidth - 0.35);
  expect(inside.height).toBeCloseTo(bank.floor, 1);
  const counterPoint = point(bank.counter);
  const counterDepth = position(bank, counterPoint).depth;
  const counter = await move(page, bank, "w", "depth", counterDepth - 0.15, 1);
  expect(distance(counter, counterPoint)).toBeLessThan(0.65);
  await expect(stamp).toBeHidden();
  const hint = page.locator("#destination");
  await expect(hint).toContainText("模拟大厅");
  await expect(hint).toContainText(branch.room);
  await expect(hint).toContainText("可原路退出");
  await page.screenshot({ path: info.outputPath("in-hall.jpg"), quality: 93 });

  const outbound = bank.inwardYaw + Math.PI;
  await page.keyboard.press("v");
  await face(page, outbound);
  await page.screenshot({ path: info.outputPath("looking-out.jpg"), quality: 93 });
  const exit = await move(page, bank, "w", "depth", -0.65, -1);
  expect(position(bank, exit).depth).toBeLessThan(-0.6);
  expect(Math.abs(position(bank, exit).across)).toBeLessThan(shopDoorHalfWidth - 0.35);
  await expect(stamp).toBeHidden();
  const street = point(bank.street);
  const outside = await move(page, bank, "w", "depth", position(bank, street).depth + 0.3, -1);
  expect(distance(outside, street)).toBeLessThan(0.85);
  for (const pose of [entry, inside, counter, exit, outside]) {
    expect(pose).toMatchObject({ walking: true, relocations: start.relocations });
  }
  await expect(stamp.filter({ hasText: branch.host })).toBeHidden();
  expect(await marks(page)).toEqual(passport);
  return { entry, inside, counter, exit, outside };
}

for (const start of starts) {
  for (const branch of branches) {
    test(`R14 从${start.name}步行到${branch.sign}，正对门头并走过门洞进出`, async ({
      page,
    }, info) => {
      test.setTimeout(170_000);
      const bank = campusBank(branch.key)!;
      await startWalk(page, start);
      const before = await marks(page);
      const arrival = await follow(page, branch, point(bank.street));
      expect(signFrame(bank, arrival)).toEqual({
        doorCentered: true,
        signCentered: true,
        letteringInFrame: true,
        letteringWide: true,
        letteringTall: true,
      });
      await expect(page.locator("#stampNow")).toBeHidden();
      expect(await marks(page)).toEqual(before);
      await checkArrivalLayout(page);
      await page.screenshot({ path: info.outputPath("arrival.jpg"), quality: 93 });
      if (start === starts[0]) {
        await page.setViewportSize({ width: 960, height: 568 });
        await checkArrivalLayout(page);
        await page.screenshot({ path: info.outputPath("compact-arrival.jpg"), quality: 93 });
        await page.setViewportSize(viewport);
      }
      const trip = await throughDoor(page, bank, branch, info);
      await info.attach("bank-poses", {
        body: JSON.stringify({ start, arrival, ...trip }),
        contentType: "application/json",
      });
    });
  }
}
