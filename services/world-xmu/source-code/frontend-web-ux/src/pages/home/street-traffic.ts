import { roadLane, sample, type Lane } from "./transit-path";
import { corridors, gap, type Corridor, type Position } from "./transit-roads";
import { terrainHeight } from "./relief";
import type { Body } from "./transit-fleet";

// Local simulation, independent of the timetable. These are through lanes
// from the existing road survey. Avoid bus terminals, campus service drives,
// the athletic paths and the pedestrian tunnel.
export const motors = [
  { name: "hatch", half: 2.02, width: 0.889, height: 1.48, axle: 1.23 },
  { name: "sedan", half: 2.29, width: 0.917, height: 1.43, axle: 1.37 },
  { name: "wagon", half: 2.34, width: 0.947, height: 1.59, axle: 1.406 },
  { name: "van", half: 2.26, width: 0.931, height: 1.78, axle: 1.39 },
] as const;
export type Motor = (typeof motors)[number];
export type TrafficLane = { track: Lane; motor: Motor; color: number; offset: number };
const colors = [
  0xdbe6eb, 0x497990, 0x9d4453, 0x748477, 0xebe0bf, 0x344254, 0x9ca5b0, 0x548e8d, 0xe4e1d8,
  0xc39045, 0x4668a2,
];
function lead(from: Position, toward: Position, distance: number): Position {
  const t = Math.min(0.45, distance / gap(from, toward));
  return {
    x: from.x + (toward.x - from.x) * t,
    z: from.z + (toward.z - from.z) * t,
    y: from.y + (toward.y - from.y) * t,
  };
}

export function streetLanes() {
  const roads = corridors();
  // A westbound car turns at the near carriageway. The opposite end of
  // the divided junction is beyond the median. These changes affect this
  // local copy of the through lanes only, never a bus stop or its chainage.
  roads.zengNorth[0] = roads.hulishanWest[0]!;
  // Carry the southbound car a little farther into the junction so its
  // inside mirror clears the kerb when taking the westbound lane.
  roads.zengSouth[roads.zengSouth.length - 1] = lead(
    roads.zengSouth.at(-1)!,
    roads.hulishanWest[0]!,
    0.4,
  );
  // Shorten the corner fillet on the approach to Siming South Rd. Using
  // a 15 m tangent here cuts across the edge of the asphalt.
  const corner = roads.harbour.at(-1)!,
    approach = roads.harbour.at(-2)!;
  const fraction = 18 / gap(corner, approach);
  const x = corner.x + (approach.x - corner.x) * fraction,
    z = corner.z + (approach.z - corner.z) * fraction;
  roads.harbour.splice(-1, 0, { x, z, y: terrainHeight(x, z) + 0.006 });
  // The offset carriageway and the ramp centreline describe the same
  // joint twice, side by side. Ease into the existing deck ends rather
  // than crossing 1.92 m sideways in the space of a single wheelbase.
  const firstRamp = roads.seaEast.findIndex((p) => p.deck);
  if (firstRamp > 0) roads.seaEast.splice(firstRamp - 1, 1);
  roads.seaEast[0] = lead(roads.seaEast[0]!, roads.seaEast[1]!, 24);
  roads.seaWest[roads.seaWest.length - 1] = lead(roads.seaWest.at(-1)!, roads.seaWest.at(-2)!, 24);
  const list: TrafficLane[] = [];
  function through(count: number, speed: number, seed: number, ...via: Corridor[]) {
    const track = roadLane(roads, via, speed);
    for (let i = 0; i < count; i++) {
      const n = list.length;
      list.push({
        track,
        motor: motors[(n * 3 + Math.floor(n / 3)) % motors.length]!,
        color: colors[(n * 7 + Math.floor(n / 5)) % colors.length]!,
        offset: (i + seed) / count,
      });
    }
  }
  // Siming South Rd / West Village, Daxue Rd subway and the coast.
  through(
    4,
    10.8,
    0.61,
    "city",
    "south",
    "hospital",
    "daxueEast",
    "beachEast",
    "hulishanEast",
    "pearlEast",
  );
  through(
    4,
    11.2,
    0.26,
    "pearlWest",
    "hulishanWest",
    "beachWest",
    "daxueWest",
    "harbour",
    "westToClock",
    "clockOut",
  );
  // Yanwu / Baicheng elevated carriageways, both directions.
  through(
    3,
    11.8,
    0.42,
    "clockIn",
    "clockToWest",
    "south",
    "yanwu",
    "upEast",
    "seaEast",
    "beachEast",
    "hulishanEast",
    "pearlEast",
  );
  through(
    3,
    11.6,
    0.77,
    "pearlWest",
    "hulishanWest",
    "beachWest",
    "seaWest",
    "downEast",
    "yanwuBack",
    "westToClock",
    "clockOut",
  );
  // Public approaches to the Haiyun crossing. Continue to the map
  // boundary rather than turning into the student or teaching courtyards.
  through(2, 8.8, 0.39, "pearlWest", "zengNorth", "policeOut");
  through(
    4,
    9.8,
    0.62,
    "toInstitute",
    "zengSouth",
    "hulishanWest",
    "beachWest",
    "daxueWest",
    "harbour",
    "shapo",
    "artMuseum",
    "minzu",
  );
  return list;
}

export function streetPose(
  track: Lane,
  s: number,
  motor: Motor,
  a = sample(track, s + motor.axle),
  b = sample(track, s - motor.axle),
): Body {
  const p = sample(track, s);
  const length = Math.hypot(a.x - b.x, a.z - b.z);
  return {
    x: p.x,
    y: (a.y + b.y) / 2,
    z: p.z,
    dx: length ? (a.x - b.x) / length : p.dx,
    dz: length ? (a.z - b.z) / length : p.dz,
    // Include mirrors, steered tyres and the projected lamps on slopes.
    width: motor.width + 0.122,
    half: motor.half + 0.099,
  };
}
