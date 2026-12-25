import { expect, test } from "@playwright/test";

// Start from the observed player positions, including the residual offsets
// after arriving at the opposite pin. Reuse the game's full collision grid.
test("R02 and R07 return legs stay clear at the seaside turn and across the narrow pontoon", async ({
  page,
}) => {
  test.setTimeout(200000);
  await page.addInitScript(() =>
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
  );
  await page.goto("/?prefetch=0");
  await expect(page.locator("#passportOpen")).toBeVisible({ timeout: 45000 });
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await expect(page.locator("#bird")).toBeVisible();
  const results = await page.evaluate(async () => {
    const folder = "/src/pages/home/";
    const { Game, distance }: typeof import("../src/pages/home/game") = await import(
      folder + "game.ts"
    );
    const { WalkingGuide, walkClear }: typeof import("../src/pages/home/walking-route") =
      await import(folder + "walking-route.ts");
    const rows = [];
    for (const [id, x, z, endX, endZ] of [
      ["R07", 83.62950310695624, -339.3991134818463, -10.3, -379.5],
      ["R02", -296.27146850345144, 149.4975121596462, 279.2, 264.7],
    ] as const)
      for (const [hz, effort, fast, steady] of [
        [60, 1, true, false],
        [30, 1, true, false],
        [15, 1, true, false],
        [18, 0.72, false, true],
        [0, 0.88, true, true],
        [0, 1, true, false],
      ] as const) {
        const g = new Game();
        g.obstacles = window.game.obstacles;
        g.footbridge = window.game.footbridge;
        g.bridges = window.game.bridges;
        g.walks = window.game.walks;
        g.kerbHeight = window.game.kerbHeight;
        const goal = { x: endX, z: endZ };
        // Pin an oncoming coach at the observed R02 standstill. Use the
        // normal full-sized collision and a road-aligned front face.
        let metCoach = false;
        if (id === "R02")
          g.busAt = (x, z, r) => {
            const dx = x + 259.9527,
              dz = z - 191.0541;
            const u = dx * 0.833 + dz * 0.553,
              v = dz * 0.833 - dx * 0.553;
            const hit = u > 0.5 - r && u < 11.5 + r && Math.abs(v) < 1.18 + r;
            if (hit) metCoach = true;
            return hit;
          };
        if (!g.walkTo({ x, z }, 0)) throw Error("invalid entrance " + id);
        const guide = new WalkingGuide(g, goal);
        const logs: string[] = [];
        let then = -1,
          time = 0,
          progress = Infinity,
          last = 0;
        for (let k = 0; k < 3000 && guide.state === "planning"; k++) guide.update();
        if (!guide.aim) throw Error("No guide " + id);
        guide.toggleFollow();
        let aim: typeof guide.aim | undefined = guide.aim;
        const pos = (p?: { x: number; z: number }) =>
          p ? [p.x, p.z].map((n) => +n.toFixed(3)).join(",") : "-";
        for (let i = 0; i < 20000 && guide.following && distance(g.player, goal) > 1.3; i++) {
          const dt = hz ? 1 / hz : [0.016, 0.014, 0.05, 0.05, 0.04, 0.025, 0.021, 0.033][i % 8]!;
          if (time - then >= 0.08 || guide.state === "planning") {
            guide.update();
            then = time;
            if (guide.state === "planning") continue;
            if (!guide.aim) break;
            if (aim !== guide.aim) {
              aim = guide.aim;
              logs.push(pos(g.player) + " to " + pos(aim));
              if (logs.length > 4) logs.shift();
            }
          }
          time += dt;
          if ((guide.remaining ?? Infinity) < progress - 0.25) {
            progress = guide.remaining!;
            last = time;
          }
          const dir = guide.steer(0, effort, dt, steady);
          for (let left = dt; left > 1e-8; left -= 1 / 60)
            g.tick(Math.min(1 / 60, left), dir?.x ?? 0, dir?.y ?? effort, fast, false);
          if (g.busAt?.(g.player.x, g.player.z, 0.339, 0)) throw Error("Walked through a coach");
          if (g.boating || g.flying || time - last > 5) break;
        }
        if ((id === "R02" && !metCoach) || distance(g.player, goal) > 1.65 || g.boating || g.flying)
          rows.push({
            id,
            hz,
            effort,
            metCoach,
            at: pos(g.player),
            aim: pos(guide.aim),
            water: g.boating,
            following: guide.following,
            clear: guide.aim && walkClear(g, g.player, guide.aim, true),
            remaining: guide.remaining,
            logs,
          });
        guide.dispose();
      }
    return rows;
  });
  expect(results).toEqual([]);
});

// Vary the arrival time of the real loop coach, not the walking route.
// At 709.5 m on the loop the old guide and driver waited indefinitely
// with the player 149 m from Song'en. Also exercise both bumper corners.
test("R01 · walk from Dongyuan to Song'en past an oncoming campus bus at the bend", async ({
  page,
}) => {
  test.setTimeout(150000);
  await page.addInitScript(() =>
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
  );
  await page.goto("/?prefetch=0");
  await expect(page.locator('#world[data-buildings="ready"][data-materials="ready"]')).toBeVisible({
    timeout: 55000,
  });
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await expect(page.locator("#bird")).toBeVisible();
  const failures = await page.evaluate(async () => {
    const home = "/src/pages/home/";
    const { Game, distance }: typeof import("../src/pages/home/game") = await import(
      home + "game.ts"
    );
    const { WalkingGuide }: typeof import("../src/pages/home/walking-route") = await import(
      home + "walking-route.ts"
    );
    const { Fleet, coachPose, playerBody }: typeof import("../src/pages/home/transit-fleet") =
      await import(home + "transit-fleet.ts");
    const { network }: typeof import("../src/pages/home/transit-path") = await import(
      home + "transit-path.ts"
    );
    const { coachGap }: typeof import("../src/pages/home/transit-camera") = await import(
      home + "transit-camera.ts"
    );
    const { terrainHeight }: typeof import("../src/pages/home/relief") = await import(
      home + "relief.ts"
    );
    const route = network().routes.find((r) => r.line.number === "思明校区环线")!;
    const end = { x: -711, z: -316 };
    const failed = [];
    for (const [s, hz] of [
      [709.5, 30],
      [704.4, 30],
      [705.5, 30],
      [715.25, 30],
      [724.2, 15],
      [695.6, 60],
      [696.2, 60],
    ] as const) {
      const g = new Game();
      g.obstacles = window.game.obstacles;
      g.footbridge = window.game.footbridge;
      g.bridges = window.game.bridges;
      g.walks = window.game.walks;
      g.kerbHeight = window.game.kerbHeight;
      if (!g.walkTo({ x: -326, z: -185 }, 0)) throw Error("Invalid R01 entrance");
      const guide = new WalkingGuide(g, end);
      for (let i = 0; i < 3000 && guide.state === "planning"; i++) guide.update();
      if (!guide.aim) throw Error("No R01 guide");
      guide.toggleFollow();
      const fleet = new Fleet([route]);
      fleet.buses.length = 1;
      const coach = fleet.buses[0]!;
      Object.assign(coach, {
        s,
        previous: s,
        pose: coachPose(route, s, coach.scale),
        speed: 6,
        next: route.calls.findIndex((c) => c.s > s),
      });
      let active = false,
        encounter = false;
      g.busAt = (x, z, r, h) => {
        if (!active || Math.abs(coach.pose.x - x) > 7 + r || Math.abs(coach.pose.z - z) > 7 + r)
          return false;
        const blocked = coachGap(coach, x, terrainHeight(x, z) + h, z, r, h > 0) < 0;
        if (blocked) encounter = true;
        return blocked;
      };
      const dt = 1 / hz;
      let time = 0,
        last = -1;
      for (let i = 0; i < 90 * hz && guide.following && distance(g.player, end) > 1.3; i++) {
        if (time - last >= 0.08 || guide.state === "planning") {
          guide.update();
          last = time;
          if (guide.state === "planning") continue;
        }
        if (g.player.x < -635) active = true;
        if (active) fleet.advance(dt, [playerBody(g.player, g.trafficHeight, false)]);
        const dir = guide.steer(0, 1, dt, false);
        for (let left = dt; left > 1e-8; left -= 1 / 60) {
          g.tick(Math.min(1 / 60, left), dir?.x ?? 0, dir?.y ?? 1, true, false);
          if (g.busAt(g.player.x, g.player.z, 0.34, 0))
            throw Error("Coach overlap at " + s + " / " + hz);
        }
        time += dt;
      }
      if (!encounter || distance(g.player, end) > 1.3 || g.boating || g.flying)
        failed.push({ s, hz, encounter, at: g.player, remaining: guide.remaining });
      guide.dispose();
    }
    return failed;
  });
  expect(failures).toEqual([]);
});
