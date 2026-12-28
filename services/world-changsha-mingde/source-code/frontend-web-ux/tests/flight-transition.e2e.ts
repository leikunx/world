import { expect, test, type Page } from "@playwright/test";

type Frame = {
  time: number;
  phase: string;
  foot: number;
  airframe: string;
  canopy: number;
  compression: number;
  position: string;
};
type Sampled = Window & { flightFrames?: Frame[] };
const world = (page: Page) => page.locator("#world");
const phase = (page: Page, p: string) =>
  page.waitForFunction(
    (p) => document.querySelector<HTMLElement>("#world")?.dataset.flightPhase === p,
    p,
    { timeout: 20000 },
  );
async function watch(page: Page) {
  await page.evaluate(() => {
    const frames: Frame[] = [];
    (window as Sampled).flightFrames = frames;
    const data = document.querySelector<HTMLElement>("#world")!.dataset;
    function sample(time: number) {
      frames.push({
        time,
        phase: data.flightPhase!,
        foot: Number(data.footHeight),
        airframe: data.airframe!,
        canopy: Number(data.canopy),
        compression: Number(data.compression),
        position: data.position!,
      });
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
}
async function enter(page: Page, query: string) {
  await page.goto("/?prefetch=0&" + query);
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 25000 });
  await phase(page, "ground");
}
for (const [suit, view, place, motion] of [
  ["changfeng", "third", "place=gate", "no-preference"],
  ["lanyu", "third", "place=gate", "no-preference"],
  ["egret", "third", "land=-106.6,-64.2,0", "no-preference"],
  ["changfeng", "first", "land=-106.6,-64.2,0", "reduce"],
] as const) {
  test(
    suit + " " + view + " " + motion + " has a continuous takeoff and 2–3 second landing",
    async ({ page }, testInfo) => {
      test.setTimeout(55000);
      await page.emulateMedia({ reducedMotion: motion });
      const faults: string[] = [];
      page.on("pageerror", (e) => faults.push(e.message));
      await page.addInitScript(
        (suit) =>
          localStorage.setItem(
            "world-changsha-mingde.traveler.v1",
            JSON.stringify({ suit, view: "third", mechSkin: 0 }),
          ),
        suit,
      );
      await enter(page, place + "&view=" + view);
      await expect(world(page)).toHaveAttribute("data-actor", view === "third" ? suit : "none");
      const floor = Number(await world(page).getAttribute("data-surface"));
      if (place.includes("land=")) expect(floor).toBeLessThan(-2);
      const origin = await world(page).getAttribute("data-position");
      expect(Number(await world(page).getAttribute("data-foot-height"))).toBeCloseTo(floor, 2);
      await watch(page);
      await page.keyboard.press("f");
      await phase(page, "launch");
      await phase(page, "cruise");
      await page.keyboard.press("f");
      await phase(page, "descent");
      await phase(page, "ground");
      const frames = await page.evaluate(() => (window as Sampled).flightFrames!);
      await testInfo.attach("flight.json", {
        body: JSON.stringify(frames),
        contentType: "application/json",
      });
      const up = frames.filter((f) => f.phase === "launch");
      const down = frames.filter((f) => f.phase === "descent");
      const settle = frames.filter((f) => f.phase === "touchdown");
      const cruise = frames.find((f) => f.phase === "cruise")!;
      expect(up.length).toBeGreaterThan(8);
      expect(down.length).toBeGreaterThan(16);
      expect(settle.length).toBeGreaterThan(1);
      expect(cruise.foot).toBeCloseTo(11.12, 3);
      const ms = settle[0]!.time - down[0]!.time;
      expect(ms).toBeGreaterThanOrEqual(2000);
      expect(ms).toBeLessThanOrEqual(3000);
      expect(Math.max(...settle.map((f) => f.compression))).toBeGreaterThan(0.7);
      // The first rendered frame follows one 60 Hz simulation step. Changfeng
      // accelerates immediately at 42 m/s² over the 17.8 m reference climb.
      // Other suits still have a stationary windup.
      const firstRise = suit === "changfeng" ? ((11.12 - floor) / 17.8) * (42 / 60 ** 2) : 0;
      expect(up[0]!.foot).toBeCloseTo(floor + firstRise, 3);
      expect(down.at(-1)!.foot).toBeCloseTo(floor, 2);
      for (const [group, sign] of [
        [up, 1],
        [down, -1],
      ] as const) {
        for (let i = 1; i < group.length; i++) {
          const step = (group[i]!.foot - group[i - 1]!.foot) * sign;
          expect(step).toBeGreaterThanOrEqual(-0.0001);
          expect(group[i]!.foot).toBeGreaterThanOrEqual(floor - 0.001);
          expect(step).toBeLessThan(2.5);
        }
      }
      if (suit === "changfeng") {
        expect(
          down.every(
            (f) => f.airframe === (view === "third" ? "thrust" : "none") && f.canopy === 0,
          ),
        ).toBe(true);
      } else {
        expect(
          Math.max(...down.filter((f) => f.airframe === "parachute").map((f) => f.canopy)),
        ).toBeGreaterThan(0.95);
        expect(down[0]!.canopy).toBeLessThan(0.1);
        expect(down.at(-1)!.canopy).toBe(0);
      }
      await expect(world(page)).toHaveAttribute("data-airframe", "none");
      await expect(world(page)).toHaveAttribute("data-position", origin!);
      expect(Number(await world(page).getAttribute("data-foot-height"))).toBeCloseTo(floor, 3);
      expect(faults).toEqual([]);
    },
  );
}

test("the ground controls leave the pilot's boots visible on touchdown in a short window", async ({
  page,
}) => {
  test.setTimeout(45000);
  await page.setViewportSize({ width: 960, height: 540 });
  await enter(page, "place=gate&view=third");
  await expect(world(page)).toHaveAttribute("data-actor", "changfeng");
  await page.keyboard.press("f");
  await phase(page, "cruise");
  await expect(page.locator("#bike")).toBeHidden();
  await page.keyboard.press("f");
  await phase(page, "touchdown");
  const controls = page.locator(".travel");
  const check = async () => {
    // The feet straddle the centre line. Reserve a 90px strip on the pilot's
    // axis and check that the compact row still has all five labelled keys.
    const row = await controls.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const keys = Array.from(el.querySelectorAll("button")).filter((b) => b.offsetWidth);
      return {
        clearance: rect.left - innerWidth / 2,
        fits: rect.right <= innerWidth && rect.bottom <= innerHeight,
        labels: keys.map((b) => b.querySelector("kbd")?.innerText),
        clipped: keys.some((b) => b.scrollWidth > b.clientWidth + 1),
      };
    });
    expect(row.clearance).toBeGreaterThanOrEqual(45);
    expect(row.fits && !row.clipped).toBe(true);
    expect(row.labels).toEqual(["B", "E", "G", "F", "R"]);
  };
  await check();
  await phase(page, "ground");
  for (const [width, height] of [
    [781, 491],
    [1024, 768],
    [1280, 720],
    [1366, 768],
  ] as const) {
    await page.setViewportSize({ width, height });
    await check();
  }
});

test("leaving during launch or descent resumes at the safe endpoint over a sunken pitch", async ({
  page,
}) => {
  test.setTimeout(60000);
  await enter(page, "land=-106.6,-64.2,0&view=third");
  const initial = await world(page).getAttribute("data-position");
  const foot = await world(page).getAttribute("data-foot-height");
  for (const [from, to] of [
    ["launch", "cruise"],
    ["descent", "ground"],
  ] as const) {
    await page.keyboard.press("f");
    await phase(page, from);
    await page.goto("about:blank");
    await page.goto("/?prefetch=0");
    await phase(page, to);
    if (to === "cruise")
      await expect(world(page)).toHaveAttribute("data-position", "-106.60,-64.20,11.00");
  }
  await expect(world(page)).toHaveAttribute("data-position", initial!);
  await expect(world(page)).toHaveAttribute("data-foot-height", foot!);
});

test("a low abort and a midair change of view complete without hanging above the ground", async ({
  page,
}) => {
  test.setTimeout(52000);
  await enter(page, "place=gate&view=third");
  const pos = await world(page).getAttribute("data-position");
  await page.keyboard.press("f");
  await phase(page, "launch");
  await page.keyboard.press("f");
  await phase(page, "ground");
  await expect(world(page)).toHaveAttribute("data-position", pos!);
  await page.keyboard.press("x");
  await expect(world(page)).toHaveAttribute("data-actor", "lanyu");
  await page.keyboard.press("f");
  await phase(page, "cruise");
  await page.keyboard.press("f");
  await page.waitForFunction(
    () => Number(document.querySelector<HTMLElement>("#world")!.dataset.canopy) > 0.5,
  );
  await page.keyboard.press("v");
  await expect(world(page)).toHaveAttribute("data-camera", "first");
  await expect(world(page)).toHaveAttribute("data-airframe", "none");
  await phase(page, "ground");
  await page.keyboard.press("v");
  await expect(world(page)).toHaveAttribute("data-position", pos!);
  await expect(world(page)).toHaveAttribute("data-actor", "lanyu");
  await expect(world(page)).toHaveAttribute("data-canopy", "0.000");
});
