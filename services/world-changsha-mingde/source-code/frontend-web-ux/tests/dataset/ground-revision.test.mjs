import { expect, test } from "bun:test";
import { join } from "node:path";
import { previousGround, revisedGround, returnToCampus, whiteModelURL } from "../../src/edition";
import { canStand, saveKey } from "../../src/navigation";
import { routes, frozenRoutes, itinerary, simulate } from "./routes.mjs";
import { courtCrossing } from "./courtyard-controls.mjs";
import { trailTrip } from "../../src/trails";

if (revisedGround) {
  test("new paving keeps the original unsupported waypoint in the reference and out of the current walk", () => {
    for (const i of [0, 1, 6]) {
      const end = i === 1 ? 0 : -1;
      expect(frozenRoutes[i].路点.at(end)).toEqual([38, -53.9]);
      expect(routes[i].路点.at(end)).toEqual([24, -66]);
      expect(canStand(38, -53.9, 0)).toBeFalse();
      expect(canStand(24, -66, 0)).toBeTrue();
      expect(() => simulate(frozenRoutes[i], false)).toThrow();
      expect(routes[i].超时秒).toBe(frozenRoutes[i].超时秒);
      expect(routes[i].路段.map((s) => s.编号)).toEqual(frozenRoutes[i].路段.map((s) => s.编号));
    }
    expect(itinerary(routes[11], false).levels.slice(1, 3)).toEqual([
      [0.585, 0],
      [0.585, 0],
    ]);
    expect(saveKey).toBe("world-changsha-mingde.walk.v1");
  });
  test("N014 reaches every separate landing from either direction", () => {
    for (const fps of [10, 18, 30, 60])
      for (const reverse of [true, false]) {
        const result = simulate(courtCrossing, reverse, 1 / fps);
        expect(result.total).toBeCloseTo(courtCrossing.里程米, 3);
        expect(result.checkpoints).toHaveLength(5);
        expect(result.jump).toBeLessThan(0.171);
        expect(result.drift).toBeLessThan(0.04);
      }
  });
  test("the ground 8 URL runs the original court, portico, stairs and full route regressions", () => {
    const root = join(import.meta.dir, "..");
    const files = [
      "corridors.test.ts",
      "north-court-approach.test.ts",
      "shuren.test.ts",
      "sizhen-front.test.ts",
      "sizhen-frontage.test.ts",
      "north-court-trees.test.ts",
      "north-court-east.test.ts",
      "north-court-save.test.ts",
      "sizhen-door.test.ts",
      "dataset/routes.test.mjs",
      "dataset/ground-revision.test.mjs",
    ];
    const result = Bun.spawnSync([
      process.execPath,
      "test",
      "--preload",
      join(import.meta.dir, "ground8.mjs"),
      ...files.map((file) => join(root, file)),
    ]);
    const log = result.stdout.toString() + result.stderr.toString();
    expect(result.exitCode, log).toBe(0);
    for (const phrase of [
      "the pale north treads meet the eight",
      "walk eight front steps",
      "north gallery apron",
      "all trail legs and stops can be taken both ways at 10 fps",
      "walk from the garden",
      "ground 8 keeps its own",
    ])
      expect(log).toContain(phrase);
  }, 30000);
}
if (previousGround)
  test("ground 8 keeps its own saves and all original controls", () => {
    expect(saveKey).toBe("world-changsha-mingde.ground8.walk.v1");
    expect(returnToCampus).toBe("/?ground=8");
    expect(whiteModelURL).toBe("/white.html?ground=8");
    expect(routes).toEqual(frozenRoutes);
    expect(itinerary(routes[11], false).levels.slice(1, 3)).toEqual([
      [1.423, 0],
      [1.423, 0],
    ]);
    expect(canStand(38, -53.9, 0)).toBeTrue();
    expect(trailTrip("N014", false)).toBeUndefined();
  });
