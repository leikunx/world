import { expect, test } from "bun:test";
import { Matrix4, Vector3 } from "three";
import { revisedGround } from "../src/edition";
import { schoolOf, linkEnd } from "../src/school-plan";
import { classroom } from "../src/architecture";
import { facadePlan, gallery, porchPlan } from "../src/gallery-plan";
import { porchCore } from "../src/gallery";
import { Builder, type Library } from "../src/kit";
import { allowed, initial, landOrFly, move, readSave, surface } from "../src/navigation";
import { clear } from "../src/path";
import { wings, type Point } from "../src/site";

// Exercise the real Sculta instance transforms without allocating WebGL or
// browser textures. Builder only needs the material ids before build().
function assembly(low: boolean) {
  const materials = Object.fromEntries(
    [
      "brick",
      "stone",
      "plain",
      "glass",
      "clear",
      "gallery",
      "floor",
      "paving",
      "roof",
      "lantern",
    ].map((name, id) => [name, { id }]),
  );
  return new Builder({ materials } as unknown as Library, low);
}
function boxes(b: Builder) {
  const box = new Vector3(0.5, 0.5, 0.5);
  const rows: Matrix4[] = [];
  for (const batch of b.items.values()) if (batch.shape === "block") rows.push(...batch.matrices);
  return rows.map((m) => {
    const pos = new Vector3().setFromMatrixPosition(m);
    const delta = box.clone().applyMatrix4(m).sub(pos);
    return {
      x: pos.x,
      z: pos.z,
      w: Math.abs(delta.x),
      d: Math.abs(delta.z),
      top: pos.y + delta.y,
      base: pos.y - delta.y,
    };
  });
}
function probe(items: ReturnType<typeof boxes>, x: number, z: number, high = false) {
  const column = items.filter((b) => Math.abs(b.x - x) < b.w && Math.abs(b.z - z) < b.d);
  const ground = Math.max(...column.filter((b) => b.top < (high ? 1.6 : 0.6)).map((b) => b.top));
  expect(ground).toBeCloseTo(surface(x, z), 4);
  expect(column.some((b) => b.base < ground + 1.8 && b.top > ground + 0.02)).toBeFalse();
  expect(column.some((b) => b.base > ground + 2 && b.base < (high ? 6 : 4))).toBeTrue();
}

test("ground galleries have a slab, a clear lane, accessible bays and blocking piers in both detail levels", () => {
  for (const low of [false, true]) {
    let lanes = 0,
      bays = 0;
    for (const [index, wing] of wings.entries()) {
      const p = facadePlan(wing);
      if (!p.sides.length) continue;
      const b = assembly(low);
      classroom(b, wing, index);
      const items = boxes(b);
      for (const side of p.sides) {
        lanes++;
        const face = p.z + (side * p.depth) / 2,
          z = face - side * 1.12;
        expect(clear([p.left + 1, z], [p.right - 1, z]), wing[0]).toBeTrue();
        for (let i = 0; i < p.bays; i++) {
          bays++;
          const x = p.left + (i + 0.5) * p.pitch;
          expect(clear([x, z], [x, face + side * 0.8]), wing[0]).toBeTrue();
          expect(allowed(p.left + i * p.pitch, face)).toBeFalse();
          const school = wing[6] === "class" ? schoolOf(wing) : undefined;
          const linked = school && linkEnd(school, side) && i < 2;
          expect(surface(x, face + side * 0.45)).toBeCloseTo(
            linked ? gallery.floor : gallery.tread,
          );
          expect(surface(x, z)).toBeCloseTo(gallery.floor);
          probe(items, x, z);
          const open =
            (side < 0 && p.home?.entryBay === i) ||
            (side > 0 && p.home?.returnBay === i) ||
            (school &&
              (school.passages.some((s) => x > s.a && x < s.b) ||
                (x > school.stair.a && x < school.stair.b)));
          expect(allowed(x, face - side * gallery.recess), wing[0] + " bay " + i).toBe(!!open);
          expect(landOrFly({ ...initial(), x, z })).toBeFalse();
        }
      }
      if (p.clock) for (const z of [-38.12, -34, -30, -27.53]) probe(items, 62, z);
    }
    expect(lanes).toBe(13);
    expect(bays).toBe(191);
  }
});

test("the open photo portico and the glazed entrance leaves lead into their respective galleries", () => {
  for (const w of wings) {
    const p = facadePlan(w);
    if (!p.lobby) continue;
    const { porchX: x, lobby: s } = p;
    const z = p.z + (s * p.depth) / 2;
    const b = assembly(false);
    porchCore(b, w, 15, 0xb06b43, 0.48);
    const items = boxes(b);
    if (p.photoHall) {
      if (revisedGround) {
        for (const [z, height] of [
          [-3.04, 0.295],
          [-2.62, 0.44],
          [-2.2, 0.585],
        ] as const)
          expect(surface(x, z)).toBeCloseTo(height, 5);
      } else
        for (let i = 0; i < 8; i++) {
          const d = -2.19 + 0.33 * i + 0.11;
          expect(surface(x, d)).toBeCloseTo(0.095 + 0.166 * (i + 1), 5);
        }
      for (const v of [0.22, 0.81, 1.82, 2.58, 2.91, 3.2, 5.6, 8.4, 12.5]) {
        probe(items, x, z + v, true);
        expect(landOrFly({ ...initial(), x, z: z + v })).toBeFalse();
      }
      expect(clear([x, z - 4.6], [x, z + 11])).toBeTrue();
      expect(allowed(105.24, 3.41)).toBeFalse();
      expect(allowed(x, 14.8)).toBeFalse();
      // At the same relative height below the floor a flyer is blocked
      // in both layouts. The low hall now clears the former 1 m probe.
      if (revisedGround) {
        expect(allowed(x, z, 0.162)).toBeFalse();
        expect(allowed(x, z, 1)).toBeTrue();
        expect(allowed(x, z, 4)).toBeFalse();
      } else expect(allowed(x, z, 1)).toBeFalse();
      continue;
    }
    const stepHeights = [3.72, 3.4, 2, -0.6, -1.8].map((v) => surface(x, z + s * v));
    for (const [i, height] of [0.15, 0.25, 0.35, 0.35, 0.35].entries())
      expect(stepHeights[i]).toBeCloseTo(height);
    expect(clear([x, z + s * 4.6], [x, z - s * 2])).toBeTrue();
    for (const v of [0.22, 0.81, 1.82, 2.58, 2.91, 3.2, 5.6, 8.4, 12.5]) {
      probe(items, x, z - s * v);
      const state = { ...initial(), x, z: z - s * v, visited: ["garden"] };
      expect(readSave(JSON.stringify({ ...state, v: 1 }))).toEqual(state);
      expect(landOrFly(state)).toBeFalse();
    }
    for (const sign of [-1, 1]) {
      expect(allowed(x + sign * porchPlan.clear, z - s * 0.81)).toBeFalse();
      expect(allowed(x + sign * 1.95, z)).toBeFalse();
    }
    expect(clear([x, z + s * 4.6], [x, z - s * (p.depth - 2)])).toBeTrue();
    expect(allowed(x, z - s * (p.depth - 0.25))).toBeFalse();
    expect(allowed(x, z, 1)).toBeFalse();
  }
});

test("walk from the garden to the other courtyard via the clock return in both directions", () => {
  const path: Point[] = [
    ...((revisedGround
      ? [
          [24, -66],
          [29.75, -66],
          [29.75, -41],
          [38, -41],
        ]
      : [[38, -53.9]]) as Point[]),
    [38, -38.2],
    [62, -38.2],
    [62, -13.9],
    [38, -13.9],
  ];
  for (const route of [path, [...path].reverse()]) {
    const st = { ...initial(), x: route[0]![0], z: route[0]![1] };
    for (const [x, z] of route.slice(1)) {
      st.yaw = Math.atan2(x - st.x, st.z - z);
      const n = Math.ceil(Math.hypot(x - st.x, z - st.z) / 0.12);
      for (let i = 0; i < n; i++) {
        const step = Math.hypot(x - st.x, z - st.z) / (n - i);
        move(st, step / 5.2, 1, 0, 0);
      }
      expect(st.x).toBeCloseTo(x, 4);
      expect(st.z).toBeCloseTo(z, 4);
    }
  }
});
