import { expect, test } from "bun:test";
import { Box3, Matrix4, Ray, Vector3 } from "three";
import { assembly } from "../../sculta/assemblies";
import { solidParts } from "../../sculta/parts";
import { arbor } from "../src/fixtures";
import { feet } from "../src/footing";
import { guided } from "../src/guided";
import { Builder, type Library } from "../src/kit";
import {
  allowed,
  canStand,
  footstep,
  initial,
  readSave,
  surface,
  type State,
} from "../src/navigation";
import { clear } from "../src/path";
import { chengdeFacade } from "../src/school-chengde";
import {
  chengSouth,
  chengdeEntry as a,
  eastLanding,
  eastLink,
  levelY,
  schools,
  storey,
} from "../src/school-plan";
import { chengdeBridge, teachingWing } from "../src/school-shell";
import { interior } from "../src/school-walk";
import { places, wings, type Point } from "../src/site";

const lane = chengSouth.face + 1.25;
const stairs = (a.west + a.divider) / 2,
  ramp = (a.divider + a.east) / 2;
const crossing = (eastLink.left + eastLink.right) / 2,
  mid = (eastLink.north + eastLink.south) / 2;
const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
function scene(low: boolean) {
  const materials = Object.fromEntries(
    ["plain", "stone", "brick", "gallery", "floor", "clear", "glass", "lantern"].map((name, id) => [
      name,
      { name, id },
    ]),
  );
  return new Builder({ materials } as unknown as Library, low);
}
function parts(low: boolean) {
  const b = scene(low);
  for (const wing of wings) if (wing[0].startsWith("成德楼")) teachingWing(b, wing);
  chengdeBridge(b);
  return solidParts(b, new Matrix4()).map((p) => {
    const matrix = new Matrix4().fromArray(p.matrix);
    return { ...p, matrix, bounds: unit.clone().applyMatrix4(matrix) };
  });
}
// A tilted block's bounding box would report the top of the entire ramp.
// Cast a vertical ray through each tread and the actual inclined planes.
function footing(model: ReturnType<typeof parts>, x: number, z: number, y: number) {
  const ray = new Ray(new Vector3(x, y + 1.79, z), new Vector3(0, -1, 0));
  let top = -Infinity;
  for (const { shape, matrix, bounds } of model) {
    if (shape !== "block" || !ray.intersectsBox(bounds)) continue;
    const p = ray.clone().applyMatrix4(matrix.clone().invert()).intersectBox(unit, new Vector3());
    if (p) top = Math.max(top, p.applyMatrix4(matrix).y);
  }
  expect(top, [x, z, y].join(",")).toBeCloseTo(y, 2);
}

test("both Sculta profiles retain the windowless lake wall, three raised signs and the two entry levels", () => {
  expect(schools.flatMap((p) => p.rooms)).toHaveLength(137);
  for (const low of [true, false]) {
    const model = parts(low);
    const plaques = model.filter((p) => p.color === "804732");
    expect(plaques).toHaveLength(3);
    for (const plate of plaques) {
      const { min, max } = plate.bounds;
      expect(min.x).toBeGreaterThan(chengSouth.right);
      const letters = model.filter(
        (p) =>
          p.color === "066745" &&
          p.bounds.min.y > min.y &&
          p.bounds.max.y < max.y &&
          p.bounds.min.z > min.z &&
          p.bounds.max.z < max.z,
      );
      expect(letters.length).toBeGreaterThan(8);
      expect(letters.every((p) => p.bounds.min.x > max.x)).toBeTrue();
    }
    expect(
      model.some(
        (p) =>
          ["glass", "clear"].includes(p.finish) &&
          p.bounds.min.x > chengSouth.right &&
          p.bounds.min.z > chengSouth.front &&
          p.bounds.max.z < chengSouth.back,
      ),
    ).toBeFalse();
    for (let i = 0; i < 9; i++) {
      const z = (i < 6 ? a.foot : a.upperFoot) - ((i < 6 ? i : i - 6) + 0.5) * a.tread;
      const y = a.grade + (i + 1) * a.rise;
      expect(surface(stairs, z)).toBeCloseTo(y, 6);
      footing(model, stairs, z, y);
    }
    for (let i = 0; i < 47; i++) {
      const z = a.foot - ((a.foot - eastLanding.north) * (i + 0.5)) / 47;
      footing(model, ramp, z, surface(ramp, z));
    }
    footing(model, stairs, a.foot + 0.6, a.grade);
    footing(model, crossing, mid, a.grade);
    expect(
      model.some(
        ({ bounds }) =>
          bounds.min.y > levelY(4) &&
          bounds.min.x < crossing &&
          bounds.max.x > crossing &&
          bounds.min.z < mid &&
          bounds.max.z > mid,
      ),
    ).toBeFalse();
    for (let k = 1; k < eastLink.n; k++) {
      for (const z of [
        eastLink.north - 0.8,
        eastLink.north + 0.012,
        mid,
        eastLink.south - 0.012,
        lane,
      ])
        footing(model, crossing, z, levelY(k));
      footing(model, stairs, lane, levelY(k));
    }
  }
});

test("the south wall separates the classroom sashes and the narrow stair window row in both profiles", () => {
  for (const low of [true, false]) {
    const southFace = parts(low)
      .filter(
        ({ shape, bounds }) => shape === "block" && Math.abs(bounds.max.z - chengSouth.rear) < 0.24,
      )
      .sort((a, b) => b.bounds.max.z - a.bounds.max.z);
    const finishAt = (x: number, y: number) =>
      southFace.find(({ bounds: { min, max } }) => x > min.x && x < max.x && y > min.y && y < max.y)
        ?.finish;

    for (const room of chengSouth.rooms) {
      const center = (room.left + room.right) / 2;
      for (const side of [-1, 1]) {
        const x = center + (side * chengSouth.pitch) / 2;
        for (const offset of [-0.48, 0.48])
          expect(finishAt(x + offset, room.y + 1.79)).toBe("clear");
        for (const offset of [-1.6, 1.6]) expect(finishAt(x + offset, room.y + 1.79)).toBe("brick");
      }
    }

    const { x } = chengSouth.stair;
    for (let floor = 0; floor < chengSouth.n - 1; floor++) {
      const y = levelY(floor) + storey / 2 + 1.55;
      expect(finishAt(x + 0.32, y)).toBe("clear");
      expect(finishAt(x - 0.95, y)).toBe("stone");
      expect(finishAt(x + 0.95, y)).toBe("stone");
    }
  }
});

function walk(st: State, destination: Point) {
  const { x, z, rise } = st;
  const dx = destination[0] - x,
    dz = destination[1] - z;
  const n = Math.ceil(Math.hypot(dx, dz) / 0.103);
  for (let i = 1; i <= n; i++) {
    if (!footstep(st, x + (dx * i) / n, z + (dz * i) / n))
      throw Error("obstructed near " + [st.x, st.z, st.rise]);
    expect(st.rise).toBeCloseTo(rise, 6);
    if (rise) expect(feet(st)).toBeCloseTo(levelY(0) + rise, 6);
  }
  expect(readSave(JSON.stringify({ ...st, v: 1, layout: 6 }))).toEqual(st);
}
test("the two galleries and lake overlook connect in both directions on floors 2 through 5", () => {
  for (let k = 1; k < eastLink.n; k++) {
    const rise = k * storey;
    const st = { ...initial(), x: crossing, z: eastLink.north - 1, rise };
    expect(canStand(st.x, st.z, rise)).toBeTrue();
    for (const z of [mid, eastLink.south - 0.73]) {
      walk(st, [crossing, z]);
      expect(interior(st)?.name).toBe("成德楼连廊");
    }
    walk(st, [crossing, lane]);
    walk(st, [stairs, lane]);
    expect(interior(st)?.level).toBe(k + 1);
    walk(st, [crossing, lane]);
    walk(st, [crossing, eastLink.north - 1]);
    for (const x of [eastLink.left, eastLink.right]) expect(canStand(x, mid, rise)).toBeFalse();
    expect(canStand(eastLanding.right, lane, rise)).toBeFalse();
    expect(canStand(stairs, eastLanding.south, rise)).toBeFalse();
  }
  expect(clear([eastLink.left - 1, mid], [eastLink.right + 1, mid])).toBeTrue();
  expect(allowed(crossing, mid, 8)).toBeFalse();
  expect(allowed(crossing, mid, 22)).toBeTrue();
});

test("both approaches open to the pavilion without cutting the lakeside path or passing through a rail", () => {
  // The two legs of OSM way 470178225 nearest the south wing.
  expect(clear([111.06, -127.96], [109.67, -117.63])).toBeTrue();
  expect(clear([109.67, -117.63], [114.93, -109.42])).toBeTrue();
  for (const x of [stairs, ramp]) {
    const st = { ...initial(), x: arbor[0], z: arbor[1] };
    const route: Point[] = [
      [111.632, -113.302],
      [110.2, -115.1],
      [x, -115.1],
      [x, a.landing],
      [x, lane],
      [crossing, lane],
    ];
    for (const pt of route) walk(st, pt);
    for (const pt of route.reverse()) walk(st, pt);
    walk(st, [arbor[0], arbor[1]]);
  }
  expect(clear([stairs, -119], [ramp, -119])).toBeFalse();
  expect(clear([ramp, -119], [a.east + 0.5, -119])).toBeFalse();
  expect(clear([stairs, a.landing], [ramp, a.landing])).toBeTrue();
});

test("the guide can leave the narrow ramp, its top turn, and both arms of the upper link", () => {
  const garden = places.find((p) => p.id === "garden")!;
  for (const [x, z, rise] of [
    [ramp, -119, 0],
    [a.divider + 0.38, a.summit - 0.06, 0],
    [stairs, -119, 0],
    [crossing, mid, storey * 4],
    [stairs, lane, storey * 2],
  ] as const) {
    const st = { ...initial(), x, z, rise },
      log: string[] = [];
    const route = guided(st, garden, (t) => log.push(t));
    expect(route, [x, z, rise].join(",")).toBeDefined();
    for (let i = 0; i < 1800 && route!.frame(0.08); i++)
      if (!canStand(st.x, st.z, st.rise)) throw Error("guide left the path");
    expect(log.at(-1)).toBe("已到达 · 教学内院");
    expect([st.x, st.z, st.rise]).toEqual([garden.x, garden.z, 0]);
  }
}, 10000);

test("only former legal saves move aside at the new railings and bridge", () => {
  const restore = (x: number, z: number, altitude: number, layout: number) =>
    readSave(
      JSON.stringify({
        ...initial(),
        x,
        z,
        altitude,
        flying: altitude > 0,
        v: 1,
        layout,
        dusk: true,
        visited: ["gate"],
      }),
    );
  for (const [x, z, h] of [
    [a.divider, -119, 0],
    [a.east, -121, 1],
    [crossing, mid, 8],
    [stairs, lane, 4],
  ] as const) {
    const st = restore(x, z, h, 5)!;
    expect(st).toBeDefined();
    expect([st.z, st.altitude, st.dusk, st.visited]).toEqual([z, h, true, ["gate"]]);
    expect(Math.abs(st.x - x)).toBeLessThan(2.1);
    expect(restore(st.x, z, h, 6)).toEqual(st);
    expect(restore(x, z, h, 6)).toBeUndefined();
  }
  expect(restore(crossing, eastLink.south - 1.3, 17, 5)).toBeUndefined();
  expect(restore(chengSouth.right, lane, 4, 5)).toBeUndefined();
});

test("strict Sculta reconstructs all lettering, ramp and bridge transforms", async () => {
  const b = scene(false);
  chengdeFacade(b);
  chengdeBridge(b);
  const { maxError } = await assembly("chengde", solidParts(b, new Matrix4()));
  expect(maxError).toBeLessThan(0.00001);
}, 20000);
