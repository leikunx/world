import { expect, test } from "bun:test";
import { BufferGeometry, Mesh, MeshBasicMaterial, Raycaster, Vector3, type Group } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { bank } from "../src/bank";
import { pavingLevel, sections as bankSections } from "../src/chengde-bank-plan";
import { distantLake } from "../src/distant";
import { revisedGround } from "../src/edition";
import { guided } from "../src/guided";
import { departure, lakesideWalk } from "../src/lake-tour";
import { arbor, bridge, offset } from "../src/fixtures";
import { Builder, type Library } from "../src/kit";
import { crossing } from "../src/lake-bridge";
import { lakeLocation, lakeStation } from "../src/lake-location";
import { pavilion } from "../src/lake-pavilion";
import { waterLevel } from "../src/lake";
import {
  deck,
  pavilionBays,
  railOffset,
  seatDepth,
  vaultLimits,
  vaults,
  waterfront,
} from "../src/lake-plan";
import {
  allowed,
  cameraBlocked,
  initial,
  landOrFly,
  move,
  nearest,
  readSave,
  surface,
} from "../src/navigation";
import { findPlace, inside, line, pond, type Point } from "../src/site";
import { chengdeEntry, chengdeTerrace } from "../src/school-plan";
import { clear } from "../src/path";

// Keep the real Boolean cuts, tapers and finials. A bounding-box probe
// cannot distinguish a through vault from a solid wall.
async function kit(pack: string) {
  const data = await Bun.file(
    new URL("../src/assets/" + pack + ".glb", import.meta.url),
  ).arrayBuffer();
  const { scene } = await new GLTFLoader().parseAsync(data, "");
  const geometry = new Map<string, BufferGeometry>();
  scene.traverse((m) => {
    if (!(m instanceof Mesh)) return;
    const g = (m.geometry as BufferGeometry).clone().center();
    g.computeBoundingBox();
    const d = g.boundingBox!.getSize(new Vector3());
    geometry.set(m.name, g.scale(1 / d.x, 1 / d.y, 1 / d.z));
  });
  return geometry;
}
const base = await kit("architecture");
const all = new Map([...base, ...(await kit("lakeside"))]);
function model(low: boolean, preview = false) {
  const materials = Object.fromEntries(
    ["plain", "paving", "asphalt", "stone", "flagstone", "roof"].map((name) => [
      name,
      new MeshBasicMaterial({ name }),
    ]),
  );
  const b = new Builder({ geometry: preview ? base : all, materials } as unknown as Library, low);
  if (preview) return distantLake(b);
  bank(b);
  crossing(b);
  pavilion(b);
  return b.build("lake");
}
function probe(
  root: Group,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  far = 8,
) {
  const ray = new Raycaster(new Vector3(x, y, z), new Vector3(dx, dy, dz), 0, far);
  return ray.intersectObject(root, true)[0]?.point;
}

test.skipIf(!revisedGround)(
  "the bank slab meets the side slope without covering its paving",
  () => {
    const section = bankSections.at(-1)!;
    const { sideEast } = chengdeTerrace;
    for (const root of [model(true, true), model(true), model(false)]) {
      function top([x, z]: Point) {
        return probe(root, x, pavingLevel + 0.14, z, 0, -1, 0)?.y;
      }
      for (const u of [-section.length / 3, 0, section.length / 3]) {
        const [, z] = offset(section.frame, u, 0);
        const slope: Point = [sideEast - 0.02, z];
        const bank: Point = [sideEast + 0.02, z];
        expect(top(slope) ?? -Infinity).toBeLessThanOrEqual(surface(...slope));
        expect(top(bank)).toBeCloseTo(surface(...bank), 5);

        const tread = offset(section.frame, u, -0.08);
        expect(top(tread)).toBeCloseTo(pavingLevel, 5);
        expect(top(offset(section.frame, u, 0.08))).toBeGreaterThan(pavingLevel);
      }
    }
  },
);

test("the library wall foot meets the water in the preview and detailed lake", () => {
  const preview = model(true, true);
  const south = pond[17]!;
  const bend = pond[18]!;
  for (const root of [preview, model(true), model(false)]) {
    for (const z of [-74, -77, -82, -87, -91, -94.5]) {
      const edge = south[0] + ((bend[0] - south[0]) * (z - south[1])) / (bend[1] - south[1]);
      const face = (y: number) => probe(root, edge + 0.85, y, z, -1, 0, 0, 1.2)?.x;
      if (!revisedGround) {
        expect(face(1.2)).toBeUndefined();
        continue;
      }
      for (const y of [waterLevel, 0.5, 0.9, 1.4]) {
        const x = face(y)!;
        expect(x).toBeGreaterThanOrEqual(edge);
        expect(x).toBeLessThan(edge + 0.06);
        expect(cameraBlocked(x, Math.max(y, 0.42), z)).toBeTrue();
        expect(allowed(x, z, 1.05)).toBeFalse();
      }
      if (root === preview)
        expect(probe(root, edge + 0.06, 1.7, z, 0, -1, 0)?.y).toBeCloseTo(waterLevel, 4);
      expect(inside(edge + 0.65, z, pond)).toBeTrue();
      expect(allowed(edge + 0.65, z)).toBeFalse();
      expect(allowed(edge + 0.65, z, 1.25)).toBeTrue();
    }
  }
});

test("the walking surface follows the pitched paving over three clear vaults", () => {
  for (const root of [model(true, true), model(true), model(false)]) {
    for (const { x } of deck) {
      for (const dx of [-0.94, 0, 0.94]) {
        const hit = probe(root, x + dx, 2, bridge.z, 0, -1, 0)!;
        expect(hit.y).toBeCloseTo(surface(x + dx, bridge.z), 2);
      }
    }
    const rises = vaults.map(({ x }) => {
      expect(probe(root, x, 0.21, bridge.z - 2.3, 0, 0, 1, 4.6)).toBeUndefined();
      return probe(root, x, 0.08, bridge.z, 0, 1, 0)!.y;
    });
    expect(rises[1]!).toBeGreaterThan(Math.max(rises[0]!, rises[2]!));
    for (const x of vaultLimits.slice(1, -1))
      expect(probe(root, x, 0.21, bridge.z - 2.3, 0, 0, 1, 4.6)).toBeDefined();
  }
});

test("the two railing slots stay open either side of each turned mullion", () => {
  const root = model(false);
  for (const { x } of deck) {
    for (const side of [-1, 1]) {
      const hit = (dx: number, h: number) =>
        probe(root, x + dx, bridge.top(x + dx) + h, bridge.z, 0, 0, side, 2.4);
      expect(hit(0, 0.85)).toBeDefined();
      expect(hit(side * 0.38, 0.85)).toBeUndefined();
      expect(hit(side * 0.38, 0.41)).toBeDefined();
      expect(allowed(x, bridge.z + side * railOffset)).toBeFalse();
    }
  }
});

test("two separate upturned eaves cover the eight posts and the slab-backed seats", () => {
  expect(pavilionBays).toHaveLength(8);
  expect(pavilionBays.filter((p) => p.seat)).toHaveLength(revisedGround ? 5 : 6);
  for (const root of [model(true), model(false)]) {
    for (const { frame, x, z, seat } of pavilionBays) {
      expect(allowed(x, z)).toBeFalse();
      expect(probe(root, x, 1.8, z - 0.4, 0, 0, 1, 0.8)).toBeDefined();
      const height = (u: number, v: number) => {
        const [a, c] = offset(frame, u, v);
        return probe(root, a, 8, c, 0, -1, 0)!.y;
      };
      expect(height(0, 3.35)).toBeLessThan(4.1);
      expect(height(0, 2.7)).toBeGreaterThan(5.2);
      for (const sign of [-1, 1]) {
        expect(height(sign * 1.2, 3.35)).toBeGreaterThan(height(0, 3.35) + 0.18);
        expect(height(sign, 2.7)).toBeGreaterThan(height(0, 2.7) + 0.18);
      }
      if (!seat) continue;
      const [sx, sz] = seat.center;
      expect(allowed(sx, sz)).toBeFalse();
      expect(cameraBlocked(sx, 1.02, sz)).toBeTrue();
      expect(probe(root, sx, 1.1, sz, 0, -1, 0)!.y).toBeCloseTo(0.743);
      const [bx, bz] = offset([sx, sz, frame[2]], 0, seatDepth / 2 - 0.06);
      expect(probe(root, bx, 1.4, bz, 0, -1, 0)!.y).toBeCloseTo(seat.top);
    }
  }
});

test("two south-facing treads rise separately from the bridge path to the pavilion", () => {
  const [x, z] = arbor;
  const levels = [4.05, 3.73, 3.43].map((v) => surface(x, z + v));
  expect(levels[0]).toBeGreaterThan(surface(x, z + 4.29) + 0.05);
  expect(levels[1]).toBeGreaterThan(levels[0]! + 0.05);
  expect(levels[2]).toBeGreaterThan(levels[1]! + 0.05);
  for (const root of [model(true, true), model(true), model(false)]) {
    for (const u of [-0.68, 0, 0.68]) {
      for (const v of [4.05, 3.73, 3.43]) {
        const top = probe(root, x + u, 0.52, z + v, 0, -1, 0)?.y;
        expect(top).toBeCloseTo(surface(x + u, z + v), 5);
      }
    }
    expect(probe(root, x, 0.18, z + 4.05, 0, 0, -1, 0.4)?.z).toBeCloseTo(z + 3.885, 2);
    expect(surface(x, z - 4.05)).toBeLessThan(levels[0]!);
  }
});

test("walk across Taibai Bridge, through both pavilion openings and back", () => {
  const st = initial(findPlace("lake")!);
  const route: Point[] = [
    [st.x, st.z],
    [arbor[0], bridge.z],
    arbor,
    offset([...arbor, (3 * Math.PI) / 4], 0, 4.5),
  ];
  for (const [x, z] of [...route.slice(1), ...route.slice(0, -1).reverse()]) {
    const d = Math.hypot(x - st.x, z - st.z),
      steps = Math.ceil(d / 0.09);
    st.yaw = Math.atan2(x - st.x, st.z - z);
    for (let i = 0; i < steps; i++) {
      const y = surface(st.x, st.z);
      move(st, d / (5.2 * steps), 1, 0, 0);
      expect(Math.abs(surface(st.x, st.z) - y)).toBeLessThan(0.16);
    }
    expect(st.x).toBeCloseTo(x, 5);
    expect(st.z).toBeCloseTo(z, 5);
    expect(readSave(JSON.stringify({ ...st, v: 1, layout: 6 }))).toEqual(st);
    if (x === arbor[0] && z === arbor[1]) expect(landOrFly(st)).toBeFalse();
  }
});

test("only old saves displaced by the changed pavilion move to the nearest gap", () => {
  const { x, z } = pavilionBays[7]!;
  const pose = { ...initial(), x, z, dusk: true, visited: ["lake"] };
  for (const altitude of [0, 1.12]) {
    const st = { ...pose, altitude, flying: altitude > 0 };
    for (const layout of [undefined, 2, 3, 4, 5]) {
      const restored = readSave(JSON.stringify({ v: 1, layout, ...st }))!;
      expect(allowed(restored.x, restored.z, restored.altitude)).toBeTrue();
      expect(Math.hypot(restored.x - x, restored.z - z)).toBeLessThan(1);
      expect({ ...restored, x, z }).toEqual(st);
    }
    expect(readSave(JSON.stringify({ v: 1, layout: 6, ...st }))).toBeUndefined();
  }
  const save = { ...pose, v: 1, layout: 5 };
  expect(readSave(JSON.stringify({ ...save, rise: 0.1 }))).toBeUndefined();
  expect(readSave(JSON.stringify({ ...save, x: arbor[0] + 2.89, z: arbor[1] }))).toBeUndefined();
  expect(readSave(JSON.stringify({ ...save, flying: true, altitude: 2 }))).toBeUndefined();
});

test("the school shore keeps a clear approach and recovers only dry-land saves", () => {
  const root = model(false);
  for (const { frame, length, panels, index } of waterfront) {
    const localX = length * (0.5 - 0.5 / panels);
    const [x, z] = offset(frame, localX, -0.145);
    const [u, v] = offset(frame, localX, 0.145);
    expect(inside(x, z, pond)).toBeFalse();
    expect(inside(u, v, pond)).toBeTrue();
    expect(allowed(x, z)).toBeFalse();
    expect(allowed(x, z, 1)).toBeTrue();
    expect(allowed(...offset(frame, localX, -0.81))).toBeTrue();
    const top = probe(root, x, 0.65, z, Math.sin(frame[2]), 0, Math.cos(frame[2]), 0.4);
    expect(top).toBeDefined();
    const save = { ...initial(), v: 1, layout: 5, x, z };
    const restored = readSave(JSON.stringify(save))!;
    expect(allowed(restored.x, restored.z)).toBeTrue();
    expect(Math.hypot(restored.x - x, restored.z - z)).toBeLessThan(0.6);
    expect(readSave(JSON.stringify({ ...save, x: u, z: v }))).toBeUndefined();
    // Layout 6 already had the six sections on the original shore.
    // Segments 3–6 were added later, with landscape revision 8.
    const older = readSave(JSON.stringify({ ...save, layout: 6 }));
    if ([20, 21, 22, 23, 1, 2].includes(index)) {
      expect(older).toBeUndefined();
    } else {
      expect(older).toEqual(restored);
      expect(readSave(JSON.stringify({ ...save, layout: 6, landscape: 8 }))).toBeUndefined();
    }
  }
  // The final survey segment ends on the deck. Follow the rail to its
  // west end instead of crossing the parapet to reach that centreline.
  const path = line(470178225);
  const via: Point[] = [
    path.at(-2)!,
    [115, -104.35],
    [110.35, -104.35],
    [110.35, bridge.z],
    path.at(-1)!,
  ];
  for (let i = 1; i < via.length; i++) expect(clear(via[i - 1]!, via[i]!)).toBeTrue();
});

test("the pavilion and west approach stay with the lake stamp across the bend", () => {
  for (const [x, z, id, heading] of [
    [130, bridge.z, "lake-bridge", -90],
    [arbor[0], bridge.z, "lake-door", 0],
    [arbor[0], arbor[1], "lake-pavilion", 45],
    [107.14, revisedGround ? -117 : -119, "chengde-steps", 0],
    [revisedGround ? 108.85 : 108.58, revisedGround ? -122.8 : -119, "chengde-ramp", 0],
    [108.58, revisedGround ? -123.6 : -123.2, "chengde-apron", 0],
  ] as const) {
    const st = { ...initial(), x, z };
    expect(nearest(st)).toBe(lakeStation);
    expect(lakeLocation(x, z)).toMatchObject({ id, heading });
  }
  expect(lakeLocation(lakeStation.x, lakeStation.z)).toBeUndefined();
  const library = findPlace("library")!;
  expect(nearest(initial(library))).toBe(library);
  expect(lakeLocation(107, -96)).toBeUndefined();
});

test("the two guided walks follow the bridge, enter the pavilion and reach the south wing via the chosen approach", () => {
  for (const ramp of [true, false])
    for (const rate of [10, 30, 60, 120]) {
      const st = initial(departure),
        target = lakesideWalk(ramp);
      const messages: string[] = [];
      const trip = guided(st, target, (m) => messages.push(m))!;
      let visited = false,
        crossed = false,
        approached = false;
      const lower = revisedGround ? chengdeTerrace.stairsNorth - 0.5 : -119;
      const upper = (chengdeEntry.upperFoot + chengdeEntry.summit) / 2;
      const side = chengdeTerrace.sideEast - 0.45;
      for (let i = 0; i < 35 * rate && trip.frame(1 / rate); i++) {
        if (Math.hypot(st.x - arbor[0], st.z - arbor[1]) < 0.16) visited = true;
        if (Math.abs(st.x - 130) < 0.4 && st.z === bridge.z) crossed = true;
        if (Math.abs(st.z - lower) < 0.35) {
          expect(st.x).toBeCloseTo(
            revisedGround ? (ramp ? side : arbor[0]) : ramp ? 108.58 : 107.14,
          );
          approached = true;
        }
        if (revisedGround && Math.abs(st.z - upper) < 0.26) {
          const { west, divider, east } = chengdeEntry;
          expect(st.x).toBeCloseTo((divider + (ramp ? east : west)) / 2);
        }
      }
      expect([visited, crossed, approached]).toEqual([true, true, true]);
      expect(messages.at(-1)).toBe("已到达 · 成德楼南翼");
      expect([st.x, st.z]).toEqual([target.x, target.z]);
      expect(readSave(JSON.stringify({ ...st, layout: 6, v: 1 }))).toEqual(st);
    }
});

test("the upper walk has round stone heads separate from the rectangular lower shore", () => {
  if (!revisedGround) return;
  const [x, z] = [113.95, -113.7] as const;
  const [walkX, walkZ] = [113.15, -113.7] as const;
  const [nearX, nearZ] = [114.64, -113.7] as const;
  expect(surface(walkX, walkZ)).toBeCloseTo(0.267);
  expect(surface(nearX, nearZ)).toBeCloseTo(0.095);
  expect(clear([walkX, walkZ], [nearX, nearZ])).toBeFalse();
  expect(allowed(x, z, 1.13)).toBeFalse();
  expect(allowed(x, z, 1.23)).toBeTrue();
  for (const root of [model(true, true), model(true), model(false)]) {
    expect(probe(root, x, 2, z, 0, -1, 0)?.y).toBeCloseTo(1.322, 3);
    expect(probe(root, walkX, 2, walkZ, 0, -1, 0)?.y).toBeCloseTo(0.267, 3);
    // At the pole's upper edge the sphere narrows, leaving daylight.
    expect(probe(root, x - 0.067, 2, z, 0, -1, 0)?.y).toBeLessThan(1.3);
  }
  for (const altitude of [0, 0.12, 1]) {
    const prior = {
      ...initial(),
      x,
      z,
      altitude,
      flying: altitude > 0,
      dusk: true,
      visited: ["lake"],
    };
    const restored = readSave(JSON.stringify({ ...prior, v: 1, layout: 6, landscape: 10 }))!;
    expect(allowed(restored.x, restored.z, altitude)).toBeTrue();
    expect(Math.hypot(restored.x - x, restored.z - z)).toBeLessThan(0.65);
    expect({ ...restored, x, z }).toEqual(prior);
  }
});
