import { expect, test, type Page } from "@playwright/test";
import { chairs, nearestChair } from "../src/pages/home/arts/chair-plan";
import type { Game } from "../src/pages/home/game";

declare global {
  interface Window {
    game: Game;
    musicMeter: {
      at: number;
      end: number;
      channels: number;
      peak: number;
      node: AudioBufferSourceNode;
      ended: boolean;
      stopped: boolean;
    }[];
    musicContexts: AudioContext[];
  }
}
const pieces = /\/assets\/rec-([a-z]+)-[\da-f]{16}\.part/;

async function start(page: Page, angle = 32, touch = false) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const tracks: string[] = [];
  page.on("request", (r) => {
    const name = pieces.exec(r.url())?.[1];
    if (name) tracks.push(name);
  });
  await page.addInitScript(() => {
    window.musicContexts = [];
    window.musicMeter = [];
    window.AudioContext = class extends AudioContext {
      constructor(opts?: AudioContextOptions) {
        super(opts);
        window.musicContexts.push(this);
      }
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, duration?: number) {
      if (duration && this.buffer?.numberOfChannels === 2 && !this.loop) {
        const record = {
          at: when,
          end: when + duration,
          channels: this.buffer.numberOfChannels,
          peak: 0,
          node: this,
          ended: false,
          stopped: false,
        };
        window.musicMeter.push(record);
        const stop = this.stop.bind(this);
        this.stop = (when) => {
          stop(when);
          record.stopped = true;
        };
        const meter = this.context.createAnalyser();
        this.connect(meter);
        const data = new Float32Array(meter.fftSize);
        const watch = window.setInterval(() => {
          meter.getFloatTimeDomainData(data);
          for (const v of data) record.peak = Math.max(record.peak, Math.abs(v));
        }, 30);
        this.context.addEventListener("statechange", () => {
          if (this.context.state === "closed") {
            clearInterval(watch);
            meter.disconnect();
          }
        });
        this.addEventListener("ended", () => {
          clearInterval(watch);
          record.ended = true;
          meter.disconnect();
        });
      }
      return start.call(this, when, offset, duration);
    };
  });
  await page.goto("/?college=art&angle=" + angle + "&quality=" + (touch ? "mobile" : "high"));
  const action = page.locator("#visitSite");
  await expect(action).toBeVisible({ timeout: 30000 });
  if (touch) await action.tap();
  else await action.click();
  await expect(page.locator("#sit")).toBeVisible({ timeout: 15000 });
  const from = await page.evaluate(() => ({
    ...window.game.player,
    height: window.game.height,
    save: window.game.snapshot(),
  }));
  const nearest = nearestChair(angle === 10 ? "small" : "main", from.x, from.height, from.z);
  const promised = await page.locator("#sit small").innerText();
  expect(promised).toContain(nearest.number + " 座");
  if (touch) await page.locator("#sit").tap();
  else await page.keyboard.press("e");
  await expect(page.locator("#recital")).toHaveAttribute("data-chair", nearest.id);
  await expect(page.locator("#chairName")).toHaveText(promised);
  expect(tracks).toEqual([]);
  expect(await page.evaluate(() => window.musicContexts.length)).toBe(0);
  await expect(page.locator("#movements button")).toHaveCount(3);
  await expect(page.locator("#audio")).toHaveAttribute("aria-pressed", "false");
  return { errors, tracks, from };
}

test("426 · reopening from another row restores the upper aisle and its walking view", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/?college=art&angle=34&prefetch=0");
  await expect(page.locator("#visitSite")).toBeVisible({ timeout: 30000 });
  await page.locator("#visitSite").click();
  await expect(page.locator("#sit")).toBeVisible({ timeout: 15000 });
  if (!(await page.evaluate(() => window.game.roomView))) await page.keyboard.press("v");
  await expect.poll(() => page.evaluate(() => window.game.roomView)).toBe(true);
  const before = await page.evaluate(() => window.game.snapshot());
  expect(before.walkLevel).toBe(4);
  expect(before.roomView).toBe(true);
  await page.keyboard.press("e");
  await page.locator("#pickSeat").click();
  await page.selectOption("#seatRow", { label: "左区 1 排" });
  await page.locator('[aria-label="左区 1 排 3 座"]').click();
  await expect(page.locator("#chairName")).toHaveText("左区 1 排 3 座");
  const whileSeated = await page.evaluate(() => window.game.snapshot());
  expect(whileSeated.player).toEqual(before.player);
  expect(whileSeated.walkLevel).toBe(4);
  expect(whileSeated.roomView).toBe(true);
  await page.goto("/?prefetch=0");
  await expect(page.locator("#sit")).toBeVisible({ timeout: 30000 });
  const after = await page.evaluate(() => ({
    save: window.game.snapshot(),
    seated: window.game.seated,
  }));
  expect(after.seated).toBe(false);
  expect(after.save).toMatchObject({ player: before.player, walkLevel: 4, roomView: true });
  await expect(page.locator("#recital")).toBeHidden();
  await expect(page.locator("#audio")).toHaveAttribute("aria-pressed", "false");
});

test("426 · E in the gallery and café without an action does not suggest a car", async ({
  page,
}) => {
  test.setTimeout(90000);
  for (const angle of [14, 16]) {
    await page.goto("/?college=art&prefetch=0&angle=" + angle);
    await expect(page.locator("#visitSite")).toBeVisible({ timeout: 30000 });
    await page.locator("#visitSite").click();
    await expect(page.locator("#visitSite")).toBeHidden();
    await expect(page.locator("#sit")).toBeHidden();
    const before = await page.evaluate(() => window.game.snapshot().player);
    await page.keyboard.press("e");
    await expect(page.locator("#notice")).toHaveText("走近可互动的位置时会显示提示");
    expect(await page.evaluate(() => window.game.snapshot().player)).toEqual(before);
    expect(await page.evaluate(() => window.game.seated || window.game.driving)).toBe(false);
  }
});

test("nearest seat, actual stereo schedule, change works, toggle sound and stand up", async ({
  page,
}) => {
  test.setTimeout(90000);
  const { tracks, from, errors } = await start(page);
  const bar = page.locator("#recital");
  const audio = page.locator("#audio");
  await page.locator('[data-work="beethoven"]').click();
  await expect(audio).toHaveAttribute("aria-pressed", "true");
  await expect(bar).toHaveAttribute("data-playback", "playing", { timeout: 12000 });
  await expect
    .poll(() => page.evaluate(() => window.musicMeter.some((r) => r.peak > 0.002)))
    .toBe(true);
  await expect.poll(() => page.evaluate(() => window.musicMeter.length)).toBeGreaterThanOrEqual(3);
  const scheduled = await page.evaluate(() => window.musicMeter.map((r) => [r.at, r.end]));
  expect(scheduled[0]![1]! - scheduled[0]![0]!).toBeCloseTo(4.8, 5);
  expect(scheduled[1]![1]! - scheduled[1]![0]!).toBeCloseTo(5.76, 5);
  expect(scheduled[1]![0]).toBeCloseTo(scheduled[0]![1]!, 5);
  expect(scheduled[2]![0]).toBeCloseTo(scheduled[1]![1]!, 5);
  expect([...new Set(tracks)]).toEqual(["beethoven"]);
  expect(tracks.length).toBeLessThan(8);
  await page.locator("#pickSeat").click();
  await page.selectOption("#seatRow", "main-gallery-right-1-1");
  await page.locator('[data-chair="main-gallery-right-1-27"]').click();
  await expect(bar).toHaveAttribute("data-chair", "main-gallery-right-1-27");
  await expect(bar).toHaveAttribute("data-playback", "playing");
  await page.keyboard.press("f");
  await page.keyboard.press("w");
  const chair = chairs.find((c) => c.id === "main-gallery-right-1-27")!;
  const state = await page.evaluate(() => ({
    player: window.game.player,
    saved: window.game.snapshot(),
    flying: window.game.flying,
  }));
  expect(state.player.x).toBeCloseTo(chair.x, 4);
  expect(state.player.z).toBeCloseTo(chair.z, 4);
  expect(state.flying).toBe(false);
  expect(state.saved.player).toEqual(from.save.player);
  expect(state.saved.walkLevel).toEqual(from.save.walkLevel);
  await page.keyboard.press("2");
  await expect(bar).toHaveAttribute("data-playback", "playing");
  expect([...new Set(tracks)]).toEqual(["beethoven", "brahms"]);
  expect(await page.evaluate(() => window.musicContexts.length)).toBe(1);
  await expect
    .poll(() => page.evaluate(() => window.musicMeter.some((r) => !r.ended && r.peak > 0.002)))
    .toBe(true);
  await page.locator("#playPause").click();
  await expect(bar).toHaveAttribute("data-playback", "paused");
  await page.locator("#playPause").click();
  await expect(bar).toHaveAttribute("data-playback", "playing");
  await audio.click();
  await expect(bar).toHaveAttribute("data-playback", "muted");
  await expect(audio).toHaveAttribute("aria-pressed", "false");
  await page.locator("#pickWork").click();
  await page.locator('[data-work="dvorak"]').click();
  await expect(audio).toHaveAttribute("aria-pressed", "true");
  await expect(bar).toHaveAttribute("data-playback", "playing");
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.musicMeter.some(
          (r) => r.node.context === window.musicContexts.at(-1) && r.peak > 0.002,
        ),
      ),
    )
    .toBe(true);
  expect([...new Set(tracks)]).toEqual(["beethoven", "brahms", "dvorak"]);
  await page.locator("#stand").click();
  await expect(bar).toBeHidden();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          window.musicMeter.filter((r) => r.node.context.state === "running" && !r.ended).length,
      ),
    )
    .toBe(0);
  const after = await page.evaluate(() => ({ ...window.game.player, height: window.game.height }));
  expect(after.x).toBeCloseTo(from.x, 4);
  expect(after.z).toBeCloseTo(from.z, 4);
  expect(after.height).toBeCloseTo(from.height, 4);
  expect(errors).toEqual([]);
});

for (const [w, h, angle] of [
  [390, 844, 10],
  [844, 390, 15],
] as const) {
  test.describe("touch " + w, () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: w, height: h } });
    test("select a seat and listen, even when audio was already enabled", async ({ page }) => {
      test.setTimeout(60000);
      const { errors } = await start(page, angle, true);
      await page.locator("#audio").tap();
      await page.locator("#pickSeat").tap();
      const row = angle === 10 ? "small-centre-1" : "main-centre-9";
      await page.selectOption("#seatRow", row + "-1");
      const seat = row + (angle === 10 ? "-7" : "-21");
      await page.locator('[data-chair="' + seat + '"]').tap();
      await expect(page.locator("#recital")).toHaveAttribute("data-chair", seat);
      await page.locator('[data-work="dvorak"]').tap();
      await expect(page.locator("#audio")).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator("#recital")).toHaveAttribute("data-playback", "playing");
      await expect
        .poll(() => page.evaluate(() => window.musicMeter.some((r) => r.peak > 0.002)))
        .toBe(true);
      expect(await page.evaluate(() => window.musicContexts.length)).toBe(1);
      await page.locator("#stand").tap();
      await expect(page.locator("#stick")).toBeVisible();
      expect(errors).toEqual([]);
    });
  });
}

for (const angle of [32, 10]) {
  test(
    "all chair controls move the player to the displayed seat in hall view " + angle,
    async ({ page }) => {
      test.setTimeout(120000);
      const { errors, tracks, from } = await start(page, angle);
      const expected = chairs.filter((c) => c.hall === (angle === 32 ? "main" : "small"));
      const visits = await page.evaluate(async () => {
        const bar = document.querySelector<HTMLElement>("#recital")!;
        const pick = document.querySelector<HTMLButtonElement>("#pickSeat")!;
        const row = document.querySelector<HTMLSelectElement>("#seatRow")!;
        const ids = () =>
          Array.from(
            document.querySelectorAll<HTMLButtonElement>("#seatNumbers button"),
            (b) => b.dataset.chair!,
          );
        const seen = [] as { id: string; x: number; y: number; z: number }[];
        pick.click();
        const rows = Array.from(row.options, (opt) => opt.value);
        for (const value of rows) {
          row.value = value;
          row.dispatchEvent(new Event("change"));
          const choices = ids();
          for (const id of choices) {
            const button = document.querySelector<HTMLButtonElement>(
              '#seatNumbers button[data-chair="' + id + '"]',
            )!;
            if (!button.offsetWidth || !button.offsetHeight || button.disabled)
              throw Error(id + " unavailable");
            button.click();
            await new Promise(requestAnimationFrame);
            if (!window.game.seated || id !== bar.dataset.chair) throw Error(id + " inaccessible");
            const { x, z } = window.game.player;
            seen.push({ id, x, y: window.game.height, z });
            pick.click();
          }
        }
        return seen;
      });
      expect(visits).toEqual(expected.map(({ id, x, y, z }) => ({ id, x, y, z })));
      expect(tracks).toEqual([]);
      await page.keyboard.press("Escape");
      expect(await page.evaluate(() => window.game.snapshot().player)).toEqual(from.save.player);
      expect(errors).toEqual([]);
    },
  );
}

test("muting, resuming, suspending the audio device and interrupting a download", async ({
  page,
}) => {
  test.setTimeout(90000);
  const { errors } = await start(page);
  let release!: () => void;
  const hold = new Promise<void>((done) => {
    release = done;
  });
  let waiting = false;
  await page.route(/\/assets\/rec-beethoven-/, async (route) => {
    waiting = true;
    await hold;
    await route.continue().catch(() => {});
  });
  const audio = page.locator("#audio"),
    bar = page.locator("#recital");
  const status = async (state: string) =>
    expect(bar).toHaveAttribute("data-playback", state, { timeout: 12000 });
  await page.keyboard.press("1");
  try {
    await expect.poll(() => waiting).toBe(true);
    await status("loading");
    await page.locator("#playPause").click();
    await status("paused");
    await page.keyboard.press("2");
    await status("playing");
  } finally {
    release();
  }
  await expect
    .poll(() => page.evaluate(() => window.musicMeter.some((r) => r.peak > 0.002)))
    .toBe(true);
  await audio.click();
  await status("muted");
  await audio.click();
  await status("playing");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          window.musicMeter.filter(
            (r) => r.node.context === window.musicContexts.at(-1) && !r.ended && r.peak > 0.002,
          ).length,
      ),
    )
    .toBeGreaterThan(0);
  await page.evaluate(() => window.musicContexts.at(-1)!.suspend());
  await status("paused");
  await page.locator("#playPause").click();
  await status("playing");
  await page.locator("#playPause").click();
  await audio.click();
  await audio.click();
  await expect(audio).not.toHaveAttribute("aria-busy", "true");
  await status("paused");
  await page.locator("#playPause").click();
  await status("playing");
  await page.keyboard.press("m");
  await expect(bar).toBeHidden();
  // The context may close before it can dispatch ended. Require a real
  // stop() as well as closure in that case. A live context must drain.
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.musicMeter.every((r) => r.ended || (r.stopped && r.node.context.state === "closed")),
      ),
    )
    .toBe(true);
  expect(errors).toEqual([]);
});

test("a denied sound request stays off and can be retried on a new gesture", async ({ page }) => {
  test.setTimeout(60000);
  const { errors, tracks } = await start(page);
  await page.evaluate(() => {
    const resume = AudioContext.prototype.resume;
    AudioContext.prototype.resume = function () {
      AudioContext.prototype.resume = resume;
      return Promise.reject(new DOMException("Denied", "NotAllowedError"));
    };
  });
  await page.keyboard.press("3");
  const bar = page.locator("#recital"),
    audio = page.locator("#audio");
  await expect(bar).toHaveAttribute("data-playback", "retry");
  await expect(audio).toHaveAttribute("aria-pressed", "false");
  expect(tracks).toEqual([]);
  await page.locator("#playPause").click();
  await expect(bar).toHaveAttribute("data-playback", "playing", { timeout: 12000 });
  await expect(audio).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() => page.evaluate(() => window.musicMeter.some((r) => r.peak > 0.002)))
    .toBe(true);
  await page.keyboard.press("e");
  await expect(bar).toBeHidden();
  expect(errors).toEqual([]);
});
