import { expect, test } from "@playwright/test";
import { saveKey as key } from "./browser-save";

test("map preserves the old save and a walk migrates it only once, above the tunnel or beside a new wall", async ({
  page,
}) => {
  test.setTimeout(150000);
  const assets = () =>
    page.evaluate(() =>
      performance.getEntriesByType("resource").map((e) => new URL(e.name).pathname),
    );
  const saved = () => page.evaluate((key) => localStorage.getItem(key), key);
  const open = async (path: string) => {
    await page.goto(path + (path.includes("?") ? "&" : "?") + "inspect&prefetch=0");
    await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 15000 });
  };
  const previous = (path: string) => /^\/assets\/previous-grade-/.test(path);
  // Round-tripped by the published bd321168 serializer with seed 517.
  const initial = [
    '{"v":1,"x":-673,"y":24.582323710123674,"z":-274,"yaw":0.6400000000000001,"pitch":0.32,"mode":"walk","dusk":false,"sound":false,"best":64.2,"stamps":["gate"],"trail":1}',
    '{"v":1,"x":-944.5,"y":0,"z":-217.5,"yaw":0.6400000000000001,"pitch":0.32,"mode":"walk","dusk":false,"sound":false,"best":64.2,"stamps":["gate"],"trail":1}',
    '{"v":1,"x":347.89,"y":17.63,"z":-272.89,"yaw":0.6400000000000001,"pitch":0.32,"mode":"walk","dusk":false,"sound":false,"best":64.2,"stamps":["gate"],"trail":1}',
    // From the actual d56f98ee serializer on the grassy slope,
    // under the new central stair, and on the former dry bank.
    '{"v":1,"groundRevision":2,"x":-242.5,"y":0,"z":-551,"yaw":0.6400000000000001,"pitch":0.32,"mode":"walk","dusk":false,"sound":false,"best":64.2,"stamps":["gate"],"trail":1}',
    '{"v":1,"groundRevision":2,"x":-238.75,"y":3.697448442379612,"z":-574.25,"yaw":0.6400000000000001,"pitch":0.32,"mode":"walk","dusk":false,"sound":false,"best":64.2,"stamps":["gate"],"trail":1}',
    '{"v":1,"groundRevision":2,"x":-236.5,"y":0,"z":-527,"yaw":0.6400000000000001,"pitch":0.32,"mode":"walk","dusk":false,"sound":false,"best":64.2,"stamps":["gate"],"trail":1}',
    // Same serializer at two former roofs, a pier and an edge of the approach.
    '{"v":1,"groundRevision":2,"x":-226.5,"y":14.19,"z":-150.5,"yaw":0.6400000000000001,"pitch":0.32,"mode":"walk","dusk":false,"sound":false,"best":64.2,"stamps":["gate"],"trail":1}',
    '{"v":1,"groundRevision":2,"x":26.5,"y":21.490000000000002,"z":-306.5,"yaw":0.6400000000000001,"pitch":0.32,"mode":"walk","dusk":false,"sound":false,"best":64.2,"stamps":["gate"],"trail":1}',
    '{"v":1,"groundRevision":2,"x":31.76,"y":0,"z":-11.08,"yaw":0.6400000000000001,"pitch":0.32,"mode":"walk","dusk":false,"sound":false,"best":64.2,"stamps":["gate"],"trail":1}',
    '{"v":1,"groundRevision":2,"x":-39.6,"y":0,"z":20,"yaw":0.6400000000000001,"pitch":0.32,"mode":"walk","dusk":false,"sound":false,"best":64.2,"stamps":["gate"],"trail":1}',
  ];
  await open("/");
  expect((await assets()).some(previous)).toBe(false);
  for (const raw of initial) {
    const { x, z } = JSON.parse(raw);
    // Start with a dormant origin, as if reopening a browser after an upgrade.
    // Writing a fixture under a running walk races its legitimate pagehide save.
    await page.goto("/api/version");
    await page.evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key, raw });
    await open("/sky-view?mode=sandbox");
    expect((await assets()).some(previous)).toBe(false);
    expect(await saved()).toBe(raw);
    await open("/");
    await expect.poll(saved).not.toBe(raw);
    const first = JSON.parse((await saved())!);
    expect(first).toMatchObject({ v: 1, groundRevision: 3, best: 64.2, trail: 1 });
    expect(first.stamps).toContain("gate");
    expect(Math.hypot(first.x - x, first.z - z)).toBeLessThanOrEqual(15.001);
    expect((await assets()).filter(previous)).toHaveLength(1);
    if (x === -226.5 || x === 26.5) expect(first.y).toBeGreaterThan(10);
    if (x === 31.76) expect(first.y).toBe(0);
    if (x === -673) {
      expect(first.y).toBeGreaterThan(10);
      expect((await assets()).some((p) => p.startsWith("/assets/passages-"))).toBe(true);
    }
    await open("/");
    const current = JSON.parse((await page.locator("#scene").getAttribute("data-pose"))!);
    expect(current.slice(0, 3)).toEqual([first.x, first.y, first.z]);
    expect((await assets()).some(previous)).toBe(false);
    expect(JSON.parse((await saved())!).stamps).toContain("gate");
  }
});
