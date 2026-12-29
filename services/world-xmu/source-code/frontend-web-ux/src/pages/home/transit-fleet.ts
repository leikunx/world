import type { CarModel } from "../../../../backend-service/save";
import { carBounds } from "./cars";
import type { Line } from "./transit-lines";
import { teachingGate } from "./east-plan";
import { haiyun } from "./public-places";
import { terrainHeight } from "./relief";
import { sample, type Lane, type Route } from "./transit-path";
import { streetPose, type TrafficLane, type Motor } from "./street-traffic";
import { coachGap } from "./transit-camera";
import { passingLimit } from "./transit-passing";

// One simulated fleet per service, shared by both directions. Only trips that
// leave the modelled roads have an off-map layover. Distance is in metres.
export type Body = {
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  half: number;
  width: number;
  footRadius?: number;
};
export function carBody(x: number, z: number, yaw: number, model: CarModel = "gt3"): Body {
  const { width, half } = carBounds(model);
  return {
    x,
    z,
    y: terrainHeight(x, z),
    dx: Math.sin(yaw),
    dz: -Math.cos(yaw),
    width,
    half,
  };
}
type Moving = {
  s: number;
  previous: number;
  speed: number;
  wait: number;
  away: number;
  scale: number;
  pose: Body;
  index: number;
  trips: number;
};
export type Bus = Moving & {
  motor?: never;
  queued?: number;
  runs: Route[];
  run: number;
  track: Route;
  next: number;
  calls: number;
};
export type StreetCar = Moving & { motor: Motor; track: Lane; color: number; braking: boolean };
type Vehicle = Bus | StreetCar;
function poseAt(v: Vehicle, s: number) {
  return v.motor ? streetPose(v.track, s, v.motor) : coachPose(v.track, s, v.scale);
}
const period = 0.1;
const maxSpeed = 12.2;
const brake = 1.9;
export function coachPose(track: Lane, s: number, scale: number): Body {
  const at = sample(track, s);
  const front = sample(track, s + 2.808 * scale),
    rear = sample(track, s - 2.948 * scale);
  const x = front.x - rear.x,
    z = front.z - rear.z;
  const d = Math.hypot(x, z);
  return {
    x: at.x,
    y: at.y,
    z: at.z,
    dx: x / d,
    dz: z / d,
    half: 5.285 * scale,
    width: 1.335 * scale,
  };
}

const footHalf = 0.32;
const walkingClearance = footHalf * Math.SQRT2 + 0.075;
export function playerBody(
  p: { x: number; z: number; yaw: number },
  y: number,
  biking: boolean,
): Body {
  return {
    x: p.x,
    z: p.z,
    y,
    dx: Math.sin(p.yaw),
    dz: -Math.cos(p.yaw),
    width: footHalf,
    half: biking ? 1.15 : footHalf,
    footRadius: 0.34,
  };
}

// Walking collision expands both coach axes by the foot radius. A
// rotated body alone can miss that margin at a turning bumper.
function atFeet(coach: Body, x: number, z: number, margin: number) {
  return (
    Math.abs(x * coach.dx + z * coach.dz) < coach.half + margin &&
    Math.abs(z * coach.dx - x * coach.dz) < coach.width + margin
  );
}

// Four separating axes distinguish traffic on adjacent lanes, corners and
// parallel decks, where bounding circles would bring both lanes to a halt.
export function overlaps(a: Body, b: Body, pad = 0) {
  const x = b.x - a.x,
    z = b.z - a.z;
  // A crossing is wider than it is long. Bound both dimensions before
  // testing all four axes so the order of its axes cannot hide a corner.
  const reach = a.half + a.width + b.half + b.width + pad;
  if (Math.abs(a.y - b.y) > 3.4 || Math.abs(x) > reach || Math.abs(z) > reach) return false;
  if (
    (b.footRadius && atFeet(a, x, z, b.footRadius + pad)) ||
    (a.footRadius && atFeet(b, x, z, a.footRadius + pad))
  )
    return true;
  const dot = Math.abs(a.dx * b.dx + a.dz * b.dz),
    cross = Math.abs(a.dx * b.dz - a.dz * b.dx);
  return (
    Math.abs(x * a.dx + z * a.dz) < a.half + dot * b.half + cross * b.width + pad &&
    Math.abs(z * a.dx - x * a.dz) < a.width + dot * b.width + cross * b.half + pad &&
    Math.abs(x * b.dx + z * b.dz) < b.half + dot * a.half + cross * a.width + pad &&
    Math.abs(z * b.dx - x * b.dz) < b.width + dot * a.width + cross * a.half + pad
  );
}

// Footprint of all 13 painted stripes in east-campus.ts in the gate frame.
const stripeDx = Math.cos(teachingGate.yaw);
const stripeDz = -Math.sin(teachingGate.yaw);
const stripeDepth = 11.68 + (12 * 0.76) / 2;
const stripeX = teachingGate.x - stripeDepth * stripeDz;
const stripeZ = teachingGate.z + stripeDepth * stripeDx;
const haiyunZebra: Body = {
  x: stripeX,
  y: terrainHeight(stripeX, stripeZ),
  z: stripeZ,
  dx: stripeDx,
  dz: stripeDz,
  half: 5.47 / 2,
  width: (12 * 0.76 + 0.41) / 2,
};
type Crossing = { entry: number; exit: number; lane: Body; turn?: Body[]; stair?: Body };
const haiyunWindows = new WeakMap<Lane, Crossing[]>();
const shuttleScale = 0.69;
const turnStep = 0.5;
// The campus shuttle turns *along* the stripes and can miss their
// centreline entirely. Find both turns at the gate edge instead. Follow
// the actual wheel tangent until both overhangs have cleared the paint.
function gateTurns(track: Lane): Crossing[] {
  const turns: Crossing[] = [];
  // Leave a walking landing past the last stripe. A shuttle waiting to
  // leave campus must not nose right up to somebody stepping off the road.
  const landing = 2.8;
  const refuge: Body = {
    ...haiyunZebra,
    x: stripeX + (stripeDz * landing) / 2,
    z: stripeZ - (stripeDx * landing) / 2,
    width: haiyunZebra.width + landing / 2,
  };
  const depth = (p: { x: number; z: number }) =>
    (p.z - stripeZ) * stripeDx - (p.x - stripeX) * stripeDz + haiyunZebra.width;
  for (let i = 1; i < track.points.length; i++) {
    const a = track.points[i - 1]!,
      b = track.points[i]!;
    const u = depth(a),
      v = depth(b);
    if (u < 0 === v < 0) continue;
    const s = a.s + ((b.s - a.s) * u) / (u - v);
    const at = (d: number) => coachPose(track, d, shuttleScale);
    if (!overlaps(at(s), haiyunZebra)) continue;
    let entry = s,
      exit = s;
    while (entry > 0 && overlaps(at(entry), refuge, 0.65)) entry -= 0.25;
    while (exit < track.length && overlaps(at(exit), refuge, 0.65)) exit += 0.25;
    const lane = at(exit + 0.9);
    lane.half += 0.9;
    lane.width += 0.16;
    // Reserve the curved exit once the turn is committed. A late walker
    // must not enter beside the front wheels and trap the swinging tail.
    const turn: Body[] = [];
    for (let d = entry; d <= exit + 1.8; d += turnStep) turn.push(at(d));
    turns.push({ entry, exit, lane, turn });
  }
  return turns;
}
// The teaching building's central 4.16 m stair and its approach marker
// straddle two shuttle lanes. Locate each lane on the actual route, since
// neither the inbound nor the return stop is at this crossing.
function stairCrossings(track: Lane): Crossing[] {
  const dx = Math.cos(haiyun.yaw),
    dz = -Math.sin(haiyun.yaw);
  const side = (p: { x: number; z: number }) => (p.x - haiyun.x) * dx + (p.z - haiyun.z) * dz;
  const crossings: Crossing[] = [];
  for (let i = 1; i < track.points.length; i++) {
    const a = track.points[i - 1]!,
      b = track.points[i]!;
    const u = side(a),
      v = side(b);
    if (u < 0 === v < 0) continue;
    const s = a.s + ((b.s - a.s) * u) / (u - v);
    const at = coachPose(track, s, shuttleScale);
    const depth = (at.z - haiyun.z) * dx - (at.x - haiyun.x) * dz;
    if (depth < 0 || depth > haiyun.approach) continue;
    const stair = { ...at, half: 4.16 / 2, width: at.width + 0.16 };
    const edge = stair.half + 0.65 + at.half;
    // Keep room beyond the stair for the tail to clear it, including
    // when another coach is waiting to pick up a passenger.
    const offset = at.half + 0.9;
    const lane = {
      ...stair,
      x: at.x + offset * at.dx,
      z: at.z + offset * at.dz,
      half: stair.half + 0.65 + offset,
    };
    crossings.push({ entry: s - edge, exit: s + edge, lane, stair });
  }
  return crossings;
}
function haiyunCrossings(track: Lane & { line?: Line }) {
  const known = haiyunWindows.get(track);
  if (known) return known;
  if (track.line?.service === "校内") {
    const turns = [...gateTurns(track), ...stairCrossings(track)].sort((a, b) => a.entry - b.entry);
    haiyunWindows.set(track, turns);
    return turns;
  }
  const result: Crossing[] = [];
  haiyunWindows.set(track, result);
  // Also include public through lanes, which have no stop records.

  const across = (p: { x: number; z: number }) =>
    (p.x - stripeX) * stripeDx + (p.z - stripeZ) * stripeDz;
  for (let i = 1; i < track.points.length; i++) {
    const a = track.points[i - 1]!,
      b = track.points[i]!;
    const u = across(a),
      v = across(b);
    if (u < 0 === v < 0) continue;
    const s = a.s + ((b.s - a.s) * u) / (u - v);
    const coach = coachPose(track, s, 1);
    if (!overlaps(coach, haiyunZebra)) continue;
    const heading = coach.dx * stripeDx + coach.dz * stripeDz;
    const cos = Math.abs(heading);
    const sin = Math.abs(coach.dx * stripeDz - coach.dz * stripeDx);
    const center = (stripeX - coach.x) * coach.dx + (stripeZ - coach.z) * coach.dz;
    const edge = haiyunZebra.half * cos + haiyunZebra.width * sin + 0.65;
    // Leave room for the entire coach and its following gap on the far side.
    // The two public lanes are nearly straight here and keep independent queues.
    const far = edge + 2 * coach.half + 1.8;
    const middle = center + (far - edge) / 2;
    // The southern queue faces the turn out of campus. A coach waiting
    // right at the stripe can clip the shuttle's tail swing even though
    // its own bumper is off the paint. Keep the stop itself reachable.
    const turnClearance = heading < 0 ? 0.7 : 0;
    result.push({
      entry: s + center - edge - coach.half - turnClearance,
      exit: s + center + edge + coach.half,
      lane: {
        ...coach,
        x: coach.x + middle * coach.dx,
        z: coach.z + middle * coach.dz,
        half: (far + edge) / 2,
        width: coach.width + 0.16,
      },
    });
  }
  return result;
}

// A ticket can move a coach directly to the east berth. Wait for traffic
// already crossing on that lane before using the space beyond the stripes.
export function haiyunBoardingLane(track: Route, s: number, berth: Body) {
  return haiyunCrossings(track).find(({ exit, lane }) => exit <= s && overlaps(lane, berth))?.lane;
}

function start(bus: Vehicle, s: number) {
  if (bus.motor) bus.braking = false;
  bus.s = bus.previous = s;
  if (!bus.motor) {
    const next = bus.track.calls.findIndex((c) => c.s >= s);
    bus.next = next === -1 ? bus.track.calls.length : next;
  }
  bus.pose = poseAt(bus, s);
  bus.speed = Math.min(6, sample(bus.track, s).speed);
  bus.wait = bus.away = 0;
}
export function destination(bus: Bus) {
  const legs = bus.track.destinations;
  for (let i = legs.length - 1; i > 0; i--) if (bus.s >= legs[i]!.s) return legs[i]!.to;
  return legs[0]!.to;
}
export function untilStop(bus: Vehicle) {
  if (bus.motor) return Infinity;
  const { track, next, s } = bus;
  if (next < track.calls.length) return track.calls[next]!.s - s;
  return track.loop ? track.length + track.calls[0]!.s - s : Infinity;
}

const signs = [0, 1, 2, 3, 4, 6, 8, 10, 12, 14, 16, 18, 21, 24, 28, 32, 36, 40, 44];
// Find the available lane length by following the bend. A straight ray can
// miss a vehicle around a corner or see one on a different road altogether.
function preview(bus: Vehicle, clearance = Infinity) {
  const out = [bus.pose];
  for (let i = 1; i < signs.length; i++) {
    if (signs[i]! > clearance) break;
    out.push(poseAt(bus, bus.s + signs[i]!));
    if (signs[i]! > (bus.speed * bus.speed) / (2 * brake) + 22) break;
  }
  return out;
}
function room(a: Vehicle, plan: Body[], b: Body) {
  let i = 1;
  for (; i < plan.length; i++) if (overlaps(plan[i]!, b, 0.055)) break;
  if (i === plan.length) return Infinity;
  let lo = signs[i - 1]!,
    hi = signs[i]!;
  for (let step = 0; step < 4; step++) {
    const mid = (lo + hi) * 0.5;
    if (overlaps(poseAt(a, a.s + mid), b, 0.055)) hi = mid;
    else lo = mid;
  }
  return lo;
}
function following(space: number, speed: number) {
  // Allow for the leader's braking distance; maintain an extra time gap.
  return Math.sqrt(Math.max(0, speed * speed + 2 * brake * (space - 1.8)) + 0.72 ** 2) - 0.72;
}
const empty: readonly Bus[] = [];
const cell = (n: number) => Math.floor(n / 36);
const reach = 18;
// Measured along the shared 大南校门 loop from its passenger stop.
// Wait on the inbound lane before it crosses the depot exit.
const dananEntry = 110;
const dananExit = 33;
const dananCapacity = 3;
function inDananLoop(stop: number, start: number, end = start) {
  return end > stop - dananEntry && start < stop + dananExit;
}
// The first three crossings occupy 134 to 96.4 m before the stop
// including coach overhang and pedestrian clearance. Once the lead
// vehicle reaches the inner path, the next can use the entry pocket
// at 110 m. Its tail still leaves the westernmost crossing open.
const dananCrossingStart = 135;
const dananCrossingEnd = 96;

type Bend = { entry: number; opposite: number; clear: number; refuge?: number };
// Arc distances from the two teaching stops on the game route. On these
// bends the swept paths meet in more than one place, or extend beyond the
// preview horizon. Include the overhanging mirrors as well as the tail.
// The first inbound queue stops upstream of the public zengBack berth.
function shuttleBends(track: Route): Bend[] {
  const out = track.calls.find((c) => c.id === "teaching");
  const back = track.calls.find((c) => c.id === "teachingBack");
  if (!out || !back) return [];
  const bends: Bend[] = [];
  for (const [a, b, c, d, refuge] of [
    [-104, -51, 66, 118],
    // At the teaching bend the mirrors clear both lanes for a short
    // interval between the two turns, even after missing the entry.
    [56, 97, -86, -42, 81.5],
    [163, 185, -164, -147],
    [292, 327, -312, -280],
    [510, 609, -594, -487],
  ] as const) {
    bends.push(
      {
        entry: out.s + a,
        opposite: back.s + c,
        clear: back.s + d,
        refuge: refuge === undefined ? undefined : out.s + refuge,
      },
      { entry: back.s + c, opposite: out.s + a, clear: out.s + b },
    );
  }
  return bends;
}

// Simulation density only. Each direction shares the same vehicle pool.
// The larger opening schedule is also the reference for the phase of
// subsequent lines, so removing a bus doesn't restart unrelated routes.
export const fullService = (line: Line) =>
  line.service === "常规" || line.service === "校内" ? 3 : 2;
// Reduce short or overlapping services first. The five single-terminal
// segments still run their visible journey. All bookable services retain
// at least two vehicles, including those with only one bookable stop.
function normalService(line: Line) {
  if (["32", "B9", "B100", "J105", "鹭岛观光夜游线"].includes(line.number)) return 1;
  return ["71", "100", "198", "759快线"].includes(line.number) ? 2 : fullService(line);
}

export class Fleet {
  readonly buses: Bus[] = [];
  readonly cars: StreetCar[] = [];
  readonly vehicles: Vehicle[];
  private remaining = 0;
  private indexed = false;
  private readonly cells = new Map<number, Vehicle[]>();
  private readonly free: Vehicle[][] = [];

  // One fleet pose serves several physics steps. Cover the largest
  // pedestrian look-ahead in every adjacent cell, preserving bus order.
  // The caller still tests the precise footprint and road elevation.
  nearby(x: number, z: number, radius: number): readonly Bus[] {
    const list = this.nearbyVehicles(x, z, radius);
    return this.cars.length ? list.filter((v): v is Bus => !v.motor) : (list as readonly Bus[]);
  }
  nearbyVehicles(x: number, z: number, radius: number): readonly Vehicle[] {
    if (radius > reach) return this.vehicles;
    if (!this.indexed) {
      for (const list of this.cells.values()) {
        list.length = 0;
        this.free.push(list);
      }
      this.cells.clear();
      for (const bus of this.vehicles) {
        if (bus.away) continue;
        const p = bus.pose;
        const pad = reach + 0.001;
        for (let i = cell(p.x - pad); i <= cell(p.x + pad); i++)
          for (let j = cell(p.z - pad); j <= cell(p.z + pad); j++) {
            const key = 8192 * i + j;
            const list = this.cells.get(key);
            if (list) list.push(bus);
            else {
              const first = this.free.pop() ?? [];
              first.push(bus);
              this.cells.set(key, first);
            }
          }
      }
      this.indexed = true;
    }
    return this.cells.get(8192 * cell(x) + cell(z)) ?? empty;
  }
  invalidatePositions() {
    this.indexed = false;
  }
  // Pairwise yielding alone can produce a circular wait between three
  // turning vehicles. Give a single approaching vehicle priority until its
  // tail has cleared each short, busy intersection. Radii include overhang.
  private junctions = [
    [-1292, -126, 14],
    [-1030, -644, 16],
    // Keep both approaches to Liaochuantou under a single priority rule.
    [-1776, -638, 37],
    [993, 270, 23],
  ].map(([x, z, r]) => ({ x: x!, z: z!, r: r!, owner: -1, age: new Map<number, number>() }));
  private readonly dananStops = new Map<Lane, number>();
  private readonly bends = new Map<Lane, Bend[]>();
  constructor(
    routes: Route[],
    bodies: Body[] = [],
    traffic: TrafficLane[] = [],
    service = normalService,
  ) {
    for (const route of routes) {
      const call = route.calls.find((c) => c.id === "south");
      if (call) this.dananStops.set(route, call.s);
      if (route.line.service === "校内") this.bends.set(route, shuttleBends(route));
    }
    const lines = new Set(routes.map((r) => r.line));
    let phase = lines.size;
    for (const line of lines) {
      if (line.service === "限行绕行") continue;
      const runs = routes.filter((r) => r.line === line);
      const count = service(line);
      for (let j = 0; j < count; j++) {
        const index = this.buses.length;
        const run = j % runs.length,
          track = runs[run]!;
        const scale = line.service === "校内" ? shuttleScale : 1;
        const bus: Bus = {
          index,
          runs,
          run,
          track,
          scale,
          calls: 0,
          trips: 0,
          s: 0,
          previous: 0,
          speed: 0,
          next: 0,
          wait: 0,
          away: 0,
          pose: coachPose(track, 0, scale),
        };
        const spaced =
          (Math.floor(j / runs.length) + 0.19 + ((phase * 0.61803398875) % 0.64)) /
          Math.ceil((count - run) / runs.length);
        // With just one call and one coach, re-spacing across the whole
        // track can leave the entire first trip without a stop. Keep the
        // original inbound slot in that case, including when avoiding a
        // blocked spawn. Lines with another coach or call keep their phase.
        const onlyStop =
          count === 1 && !track.loop && track.calls.length === 1 ? track.calls[0]!.s : 0;
        const offset = spaced * track.length;
        const initial = onlyStop && offset >= onlyStop ? offset / fullService(line) : offset;
        for (let n = 0; n < 100; n++) {
          start(bus, (initial + n * 21) % (onlyStop || track.length));
          if (
            !haiyunCrossings(track).some(({ entry, exit }) => bus.s >= entry && bus.s <= exit) &&
            !this.buses.some((b) => overlaps(b.pose, bus.pose, 5)) &&
            !bodies.some((b) => overlaps(b, bus.pose, 5))
          )
            break;
        }
        this.buses.push(bus);
      }
      // Preserve the phase of later lines as earlier lines shed buses.
      phase += fullService(line);
    }
    this.vehicles = traffic.length ? [...this.buses] : this.buses;
    for (const { track, motor, color, offset } of traffic) {
      const index = this.vehicles.length;
      const car: StreetCar = {
        track,
        motor,
        color,
        braking: false,
        index,
        scale: motor.height / 3.36,
        s: 0,
        previous: 0,
        speed: 0,
        wait: 0,
        away: 0,
        trips: 0,
        pose: streetPose(track, 0, motor),
      };
      for (let n = 0; n < 60; n++) {
        start(car, (track.length * offset + n * 23) % track.length);
        if (
          !haiyunCrossings(track).some((c) => car.s >= c.entry && car.s <= c.exit) &&
          !this.vehicles.some((v) => !v.away && overlaps(v.pose, car.pose, 8)) &&
          !bodies.some((b) => overlaps(b, car.pose, 6))
        )
          break;
        car.away = 2;
      }
      this.cars.push(car);
      this.vehicles.push(car);
    }
  }
  blocksPoint(x: number, z: number, radius: number, height: number) {
    // A walker must leave room for a turned shoulder and the same
    // clearance used by room(). Otherwise stepping against the side of
    // a moving vehicle can stop the vehicle and the walker indefinitely.
    const walking = height === 0 && radius >= 0.34;
    const r = walking ? Math.max(radius, walkingClearance) : radius;
    const gate = walking && Math.abs(x - stripeX) < 14 && Math.abs(z - stripeZ) < 14;
    const school = walking && Math.abs(x - haiyun.x) < 6 && Math.abs(z - haiyun.z) < 12;
    let y: number | undefined;
    for (const v of this.nearbyVehicles(x, z, gate || school ? reach : 7 + r)) {
      if (v.away) continue;
      if (gate || school) {
        for (const c of haiyunCrossings(v.track)) {
          if (v.s <= c.entry || v.s > c.exit) continue;
          if (c.stair) {
            if (atFeet(c.stair, x - c.stair.x, z - c.stair.z, r)) return true;
            continue;
          }
          if (!gate) continue;
          if (!c.turn) {
            // A departing coach or a through car may still be slow enough
            // for someone to step directly in front of it. Only guard that
            // lane on the stripes, leaving the opposite lane and kerb free.
            if (
              atFeet(haiyunZebra, x - stripeX, z - stripeZ, r + 0.3) &&
              atFeet(c.lane, x - c.lane.x, z - c.lane.z, r)
            )
              return true;
            continue;
          }
          for (let i = Math.floor((v.s - c.entry) / turnStep); i < c.turn.length; i++) {
            const body = c.turn[i]!;
            if (atFeet(body, x - body.x, z - body.z, r + 0.09)) return true;
          }
        }
      }
      if (Math.abs(v.pose.x - x) > 7 + r || Math.abs(v.pose.z - z) > 7 + r) continue;
      y ??= terrainHeight(x, z) + height;
      if (coachGap(v, x, y, z, r, height > 0) < 0) return true;
    }
    return false;
  }
  blocksCar(x: number, z: number, yaw: number, model: CarModel = "gt3") {
    let car: Body | undefined;
    for (const bus of this.nearbyVehicles(x, z, 9)) {
      if (bus.away || Math.abs(bus.pose.x - x) > 9 || Math.abs(bus.pose.z - z) > 9) continue;
      car ??= carBody(x, z, yaw, model);
      if (overlaps(bus.pose, car, 0.06)) return true;
    }
    return false;
  }
  get fraction() {
    return this.remaining / period;
  }
  advance(dt: number, bodies: Body[] | (() => Body[]) = [], holdDananEntry = false) {
    this.remaining += dt;
    if (this.remaining < period) return;
    const obstacles = typeof bodies === "function" ? bodies() : bodies;
    this.invalidatePositions();
    while (this.remaining >= period) {
      this.remaining -= period;
      this.step(obstacles, holdDananEntry);
    }
  }
  private step(bodies: Body[], holdDananEntry: boolean) {
    const vehicles = this.vehicles;
    const plans: (Body[] | undefined)[] = [];
    const speeds: number[] = [],
      clearance: number[] = [];
    // Keep room for a coach to leave even when the berth has been blocked.
    // A queue around the whole loop otherwise closes on its own tail.
    let inside = 0;
    let crossingBusy = false;
    for (const vehicle of vehicles) {
      // Snapshot the last completed tick for all coaches before deciding
      // either end of a narrow road. Door time never gives priority.
      if (!vehicle.motor)
        vehicle.queued =
          vehicle.away || vehicle.wait || vehicle.previous !== vehicle.s
            ? 0
            : (vehicle.queued ?? 0) + 1;
      const stop = this.dananStops.get(vehicle.track);
      if (stop === undefined || vehicle.away) continue;
      if (inDananLoop(stop, vehicle.s)) inside++;
      if (vehicle.s > stop - dananCrossingStart && vehicle.s < stop - dananCrossingEnd)
        crossingBusy = true;
    }
    let playerCrossing: boolean | undefined;
    for (const a of vehicles) {
      a.previous = a.s;
      if (a.away > 0 || a.wait > 0) continue;
      const stop = untilStop(a);
      speeds[a.index] = Math.min(sample(a.track, a.s).speed, Math.sqrt(2 * brake * stop));
      // A coach already on the crossing still yields through the regular collision checks.
      const crossing = haiyunCrossings(a.track).find(
        ({ entry }) => entry >= a.s && entry - a.s <= 44,
      );
      if (
        crossing &&
        ((crossing.stair
          ? bodies.some((p) => p.footRadius && overlaps(crossing.stair!, p, 0.35))
          : (playerCrossing ??= bodies.some(
              (p) => p.footRadius && overlaps(haiyunZebra, p, 0.65),
            ))) ||
          (crossing.turn &&
            bodies.some((p) => p.footRadius && crossing.turn!.some((b) => overlaps(b, p, 0.3)))) ||
          bodies.some((p) => overlaps(crossing.lane, p)) ||
          vehicles.some((b) => b !== a && !b.away && overlaps(crossing.lane, b.pose)))
      ) {
        const distance = crossing.entry - a.s;
        clearance[a.index] = distance;
        speeds[a.index] = Math.min(speeds[a.index]!, Math.sqrt(2 * brake * distance));
      }
      const danan = this.dananStops.get(a.track);
      if (danan !== undefined) {
        // Keep a second arrival off the crossings while the first
        // clears them. A coach already entering must be able to leave.
        const before = danan - dananCrossingStart - a.s;
        const distance =
          crossingBusy && before >= 0
            ? before
            : holdDananEntry || inside >= dananCapacity
              ? danan - dananEntry - a.s
              : Infinity;
        if (distance >= 0 && distance <= 44) {
          clearance[a.index] = Math.min(clearance[a.index] ?? Infinity, distance);
          speeds[a.index] = Math.min(speeds[a.index]!, Math.sqrt(2 * brake * distance));
        }
      }
      if (!a.motor) {
        const distance = passingLimit(a, this.buses);
        if (distance < Infinity) {
          clearance[a.index] = Math.min(clearance[a.index] ?? Infinity, distance);
          speeds[a.index] = Math.min(speeds[a.index]!, Math.sqrt(2 * brake * distance));
        }
      }
      // Decide before either coach enters. Once a coach is in the bend,
      // let it leave before admitting the opposite direction. Pedestrians,
      // crossing exits and normal car-following still constrain both.
      const bends = this.bends.get(a.track);
      if (bends)
        for (const bend of bends) {
          // If both coaches are already in the bend, use the remaining
          // passing place. Never reverse or move a coach off its path.
          const entered = a.s > bend.entry;
          const distance = (entered ? (bend.refuge ?? bend.entry) : bend.entry) - a.s;
          if (distance < 0 || distance > 22) continue;
          // A walker already on the stripes also needs this earlier
          // queue. Waiting at the paint would occupy the public berth.
          const occupied = crossing?.turn && playerCrossing;
          const oncoming = this.buses.some((b) => {
            if (b === a || b.away || b.track !== a.track || b.s >= bend.clear) return false;
            if (entered) return b.s > bend.opposite;
            const other = bend.opposite - b.s;
            return other < distance || (other === distance && b.index < a.index);
          });
          if (!occupied && !oncoming) continue;
          clearance[a.index] = Math.min(clearance[a.index] ?? Infinity, distance);
          speeds[a.index] = Math.min(speeds[a.index]!, Math.sqrt(2 * brake * distance));
        }
    }
    for (const junction of this.junctions) {
      let nearest = Infinity,
        candidate = -1;
      const approaching: { i: number; d: number }[] = [];
      for (const vehicle of vehicles) {
        if (vehicle.away) continue;
        const p = vehicle.pose,
          x = junction.x - p.x,
          z = junction.z - p.z;
        if (Math.abs(x) > 60 || Math.abs(z) > 60) continue;
        const d = Math.hypot(x, z) - junction.r;
        if (d > 42 || (d >= -5 && x * p.dx + z * p.dz <= 0)) continue;
        if (d > 0 && Math.abs(x * p.dz - z * p.dx) > junction.r + 4) continue;
        const age = d > 2 ? 0 : (junction.age.get(vehicle.index) ?? 0) + period;
        junction.age.set(vehicle.index, age);
        const priority = vehicle.index === junction.owner && d < 5 ? -100 : d - Math.min(9, age);
        if (priority < nearest) {
          nearest = priority;
          candidate = vehicle.index;
        }
        if (d >= 0) approaching.push({ i: vehicle.index, d });
      }
      junction.owner = candidate;
      for (const { i, d } of approaching)
        if (i !== candidate) {
          clearance[i] = Math.min(clearance[i] ?? Infinity, d);
          speeds[i] = Math.min(speeds[i]!, Math.sqrt(2 * brake * Math.max(0, d - 0.7)));
        }
    }
    const look = (vehicle: Vehicle) =>
      (plans[vehicle.index] ??= preview(vehicle, clearance[vehicle.index]));
    const yieldTo = (a: Vehicle, b: Body, v: number) => {
      if (a.wait || a.away) return;
      const gap = room(a, look(a), b);
      speeds[a.index] = Math.min(speeds[a.index]!, Math.max(0, following(gap, v)));
    };
    for (const a of vehicles) {
      if (a.away) continue;
      const p = a.pose;
      for (const b of bodies)
        if (Math.abs(p.x - b.x) < 57 && Math.abs(p.z - b.z) < 57) yieldTo(a, b, 0);
      for (let i = 0; i < a.index; i++) {
        const b = vehicles[i]!,
          q = b.pose;
        if (
          b.away ||
          Math.abs(p.x - q.x) > 57 ||
          Math.abs(p.z - q.z) > 57 ||
          Math.abs(p.y - q.y) > 7
        )
          continue;
        const pa = look(a),
          pb = look(b);
        // Reserve the entire shared patch before either front enters it. In a
        // tight turn the first point of conflict for the other driver can be
        // several metres earlier than the crossing of the two centrelines.
        let u = Infinity,
          v = Infinity;
        for (let j = 0; j < pa.length; j++) {
          for (let k = 0; k < pb.length && (j < u || k < v); k++) {
            if (!overlaps(pa[j]!, pb[k]!, 0.075)) continue;
            u = Math.min(u, j);
            v = Math.min(v, k);
            break;
          }
        }
        if (!Number.isFinite(u)) continue;
        const behind = u > v || (u === v && a.speed <= b.speed);
        const loser = behind ? a : b,
          winner = behind ? b : a;
        const at = behind ? u : v;
        const lateral = (p.x - q.x) * q.dz - (p.z - q.z) * q.dx;
        const followingLane =
          p.dx * q.dx + p.dz * q.dz > 0.996 && Math.abs(lateral) < 0.4 && (u === 0 || v === 0);
        if (!followingLane) {
          // Keep the whole swept envelope free, including the rear overhang as
          // it swings in the opposite direction to the vehicle nose.
          clearance[loser.index] = Math.min(
            clearance[loser.index] ?? Infinity,
            signs[Math.max(0, at - 1)]!,
          );
        }
        const space = followingLane
          ? room(loser, look(loser), winner.pose)
          : signs[Math.max(0, at - 1)]!;
        const limit = following(space, followingLane ? winner.speed : 0);
        speeds[loser.index] = Math.min(speeds[loser.index]!, Math.max(0, limit));
      }
    }
    for (const a of vehicles) {
      if (a.away > 0) {
        a.away = Math.max(0, a.away - period);
        if (!a.away) {
          const candidate = poseAt(a, 0);
          if (
            vehicles.some((b) => b !== a && !b.away && overlaps(b.pose, candidate, 5)) ||
            bodies.some((b) => overlaps(b, candidate, 5))
          )
            a.away = 1;
          else start(a, 0);
        }
        continue;
      }
      if (a.wait > 0) {
        a.wait = Math.max(0, a.wait - period);
        continue;
      }
      const { track } = a;
      const goal = speeds[a.index] ?? maxSpeed;
      const v = Math.min(a.speed + 1.33 * period, Math.max(a.speed - 2.65 * period, goal));
      if (a.motor) a.braking = v < a.speed - 0.025;
      const stop = untilStop(a);
      const delta = Math.min(stop, clearance[a.index] ?? Infinity, (a.speed + v) * period * 0.5);
      const pose = poseAt(a, a.s + delta);
      // On the tight Danan loop the tail can swing into a stationary
      // walker between preview samples. Preserve the same turning room
      // as blocksPoint so the walker can still step away.
      const south = this.dananStops.get(track);
      const turn =
        south !== undefined && inDananLoop(south, a.s, a.s + delta)
          ? { pose, scale: a.scale, speed: v, away: 0 }
          : undefined;
      if (
        vehicles.some((b) => b !== a && !b.away && overlaps(pose, b.pose, 0.02)) ||
        bodies.some(
          (b) =>
            overlaps(pose, b, 0.02) ||
            (turn && b.footRadius && coachGap(turn, b.x, b.y, b.z, walkingClearance, false) < 0),
        )
      ) {
        a.speed = 0;
        continue;
      }
      a.s += delta;
      a.pose = pose;
      a.speed = v;
      if (a.s >= track.length) {
        a.trips++;
        if (a.motor) {
          // Off-map until the entry lane and the player's position are clear.
          a.previous = a.s = 0;
          a.speed = 0;
          a.away = 12 + ((a.index * 17) % 23);
          continue;
        }
        if (track.loop) {
          a.s -= track.length;
          a.previous -= track.length;
          a.next = 0;
        } else {
          a.run = (a.run + 1) % a.runs.length;
          a.track = a.runs[a.run]!;
          // A short return segment may end before the last outbound stop.
          // Reset its arc length, wheel tangent and stop index together.
          start(a, 0);
          a.speed = 0;
          // Keep the first layover and its range. Complement the delay
          // on the return leg so one coach cannot gain every round.
          const delay = (a.index * 17) % 31;
          a.away = (track.length < 1000 ? 65 : 22) + (a.trips % 2 ? delay : 30 - delay);
          continue;
        }
      }
      if (!a.motor && delta === stop) {
        const call = a.track.calls[a.next++]!;
        a.s = call.s;
        a.calls++;
        // Rotate the original dwell times across trips for the same reason.
        a.wait =
          (["south", "yard", "flats", "gym", "student"].includes(call.id) ? 9 : 5) +
          ((a.index + a.trips) % 3) * 0.6;
        a.speed = 0;
      }
    }
  }
}
