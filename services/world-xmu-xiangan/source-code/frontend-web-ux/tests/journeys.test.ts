import { describe, expect, test } from "bun:test";
import { Group, BoxGeometry, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { Run, seconds, isProgress, shuttle, gates } from "../journeys";
import {
  approach,
  landmarks,
  places,
  spawn,
  distance,
  findPlace,
  searchPlaces,
  route,
} from "../places";
import { corridors, walkway } from "../walkways";
import { plan } from "../directions";
import { surface } from "../ground";
import { hallFloor, foyerFloor, indoors } from "../entrance-floor";
import { elevation } from "../elevation";
import { gameGround } from "./ground";
import { studyWindows } from "../study-windows";
import { libraryPalms } from "../axis-palms";
import { libraryBeds } from "../obstacles";
import { pedestrianFloor } from "../visitors";
import { landmarkDetails } from "../landmark-details";
import { Box3, InstancedMesh, Matrix4, PerspectiveCamera } from "three";
import { college, colleges } from "../college";

import { beds, benches } from "../obstacles";
import { footpaths } from "../footpaths";
const { ground, raw, model } = await gameGround();
test("literal public paths, old bookmarks and optional views", () => {
  for (const [path, map, color] of [
    ["/", false, false],
    ["/sky_view", true, false],
    ["/sky_view?mode=sandsandbox", true, true],
    ["/campus", true, true],
    ["/sky-view?mode=whitebox", true, false],
    ["/sky-view?mode=sandbox", true, true],
    ["/sky_view/?mode=sandbox", true, true],
    ["/sky_view?mode=other", true, false],
  ] as const)
    expect(route(new URL(path, "https://example.org"))).toMatchObject({ map, color });
  expect(route(new URL("https://example.org/?view=first&place=library"))).toMatchObject({
    view: "first",
    place: "library",
  });
});
test("distinct identifiers, English aliases and searchable Chinese landmarks", () => {
  expect(new Set(places.map((p) => p.key)).size).toBe(places.length);
  expect(searchPlaces("DeWang")).toContain(landmarks[2]);
  expect(searchPlaces("383086")[0]).toBe(findPlace("library"));
  expect(searchPlaces("楼", "宿舍").every((p) => p.category === "宿舍")).toBe(true);
  expect(searchPlaces("", "宿舍").length).toBeGreaterThan(5);
  expect(findPlace("图书馆不存在")).toBeUndefined();
});
test("no roof or water spawns at any selectable site, all stamp destinations reachable", () => {
  const walkable = (x: number, z: number) => {
    const h = ground(x, z);
    return h != null && (Math.abs(h - elevation(x, z)) < 1.6 || raw.bridgeWalk(x,z));
  };
  expect(places.length).toBeGreaterThanOrEqual(141);
  for (const p of places) {
    const to = approach(p, walkable);
    expect(to, p.name).toBeDefined();
    expect(walkable(to!.x, to!.z)).toBe(true);
    if (landmarks.includes(p)) expect(to, p.name).toEqual(p.landing);
  }
}, 20000);
test("first-person arrivals frame the loaded landmark geometry at 4:3 and 16:9", async () => {
  const details = new Group();
  const load = landmarkDetails(details, name =>
    Bun.file(new URL("../../../models/" + name, import.meta.url)).arrayBuffer());
  for (const [key, name] of [["383107","jingfeng"], ["383108","jingfeng"],
    ["384285","observatory"], ["activity","lin"]]) {
    const place = findPlace(key)!;
    const {x,z} = place.landing!, {yaw,pitch} = place.framing!;
    for (const aspect of [4/3,16/9]) {
      const camera = new PerspectiveCamera(70,aspect,.1,4000);
      camera.position.set(x,ground(x,z)! + 1.9,z);
      camera.rotation.set(pitch,-yaw,0,"YXZ");
      camera.updateMatrixWorld();
      const restore = (await load.prepareGrid(camera, []))();
      details.updateMatrixWorld(true);
      const bounds = new Box3(), point = new Vector3();
      details.getObjectByName(name+"Details")!.traverse(o => {
        if (!(o instanceof Mesh)) return;
        const positions = o.geometry.attributes.position;
        const world = new Matrix4();
        for (let j = 0; j < (o instanceof InstancedMesh ? o.count : 1); j++) {
          if (o instanceof InstancedMesh) {
            o.getMatrixAt(j, world);
            world.premultiply(o.matrixWorld);
          } else world.copy(o.matrixWorld);
          for (let i = 0; i < positions.count; i++) {
            point.fromBufferAttribute(positions,i).applyMatrix4(world);
            // The combined export spans both sides of the plaza.
            if (key === "383107" && point.z < -470 || key === "383108" && point.z >= -470) continue;
            bounds.expandByPoint(point.project(camera));
          }
        }
      });
      restore();
      expect(bounds.isEmpty()).toBe(false);
      expect(new Box3(new Vector3(-.96,-.96,-1),new Vector3(.96,.96,1)).containsBox(bounds),key).toBe(true);
      const center = bounds.getCenter(point);
      expect(Math.hypot(center.x,center.y)).toBeLessThan(.09);
    }
  }
});
test("east campus and observatory arrivals face the facade with a walkable foreground", () => {
  for (const [key, material, setback] of [
    ["383107", "Buildingeadac4", 35],
    ["383108", "Buildingeadac4", 35],
    ["384285", "Buildingfaf7eb", 25],
  ] as const) {
    const site = findPlace(key)!;
    const {x,z} = site.landing!;
    const {yaw,pitch} = site.framing!;
    const dx = Math.sin(yaw), dz = -Math.cos(yaw);
    let previous = ground(x,z)!;
    const sight = new Raycaster(new Vector3(x,previous+1.9,z),
      new Vector3(dx, Math.tan(pitch), dz).normalize(), 0, 55);
    const hit = sight.intersectObject(model,true).find(h => !h.object.userData.visualProxy)!;
    expect(hit.object.name).toBe(material);
    expect(hit.distance).toBeGreaterThan(setback);
    for (let d = .25; d <= setback - 6; d += .25) {
      const h = ground(x + dx*d, z + dz*d);
      expect(h).not.toBeNull();
      expect(Math.abs(h! - previous)).toBeLessThan(1.1);
      previous = h!;
    }
  }
});
test("Dewang planter bases meet the actual stairs and stop walkers", () => {
  const group = libraryPalms(model.getObjectByName("XA02_Dewang")!);
  const bed = group.children[2] as import("three").InstancedMesh;
  expect(bed.count).toBe(6);
  libraryBeds.forEach(({x,z}, i) => {
    const y = bed.instanceMatrix.array[i * 16 + 13];
    const centre = group.localToWorld(new Vector3(x, y, z));
    expect(ground(centre.x, centre.z)).toBeNull();
    for (const dz of [-1.29, 1.29]) {
      const point = group.localToWorld(new Vector3(x, y, z + dz));
      const stair = raw(point.x, point.z)!;
      expect(stair).toBeGreaterThan(point.y - .7);
      expect(stair).toBeLessThan(point.y + .7);
    }
  });
});
test("Dewang V4 central stairs rise continuously to the south landing", () => {
  for (const x of [-69, -67, -65]) {
    let last = ground(x, 149);
    const start = last;
    for (let i = 1; i <= 120; i++) {
      const h = ground(x, 149 - i / 10);
      if (last == null || h == null) throw Error("Blocked library stair at " + [x, i]);
      expect(h - last).toBeGreaterThanOrEqual(-.001);
      expect(h - last).toBeLessThan(.18);
      last = h;
    }
    expect(last! - start!).toBeGreaterThan(3.8);
  }
});
test("merged campus uses Sculta V4, original studies and graded lake banks", () => {
  expect(model.getObjectByName("XA02_Dewang")?.userData.version).toBe("Sculta V4");
  for (const name of ["Wenxuan", "Kunluan", "Xuewu", "GradedBanks", "FurongBoardwalk", "Zhou", "Huang"])
    expect(model.getObjectByName(name), name).toBeDefined();
  const bays = studyWindows(model);
  for (const name of ["Zhou", "Huang"]) expect(bays.getObjectByName(name + "_Bays")).toBeDefined();
});
test("the seven studies have distinct plots, walkable arrivals and matching facade instances", () => {
  const studies = new Group();
  for (const key of Object.keys(colleges) as (keyof typeof colleges)[]) college(studies, key);
  const facades = studyWindows(studies);
  const ids = new Set<string>();
  let total = 0;
  for (const [name, alias] of [
    ["Xuewu", "xuewu"],
    ["Kunluan", "kunluan"],
    ["Wenxuan", "wenxuan"],
    ["Building5", "building5"],
    ["Huang", "huangchaoyang"],
    ["Zhou", "zhoulongquan"],
    ["Engineering", "engineering"],
  ] as const) {
    const place = findPlace(alias)!;
    expect(place.key).toBe(String(colleges[name].id));
    ids.add(place.key);
    const site = studies.getObjectByName(name)!;
    expect(site.position.x).toBe(place.x);
    expect(site.position.z).toBe(place.z);
    const windows = facades.getObjectByName(name + "_Bays") as import("three").InstancedMesh;
    site.updateMatrix();
    windows.updateMatrix();
    expect(windows.matrix.equals(site.matrix)).toBe(true);
    expect(windows.count).toBeGreaterThan(1000);
    total += windows.count;
  }
  expect(ids.size).toBe(7);
  expect(total).toBe(8048);
  expect(landmarks.length).toBe(15);
  for (const key of [...ids, "south-plaza", "statue"]) {
    const p = findPlace(key)!;
    expect(p.framing).toBeDefined();
    expect(
      approach(p, (x, z) => {
        const h = ground(x, z);
        return h !== null && (Math.abs(h - elevation(x, z)) < 1.6 || raw.bridgeWalk(x,z));
      }),
      p.name,
    ).toBe(p.landing);
  }
});
test("plaza ponds and stone piers obstruct walking, with clear gates and paths to both stair flights", () => {
  const plaza = model.getObjectByName("SouthAxisPlaza")!;
  function height(x: number, z: number) {
    const p = plaza.localToWorld(new Vector3(x, 0, z));
    return raw(p.x, p.z);
  }
  for (const side of [-1, 1]) {
    for (const u of [19.5, 32.24]) expect(raw(-50 + side * u, 310)).toBeNull();
    expect(raw(-50 + side * 25.87, 310)).toBeCloseTo(12.15);
    for (const z of [-23, -10, 0, 18]) expect(height(side * 29.64, z)).toBeNull();
    // The paved terrace meets a 20 cm road curb at its southern edge.
    for (let z = -30; z <= 34; z++) expect(height(side * 11, z)).toBeCloseTo(12.15);
    for (let z = 36; z < 40; z++) expect(height(side * 11, z)).toBeCloseTo(12.35);
  }
  expect(height(0, 27)!).toBeGreaterThan(36);
  expect(height(0, -21)!).toBeGreaterThan(18);
  for (const z of [195, 180])
    for (let step = 1; step < 10; step++) {
      const pos = z - step;
      expect(raw(-67, pos - 0.5)! - raw(-67, pos + 0.5)!).toBeCloseTo(0.16);
    }
});
test("paved median joins the south plaza across both carriageways", () => {
  for (const x of [-61, -55, -50, -45, -39])
    for (let z = 337; z <= 360; z += 0.25) {
      const h = raw(x, z);
      expect(h).not.toBeNull();
      expect(Math.abs(h! - elevation(x, z) - 0.35)).toBeLessThan(0.04);
    }
});
test("verified corridors fit a walking stride with 45cm turning allowance; shuttle has a clear route", () => {
  for (const line of [...corridors, shuttle])
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i],
        length = distance(a, b),
        dx = b.x - a.x,
        dz = b.z - a.z;
      const steps = Math.ceil(length / 0.31);
      for (const offset of [0, -0.45, 0.45]) {
        let h = ground(a.x, a.z);
        for (let j = 0; j <= steps; j++) {
          const x = a.x + (dx * j) / steps + (offset * dz) / length,
            z = a.z + (dz * j) / steps - (offset * dx) / length;
          const next = ground(x, z);
          if (h == null || next == null || Math.abs(next - h) > 1.04)
            throw Error("Blocked at " + [x, z, h, next]);
          h = next;
        }
      }
    }
}, 30000);
test("route planner covers all 15 stamps from the gate and cancels obsolete plans", async () => {
  for (const place of landmarks) {
    const line = await plan(spawn, place.landing!, ground, () => true);
    expect(line.at(-1), place.name).toMatchObject(place.landing!);
  }
  const line = await walkway(landmarks[2].landing!, landmarks[5].landing!, async () => true);
  expect(line).toContain(landmarks[4].landing!);
  expect(await plan(spawn, landmarks[5].landing!, ground, () => false)).toEqual([]);
}, 20000);
test("shortcut segments avoid an impassable strip", async () => {
  const start = { x: -50, z: 280 },
    end = { x: -50, z: 220 };
  const terrain = (x: number, z: number) =>
    Math.abs(x + 50) < 7 && Math.abs(z - 250) < 4 ? null : elevation(x, z);
  const points = await plan(start, end, terrain, () => true);
  expect(points.length).toBeGreaterThan(1);
  expect(points.at(-1)).toEqual(end);
});
test("the V4 exterior wall and slab leave the reading room aisle clear", () => {
  const shell = model.getObjectByName("XA02_Dewang")!;
  for (const x of [-68, -67, -66]) {
    for (const height of [.22, 1.7, 2.3]) {
      const ray = new Raycaster(new Vector3(x, foyerFloor + height, 138), new Vector3(0, 0, -1), 0, 12.5);
      expect(ray.intersectObject(shell, true).map(hit => hit.object.name)).toEqual([]);
    }
  }
});
test("the glass door must be open to reach the foyer; furniture blocks walking", () => {
  // A closed door must stop the approach on the landing, not down the stairs.
  const landing = ground(-67, 138.15);
  expect(landing).not.toBeNull();
  expect(Math.abs(landing! - foyerFloor)).toBeLessThan(.3);
  for (let i = 0; i <= 110; i++) {
    const z = 138.15 - i / 10;
    const floor = hallFloor(-67, z, true);
    expect(floor === undefined ? ground(-67, z) : floor).toBeCloseTo(foyerFloor, 0);
  }
  expect(hallFloor(-67, 138, false)).toBeNull();
  expect(hallFloor(-67, 138, true)).toBe(foyerFloor);
  expect(indoors({ x: -67, z: 131 })).toBe(true);
  expect(hallFloor(-67, 131, true)).toBe(foyerFloor);
  expect(hallFloor(-64, 131, true)).toBeNull();
  expect(hallFloor(-67, 118, true)).toBeUndefined();
});
test("a wall in an adjacent cell shortens the camera arm, a clear reverse pan restores it", () => {
  const wall = new Mesh(new BoxGeometry(1, 7, 10), new MeshBasicMaterial());
  wall.position.set(33, 2, -32);
  const probe = surface(wall);
  const start = new Vector3(30, 2, -30);
  expect(probe.clearance(start, new Vector3(35, 2, -33))).toBeLessThan(3);
  expect(probe.clearance(start, new Vector3(26, 2, -30))).toBe(4);
});
test("the camera stays outside the window recess at Aerospace from either shoulder", () => {
  // Both foot positions are reachable when approaching from the lake. The first
  // puts the centre of the camera just inside a gap between the window frames.
  for (const [x, z] of [
    [-125.022, -226.324],
    [-124.952, -226.44],
  ]) {
    const pivot = new Vector3(x, ground(x, z)! + 1.54, z);
    for (const yaw of [3.145, 3.68]) {
      const back = new Vector3(-Math.sin(yaw), Math.tan(0.118), Math.cos(yaw)).setLength(4.35);
      expect(raw.clearance(pivot, pivot.clone().add(back))).toBeLessThan(1.32);
      expect(raw.clearance(pivot, pivot.clone().sub(back))).toBeCloseTo(4.35);
    }
  }
});
test("a narrow post beside the chase line blocks either side across cell boundaries", () => {
  for (const side of [-1, 1]) {
    const post = new Mesh(new BoxGeometry(0.14, 4, 0.2), new MeshBasicMaterial());
    post.position.set(32 + 0.16 * side, 2, 2);
    const probe = surface(post);
    const from = new Vector3(32 - 0.1 * side, 2, 0);
    expect(probe.clearance(from, from.clone().setZ(4))).toBeCloseTo(1.64);
    expect(probe.clearance(from, from.clone().setZ(-4))).toBe(4);
    expect(probe.clearance(from, from)).toBe(0);
  }
});
describe("checkpoint timing", () => {
  test("only ordered visits count, including after a pause", () => {
    const run = new Run(0);
    expect(run.advance(gates[1], 800)).toBeUndefined();
    expect(run.advance(gates[0], 1200)).toBe("pass");
    expect(run.advance(gates[0], 1210)).toBeUndefined();
    run.pause(1500);
    expect(run.advance(gates[1], 1600)).toBeUndefined();
    run.resume(11500);
    expect(run.advance(gates[1], 12400)).toBe("pass");
    expect(run.advance(gates[2], 22000)).toBe("finish");
    expect(run.elapsed(32000)).toBe(12);
    expect(run.active).toBe(false);
  });
  test("expiry, retry, malformed progress and duplicate stamps", () => {
    expect(new Run(0).advance(gates[0], seconds * 1000)).toBe("expired");
    expect(new Run(0).index).toBe(0);
    const record = { best: 20, stamps: ["gate"], photos: [] };
    expect(isProgress(record)).toBe(true);
    for (const value of [
      null,
      {},
      { ...record, best: Infinity },
      { ...record, stamps: ["gate", "gate"] },
      { ...record, photos: ["invalid"] },
    ])
      expect(isProgress(value)).toBe(false);
  });
});

test("gates and furniture block the walker without removing the pavement", () => {
  for (const p of [...beds, ...benches]) expect(ground(p.x, p.z)).toBeNull();
  expect(ground(-50, 343)).not.toBeNull();
  expect(ground(-50, 310)).not.toBeNull();
  expect(ground(-66.5, 310)).toBeNull();
  expect(ground(-67, 89)).toBeNull();
});
test("visitors stay on the lake arch in both near and distant views", () => {
  for (const camera of [{x:50,z:-90}, {x:-67,z:166}]) {
    const floor = pedestrianFloor(camera, ground, raw.bridgeWalk);
    for (const x of [46.56,47.44,52.56,53.44])
      for (let z=-118; z<=-43; z++) expect(floor(x,z)).toBeCloseTo(raw(x,z)!, 4);
  }
});
test("both lanes and turnarounds stay on dry, walkable campus surfaces", () => {
  for (const { x, z, u, v, length } of footpaths)
    for (const offset of [-0.64, 0, 0.64]) {
      let prev = ground(x, z);
      for (let d = -0.45; d <= length + 0.45; d += 0.34) {
        const a = x + ((u - x) * d + (v - z) * offset) / length,
          b = z + ((v - z) * d - (u - x) * offset) / length;
        const h = ground(a, b);
        if (
          h == null ||
          (Math.abs(h - elevation(a, b)) > 1.6 && !raw.bridgeWalk(a,b)) ||
          prev == null ||
          Math.abs(prev - h) > 0.56
        )
          throw Error("Blocked pedestrian lane at " + [a, b, h]);
        prev = h;
      }
    }
}, 20000);

