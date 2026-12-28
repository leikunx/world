import { expect, test } from "bun:test";
import { edition, editionQuery, libraryTrial, revisedGround } from "../src/edition";
import { facadePlan } from "../src/gallery-plan";
import { librarySouth } from "../src/library-entrance-plan";
import {
  allowed,
  faceLibraryApproach,
  initial,
  readSave,
  savedWalk,
  saveKey,
} from "../src/navigation";
import { clear } from "../src/path";
import { wings } from "../src/site";
import { routesFor } from "../src/trails";

test("period selector shows the south door belonging to the destination edition", () => {
  for (const [period, east] of [
    ["", true],
    ["ground8", libraryTrial],
    ["2012", false],
    ["memory", false],
    ["plan", false],
  ] as const) {
    const routes = routesFor(period);
    expect(routes.find((r) => r.id === "R03")!.path[0]).toEqual([east ? 120.825 : 107, -67]);
    expect(routes.find((r) => r.id === "R20")!.path).toContainEqual([east ? 120.825 : 107, -67]);
  }
});

if (revisedGround && !libraryTrial && !edition) {
  test("default south entrance uses the production key. Comparison saves stay separate", () => {
    expect(editionQuery).toBe("");
    expect(saveKey).toBe("world-changsha-mingde.walk.v1");
    expect(savedWalk({ getItem: (k) => (k === saveKey ? null : "trial") })).toBeNull();
    expect(librarySouth.x).toBeCloseTo(120.825);
  });
  test("the aisle reaches the rear shelves and still connects both doors", () => {
    const { x, face } = librarySouth;
    const plan = facadePlan(wings.find((a) => a[0] === "图书馆")!);
    const stop = face - plan.depth + 2;
    expect(clear([x, -67], [x, stop])).toBeTrue();
    expect(clear([x, stop], [x, -67])).toBeTrue();
    expect(clear([73, -84.2], [82.7, -84.2])).toBeTrue();
    expect(clear([82.7, -80], [x, -80])).toBeTrue();
    const items = plan.furniture.filter((p) => p.kind === "reading" || p.kind === "shelves");
    // The two provisional south-wall stacks were replaced by a separate
    // reference-based layout whose footprints are checked in its own test.
    expect(items.length).toBe(14);
    for (const item of items) {
      const sx = plan.x + item.u;
      expect(Math.abs(sx - x) - item.w / 2).toBeGreaterThanOrEqual(1.55 - 1e-6);
      expect(Math.abs(item.u) + item.w / 2).toBeLessThan(plan.width / 2);
      expect(allowed(sx, face + item.v)).toBeFalse();
      for (const other of items) {
        if (item === other || other.v !== item.v) continue;
        expect(Math.abs(other.u - item.u) - (item.w + other.w) / 2).toBeGreaterThan(1);
      }
    }
  });
  test("the published layout can resume from the old door, porch, desk and rear stack", () => {
    for (const [x, z, h, displaced] of [
      [107, -73.6, 0, true],
      [120.825, -71.15, 5.5, false],
      [125, -87.5, 0, true],
      [125.5, -92.93, 0, true],
      [73, -84.2, 0, false],
      [107, -80, 0, false],
    ] as const) {
      const pose = {
        ...initial(),
        x,
        z,
        yaw: 0,
        altitude: h,
        flying: h > 0,
        dusk: true,
        visited: ["library", "gate"],
      };
      const save = { v: 1, layout: 6, landscape: 8, ...pose };
      const resumed = readSave(JSON.stringify(save))!;
      expect(resumed, JSON.stringify([x, z])).toBeDefined();
      expect(resumed).toMatchObject({
        flying: h > 0,
        dusk: true,
        visited: pose.visited,
        yaw: pose.yaw,
        pitch: pose.pitch,
      });
      expect(allowed(resumed.x, resumed.z, resumed.altitude)).toBeTrue();
      const distance = Math.hypot(resumed.x - x, resumed.z - z, resumed.altitude - h);
      if (displaced) {
        expect(distance).toBeGreaterThan(0);
        expect(distance).toBeLessThan(1.6);
        expect(
          readSave(JSON.stringify({ ...save, landscape: 9, libraryEntry: "south-entry-1" })),
        ).toBeUndefined();
      } else expect(resumed).toEqual(pose);
      expect(faceLibraryApproach(resumed, save)).toBe(x === 107 && z === -73.6);
      const updated = { v: 1, layout: 6, landscape: 9, libraryEntry: "south-entry-1", ...resumed };
      expect(readSave(JSON.stringify(updated))).toEqual(resumed);
    }
  });
}
