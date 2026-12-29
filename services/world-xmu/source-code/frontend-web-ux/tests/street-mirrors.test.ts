import { expect, test } from "bun:test";
import { Box3, Mesh, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { type Bus, coachPose, Fleet, overlaps } from "../src/pages/home/transit-fleet";
import { sample, transitNetwork } from "../src/pages/home/transit-path";

const { routes } = transitNetwork();
const route = (line: string, stop: string) =>
  routes.find((r) => r.line.number === line && r.calls.some((c) => c.id === stop))!;
const shuttle = route("海韵高峰专线", "teaching");

// Read the overhanging faces from the same mesh used by the instanced buses.
// A horizontal band encloses both mirror housings and their supports.
async function overhang() {
  const source = Bun.file(new URL("../src/pages/home/transit.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await source.arrayBuffer(), "");
  const coach = scene.getObjectByName("Coach");
  if (!(coach instanceof Mesh)) throw Error("missing coach");
  const points = coach.geometry.getAttribute("position");
  const faces = coach.geometry.getIndex()!;
  const box = new Box3();
  const p = new Vector3();
  for (let i = 0; i < faces.count; i += 3) {
    const ids = [faces.getX(i), faces.getX(i + 1), faces.getX(i + 2)];
    if (ids.some((j) => Math.abs(points.getZ(j)) > 1.335)) {
      for (const j of ids) box.expandByPoint(p.fromBufferAttribute(points, j));
    }
  }
  return box;
}
const mirrors = await overhang();

test("the coach still has its full mirrors outside the passenger footprint", () => {
  expect(mirrors.min.z).toBeLessThan(-1.63);
  expect(mirrors.max.z).toBeGreaterThan(1.63);
  expect(mirrors.max.y - mirrors.min.y).toBeGreaterThan(0.47);
});

// Match the axle pitch and the arc interpolation in transit.ts. At 10 Hz
// a pair of mirrors can pass through each other between adjacent ticks.
function at(bus: Bus, t: number) {
  const { track, scale } = bus;
  const s = bus.previous + (bus.s - bus.previous) * t;
  const body = coachPose(track, s, scale);
  const front = sample(track, s + 2.808 * scale);
  const back = sample(track, s - 2.948 * scale);
  const pitch = Math.atan2(front.y - back.y, 5.756 * scale);
  const c = Math.cos(pitch) * scale * 0.5;
  const h = Math.sin(pitch) * scale * 0.5;
  const { min, max } = mirrors;
  const d = (max.x + min.x) * c - (max.y + min.y) * h;
  const band = {
    ...body,
    x: body.x + d * body.dx,
    z: body.z + d * body.dz,
    half: (max.x - min.x) * c + (max.y - min.y) * Math.abs(h),
    width: Math.max(max.z, -min.z) * scale,
  };
  return { body, band };
}

type Approach = readonly [track: typeof shuttle, start: number, speed: number, end: number];
function encounter(a: Approach, b: Approach) {
  const tracks = [...new Set([a[0], b[0]])];
  const fleet = new Fleet(tracks, [], [], () => (tracks.length === 1 ? 2 : 1));
  const [u, v] = [fleet.buses[0]!, fleet.buses[1]!];
  function place(bus: Bus, [track, s, speed]: Approach) {
    expect(bus.track).toBe(track);
    bus.s = bus.previous = s;
    bus.speed = speed;
    bus.next = track.calls.filter((stop) => stop.s < s).length;
    bus.pose = coachPose(track, s, bus.scale);
  }
  place(u, a);
  place(v, b);
  let first = false,
    second = false;
  for (let i = 0; i < 600 && !(first && second); i++) {
    fleet.advance(0.1);
    first ||= u.s >= a[3];
    second ||= v.s >= b[3];
    for (const bus of [u, v]) {
      const moved = bus.s - bus.previous;
      if (moved < 0 || moved > 1.221) throw Error("jump or reverse");
    }
    if (u.away || v.away || Math.hypot(u.pose.x - v.pose.x, u.pose.z - v.pose.z) > 15) continue;
    for (let j = 1; j <= 24; j++) {
      const p = at(u, j / 24),
        q = at(v, j / 24);
      if (
        overlaps(p.body, q.body) ||
        overlaps(p.body, q.band) ||
        overlaps(p.band, q.body) ||
        overlaps(p.band, q.band)
      )
        throw Error("overlap at tick " + i + " + " + j + "/24");
    }
  }
  expect(first && second).toBe(true);
}

// Arc positions on the existing game routes. Start upstream, including
// both orders of arrival at the long bend and a same-direction merge.
const one = route("1", "south");
const twenty = route("20", "flats");
const hundred = route("100", "honey");
const tour = route("J101", "honeyBack");
for (const [name, a, b] of [
  ["teaching", [shuttle, 974.8, 6, 1028], [shuttle, 6149.5, 6, 6218]],
  ["teaching at 4810 s", [shuttle, 973.76312, 6.3, 1028], [shuttle, 6150.52904, 6.3, 6218]],
  ["teaching at 4813 s", [shuttle, 992.5686, 6.29679, 1028], [shuttle, 6169.23678, 5.505, 6218]],
  ["teaching at 4814 s", [shuttle, 998.04396, 5.2458, 1028], [shuttle, 6173.95408, 4.049, 6218]],
  ["teaching at 4815 s", [shuttle, 1003.29797, 5.08893, 1028], [shuttle, 6175.09668, 1.399, 6218]],
  ["garden", [shuttle, 1198.55, 6.3, 1258], [shuttle, 5931.6, 6.3, 5982]],
  ["long bend", [shuttle, 1413.25, 6, 1541], [shuttle, 5685, 6, 5774]],
  ["long bend return", [shuttle, 1410, 6.3, 1541], [shuttle, 5625, 4, 5774]],
  ["Danan bay", [one, 897.99972, 6.1, 1024], [one, 1304.82632, 12.2, 1425]],
  [
    "West Village",
    [one, 1660.66414, 11.19703, 1755],
    [route("47", "westBack"), 3570.71879, 12.2, 3653],
  ],
  ["Qiantian", [twenty, 4330.74167, 4.88, 4442], [twenty, 4672.07107, 4.68189, 4814]],
  [
    "merge",
    [route("22", "flats"), 1348.27316, 12.2, 1459],
    [route("B3", "shapo"), 1354.26132, 4.95408, 1453],
  ],
  [
    "detour",
    [route("45", "south"), 2336.15819, 12.2, 2437],
    [route("B1", "south"), 715.06743, 0, 822],
  ],
  ["Honey Hill", [hundred, 132.00694, 3.97043, 271], [tour, 303.4888, 4.88, 438]],
  ["harbour junction west", [one, 2871.71053, 12.2, 3015], [tour, 45.71631, 9.93571, 181]],
  ["harbour junction north", [hundred, 362.88305, 12.2, 522], [tour, 45.71631, 9.93571, 181]],
] as const) {
  test("the full coach and mirrors clear the " + name + " approach", () => {
    encounter(a, b);
    encounter(b, a);
  });
}

test("a later coach cannot overtake the opposite queue at West Village", () => {
  // The 47 is already inside. B6 reaches the other end before the 92.
  // Numbering the trailing 92 first must not let it keep the road.
  for (const reversed of [false, true]) {
    const west = route("47", "westBack");
    const follow = route("92", "westBack");
    const opposite = route("B6", "westBack");
    const tracks = [west, follow, opposite];
    const fleet = new Fleet(reversed ? tracks.reverse() : tracks, [], [], () => 1);
    function start(track: typeof west, s: number, speed: number) {
      const bus = fleet.buses.find((b) => b.track === track)!;
      bus.s = bus.previous = s;
      bus.next = track.calls.filter((c) => c.s < s).length;
      bus.speed = speed;
      bus.pose = coachPose(track, s, bus.scale);
      return bus;
    }
    const lead = start(west, 4669.71, 3.339);
    const late = start(follow, 3990.778, 2.401);
    const early = start(opposite, 3614.68, 0);
    const crossed = new Set<Bus>();
    for (let i = 0; i < 300 && crossed.size < 3; i++) {
      fleet.advance(0.1);
      if (lead.s > 4682) crossed.add(lead);
      if (late.s > 4020) crossed.add(late);
      if (early.s > 3643) crossed.add(early);
      if (
        overlaps(lead.pose, early.pose) ||
        overlaps(lead.pose, late.pose) ||
        overlaps(late.pose, early.pose)
      )
        throw Error("a coach crossed an occupied lane");
    }
    expect([...crossed].map((b) => b.track.line.number)).toEqual(["47", "B6", "92"]);
  }
});
