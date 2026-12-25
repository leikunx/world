import { expect, test } from "bun:test";
import { Land, decode } from "../../src/land";
import { Navigation, roofLevel } from "../../src/navigation";
import { distance, local, wings } from "../../src/survey";
import { Journey } from "../../src/journey";
import { plantings } from "../../src/plantings";
import { dwellings } from "../../src/residential-sites";
import bay from "../../../../data/survey/qinye-bay.json";
const rows = wings.filter((w) => w.id.startsWith("qinye-"));
const land = new Land(
  decode(await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const nav = new Navigation(land, plantings(land, 517));

test("043: all six short wings have the pale stair head, a two-part opening and projecting sills", () => {
  expect(rows).toHaveLength(6);
  expect(bay.darkpane0).toHaveLength(2);
  const face = bay.oxide0[0]!;
  for (const row of rows) {
    expect(row.levels * face[4]!).toBeCloseTo(row.h, 3);
    expect(dwellings.get(row)?.gables).toEqual([0]);
    for (const sign of [-1, 1]) {
      const at = (u: number, offset: number) => local(row, u, sign * (row.d / 2 + offset));
      const pilaster = at(2.5, 1.26),
        sill = at(6, 0.71),
        lane = at(2.5, 2.28);
      expect(nav.support(pilaster.x, pilaster.z)).toBeNull();
      expect(nav.cameraClear(sill.x, 1.044, sill.z)).toBe(false);
      expect(nav.support(lane.x, lane.z)).toBe(0);
    }
  }
});

test("043: v2 roofs remain on the same building, and only displaced feet move to the walk", async () => {
  for (const row of rows) {
    for (const sign of [-1, 1]) {
      // Exercise an old hipped ridge, its end, and the new stair jamb.
      for (const [u, v, y] of [
        [0, 0, row.h + 0.27 + row.rise],
        [
          sign * (row.w / 2 - 1.2),
          0,
          row.h + 0.27 + (row.rise * (0.5 - (row.w / 2 - 1.2) / (row.w + 1.35))) / 0.17,
        ],
        [2.5, sign * (row.d / 2 + 0.91), 0],
      ] as const) {
        const p = local(row, u, v),
          j = new Journey(nav);
        const old = {
          ...p,
          y,
          v: 1,
          groundRevision: 2,
          mode: "walk",
          pitch: 0,
          yaw: 0.75,
          dusk: true,
          sound: true,
          best: 207.1,
          trail: 1,
          stamps: ["gate"],
        };
        expect(await j.restorePosition(JSON.stringify(old)), row.id).toBe(true);
        expect(distance(j.eye, p)).toBeLessThan(1.501);
        expect(j.feet).toBeCloseTo(y > 0 ? roofLevel(row, j.eye.x, j.eye.z) : 0, 4);
        expect(j.stamps.has("gate")).toBe(true);
        expect(j.sound && j.dusk).toBe(true);
        expect(new Journey(nav).restore(j.serialize())).toBe(true);
        if (y > 0)
          expect(
            await new Journey(nav).restorePosition(JSON.stringify({ ...old, y: y + 2.55 })),
          ).toBe(false);
      }
    }
  }
});
