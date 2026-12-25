import { expect, test } from "bun:test";
import { interiors } from "../../src/indoor/catalogue";
import { Layout, rad, type Obstacle } from "../../src/indoor/layout";
import { advance, accessible, entryPose, restorePose, spawn, turn } from "../../src/indoor/motion";
import { finishes } from "../../src/indoor/finishes";
import { trips } from "./room-plans";
import { join } from "node:path";
const dataset = join(import.meta.dir, "../../../../test/dataset");

test("portrait arrival frames the desk without moving the VT024 camera or a saved visitor", async () => {
  const room = await interiors.find((place) => place.id === "072")!.load("072");
  const v = spawn(room);
  const h = entryPose(room, 0, 960, 540);
  expect(h).toEqual(v);
  const p = entryPose(room, 0, 390, 844);
  expect(p.yaw).toBeLessThan(-0.55);
  expect(p.pitch).toBeLessThan(-0.24);
  expect({ ...p, yaw: v.yaw, pitch: v.pitch }).toEqual(v);
  expect(spawn(room)).toEqual(v);
  const saved = { ...p, id: "072", yaw: 2.27, pitch: 0.176 };
  expect(restorePose(room, JSON.stringify(saved))).toEqual({
    ...p,
    yaw: saved.yaw,
    pitch: saved.pitch,
  });
  const other = await interiors.find((place) => place.id === "073")!.load("073");
  expect(entryPose(other, 0, 390, 844)).toEqual(spawn(other));
});

function clearance(o: Obstacle, x: number, z: number) {
  const a = x - o.x,
    b = z - o.z,
    c = Math.cos(o.yaw),
    s = Math.sin(o.yaw);
  if (o.round) return Math.hypot(a, b) - o.w / 2;
  return Math.hypot(
    Math.max(0, Math.abs(a * c - b * s) - o.w / 2),
    Math.max(0, Math.abs(a * s + b * c) - o.d / 2),
  );
}

// Verify route controls against the solid actually encountered. A wall
// hidden behind a chair or glazed panel must not pass as that panel.
test("each interior walk approaches the designated solid and has room to turn back", async () => {
  for (const item of interiors) {
    const r = await item.load(item.id);
    for (const [name, ...route] of trips[item.id]!) {
      const p = spawn(r);
      const label = item.id + " " + name;
      for (const [i, [x, z]] of route.entries()) {
        const end = i === route.length - 1;
        const start = { ...p };
        const distance = Math.hypot(x - p.x, z - p.z);
        p.yaw = Math.atan2(p.x - x, p.z - z);
        let remaining = distance;
        for (let j = 0; j < Math.ceil(distance / 0.17) + 12; j++) {
          if (!end && remaining < 0.025) break;
          const ms = end ? 96 : Math.max(16, Math.min(96, Math.round((1000 * remaining) / 1.85)));
          if (!advance(r, p, 1, 0, ms / 1000)) break;
          remaining = Math.hypot(x - p.x, z - p.z);
        }
        expect(Math.hypot(p.x - start.x, p.z - start.z), label).toBeGreaterThan(0.025);
        if (!end) {
          expect(remaining, label).toBeLessThan(0.075);
          continue;
        }
        expect(remaining, label).toBeGreaterThan(0.14);
        expect(remaining, label).toBeLessThan(1.1);
        const solid = r.stops.find(
          (o) =>
            o.top > p.floor + 0.03 &&
            o.bottom < p.floor + 1.79 &&
            clearance(o, x, z) < 0.08 &&
            clearance(o, p.x, p.z) < 0.317,
        );
        expect(solid, label).toBeDefined();
      }
    }
  }
}, 30000);

test("an independent room has its real source identity, physical support, a test route and no embedded photos", async () => {
  expect(new Set(interiors.map((i) => i.id)).size).toBe(interiors.length);
  expect(interiors.map((i) => i.id).sort()).toEqual(Object.keys(trips).sort());
  const index = await Bun.file(join(dataset, "索引.json")).json();
  const extra = new Set<string>();
  const contract = await Bun.file(join(import.meta.dir, "contract.json")).json();
  for (const path of contract.history) {
    const changes = await Bun.file(join(dataset, path)).json();
    for (const [key, item] of Object.entries(changes.补证)) {
      if ((item as { 门前或室内实走?: boolean }).门前或室内实走) extra.add(key);
    }
  }
  expect([...extra].sort()).toEqual(
    interiors
      .filter((i) => extra.has(i.id))
      .map((i) => i.id)
      .sort(),
  );
  for (const place of interiors) {
    const r = await place.load(place.id);
    const record = index.地点.find((p: { 编号: string }) => p.编号 === place.id);
    expect(record.类型).toBe(extra.has(place.id) ? "导向" : "局部");
    expect(record.目录).toBe(place.id + "-" + place.name);
    expect(r.id).toBe(place.id);
    expect(r.pieces.length).toBeGreaterThan(0);
    expect(r.pieces.every((p) => !!finishes[p.finish] || /^#[a-f\d]{6}$/i.test(p.finish))).toBe(
      true,
    );
    expect(
      r.pieces.every((p) =>
        [p.x, p.y, p.z, p.yaw, p.roll, p.pitch, p.w, p.h, p.d].every(Number.isFinite),
      ),
    ).toBe(true);
    expect(r.stops.every((b) => b.w > 0 && b.d > 0 && b.top > b.bottom)).toBe(true);
    expect(r.eyeHeight).toBeGreaterThan(1);
    const files = await Promise.all(
      // Linked reverse shots are taken from the opposite room. The
      // local camera buttons still cover every original station in order.
      record.机位
        .filter((f: string) => !record.实景补证?.includes(f))
        .map((f: string) =>
          Bun.file(join(dataset, record.目录, "02-标准视图", f, "相机参数.json")).json(),
        ),
    );
    expect(r.stations.map((s) => s.photo)).toEqual(files.map((c) => c.来源));
    expect(r.stations.length || r.walkStart).toBeTruthy();
    if (r.walkStart) {
      const p = spawn(r);
      expect(accessible(r, p.x, p.z, p.floor)).toBe(p.floor);
      expect(restorePose(r, JSON.stringify({ id: r.id, ...p }))).toEqual(p);
      // The linked bedroom pair retains a separate walk-in position.
      if (r.id === "201") {
        expect(r.stations.map((s) => s.photo)).toEqual(["VT218", "VT219"]);
        for (const s of r.stations) expect(accessible(r, s.x, s.z, s.floor)).toBe(s.floor);
      } else expect(r.stations.length).toBeLessThanOrEqual(1);
    }
    for (const i of r.stations.keys()) {
      const origin = spawn(r, i);
      expect(accessible(r, origin.x, origin.z, origin.floor)).toBe(origin.floor);
      const saved = JSON.stringify({ id: r.id, ...origin });
      expect(restorePose(r, saved)).toEqual(origin);
      expect(restorePose(r, JSON.stringify({ id: "elsewhere", ...origin }))).toBeUndefined();
      expect(r.stations[i]!.pitch).toBeCloseTo(rad(files[i].仰角度), 6);
      if (!r.walkStart) expect(origin.pitch).toBeCloseTo(rad(files[i].仰角度), 6);
    }
  }
});
test("the player's radius stops diagonal movement at both faces of a rotated panel", () => {
  const r = new Layout("fixture", 14, 12, 3);
  r.floor("tile", 0, 0, 14, 12);
  r.at(1, 2, rad(34), () => {
    r.solid("glass", 0, 1.32, 0, 3, 2.64, 0.012);
    r.station("one", 0, 1.4);
    r.station("two", 0, -1.4, Math.PI);
  });
  for (const i of [0, 1]) {
    const p = spawn(r, i);
    for (let k = 0; k < 14; k++) advance(r, p, 1, 0, 2, true);
    expect(Math.hypot(p.x - 1, p.z - 2)).toBeGreaterThanOrEqual(0.285);
    expect(Math.hypot(p.x - 1, p.z - 2)).toBeLessThan(0.33);
    expect(restorePose(r, JSON.stringify({ ...p, id: r.id, x: 1, z: 2 }))).toBeUndefined();
    expect(restorePose(r, JSON.stringify({ ...p, id: r.id, yaw: 3.4 }))).toBeUndefined();
    turn(p, 4 * Math.PI, 70);
    expect(p.pitch).toBe(1.46);
    turn(p, -Math.PI, -70);
    expect(p.pitch).toBe(-1.46);
  }
});
test("aisles can climb real risers, but never cross a vertical gap or jump from an upper deck", () => {
  const r = new Layout("steps", 5, 6, 3);
  for (let i = 0; i < 5; i++) r.floor("tile", 0, 2 - i, 3, 1, i * 0.18);
  r.floor("tile", 0, -3, 3, 1, 0.22);
  r.station("first", 0, 2.1);
  r.station("top", 0, -2, 0, rad(-4), 0.72);
  const p = spawn(r);
  for (let i = 0; i < 50; i++) advance(r, p, 1, 0, 0.08);
  expect(p.floor).toBeCloseTo(0.72);
  expect(p.z).toBeGreaterThan(-2.501);
  expect(spawn(r, 1).floor).toBe(0.72);
  for (let i = 0; i < 50; i++) advance(r, p, -1, 0, 0.08);
  expect(p.floor).toBe(0);
  expect(p.z).toBeLessThan(2.501);
  for (const encoded of [null, "", "{}", "[]", "undefined", "null", "0"])
    expect(restorePose(r, encoded)).toBeUndefined();
});
test("the reading desk, open door and floor aperture have distinct boundaries", async () => {
  for (const [id, side] of [
    ["072", -1],
    ["073", 1],
  ] as const) {
    const r = await interiors.find((p) => p.id === id)!.load(id);
    expect(accessible(r, 0.96 * side, r.depth / 2)).toBe(0);
    expect(accessible(r, -0.66 * side, r.depth / 2)).toBeNull();
    expect(accessible(r, -1.15 * side, 0)).toBeNull();
  }
  for (const id of ["071", "088"]) {
    const r = await interiors.find((p) => p.id === id)!.load(id);
    expect(accessible(r, 0, 0)).toBeNull();
    expect(accessible(r, 0, 5.742)).toBeNull();
    expect(accessible(r, 0, 8.5)).toBe(0);
  }
});

test("opposing mirrors share one plane per bank and cannot reflect the wrong side", async () => {
  for (const id of ["153", "156", "157", "158", "172", "173"]) {
    const r = await interiors.find((p) => p.id === id)!.load(id);
    const walls = r.pieces.filter((p) => p.finish === "mirrorWall" || p.finish === "mirrorRear");
    const planes = new Map<string, number>();
    for (const panel of walls) {
      const facing = panel.finish === "mirrorWall" ? 1 : -1;
      const axis = id === "158" ? "x" : "z";
      const plane = panel[axis] + facing * panel.d * 0.5;
      expect(axis === "x" ? Math.sin(panel.yaw) : Math.cos(panel.yaw), id).toBeCloseTo(facing, 5);
      if (axis === "x") expect(panel.yaw).toBe(Math.PI / 2);
      expect(panel.pitch, id).toBe(0);
      expect(panel.roll, id).toBe(0);
      expect(planes.get(panel.finish) ?? plane, id).toBeCloseTo(plane, 5);
      planes.set(panel.finish, plane);
      for (const pose of r.stations) expect(facing * (pose[axis] - plane), id).toBeGreaterThan(0);
    }
    expect(planes.size, id).toBe(id === "172" ? 2 : 1);
  }
});

test("pool deck, glazed bridge and music platform have no walkable water", async () => {
  const pool = await interiors.find((p) => p.id === "151")!.load("151");
  const bridge = await interiors.find((p) => p.id === "165")!.load("165");
  const deck = await interiors.find((p) => p.id === "167")!.load("167");
  for (const id of [pool, bridge, deck]) {
    expect(id.waterShader).toBeDefined();
    expect(id.pieces.some((p) => p.finish === "laneWater")).toBe(true);
    expect(accessible(id, 0, 64, 1)).toBeNull();
  }
  for (const s of [-1, 1]) {
    expect(accessible(pool, s * 5, 0, 0)).toBeNull();
    for (const z of [-4, -1, 0, 1, 4]) {
      expect(accessible(bridge, 0, z, 0.657)).toBeCloseTo(0.657);
      expect(accessible(bridge, s * 1.421, z, 0.657)).toBeNull();
      expect(accessible(bridge, s * 2.01, z, 0.657)).toBeNull();
    }
    expect(accessible(deck, s * 3, 6.41, 0.895)).toBeNull();
  }
});

test("the table lens and the accessible walking start remain independent", async () => {
  for (const id of ["190", "191"]) {
    const room = await interiors.find((x) => x.id === id)!.load(id);
    const entry = spawn(room);
    expect(room.eyeHeight).toBe(id === "190" ? 1.37 : 1.225);
    expect(room.walkingEyeHeight).toBe(1.63);
    expect(room.walkingEyeHeight! - room.eyeHeight).toBeGreaterThan(0.2);
    expect(entry).toEqual(room.walkStart!);
    const lens = room.stations[0]!;
    expect(Math.hypot(lens.x - entry.x, lens.z - entry.z)).toBeGreaterThan(4);
    // The 824 panorama is above a solid table. 827 is inside the enclosed well.
    if (id === "190") expect(restorePose(room, JSON.stringify({ id, ...lens }))).toBeUndefined();
    expect(restorePose(room, JSON.stringify({ id, ...entry }))).toEqual(entry);
  }
});
