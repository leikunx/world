import { expect, test, type Page } from "@playwright/test";

const productionKey = "world-changsha-mingde.walk.v1";
const entranceRevision = "south-entry-1";
const oldDoor = {
  v: 1,
  layout: 6,
  landscape: 8,
  x: 107,
  z: -73.6,
  yaw: 0,
  pitch: -0.2,
  rise: 0,
  altitude: 0,
  flying: false,
  dusk: true,
  visited: ["gate", "library", "lake"],
};
type Save = typeof oldDoor & { libraryEntry?: string };
type Position = Pick<Save, "x" | "z" | "altitude">;

test.use({ reducedMotion: "reduce" });

async function seed(page: Page, records: Record<string, string>) {
  await page.addInitScript((slots) => {
    const seeded = "e2e-library-save-seeded";
    if (window !== window.top || sessionStorage.getItem(seeded)) return;
    for (const [key, raw] of Object.entries(slots)) localStorage.setItem(key, raw);
    sessionStorage.setItem(seeded, "1");
  }, records);
}

function slots(page: Page) {
  return page.evaluate(() =>
    Object.fromEntries(
      Object.keys(localStorage)
        .filter((key) => key.startsWith("world-changsha-mingde.") && key.endsWith("walk.v1"))
        .map((key) => [key, localStorage.getItem(key)]),
    ),
  );
}

async function ready(page: Page, state: Pick<Save, "flying" | "dusk">) {
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-mode", state.flying ? "flight" : "walk", {
    timeout: 18_000,
  });
  await expect(page.locator("#boot")).toHaveCount(0);
  await expect(world).toHaveAttribute("data-time", state.dusk ? "dusk" : "day");
  return world;
}

function position(page: Page) {
  return page.locator("#world").evaluate((world) => {
    const [x, z, altitude] = world.dataset.position!.split(",").map(Number);
    return { x: x!, z: z!, altitude: altitude! };
  });
}

function displayPosition({ x, z, altitude }: Position) {
  return [x, z, altitude].map((value) => value.toFixed(2)).join(",");
}

function expectNearbyRecovery(before: Position, after: Position) {
  const distance = Math.hypot(
    after.x - before.x,
    after.z - before.z,
    after.altitude - before.altitude,
  );
  expect(distance).toBeGreaterThan(0.05);
  expect(distance).toBeLessThan(1);
}

async function walkForward(page: Page, travelled: () => Promise<number>) {
  await page.keyboard.down("w");
  try {
    await expect.poll(travelled, { timeout: 8_000 }).toBeGreaterThan(1);
  } finally {
    await page.keyboard.up("w");
  }
}

async function expectSaved(page: Page, before: Save, dusk: boolean) {
  const world = page.locator("#world");
  let record: Save | undefined;
  await expect
    .poll(
      async () => {
        const records = await slots(page);
        const raw = records[productionKey];
        record = raw ? (JSON.parse(raw) as Save) : undefined;
        return {
          keys: Object.keys(records),
          landscape: record?.landscape,
          libraryEntry: record?.libraryEntry,
          savedPosition:
            !!record && displayPosition(record) === (await world.getAttribute("data-position")),
        };
      },
      { timeout: 5_000 },
    )
    .toEqual({
      keys: [productionKey],
      landscape: 14,
      libraryEntry: entranceRevision,
      savedPosition: true,
    });
  expect(record).toMatchObject({
    v: 1,
    layout: 6,
    interiors: 1,
    sizhenRoof: 1,
    pitch: before.pitch,
    rise: before.rise,
    flying: before.flying,
    dusk,
    visited: before.visited,
  });
  return record!;
}

test("the default campus safely resumes a ground 8 walker at the sealed library door", async ({
  page,
}) => {
  test.setTimeout(65_000);
  const stored = { [productionKey]: JSON.stringify(oldDoor) };
  await seed(page, stored);
  await page.goto("/");
  const world = await ready(page, oldDoor);
  await expect(page).toHaveURL((url) => url.pathname === "/" && url.search === "");
  const recovered = await position(page);
  expectNearbyRecovery(oldDoor, recovered);
  expect(recovered.altitude).toBe(0);
  expect(recovered.z).toBeGreaterThan(-73.65);
  const heading = Number(await world.getAttribute("data-heading"));
  expect(Math.sin(heading)).toBeGreaterThan(0.75);
  expect(await slots(page)).toEqual(stored);

  await page.reload();
  await ready(page, oldDoor);
  await expect(world).toHaveAttribute("data-position", displayPosition(recovered));
  await expect(world).toHaveAttribute("data-heading", heading.toFixed(3));
  expect(await slots(page)).toEqual(stored);

  // Test the actual walking collision in the corrected heading.
  await walkForward(page, async () => {
    const current = await position(page);
    return (
      (current.x - recovered.x) * Math.sin(heading) - (current.z - recovered.z) * Math.cos(heading)
    );
  });
  const saved = await expectSaved(page, oldDoor, true);
  expect(saved.yaw).toBeCloseTo(heading, 3);

  await page.reload();
  await ready(page, oldDoor);
  await expect(world).toHaveAttribute("data-position", displayPosition(saved));
  await expect(world).toHaveAttribute("data-heading", saved.yaw.toFixed(3));
  await expect(page).toHaveURL((url) => url.pathname === "/" && url.search === "");
});

test("switching daylight without walking retains the migrated ground 7 library heading", async ({
  page,
}) => {
  test.setTimeout(65_000);
  const old = { ...oldDoor, landscape: 7 };
  const stored = { [productionKey]: JSON.stringify(old) };
  await seed(page, stored);
  await page.goto("/");
  const world = await ready(page, old);
  const recovered = await position(page);
  expectNearbyRecovery(old, recovered);
  const heading = Number(await world.getAttribute("data-heading"));
  expect(Math.sin(heading)).toBeGreaterThan(0.75);
  expect(await slots(page)).toEqual(stored);

  await page.keyboard.press("l");
  await ready(page, { ...old, dusk: false });
  const saved = await expectSaved(page, old, false);
  expect(displayPosition(saved)).toBe(displayPosition(recovered));
  expect(saved.yaw).toBeCloseTo(heading, 3);

  await page.reload();
  await ready(page, { ...old, dusk: false });
  await expect(world).toHaveAttribute("data-position", displayPosition(recovered));
  await expect(world).toHaveAttribute("data-heading", heading.toFixed(3));
});

test("the default campus preserves low flight over the now open library steps", async ({
  page,
}) => {
  test.setTimeout(50_000);
  const old = {
    ...oldDoor,
    x: 120.825,
    z: -71.15,
    yaw: 0.4,
    altitude: 5.5,
    flying: true,
    dusk: false,
  };
  const stored = { [productionKey]: JSON.stringify(old) };
  await seed(page, stored);
  await page.goto("/");
  const world = await ready(page, old);
  const recovered = await position(page);
  expect(displayPosition(recovered)).toBe(displayPosition(old));
  expect(recovered.altitude).toBeGreaterThan(0);
  await expect(world).toHaveAttribute("data-heading", "0.400");
  expect(await slots(page)).toEqual(stored);

  await page.keyboard.press("l");
  await ready(page, { ...old, dusk: true });
  const saved = await expectSaved(page, old, true);
  expect(displayPosition(saved)).toBe(displayPosition(recovered));
  expect(saved.yaw).toBe(old.yaw);
  await page.reload();
  await ready(page, { ...old, dusk: true });
  await expect(world).toHaveAttribute("data-position", displayPosition(saved));
  await expect(world).toHaveAttribute("data-heading", "0.400");
});

test("a legal ground 8 pose keeps its location and heading when upgraded on the default campus", async ({
  page,
}) => {
  test.setTimeout(50_000);
  const old = { ...oldDoor, x: 73, z: -84.2, yaw: 0.4, visited: ["walk", "library", "gate"] };
  const stored = { [productionKey]: JSON.stringify(old) };
  await seed(page, stored);
  await page.goto("/");
  const world = await ready(page, old);
  await expect(world).toHaveAttribute("data-position", displayPosition(old));
  await expect(world).toHaveAttribute("data-heading", "0.400");
  expect(await slots(page)).toEqual(stored);

  await page.keyboard.press("l");
  await ready(page, { ...old, dusk: false });
  const saved = await expectSaved(page, old, false);
  expect(saved).toMatchObject({ x: old.x, z: old.z, altitude: old.altitude, yaw: old.yaw });
  await page.reload();
  await ready(page, { ...old, dusk: false });
  await expect(world).toHaveAttribute("data-position", displayPosition(old));
  await expect(world).toHaveAttribute("data-heading", "0.400");
});

const comparisons = [
  { query: "ground=8", name: "ground8", landscape: 8, yaw: 0 },
  { query: "edition=plan", name: "plan", landscape: 1, yaw: 0.2 },
  { query: "edition=2012", name: "2012", landscape: 3, yaw: 0.3 },
  { query: "edition=memory", name: "memory", landscape: 3, yaw: 0.4 },
] as const;
const comparisonKey = (name: string) => `world-changsha-mingde.${name}.walk.v1`;
const comparisonSave = (edition: (typeof comparisons)[number]): Save => ({
  ...oldDoor,
  landscape: edition.landscape,
  yaw: edition.yaw,
});

for (const comparison of comparisons) {
  test(`${comparison.query} keeps the historical library doorway and its own save`, async ({
    page,
  }) => {
    test.setTimeout(42_000);
    const old = comparisonSave(comparison);
    const key = comparisonKey(comparison.name);
    const stored = Object.fromEntries(
      comparisons.map((edition) => [
        comparisonKey(edition.name),
        JSON.stringify(comparisonSave(edition)),
      ]),
    );
    stored[productionKey] = JSON.stringify({
      ...oldDoor,
      landscape: 9,
      libraryEntry: entranceRevision,
      x: 73,
      z: -84.2,
      dusk: false,
    });
    await seed(page, stored);
    await page.goto(`/?${comparison.query}`);
    const world = await ready(page, old);
    await expect(world).toHaveAttribute("data-position", displayPosition(old));
    await expect(world).toHaveAttribute("data-heading", old.yaw.toFixed(3));
    expect(await slots(page)).toEqual(stored);

    if (comparison.name === "ground8")
      await walkForward(page, async () => old.z - (await position(page)).z);

    await page.keyboard.press("l");
    await ready(page, { ...old, dusk: false });
    const expected = { ...stored };
    delete expected[key];
    await expect
      .poll(
        async () => {
          const records = await slots(page);
          const raw = records[key];
          const active = raw ? (JSON.parse(raw) as Save) : undefined;
          delete records[key];
          return {
            active,
            currentLibraryMarker: active?.libraryEntry,
            savedPosition:
              !!active && displayPosition(active) === (await world.getAttribute("data-position")),
            inactive: records,
          };
        },
        { timeout: 5_000 },
      )
      .toEqual({
        active: expect.objectContaining({
          v: 1,
          layout: 6,
          landscape: comparison.landscape,
          yaw: old.yaw,
          dusk: false,
          visited: old.visited,
        }),
        currentLibraryMarker: undefined,
        savedPosition: true,
        inactive: expected,
      });
  });
}
