import { expect, test, type CDPSession, type Page, type TestInfo } from "@playwright/test";
import { Game, type Point } from "../src/pages/home/game";
import { haiyunEastDescription } from "../src/pages/home/haiyun-east-descriptions";
import { saveKey } from "../src/pages/home/persistence";

type Site = "E20" | "E23" | "E24" | "E25";
type Checkpoint = Point & { name: string; step?: Site };
type Trip = {
  site: Site;
  start: Point & { yaw: number };
  view: number;
  allowStartPrompt?: boolean;
  checkpoints: readonly Checkpoint[];
};

// Use the report's positions as independent checkpoints, including the bend
// beside E25 and the detour into the E23 approach before climbing its steps.
const trips: readonly Trip[] = [
  {
    site: "E24",
    start: { x: 1170.23, z: 545.92, yaw: 25.84 },
    view: -5.5724,
    allowStartPrompt: true,
    checkpoints: [{ name: "E24-steps", x: 1168.42, z: 543.25, step: "E24" }],
  },
  {
    site: "E20",
    start: { x: 1155.05, z: 535.63, yaw: 17.33 },
    view: -14.0699,
    checkpoints: [{ name: "E20-steps", x: 1152.26, z: 533.25, step: "E20" }],
  },
  {
    site: "E25",
    start: { x: 1148.34, z: 570.59, yaw: 24.66 },
    view: -13.0424,
    allowStartPrompt: true,
    checkpoints: [
      { name: "E25-steps", x: 1146.76, z: 568.23, step: "E25" },
      { name: "gap-entry", x: 1148.78, z: 567.47 },
      { name: "gap-middle", x: 1153.89, z: 561.07 },
      { name: "E23-approach", x: 1159.34, z: 558.09 },
      { name: "E23-steps", x: 1157.48, z: 555.55, step: "E23" },
    ],
  },
];

function observe(page: Page) {
  return page.evaluate(() => {
    const { game } = window;
    return {
      ...game.player,
      view: game.view,
      walking: game.walkingOnGround,
      relocations: game.relocations,
      steps: game.footSupport?.deck.count ?? 0,
    };
  });
}

function passportSites(page: Page) {
  return page.evaluate(() => {
    const passport = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return ((passport.marks ?? []) as { site: string }[]).map(({ site }) => site).sort();
  });
}

const deltaAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const siteKey = (site: Site) => `seaside-${site}`;
const stampLabel = (site: Site) =>
  haiyunEastDescription(siteKey(site))?.displayName ?? `海韵街区 · ${site}`;

async function touchDrag(
  touch: CDPSession,
  start: { x: number; y: number },
  end: typeof start,
  hold?: () => Promise<unknown>,
) {
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] });
  try {
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [end] });
    await hold?.();
  } finally {
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
}

async function face(
  page: Page,
  touch: CDPSession | undefined,
  from: Point & { view: number },
  to: Point,
) {
  const yaw = Math.atan2(to.x - from.x, from.z - to.z);
  const { width, height } = page.viewportSize()!;
  const start = { x: Math.round(width * 0.5), y: Math.round(height * 0.48) };
  const shift = Math.round(deltaAngle(yaw - from.view) / 0.0075) * (touch ? 1 : -1);
  if (Math.abs(shift) >= 4) {
    const passes = Math.ceil(Math.abs(shift) / (width * 0.3));
    for (let i = 0; i < passes; i++) {
      const dx = Math.round(((i + 1) * shift) / passes) - Math.round((i * shift) / passes);
      const end = { ...start, x: start.x + dx };
      if (touch) await touchDrag(touch, start, end);
      else {
        await page.mouse.move(start.x, start.y);
        await page.mouse.down();
        try {
          await page.mouse.move(end.x, end.y);
        } finally {
          await page.mouse.up();
        }
      }
    }
  }
  await expect
    .poll(async () => Math.abs(deltaAngle((await observe(page)).view - yaw)))
    .toBeLessThan(0.035);
}

async function walkTo(page: Page, touch: CDPSession | undefined, to: Point) {
  const from = await observe(page);
  await face(page, touch, from, to);
  const reached = () =>
    page.waitForFunction(
      ({ x, z }) => Math.hypot(window.game.player.x - x, window.game.player.z - z) < 0.3,
      { x: to.x, z: to.z },
      { timeout: 9_000 },
    );

  if (touch) {
    const stick = page.locator("#stick");
    await expect(stick).toBeVisible();
    const box = (await stick.boundingBox())!;
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await touchDrag(touch, center, { ...center, y: center.y - box.width * 0.42 }, reached);
  } else {
    await page.keyboard.down("w");
    try {
      await reached();
    } finally {
      await page.keyboard.up("w");
    }
  }
  await page.waitForFunction(() => window.game.speed === 0);
  const arrived = await observe(page);
  expect(distance(arrived, from)).toBeGreaterThan(distance(to, from) - 0.5);
  return arrived;
}

function shot(page: Page, info: TestInfo, name: string) {
  return page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 88, scale: "css" });
}

for (const mobile of [false, true]) {
  test.describe(mobile ? "竖屏触控" : "桌面键盘", () => {
    test.use({
      hasTouch: mobile,
      isMobile: mobile,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1124, height: 662 },
    });

    test("23 · E20、E24 和 E25 至 E23 夹巷按实走位置打卡", async ({ page }, info) => {
      test.setTimeout(170_000);
      const touch = mobile ? await page.context().newCDPSession(page) : undefined;
      const poses: Record<string, Awaited<ReturnType<typeof observe>>> = {};
      const marks: string[] = [];

      // Each saved approach opens in a new document. The E25-to-E23 walk
      // stays in one document, with player motion coming from HUD input.
      await page.addInitScript(
        ({ key, state, starts }) => {
          const id = new URLSearchParams(location.search).get("r23-start");
          const start = starts.find(({ site }) => site === id);
          if (!start) return;
          localStorage.setItem(
            key,
            JSON.stringify({
              revision: 1,
              state: { ...state, player: start.start, view: start.view, pitch: 0.01 },
            }),
          );
          localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
        },
        {
          key: saveKey,
          state: new Game().snapshot(),
          starts: trips.map(({ site, start, view }) => ({ site, start, view })),
        },
      );

      try {
        // Restoring a save calls Game.reset once. Only that initial placement
        // is allowed, including through every turn in the E25 alley.
        const restored = 1;
        for (const trip of trips) {
          await test.step(trip.site + " 楼外起点", async () => {
            const quality = mobile ? "mobile" : "balanced";
            await page.goto(`/?prefetch=0&quality=${quality}&r23-start=${trip.site}`);
            await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
              timeout: 50_000,
            });
            await expect(page.locator("#onlineOpen")).toHaveText("单人");
            const initial = await observe(page);
            poses[trip.site + "-approach"] = initial;
            expect(distance(initial, trip.start)).toBeLessThan(0.2);
            expect(initial).toMatchObject({ walking: true, relocations: restored });
            await shot(page, info, trip.site + "-approach");

            const stamp = page.locator("#stampNow");
            if (trip.allowStartPrompt) {
              await expect(async () => {
                if (await stamp.isVisible())
                  await expect(stamp).toHaveAccessibleName("打卡 · " + stampLabel(trip.site));
              }).toPass({ timeout: 3_000 });
            } else await expect(stamp).toBeHidden();
            expect(await passportSites(page)).toEqual(marks);
          });

          for (const checkpoint of trip.checkpoints) {
            await test.step(checkpoint.name, async () => {
              const arrived = await walkTo(page, touch, checkpoint);
              poses[checkpoint.name] = arrived;
              expect(distance(arrived, checkpoint)).toBeLessThan(0.5);
              expect(arrived).toMatchObject({ walking: true, relocations: restored });

              const stamp = page.locator("#stampNow");
              expect(await passportSites(page)).toEqual(marks);
              if (checkpoint.step) {
                expect(arrived.steps).toBeGreaterThan(0);
                const label = stampLabel(checkpoint.step);
                await expect(stamp).toBeVisible();
                await expect(stamp).toHaveAccessibleName("打卡 · " + label);
                await shot(page, info, checkpoint.name);
                if (mobile) await stamp.tap();
                else await stamp.click();
                marks.push(siteKey(checkpoint.step));
                marks.sort();
                await expect.poll(() => passportSites(page)).toEqual(marks);
                await expect(stamp).toHaveAccessibleName("已打卡 · " + label);
              } else {
                expect(arrived.steps).toBe(0);
                await expect(stamp).toBeHidden();
                await shot(page, info, checkpoint.name);
              }
            });
          }
        }
      } finally {
        await info.attach("alley-visit-poses", {
          body: JSON.stringify(poses, null, 2),
          contentType: "application/json",
        });
        await touch?.detach();
      }
    });
  });
}
