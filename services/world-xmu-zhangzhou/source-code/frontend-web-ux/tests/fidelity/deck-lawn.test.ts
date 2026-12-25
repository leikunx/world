import { expect, test } from "bun:test";
import { Land, decode } from "../../src/land";
import { crossings, crossingLevel } from "../../src/crossings";
import { grassPatch } from "../../src/verge";
import { cuiDeck, shelter } from "../../src/cui";
import { steps, isletLevel, islet } from "../../src/islet";

const land = new Land(
  decode(await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);

// At the fourth west footbridge a single raster cell describes the bank,
// not the boards covering it. Check actual instance roots on both tiers.
for (const small of [true, false]) {
  test(`055: no tufts on decks, grass remains on the banks (${small ? "mobile" : "desktop"})`, () => {
    let nearby = 0;
    const offenders: Record<string, number> = {};
    function sample(id: string, x: number, z: number) {
      grassPatch(land, x, z, small, (u, y, v) => {
        if (
          crossingLevel(u, v) !== undefined ||
          cuiDeck(u, v) !== undefined ||
          (isletLevel(u, v) ?? -1) > islet.level
        ) {
          offenders[id] = (offenders[id] ?? 0) + 1;
        } else if (
          id === "西汊木栈四" &&
          Math.abs(u - x) < 9 &&
          Math.abs(v - z) < 9 &&
          Math.abs(land.ground(u, v) - 0.019 - y) < 1e-7
        )
          nearby++;
      });
    }
    for (const p of crossings) {
      for (const offset of [-0.5, 0, 0.5])
        sample(p.label, p.x + p.a * p.length * offset, p.z + p.b * p.length * offset);
    }
    for (const p of steps) sample("栖霞湖岛", p.x, p.z);
    sample("翠湖亭", shelter.x, shelter.z);
    expect(nearby).toBeGreaterThan(50);
    expect(offenders).toEqual({});
  });
}
