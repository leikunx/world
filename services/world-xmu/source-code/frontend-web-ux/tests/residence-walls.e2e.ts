import { xiliPoint, xiliYaw } from "../src/pages/home/xili-plan";
import { expect, test } from "@playwright/test";
import { campusPlaces, walkStart } from "../src/pages/home/campus-index";
import { pavedCourts } from "../src/pages/home/east-plan";
import { apronPoint, lingyunApron } from "../src/pages/home/lingyun-apron";
import { cycleCourt } from "../src/pages/home/hillside-lots";
import { Game } from "../src/pages/home/game";
import {
  eastTerrace,
  eastAlley,
  fengtingPoint,
  residenceLines,
} from "../src/pages/home/residence-lines";
import { clippedRuns } from "../src/pages/home/perimeter-plan";
import { seedSave } from "./local-progress";

test("丰庭院门会挡住行人，存档重载后仍可导航到楼前", async ({ page }, info) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const [, , door] = residenceLines.find(([name, kind]) => name === "丰庭东院" && kind === "gate")!;
  const [a, b] = door[0]!,
    [u, v] = door[1]!;
  const yaw = Math.atan2(v - b, u - a);
  const x = (a + u) / 2,
    z = (b + v) / 2;
  const start = { x: x - Math.sin(yaw) * 6, z: z + Math.cos(yaw) * 6, yaw };
  await seedSave(page, {
    ...new Game().snapshot(),
    player: start,
    view: yaw,
    pitch: -0.06,
    visited: [2],
  });
  await page.goto("/?quality=balanced");
  const ready = async () => {
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
      timeout: 30000,
    });
    await expect(page.locator("#hud")).toBeVisible();
  };
  await ready();
  await page.screenshot({ path: info.outputPath("courtyard.png") });
  const distance = () =>
    page.evaluate(
      ({ x, z, yaw }) => {
        const p = window.game.player;
        return (x - p.x) * Math.sin(yaw) - (z - p.z) * Math.cos(yaw);
      },
      { x, z, yaw },
    );
  expect(await distance()).toBeCloseTo(6, 2);
  await page.keyboard.down("w");
  try {
    await expect.poll(distance).toBeLessThan(0.9);
    await page.waitForTimeout(470);
    expect(await distance()).toBeGreaterThan(0.54);
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await page.locator("#mapButton").click();
  await expect(page.locator("#atlas")).toBeVisible();
  const before = await page.evaluate(() => window.game.snapshot());
  expect(before.visited).toContain(2);
  await page.locator("#save").click();
  await expect(page.locator("#saveStatus")).toContainText("进度已保存");
  await page.reload();
  await ready();
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(before);
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.locator("#birdSearch").fill("丰庭2");
  await page.locator("#birdList button").first().click();
  await page.locator("#birdPoint").click();
  await expect(page.locator("#target")).toHaveAttribute("data-route", "ready", { timeout: 15000 });
  await expect(page.locator("#target")).toContainText("丰庭2");
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.locator("#birdSearch").fill("丰庭3");
  await page.locator("#birdList [data-key=b390908]").click();
  await page.locator("#birdWalk").click();
  await expect(page.locator("#location")).toHaveText("丰庭3");
  const pavement = [
    fengtingPoint(30.7, 86),
    fengtingPoint(17.1, 83),
    fengtingPoint(39, 87),
    fengtingPoint(46, 44),
    fengtingPoint(-40, 28),
  ];
  const names = await page.evaluate(
    (points) => points.map(([x, z]) => window.game.areaAt(x, z)?.name),
    pavement,
  );
  expect(names).toEqual(pavement.map(() => "丰庭园区"));
  await page.screenshot({ path: info.outputPath("fengting-arcade.png") });
  expect(errors).toEqual([]);
});

for (const [label, flight] of [
  ["25 号墙边", eastTerrace],
  ["03、09 号楼间", eastAlley],
] as const) {
  test(`海滨东区 ${label}台阶能双向走通，读档后站在原来的一级`, async ({ page }, info) => {
    test.setTimeout(60000);
    const { x, z, landing, run, count } = flight;
    const toe = z + landing + run * count;
    await seedSave(page, {
      ...new Game().snapshot(),
      player: { x, z: toe + 3, yaw: 0 },
      view: 0,
      pitch: -0.09,
    });
    await page.goto("/?quality=balanced");
    const ready = async () => {
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 30000,
      });
      // On a warm reload the meshes can finish before the restored game
      // has been made available to the input handlers.
      await expect(page.locator("#hud")).toBeVisible();
      await page.waitForFunction(() => !!window.game?.walks);
    };
    await ready();
    await page.screenshot({ path: info.outputPath("east-terrace.png") });
    const stride = async (key: "w" | "s", target: number) => {
      await page.keyboard.down(key);
      try {
        await page.waitForFunction(
          ({ key, target }) =>
            key === "w" ? window.game.player.z < target : window.game.player.z > target,
          { key, target },
          { timeout: 9000 },
        );
      } finally {
        await page.keyboard.up(key);
      }
      await page.waitForFunction(() => window.game.speed === 0);
    };
    await stride("w", toe - 1.3);
    const pose = () =>
      page.evaluate(() => {
        const g = window.game;
        return [g.player.x, g.player.z, g.walks?.sample(g.player.x, g.player.z)?.y ?? null];
      });
    const before = await pose();
    expect(before[1]).toBeGreaterThan(z + landing);
    expect(before[2]).toBeGreaterThan(0);
    await page.locator("#mapButton").click();
    await page.locator("#save").click();
    await expect(page.locator("#saveStatus")).toContainText("进度已保存");
    await page.reload();
    await ready();
    expect(await pose()).toEqual(before);
    await stride("w", z - 0.5);
    await stride("s", toe + 1.5);
    const after = await pose();
    expect(after[0]).toBeCloseTo(x, 2);
    expect(after[2]).toBeNull();
  });
}

test("all directory approaches clear the rendered walls, including the facilities beside the new dorms", async ({
  page,
}) => {
  const homes = campusPlaces.filter((p) => p.kind === "居住");
  expect(homes).toHaveLength(218);
  await page.goto("/?place=" + encodeURIComponent("思明鸟瞰") + "&site=haiyun-6");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 30000,
  });
  await expect(page.locator("#birdName")).toContainText("海韵学生公寓6号楼");
  await page.locator("#birdWalk").click();
  await expect(page.locator("#hud")).toBeVisible();
  const blocked = await page.evaluate(
    (places) => places.filter(({ x, z }) => window.game.solid(x, z, 0.72)).map((p) => p.key),
    campusPlaces.map(({ key, walk }) => ({ key, x: walk[0]!, z: walk[1]! })),
  );
  expect(blocked).toEqual([]);
  // When the arrival caption expires, a residential lane should still
  // be identified by its neighbourhood, even far from a scored landmark.
  const labels = await page.evaluate(
    (homes) => homes.map(({ x, z }) => window.game.areaAt(x, z)?.name),
    homes.map((p) => walkStart(p)),
  );
  expect(
    homes.filter((p, i) => !labels[i]?.startsWith(p.name.slice(0, 2))).map((p) => p.key),
  ).toEqual([]);
  expect(labels[homes.findIndex((p) => p.name === "南光七")]).toBe("南光楼群");
  // Sample the space behind every arrival in the assembled scene. A point
  // can be walkable while the opposite rail forces the camera overhead.
  const cramped = await page.evaluate(
    (points) =>
      points
        .filter(({ x, z, yaw }) => {
          for (let back = 0.5; back < 2.85; back += 0.12) {
            if (window.game.solid(x - Math.sin(yaw) * back, z + Math.cos(yaw) * back, 0.22, 1.35))
              return true;
          }
          return false;
        })
        .map((p) => p.key),
    homes.map((p) => ({ key: p.key, ...walkStart(p) })),
  );
  expect(cramped).toEqual([]);
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.locator("#birdSearch").fill("海韵学生公寓6号楼");
  await page.locator("#birdList [data-key=p1585153]").click();
  // Medical equipment stays an approximate exterior visit only. Test the
  // route to the numbered building, without offering real emergency guidance.
  await expect(page.locator("#birdPoint")).toBeHidden();
  await page.getByRole("button", { name: "在楼外步行" }).click();
  await expect(page.locator("#hud")).toBeVisible();
  const position = await page.evaluate(() => window.game.player);
  const outside = campusPlaces.find((p) => p.key === "p1585153")!;
  expect([position.x, position.z]).toEqual(outside.walk);
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.locator("#birdSearch").fill("海韵6");
  await page.locator("#birdList [data-key=haiyun-6]").click();
  await page.locator("#birdPoint").click();
  await expect(page.locator("#target")).toHaveAttribute("data-route", "ready", { timeout: 15000 });
  await expect(page.locator("#target")).toContainText("海韵学生公寓6号楼");
});

test("海韵 16 和 17 号中庭，两端连廊及排水沟上方双向可通行", async ({ page }) => {
  await page.goto("/?quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 30000,
  });
  // The scene finishes streaming before the game has bound its controls.
  await page.waitForFunction(() => !!window.game);
  await expect(page.locator("#hud")).toBeVisible();
  const walks = await page.evaluate((courts) => {
    const g = window.game;
    const result = [];
    for (const [x, z, t, w] of courts) {
      const cos = Math.cos(t),
        sin = Math.sin(t);
      for (const side of [1, -1]) {
        const start = -side * (w / 2 + 0.8);
        const yaw = (side * Math.PI) / 2 - t;
        g.reset();
        g.restore({
          ...g.snapshot(),
          player: { x: x + cos * start, z: z - sin * start, yaw },
          view: yaw,
          visited: [2, 6],
        });
        const distance = () => side * ((g.player.x - x) * cos - (g.player.z - z) * sin);
        const from = distance();
        let lateral = 0;
        for (let i = 0; i < 660 && distance() < w / 2 + 0.75; i++) {
          g.tick(1 / 60, 0, 1, true, false);
          lateral = Math.max(lateral, Math.abs((g.player.x - x) * sin + (g.player.z - z) * cos));
        }
        const save = g.snapshot();
        g.restore(save);
        result.push({
          from,
          end: distance(),
          lateral,
          width: w,
          retained: g.snapshot().visited.includes(6),
        });
      }
    }
    return result;
  }, pavedCourts);
  expect(walks).toHaveLength(4);
  for (const { from, end, lateral, width, retained } of walks) {
    expect(from).toBeCloseTo(-width / 2 - 0.8, 3);
    expect(end).toBeGreaterThan(width / 2 + 0.7);
    expect(lateral).toBeLessThan(0.12);
    expect(retained).toBe(true);
  }
});

test("凌云十号停车场的中道可走，东侧铁栏拦住行人，路边两条通道保持畅通", async ({ page }) => {
  const { x, z, yaw } = cycleCourt;
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  const heading = Math.PI / 2 - yaw;
  await seedSave(page, {
    ...new Game().snapshot(),
    player: { x: x - 15 * cos, z: z + 15 * sin, yaw: heading },
    view: heading,
    pitch: -0.09,
    visited: [4],
  });
  await page.goto("/?quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 30000,
  });
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#location")).toHaveText("凌云十号停车场");
  const result = await page.evaluate(
    ({ x, z, cos, sin }) => {
      const g = window.game;
      const local = () => [
        (g.player.x - x) * cos - (g.player.z - z) * sin,
        (g.player.x - x) * sin + (g.player.z - z) * cos,
      ];
      const start = local();
      for (let i = 0; i < 535; i++) g.tick(1 / 60, 0, 1, true, false);
      const end = local(),
        stopped = g.speed === 0,
        save = g.snapshot();
      g.restore(save);
      const clear = [24.02, 26.08].every((u) => {
        for (let v = -7; v <= 7; v += 0.2)
          if (g.solid(x + u * cos + v * sin, z - u * sin + v * cos, 0.46)) return false;
        return true;
      });
      return {
        start,
        end,
        clear,
        stopped,
        retained: g.snapshot().visited.includes(4),
        restored: local(),
      };
    },
    { x, z, cos, sin },
  );
  expect(result.start[0]).toBeCloseTo(-15, 2);
  expect(result.end[0]).toBeGreaterThan(22.25);
  expect(result.end[0]).toBeLessThan(22.6);
  expect(result.end[1]).toBeCloseTo(0, 1);
  expect(result.restored).toEqual(result.end);
  expect(result.clear).toBe(true);
  expect(result.stopped).toBe(true);
  expect(result.retained).toBe(true);
});

test("海滨新区路面可以上行，左右两侧的院门与挡墙各自拦住行人", async ({ page }) => {
  const yaw = Math.atan2(19, 69.4);
  const z = 202,
    x = 223.6 - ((z - 142.7) * 19) / 69.4;
  await seedSave(page, {
    ...new Game().snapshot(),
    player: { x, z, yaw },
    view: yaw,
    pitch: -0.06,
  });
  await page.goto("/?quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 30000,
  });
  await expect(page.locator("#location")).toHaveText("海滨新区");
  await page.waitForFunction(() => !!window.game);
  // The road bends. A normal to its centreline would produce a glancing
  // slide instead of a square impact on either of the two gates.
  const checks = [
    ["海滨新区二号院门", -1],
    ["海滨新区一号院门", -1],
    ["海滨五十五号边坡", 1],
    ["海滨五十四号边坡", 1],
    ["海滨五十二号边坡", 1],
  ] as const;
  const targets = checks.map(([name, side]) => {
    const line = residenceLines.find(([n]) => n === name)![2];
    const [a, b] = line[0]!,
      [u, v] = line[1]!;
    return {
      name,
      x: (a + u) / 2,
      z: (b + v) / 2,
      heading: Math.atan2(v - b, u - a) + (side === -1 ? Math.PI : 0),
    };
  });
  const result = await page.evaluate((targets) => {
    const game = window.game;
    for (let frame = 0; frame < 520; frame++) game.tick(1 / 60, 0, 1, true, false);
    const north = game.player.z;
    const impacts = targets.map(({ name, x, z, heading }) => {
      const sin = Math.sin(heading),
        cos = Math.cos(heading);
      game.walkTo({ x: x - 5 * sin, z: z + 5 * cos }, heading, -0.06);
      for (let frame = 0; frame < 220; frame++) game.tick(1 / 60, 0, 1, true, false);
      const dx = x - game.player.x,
        dz = z - game.player.z;
      return { name, gap: dx * sin - dz * cos, sideways: dx * cos + dz * sin, speed: game.speed };
    });
    return { north, impacts };
  }, targets);
  expect(result.north).toBeLessThan(166);
  for (const { name, gap, sideways, speed } of result.impacts) {
    expect(gap, name).toBeGreaterThan(0.33);
    expect(gap, name).toBeLessThan(0.85);
    expect(sideways, name).toBeCloseTo(0, 2);
    expect(speed, name).toBe(0);
  }
});

test("大南北巷的高墙和 15 号的矮墙分列巷道两侧，读档后可继续走到楼前", async ({ page }) => {
  const start = { x: -583.6, z: -614.84 };
  const end = { x: -567.29, z: -607.2 };
  const yaw = Math.atan2(end.x - start.x, start.z - end.z);
  await seedSave(page, {
    ...new Game().snapshot(),
    player: { ...start, yaw },
    view: yaw,
    pitch: -0.12,
    visited: [4],
  });
  await page.goto("/?quality=balanced");
  const ready = async () => {
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
      timeout: 30000,
    });
    await expect(page.locator("#location")).toHaveText("大南住宅区");
    // The welcome screen still intercepts keys before the first playable frame.
    await page.waitForFunction(
      () => window.game && performance.getEntriesByName("xmu-playable").length,
    );
  };
  await ready();
  const sample = () =>
    page.evaluate(() => {
      const { x, z } = window.game.player;
      return { x, z };
    });
  const progress = () =>
    page.evaluate(
      ({ start, yaw }) => {
        const { x, z } = window.game.player;
        return (x - start.x) * Math.sin(yaw) - (z - start.z) * Math.cos(yaw);
      },
      { start, yaw },
    );
  await page.keyboard.down("w");
  try {
    await expect.poll(progress).toBeGreaterThan(7);
  } finally {
    await page.keyboard.up("w");
  }
  await page.locator("#pause").click();
  const middle = await sample();
  await page.locator("#save").click();
  await expect(page.locator("#saveStatus")).toContainText("进度已保存");
  await page.reload();
  await ready();
  expect(await sample()).toEqual(middle);
  await page.keyboard.down("w");
  try {
    await expect.poll(progress).toBeGreaterThan(16);
  } finally {
    await page.keyboard.up("w");
  }
  const walls = await page.evaluate(() => {
    const g = window.game;
    return {
      high: g.solid(-571.52, -612.53, 0.18),
      low: g.solid(-584.8, -604.4, 0.18),
      walk: g.solid(g.player.x, g.player.z, 0.34),
    };
  });
  expect(walls).toEqual({ high: true, low: true, walk: false });
});

test("大南 5 号铁拱下可以进出，笃行 2、3 号后巷的矮挡墙会拦住行人", async ({ page }) => {
  test.setTimeout(60000);
  const start = { x: -646.46, z: -580.98 },
    yaw = Math.atan2(-4.38, -10.06);
  await seedSave(page, { ...new Game().snapshot(), player: { ...start, yaw }, view: yaw });
  await page.goto("/?quality=high");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 30000,
  });
  await page.waitForFunction(() => !!window.game);
  await expect(page.locator("#hud")).toBeVisible();
  const depth = () =>
    page.evaluate(
      ({ start, yaw }) => {
        const { x, z } = window.game.player;
        return (x - start.x) * Math.sin(yaw) - (z - start.z) * Math.cos(yaw);
      },
      { start, yaw },
    );
  await page.keyboard.down("w");
  await expect.poll(depth).toBeGreaterThan(8.2);
  await page.keyboard.up("w");
  await expect(page.locator("#location")).toHaveText("大南住宅区");
  await page.keyboard.down("s");
  await expect.poll(depth).toBeLessThan(1);
  await page.keyboard.up("s");
  // The path crosses the courses at a slight angle. Measure the
  // perpendicular stopping distance, allowing for sliding along the face.
  const low = residenceLines.find(([name]) => name === "笃行楼后坡脚")![2];
  const result = await page.evaluate(([a, b]) => {
    const g = window.game;
    g.walkTo({ x: -552.69, z: -541.72 }, Math.atan2(9.57, 21.99), -0.06);
    for (let i = 0; i < 460; i++) g.tick(1 / 60, 0, 1, true, false);
    const dx = b![0] - a![0],
      dz = b![1] - a![1],
      w = Math.hypot(dx, dz);
    const x = g.player.x - a![0],
      z = g.player.z - a![1];
    return {
      gap: (z * dx - x * dz) / w,
      along: (x * dx + z * dz) / w,
      free: !g.solid(g.player.x, g.player.z, 0.34),
    };
  }, low);
  expect(result.gap).toBeGreaterThan(0.67);
  expect(result.gap).toBeLessThan(0.84);
  expect(result.along).toBeGreaterThan(4);
  expect(result.along).toBeLessThan(10);
  expect(result.free).toBe(true);
});

test("海滨临街巷口的横杆可以挡住行人，读档后仍在住宅一侧的人行道上", async ({ page }, info) => {
  test.setTimeout(65000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const run = clippedRuns().find((r) => r.frontage?.name === "海滨八九号间巷口")!;
  const { x, z } = run;
  const yaw = -run.yaw;
  const player = { x: x - Math.sin(yaw) * 4.2, z: z + Math.cos(yaw) * 4.2, yaw };
  await seedSave(page, {
    ...new Game().snapshot(),
    player,
    view: yaw,
    pitch: -0.18,
    visited: [2, 4],
  });
  const ready = async () => {
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
      timeout: 30000,
    });
    await expect(page.locator("#hud")).toBeVisible();
    await expect(page.locator("#location")).toHaveText("海滨住宅区");
  };
  await page.goto("/?quality=high");
  await ready();
  const position = () =>
    page.evaluate(
      ({ x, z, yaw }) => {
        const p = window.game.player;
        return {
          d: (x - p.x) * Math.sin(yaw) - (z - p.z) * Math.cos(yaw),
          offset: (x - p.x) * Math.cos(yaw) + (z - p.z) * Math.sin(yaw),
        };
      },
      { x, z, yaw },
    );
  expect((await position()).d).toBeCloseTo(4.2, 2);
  await page.keyboard.down("w");
  try {
    await expect.poll(async () => (await position()).d).toBeLessThan(0.76);
    await page.waitForTimeout(480);
    const stop = await position();
    expect(stop.d).toBeGreaterThan(0.45);
    expect(Math.abs(stop.offset)).toBeLessThan(0.24);
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await page.screenshot({ path: info.outputPath("haibin-frontage.png") });
  await page.locator("#mapButton").click();
  await expect(page.locator("#atlas")).toBeVisible();
  const saved = await page.evaluate(() => window.game.snapshot());
  await page.locator("#save").click();
  await expect(page.locator("#saveStatus")).toContainText("进度已保存");
  await page.reload();
  await ready();
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(saved);
  expect(errors).toEqual([]);
});

// Approach the return from the clear strip between the seats and the
// drying frames. It is well inside the courtyard, away from the road.
test("凌云 1 号沿石凳走到绿网转角，读档后仍在院内", async ({ page }, info) => {
  test.setTimeout(55000);
  const yaw = Math.PI / 2 - lingyunApron.yaw;
  const [x, z] = apronPoint(45, 6.8);
  const [wallX, wallZ] = apronPoint(53.35, 6.8);
  await seedSave(page, {
    ...new Game().snapshot(),
    player: { x, z, yaw },
    view: yaw,
    pitch: -0.16,
    visited: [2, 4],
  });
  const ready = async () => {
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
      timeout: 30000,
    });
    await expect(page.locator("#location")).toHaveText("凌云园区");
  };
  const gap = () =>
    page.evaluate(
      ({ wallX, wallZ, yaw }) => {
        const p = window.game.player;
        return (wallX - p.x) * Math.sin(yaw) - (wallZ - p.z) * Math.cos(yaw);
      },
      { wallX, wallZ, yaw },
    );
  await page.goto("/?quality=high");
  await ready();
  expect(await gap()).toBeCloseTo(8.35, 2);
  await page.keyboard.down("w");
  try {
    await expect.poll(gap).toBeLessThan(0.77);
    await page.waitForTimeout(480);
    expect(await gap()).toBeGreaterThan(0.42);
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await page.screenshot({ path: info.outputPath("lingyun-mesh.png") });
  await page.locator("#pause").click();
  const before = await gap();
  await page.locator("#save").click();
  await expect(page.locator("#saveStatus")).toContainText("进度已保存");
  await page.reload();
  await ready();
  expect(await gap()).toBeCloseTo(before, 2);
  await page.keyboard.down("s");
  try {
    await expect.poll(gap).toBeGreaterThan(3);
  } finally {
    await page.keyboard.up("s");
  }
});

test("海韵教工住宅二期从转角台阶上门廊，读档后沿原路回到人行道", async ({ page }, info) => {
  test.setTimeout(55000);
  const [x, z] = xiliPoint(-20.6, -0.32);
  const yaw = -xiliYaw;
  await seedSave(page, {
    ...new Game().snapshot(),
    player: { x, z, yaw },
    view: yaw,
    pitch: -0.13,
    visited: [2, 4],
  });
  const ready = async () => {
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
      timeout: 30000,
    });
    await expect(page.locator("#location")).toHaveText("海韵教工住宅二期");
    await expect(page.locator("#hud")).toBeVisible();
  };
  const pose = () =>
    page.evaluate(
      ({ x, z, yaw }) => {
        const g = window.game,
          p = g.player;
        return {
          dist: (p.x - x) * Math.sin(yaw) - (p.z - z) * Math.cos(yaw),
          level: g.walks?.sample(p.x, p.z)?.y ?? null,
        };
      },
      { x, z, yaw },
    );
  await page.goto("/?quality=high");
  await ready();
  expect((await pose()).level).toBeNull();
  const stride = async (key: "s" | "w") => {
    await page.keyboard.down(key);
    try {
      await expect
        .poll(
          async () => {
            const distance = (await pose()).dist;
            return key === "w" ? distance > 8 : distance < 2.7;
          },
          { timeout: 12000, intervals: [70, 90, 110] },
        )
        .toBe(true);
    } finally {
      await page.keyboard.up(key);
    }
    await page.waitForFunction(() => window.game.speed === 0);
  };
  await stride("w");
  const before = await pose();
  expect(before.level).toBeGreaterThan(17.4);
  await page.screenshot({ path: info.outputPath("xili-terrace.png") });
  await page.locator("#pause").click();
  await page.locator("#save").click();
  await expect(page.locator("#saveStatus")).toContainText("进度已保存");
  await page.reload();
  await ready();
  expect(await pose()).toEqual(before);
  await stride("s");
  expect((await pose()).level).toBeNull();
});

test("海滨东区从坡巷转进楼前再回来，两边的草坪边墙分别挡住行人", async ({ page }, info) => {
  const player = { x: 660.7, z: 245, yaw: 0 };
  await seedSave(page, { ...new Game().snapshot(), player, view: 0, pitch: -0.04 });
  await page.goto("/?quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 30000,
  });
  await expect(page.locator("#hud")).toBeVisible();
  await page.waitForFunction(() => !!window.game);
  const z = () => page.evaluate(() => window.game.player.z);
  await page.keyboard.down("w");
  try {
    await expect.poll(z, { timeout: 9000 }).toBeLessThan(229);
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await page.screenshot({ path: info.outputPath("east-lane.jpg") });
  const walk = await page.evaluate(() => {
    const g = window.game;
    const advance = (yaw: number, distance: number) => {
      const p = g.player;
      p.yaw = yaw;
      g.view = yaw;
      const start = { ...p };
      for (let i = 0; i < 720; i++) {
        g.tick(1 / 60, 0, 1, true, false);
        if (Math.hypot(p.x - start.x, p.z - start.z) >= distance) break;
      }
      for (let i = 0; i < 70; i++) g.tick(1 / 60, 0, 0, false, false);
      return { ...p };
    };
    const turn = advance(-Math.PI / 2, 16);
    const back = advance(Math.PI / 2, 660.7 - g.player.x);
    const south = advance(Math.PI, 240.8 - g.player.z);
    const left = advance(-Math.PI / 2, 12);
    const right = advance(Math.PI / 2, 18);
    return { turn, back, south, left, right };
  });
  expect(walk.turn.x).toBeLessThan(646);
  expect(walk.back.x).toBeGreaterThan(659);
  expect(walk.south.z).toBeGreaterThan(240);
  expect(walk.left.x).toBeGreaterThan(654.8);
  expect(walk.left.x).toBeLessThan(655.6);
  expect(walk.right.x).toBeGreaterThan(666.1);
  expect(walk.right.x).toBeLessThan(667);
});
