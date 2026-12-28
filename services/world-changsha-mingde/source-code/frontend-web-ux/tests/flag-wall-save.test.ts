import { expect, test } from "bun:test";
import {
  flagWallRevision,
  landscapeRevision,
  revisedGround,
  treeRevision,
  entryWallsRevision,
  poetryWallRevision,
} from "../src/edition";
import { initial, allowed, readSave } from "../src/navigation";
import { flagReliefParts } from "../src/west-court-plan";

test.skipIf(!revisedGround)(
  "the flag relief displaces only valid saves from before its installation",
  () => {
    expect(treeRevision).toBe(12);
    expect(entryWallsRevision).toBe(13);
    expect(landscapeRevision).toBe(poetryWallRevision);
    expect(flagWallRevision).toBe(10);
    const slabs = flagReliefParts.filter(({ h }) => h === 0.32);
    expect(slabs).toHaveLength(9);
    for (const { x, z } of slabs) {
      for (const altitude of [0, 0.25, 1.2]) {
        const pose = {
          ...initial(),
          x,
          z,
          altitude,
          flying: altitude > 0,
          pitch: -0.1,
          yaw: 1.4,
          visited: ["gate", "lake"],
          dusk: true,
        };
        const current = { v: 1, layout: 6, landscape: flagWallRevision, ...pose };
        expect(allowed(x, z, altitude)).toBeFalse();
        expect(readSave(JSON.stringify(current))).toBeUndefined();
        for (const landscape of [undefined, 7, 8, 9]) {
          const previous = { ...current, landscape };
          for (const libraryEntry of [undefined, "south-entry-1"]) {
            const resumed = readSave(JSON.stringify({ ...previous, libraryEntry }));
            // The northernmost wall segment sits in an older raised planter.
            // Ground and low saves there were impossible before this change.
            if (z < -42 && altitude < 1) {
              expect(resumed).toBeUndefined();
              continue;
            }
            expect(resumed, JSON.stringify(previous)).toBeDefined();
            expect(allowed(resumed!.x, resumed!.z, altitude)).toBeTrue();
            expect(Math.hypot(x - resumed!.x, z - resumed!.z)).toBeLessThan(1.2);
            expect(resumed).toEqual({ ...pose, x: resumed!.x, z: resumed!.z });
            expect(readSave(JSON.stringify({ ...current, ...resumed }))).toEqual(resumed);
          }
        }
      }
    }
  },
);
