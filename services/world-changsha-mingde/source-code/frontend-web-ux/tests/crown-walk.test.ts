import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { crownStops } from "../src/crown-walk";
import { arrivalAt, spotsFor } from "../src/photo-spots";
import { ringTrees, bars } from "../src/cultural-stops";
import { allowed, initial, readSave, surface } from "../src/navigation";
import { onSite, setStreets } from "../src/district/extent";
import { inField } from "../src/field-plan";
import { gap } from "../src/site";
import { spans, streetMap } from "../src/district/plan";
import { westLamps, inXinlian } from "../src/district/xinlian";
import { earlyBend, originalPlan } from "../src/edition";
import ref from "../../../test/实景增补/S33-林下复查.json";
import { rows } from "../src/sports-canopy";

test("ground views supplement the original fixed photograph and retain the street-edge evidence", () => {
  const src = join(import.meta.dir, "../../../test/实景增补/S33-林下复查.json");
  expect(createHash("sha256").update(readFileSync(src)).digest("hex")).toBe(
    "3c08f539a147eb7c9eceda959076ad3eda4c79694111c836aa1510d90a1f1e15",
  );
  for (const [i, id] of ["bank", "across-road"].entries()) {
    const pose = spotsFor(ringTrees.id).find((s) => s.id === id)!.pose!;
    expect([...pose]).toEqual(ref.视角[i]!.slice(2) as number[]);
  }
});
test("all individual crowns can be approached on the correct side with the camera looking up the trunk", () => {
  setStreets(streetMap);
  try {
    expect(crownStops.length).toBe(originalPlan ? 0 : earlyBend ? 17 : 65);
    expect(new Set(crownStops.map((s) => s.id)).size).toBe(crownStops.length);
    for (const { id, t } of crownStops) {
      const p = arrivalAt(ringTrees, id),
        state = initial(p);
      const { x, z } = state;
      expect(allowed(x, z), id).toBeTrue();
      expect(onSite(x, z), id).toBe(onSite(t.x, t.z));
      expect(inField(x, z), id).toBeFalse();
      expect(inXinlian(x, z), id).toBeFalse();
      expect(
        spans.some(({ a, b, road }) => gap(x, z, a, b) <= road.width / 2),
        id,
      ).toBeFalse();
      expect(state.flying).toBeFalse();
      const d = Math.hypot(t.x - x, t.z - z);
      expect(d).toBeGreaterThan(2);
      expect(d).toBeLessThan(15);
      expect(
        ((t.x - x) * Math.sin(state.yaw) - (t.z - z) * Math.cos(state.yaw)) / d,
        id,
      ).toBeGreaterThan(0.96);
      const y = surface(x, z);
      for (let k = 0.26; k < d - (t.plot === "SW" ? 1.62 : 0.76); k += 0.26) {
        const u = x + ((t.x - x) * k) / d,
          v = z + ((t.z - z) * k) / d;
        expect(allowed(u, v), id + " at " + k).toBeTrue();
        expect(Math.abs(surface(u, v) - y), id).toBeLessThan(0.18);
      }
    }
    expect(arrivalAt(bars, "tree-W1")).toBe(bars);
    for (const id of ["tree-W0", "tree-__proto__", "tree-F1", "tree-W200", "tree-1.2", "tree-0,0"])
      expect(arrivalAt(ringTrees, id)).toBe(ringTrees);
  } finally {
    setStreets(undefined);
  }
});
test("west lamp posts clear the trees and reject walking and midair collisions without trapping old saves", () => {
  if (originalPlan) {
    expect(westLamps).toHaveLength(0);
    return;
  }
  setStreets(streetMap);
  try {
    expect(westLamps).toHaveLength(5);
    for (const [x, z] of westLamps) {
      expect(onSite(x, z)).toBeFalse();
      expect(rows.W.every(([u, v]) => Math.hypot(u - x, v - z) > 2.1)).toBeTrue();
      expect(inXinlian(x, z)).toBeFalse();
      expect(allowed(x, z)).toBeFalse();
      expect(allowed(x - 1.45, z, 7.1)).toBeFalse();
      expect(allowed(x - 1.45, z, 9.5)).toBeTrue();
      const old = readSave(
        JSON.stringify({ ...initial(), x, z, v: 1, layout: 6, visited: ["gate", "track"] }),
      )!;
      expect(old.visited).toEqual(["gate", "track"]);
      expect(allowed(old.x, old.z)).toBeTrue();
      expect(Math.hypot(old.x - x, old.z - z)).toBeLessThan(1.5);
    }
  } finally {
    setStreets(undefined);
  }
});
