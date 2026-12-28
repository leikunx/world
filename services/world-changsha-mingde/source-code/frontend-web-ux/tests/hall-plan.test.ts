import { expect, test } from "bun:test";
import { Box3, Matrix4, MeshBasicMaterial, Vector3 } from "three";
import { classroom } from "../src/architecture";
import { dormInterior } from "../src/dorm-interior";
import { revisedGround } from "../src/edition";
import { drop } from "../src/field-plan";
import { artsEntry, offset, track } from "../src/fixtures";
import { facadePlan, porchPlan } from "../src/gallery-plan";
import { gymEntry } from "../src/gym-entry";
import { gym, threshold } from "../src/gym-plan";
import { gymRoom } from "../src/gym-room";
import { artFoyer, artRoom } from "../src/hall-art";
import { hallEntrances } from "../src/hall-directory";
import { exhibit } from "../src/hall-exhibit";
import {
  artFloor,
  artSteps,
  curvature,
  deck,
  nearbyHall,
  ramp,
  rostrum,
  standSteps,
} from "../src/hall-plan";
import { standDeck } from "../src/hall-stand";
import { standRoofTrusses } from "../src/stand-canopy";
import { sideDoors } from "../src/covered-plan";
import { porchCore } from "../src/gallery";
import { readingRoom } from "../src/library-room";
import { plazaRoom } from "../src/hall-plaza";
import { installTablets, tablets } from "../src/sizhen";
import { Builder, facade, type Library } from "../src/kit";
import { allowed, initial, landOrFly, move, readSave, surface } from "../src/navigation";
import { clear, path } from "../src/path";
import { east, wings, type Point } from "../src/site";

const at = (id: string) => hallEntrances.find((p) => p.id === "hall-" + id)!;

function assembly(low: boolean) {
  const names = [
    "plain",
    "brick",
    "clear",
    "glass",
    "paving",
    "path",
    "stone",
    "lantern",
    "roof",
    "floor",
    "gallery",
    "shadow",
  ];
  // Use Three.js IDs alongside the materials created for printed surfaces.
  const materials = Object.fromEntries(
    names.map((name) => [name, new MeshBasicMaterial({ name })]),
  );
  return new Builder({ materials } as unknown as Library, low);
}

// Transform each foot and head probe into the *oriented* Sculta box.
// Axis-aligned envelopes make the diagonal ballroom and stairs appear solid.
function body(b: Builder) {
  const volumes: Matrix4[] = [];
  for (const a of b.items.values()) {
    if (a.mat.name === "shadow") continue;
    for (const m of a.matrices) {
      if (!Number.isFinite(m.determinant()) || m.determinant() <= 0)
        throw Error("Invalid " + a.shape);
      volumes.push(m.clone().invert());
    }
  }
  const p = new Vector3();
  function occupied(x: number, y: number, z: number) {
    return volumes.some((m) => {
      p.set(x, y, z).applyMatrix4(m);
      return Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) < 0.500001;
    });
  }
  return ([x, z]: Point) => {
    const y = surface(x, z);
    expect(allowed(x, z), "walk " + [x, z]).toBeTrue();
    expect(occupied(x, y - 0.014, z), "floor " + [x, y, z]).toBeTrue();
    for (const up of [0.07, 0.5, 1.14, 1.76])
      expect(occupied(x, y + up, z), "clipping " + [x, y + up, z]).toBeFalse();
  };
}

function roundTrip(points: Point[]) {
  const start = points[0]!;
  const state = { ...initial(), x: start[0], z: start[1] };
  for (const [x, z] of [...points.slice(1), ...points.slice(0, -1).reverse()]) {
    state.yaw = Math.atan2(x - state.x, state.z - z);
    const d = Math.hypot(x - state.x, z - state.z),
      n = Math.ceil(d / 0.124);
    for (let i = 0; i < n; i++) {
      const y = surface(state.x, state.z);
      move(state, d / (n * 5.2), 1, 0, 0);
      if (Math.abs(surface(state.x, state.z) - y) > 0.24)
        throw Error("drop at " + [state.x, state.z]);
    }
    expect(state.x, "towards " + [x, z]).toBeCloseTo(x, 4);
    expect(state.z, "towards " + [x, z]).toBeCloseTo(z, 4);
    expect(readSave(JSON.stringify({ ...state, v: 1 }))).toEqual(state);
  }
}
test("all approach links have an outdoor route, a valid save and on-demand interiors", () => {
  const entries = new Set(hallEntrances.map((p) => p.id));
  expect(entries.size).toBe(10);
  expect(entries.size).toBe(hallEntrances.length);
  expect(entries.has("hall-arts-front")).toBeTrue();
  expect(entries.has("hall-arts")).toBeTrue();
  for (const p of hallEntrances) {
    expect(allowed(p.x, p.z), p.id).toBeTrue();
    expect(path([east.x, east.z], [p.x, p.z])?.at(-1), p.id).toEqual([p.x, p.z]);
    if (p.zone !== "west") expect(nearbyHall(p.x, p.z), p.id).toBeDefined();
  }
  for (const [x, z] of [
    [172, -34],
    [118, -34],
    [40, 78.5],
    [13.5, 119],
    [38, -53.9],
  ] as const)
    expect(nearbyHall(x, z)).toBeUndefined();
}, 20000);

test("both west thresholds remain passable through the outer shell and inner wall lining", () => {
  for (const w of wings.filter((w) => w[6] === "wing")) {
    const p = facadePlan(w);
    const { x, z } = p.lobby > 0 ? sideDoors.library : sideDoors.sizhen;
    expect(nearbyHall(x - 7.5, z)).toBe(w);
    expect(nearbyHall(x - 9.5, z)).toBeUndefined();
    for (const low of [true, false]) {
      const b = assembly(low);
      porchCore(b, w, p.top, 0xb16646, 0.52);
      const face = facade(b, p.x, p.z + (p.lobby * p.depth) / 2, p.lobby > 0 ? 0 : Math.PI);
      plazaRoom(face, p, low);
      const check = body(b);
      for (const offset of [-0.65, 0, 0.65])
        for (const dx of [-0.95, -0.23, 0.07, 0.37, 0.49, 0.75, 1.23, 1.68])
          check([x + dx, z + offset]);
    }
  }
});

test("the library signs, stacks and open journals stay within the room and clear both walks", () => {
  const w = wings.find(([name]) => name === "图书馆")!;
  const plan = facadePlan(w);
  const face = plan.z + plan.depth / 2;
  const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
  const blank = Array<"plain">(8).fill("plain");
  const aisle: Point[] = [
    [plan.porchX, -68],
    [plan.porchX, -80],
    [118.7, -80],
    [118.7, -90],
    [107, -90],
    [107, -80],
    [82.7, -80],
    [82.7, -84.2],
    [77, -84.2],
  ];
  roundTrip(aisle);
  const room = plan.southReading;
  const newAisles: [Point, Point][] = room
    ? [-0.94, 0.94].map((offset) => [
        [plan.x + room.east + 1.6, face + room.center + offset],
        [plan.x + room.west + 1.05, face + room.center + offset],
      ])
    : [];
  for (const path of newAisles) roundTrip(path);

  const refit =
    room &&
    new Box3(
      new Vector3(plan.x + room.west - 0.1, porchPlan.floor - 0.001, face + room.north - 0.13),
      new Vector3(plan.x + room.east + 0.001, porchPlan.soffit + 0.001, face + room.south + 0.13),
    );
  for (const low of [true, false]) {
    const b = assembly(low);
    const f = facade(b, plan.x, face, 0);
    const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { createElement: () => ({ getContext: () => ({ fillRect() {} }) }) },
    });
    try {
      readingRoom(f, plan, low, { cards: blank, spines: blank, journals: blank, sign: "plain" });
    } finally {
      if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
      else Reflect.deleteProperty(globalThis, "document");
    }
    // Keep every feature below headroom in the existing collision bands.
    // Changes to these boundaries require migrating old saved games.
    const items = plan.furniture.filter(
      (item) => item.kind === "reading" || item.kind === "shelves",
    );
    const bounds = items.map(
      (a) =>
        new Box3(
          new Vector3(plan.x + a.u - a.w / 2 - 0.01, 0.349, face + a.v - a.d / 2 - 0.01),
          new Vector3(
            plan.x + a.u + a.w / 2 + 0.01,
            a.kind === "reading" ? 1.36 : 3.46,
            face + a.v + a.d / 2 + 0.01,
          ),
        ),
    );
    const used = new Set<number>();
    const supports = new Set<number>();
    let signs = 0;
    let refitParts = 0;
    for (const group of b.items.values()) {
      if (group.mat.name === "shadow") continue;
      for (const matrix of group.matrices) {
        const box = unit.clone().applyMatrix4(matrix);
        if (refit?.containsBox(box)) {
          refitParts++;
          continue;
        }
        if (refit?.intersectsBox(box))
          throw Error("South reading room geometry crosses its footprint " + JSON.stringify(box));
        if (box.min.y > 2.95) continue;
        if (box.max.z < face - plan.depth + 1.02) {
          signs++;
          continue;
        }
        const i = bounds.findIndex((bound) => bound.containsBox(box));
        if (i < 0) throw Error("Reading room geometry leaves its footprint " + JSON.stringify(box));
        used.add(i);
        if (Math.abs(box.min.y - (items[i]!.kind === "reading" ? 1.13 : 0.35)) < 1e-6)
          supports.add(i);
      }
    }
    expect(signs).toBe(2);
    expect(used.size).toBe(room ? 14 : 16);
    if (room) expect(refitParts).toBeGreaterThan(0);
    expect(supports.size).toBe(used.size);
    porchCore(b, w, plan.top, 0xb16646, 0.52);
    plazaRoom(f, plan, low);
    const check = body(b);
    for (const pt of aisle.slice(1, -1)) check(pt);
    for (const x of [81, 87.7, 97, 107, 117, 127, 132.8]) {
      check([x, -80]);
      check([x, -90]);
    }
    for (const [a, b] of newAisles) {
      const count = Math.ceil((a[0] - b[0]) / 0.12);
      for (let i = 0; i <= count; i++) check([a[0] + ((b[0] - a[0]) * i) / count, a[1]]);
    }
  }
});

test("the three carved panels stay in the wall, away from the side door and saved walks", () => {
  const w = wings.find(([name]) => name === "四箴堂")!;
  const p = facadePlan(w);
  const back = p.z + p.depth / 2;
  for (const low of [true, false]) {
    const b = assembly(low);
    const f = facade(b, p.x, p.z - p.depth / 2, Math.PI);
    const labels: string[] = [];
    const inHall = installTablets(f, p, low, (t, tier) => {
      expect(tier).toBe(low);
      labels.push(t.name);
      return "plain";
    });
    expect(labels).toEqual(["校训", "题跋", "四箴"]);
    expect(tablets[2].lines).toHaveLength(4);
    for (const part of b.items.values()) {
      for (const m of part.matrices) {
        const z = m.elements[14],
          thickness = Math.abs(m.elements[10]);
        expect(z - thickness / 2).toBeGreaterThanOrEqual(back - 1.02);
        expect(z + thickness / 2).toBeLessThan(back);
        expect(m.elements[13] + m.elements[5] / 2).toBeLessThan(3.46);
      }
    }
    porchCore(b, w, p.top, 0xb16646, 0.52);
    plazaRoom(f, p, low);
    const check = body(b);
    for (const x of [106.8, 108, 110, 112, 113.2]) {
      for (const z of [10.2, 14.16, 15.58, 17.6]) {
        expect(inHall(x, z)).toBeTrue();
        check([x, z]);
      }
    }
    expect(inHall(110, 0)).toBeFalse();
    expect(inHall(110, 20)).toBeFalse();
    expect(inHall(sideDoors.sizhen.x, sideDoors.sizhen.z)).toBeFalse();
  }
});

test("residential path nodes meet first-floor galleries and internal passages", () => {
  for (const [i, w] of wings.entries()) {
    const h = facadePlan(w).home;
    if (!h) continue;
    const p = hallEntrances.find((p) => p.name === w[0])!;
    const turn: Point = h.west ? [h.left + 3.43, p.z] : [p.x, h.axis];
    const middle: Point = [turn[0], h.axis];
    const end: Point = [h.right - 1.32, h.axis];
    expect(clear(middle, end), w[0]).toBeTrue();
    roundTrip([[p.x, p.z], turn, middle, end, [h.left + 1.42, h.axis]]);
    expect(landOrFly({ ...initial(), x: middle[0], z: middle[1] })).toBeFalse();
    for (const low of [true, false]) {
      const b = assembly(low);
      classroom(b, w, i);
      dormInterior(b, h);
      const check = body(b);
      for (const q of [turn, middle, end]) check(q);
      if (h.west) check([h.left + 0.56, h.door]);
      else for (const v of [-1.02, 0.02, 0.7]) check([h.door, h.court + v]);
      for (let j = 0; j < h.bays; j++) {
        const x = h.left + (j + 0.5) * h.pitch;
        check([x, h.axis]);
        if (j === h.returnBay) {
          expect(h.name).toBe("学生宿舍中楼");
          expect(h.through).toBeCloseTo(x);
          for (const z of [h.axis + h.half, h.rear - 1.2, h.rear, h.rear + 1.1]) check([x, z]);
          roundTrip([
            [x, h.axis],
            [x, h.rear + 1.1],
          ]);
        } else if (!h.west || j > 1) expect(allowed(x, h.axis + h.half)).toBeFalse();
      }
    }
  }
});

test("six concentric risers and the left ramp both reach the glazed doors, then both exhibitions", () => {
  const q = (u: number, v: number) => offset(artsEntry, u, v);
  const p = at("arts");
  roundTrip([[p.x, p.z], q(0, -4.9), [32.25, 49.3], [3.51, 49.3], [32.25, 49.3], [32.25, 72.35]]);
  roundTrip([
    q(ramp.start - 0.52, ramp.mid),
    q(-7.31, ramp.mid),
    q(-7.31, -0.14),
    ...Array.from({ length: 13 }, (_, i) => q((i - 12) * 0.5, curvature((i - 12) * 0.5) + 0.94)),
    q(0, -3.74),
  ]);
  for (const low of [false, true]) {
    const b = assembly(low);
    for (const side of [false, true]) {
      artRoom(b, side);
      exhibit(b, side);
    }
    artFoyer(b, () => "plain");
    const check = body(b);
    for (const u of [-3.12, 0, 3.12])
      for (const step of artSteps) {
        const point = q(u, curvature(u) + step.edge - 0.14);
        expect(surface(...point)).toBeCloseTo(step.y);
        check(point);
      }
    for (const u of [-16, -12, -9, -7.31]) check(q(u, ramp.mid));
    for (const point of [
      q(0, 0),
      q(0, -1.92),
      q(0, -3.3),
      [29.75, 49.3],
      [32.25, 53.25],
      [32.25, 68],
      [5, 49.3],
    ] as Point[]) {
      expect(surface(...point)).toBeCloseTo(artFloor);
      check(point);
    }
    expect(allowed(...q(2.84, curvature(2.84)))).toBeFalse();
  }
});

test("the central gym staircase continues into the playing hall without crossing a mezzanine", () => {
  const p = at("gym");
  roundTrip([
    [p.x, p.z],
    [p.x, 16.2],
    [p.x, 36],
    [-60.72, 36],
  ]);
  for (const low of [false, true]) {
    const b = assembly(low);
    gymEntry(b, () => "plain");
    gymRoom(b);
    const check = body(b);
    for (const z of [
      gym.door - 0.08,
      gym.door + 0.1,
      15.51,
      18.79,
      20.21,
      20.28,
      30.48,
      36.1,
      48.1,
    ]) {
      expect(surface(gym.x, z)).toBeCloseTo(threshold);
      check([gym.x, z]);
    }
    for (const side of [-1, 1]) check([gym.x + side * 8.1, gym.door + 0.27]);
  }
});

test("paired stand stairs rise from the recessed track onto a shared protected deck", () => {
  const mid = (rostrum.inner + rostrum.front) / 2;
  const q = (u: number, v: number) => offset(track, u, v);
  roundTrip([
    q(-45.1, 0),
    q(mid, 0),
    q(mid, 12),
    q(-53.71, 12),
    q(-53.71, -12),
    q(mid, -12),
    q(mid, 0),
  ]);
  if (revisedGround)
    roundTrip([
      q(-45.1, 0),
      q(mid, 0),
      q(mid, 12),
      q(-57.8, 12),
      q(-57.8, -12),
      q(mid, -12),
      q(mid, 0),
    ]);
  expect(surface(...q(-53.71, 0))).toBeCloseTo(deck - drop);
  expect(allowed(...q(rostrum.inner, 0))).toBeFalse();
  expect(allowed(...q(rostrum.front, 5.1))).toBeFalse();
  for (const low of [false, true]) {
    const b = assembly(low);
    b.atLevel(-drop, (b) => {
      standDeck(b, "plain");
      if (revisedGround) standRoofTrusses(b);
    });
    const check = body(b);
    for (const side of [-1, 1]) {
      for (const step of standSteps) {
        const point = q(mid, side * step.v);
        expect(surface(...point)).toBeCloseTo(step.y - drop);
        check(point);
      }
      check(q(mid, side * 12));
      check(q(-53.71, side * 4.42));
      if (revisedGround) check(q(-57.8, side * 7.6));
    }
  }
});
