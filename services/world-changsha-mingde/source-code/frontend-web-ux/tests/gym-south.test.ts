import { southShell } from "../src/gym-south-shell";
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { Builder, type Library } from "../src/kit";
import { gymSouth } from "../src/gym-south";
import { southGym as g, southTreads } from "../src/gym-south-plan";
import { allowed, initial, footstep, readSave, surface } from "../src/navigation";
import { laterBend } from "../src/edition";

test("the south facade keeps its five outward-facing name panels, stair outline and two planted dividers", () => {
  const materials = Object.fromEntries(
    ["stone", "brick", "plain", "glass", "lantern"].map((name, id) => [name, { id, name }]),
  );
  for (const [low, preview] of [
    [true, true],
    [true, false],
    [false, false],
  ] as const) {
    const b = new Builder({ materials } as unknown as Library, low);
    let label = "";
    if (preview) southShell(b);
    else
      gymSouth(b, (t) => {
        label += t;
        return "plain";
      });
    expect(label).toEqual(preview ? "" : "怀求体育馆");
    const all = Array.from(b.items.values()).flatMap(({ matrices, colors, shape }) =>
      matrices.map((m, i) => ({
        p: new Vector3().setFromMatrixPosition(m),
        d: new Vector3().setFromMatrixScale(m),
        t: colors[i]!.getHex(),
        shape,
      })),
    );
    const letters = all.filter(({ t }) => t === 0xffffff);
    expect(letters).toHaveLength(preview ? 0 : 5);
    for (const [i, { p }] of letters.entries()) {
      expect(p.x).toBeCloseTo(g.x + (i - 2) * 3.41);
      expect(p.z).toBeGreaterThan(g.door);
      expect(p.y).toBeGreaterThan(g.shade);
    }
    const steps = all.filter(({ d, t }) => Math.abs(d.x - g.half * 2) < 1e-4 && t === 0xd7cfb8);
    expect(steps).toHaveLength(22);
    for (const [i, { p, d }] of steps.entries()) {
      const t = southTreads[i]!;
      expect(p.z + d.z / 2).toBeCloseTo(t.high);
      expect(p.z - d.z / 2).toBeCloseTo(t.low);
      if (laterBend) expect(surface(p.x, p.z)).toBeCloseTo(p.y + d.y / 2, 5);
    }
    for (const side of [-1, 1])
      expect(
        all.filter(
          ({ p, shape }) => shape === "curl" && Math.abs(p.x - (g.x + side * g.planter)) < 1e-4,
        ).length,
      ).toBeGreaterThan(0);
  }
});

test("three south approaches return to parking without entering a closed door or planter", () => {
  if (!laterBend) {
    expect(allowed(g.x, g.landing)).toBeFalse();
    return;
  }
  for (const x of [g.x - 8, g.x, g.x + 8]) {
    const a = initial();
    a.x = x;
    a.z = g.front + 0.5;
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j <= 82; j++) {
        const z = g.front + 0.4 - (i === 0 ? j : 82 - j) * 0.1;
        expect(footstep(a, x, z), "at " + [x, z]).toBeTrue();
      }
      if (i === 0) {
        expect(surface(a.x, a.z)).toBeCloseTo(g.threshold);
        const save = readSave(JSON.stringify({ ...a, v: 1 }));
        expect(save?.x).toBeCloseTo(x);
        expect(save?.z).toBeCloseTo(a.z);
        expect(allowed(x, g.door + 0.08)).toBeFalse();
        expect(allowed(x, g.landing, g.shade - 1.2)).toBeFalse();
      }
    }
  }
  for (const side of [-1, 1]) expect(allowed(g.x + side * g.planter, g.landing + 1)).toBeFalse();
});
