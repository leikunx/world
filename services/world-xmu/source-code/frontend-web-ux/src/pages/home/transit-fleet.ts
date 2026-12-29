import type { CarModel } from "../../../../backend-service/save";
import { carBounds } from "./cars";
import { teachingGate } from "./east-plan";
import { terrainHeight } from "./relief";
import { sample, type Route } from "./transit-path";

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
export type Bus = {
  runs: Route[];
  run: number;
  track: Route;
  s: number;
  previous: number;
  speed: number;
  next: number;
  wait: number;
  away: number;
  scale: number;
  pose: Body;
  index: number;
  calls: number;
  trips: number;
};
const period = 0.1;
const maxSpeed = 12.2;
const brake = 1.9;
export function coachPose(track: Route, s: number, scale: number): Body {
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
    width: 0.32,
    half: biking ? 1.15 : 0.32,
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
  if (
    Math.abs(a.y - b.y) > 3.4 ||
    Math.abs(x) > a.half + b.half + 1 + pad ||
    Math.abs(z) > a.half + b.half + 1 + pad
  )
    return false;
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
type Crossing = { entry: number; exit: number; lane: Body };
const haiyunWindows = new WeakMap<Route, Crossing[]>();
function haiyunCrossings(track: Route) {
  const known = haiyunWindows.get(track);
  if (known) return known;
  const result: Crossing[] = [];
  haiyunWindows.set(track, result);
  if (!track.calls.some((c) => c.id === "zeng" || c.id === "zengBack")) return result;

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
    const cos = Math.abs(coach.dx * stripeDx + coach.dz * stripeDz);
    const sin = Math.abs(coach.dx * stripeDz - coach.dz * stripeDx);
    const center = (stripeX - coach.x) * coach.dx + (stripeZ - coach.z) * coach.dz;
    const edge = haiyunZebra.half * cos + haiyunZebra.width * sin + 0.65;
    // Leave room for the entire coach and its following gap on the far side.
    // The two public lanes are nearly straight here and keep independent queues.
    const far = edge + 2 * coach.half + 1.8;
    const middle = center + (far - edge) / 2;
    result.push({
      entry: s + center - edge - coach.half,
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

function start(bus: Bus, s: number) {
  bus.s = bus.previous = s;
  const next = bus.track.calls.findIndex((c) => c.s >= s);
  bus.next = next === -1 ? bus.track.calls.length : next;
  bus.pose = coachPose(bus.track, s, bus.scale);
  bus.speed = Math.min(6, sample(bus.track, s).speed);
  bus.wait = bus.away = 0;
}
export function destination(bus: Bus) {
  const legs = bus.track.destinations;
  for (let i = legs.length - 1; i > 0; i--) if (bus.s >= legs[i]!.s) return legs[i]!.to;
  return legs[0]!.to;
}
export function untilStop(bus: Bus) {
  const { track, next, s } = bus;
  if (next < track.calls.length) return track.calls[next]!.s - s;
  return track.loop ? track.length + track.calls[0]!.s - s : Infinity;
}

const signs = [0, 1, 2, 3, 4, 6, 8, 10, 12, 14, 16, 18, 21, 24, 28, 32, 36, 40, 44];
// Find the available lane length by following the bend. A straight ray can
// miss a vehicle around a corner or see one on a different road altogether.
function preview(bus: Bus, clearance = Infinity) {
  const out = [bus.pose];
  for (let i = 1; i < signs.length; i++) {
    if (signs[i]! > clearance) break;
    out.push(coachPose(bus.track, bus.s + signs[i]!, bus.scale));
    if (signs[i]! > (bus.speed * bus.speed) / (2 * brake) + 22) break;
  }
  return out;
}
function room(a: Bus, plan: Body[], b: Body) {
  let i = 1;
  for (; i < plan.length; i++) if (overlaps(plan[i]!, b, 0.055)) break;
  if (i === plan.length) return Infinity;
  let lo = signs[i - 1]!,
    hi = signs[i]!;
  for (let step = 0; step < 4; step++) {
    const mid = (lo + hi) * 0.5;
    if (overlaps(coachPose(a.track, a.s + mid, a.scale), b, 0.055)) hi = mid;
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
export class Fleet {
  readonly buses: Bus[] = [];
  private remaining = 0;
  private indexed = false;
  private readonly cells = new Map<number, Bus[]>();
  private readonly free: Bus[][] = [];

  // One fleet pose serves several physics steps. Cover the largest
  // pedestrian look-ahead in every adjacent cell, preserving bus order.
  // The caller still tests the precise footprint and road elevation.
  nearby(x: number, z: number, radius: number): readonly Bus[] {
    if (radius > reach) return this.buses;
    if (!this.indexed) {
      for (const list of this.cells.values()) {
        list.length = 0;
        this.free.push(list);
      }
      this.cells.clear();
      for (const bus of this.buses) {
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
    [-1776, -626, 30],
    [993, 270, 23],
  ].map(([x, z, r]) => ({ x: x!, z: z!, r: r!, owner: -1, age: new Map<number, number>() }));
  private readonly dananStops = new Map<Route, number>();
  constructor(routes: Route[], bodies: Body[] = []) {
    for (const route of routes) {
      const call = route.calls.find((c) => c.id === "south");
      if (call) this.dananStops.set(route, call.s);
    }
    const lines = new Set(routes.map((r) => r.line));
    for (const line of lines) {
      if (line.service === "限行绕行") continue;
      const runs = routes.filter((r) => r.line === line);
      const count = line.service === "常规" || line.service === "校内" ? 3 : 2;
      for (let j = 0; j < count; j++) {
        const index = this.buses.length;
        const run = j % runs.length,
          track = runs[run]!;
        const scale = line.service === "校内" ? 0.69 : 1;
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
          (Math.floor(j / runs.length) +
            0.19 +
            (((lines.size + index - j) * 0.61803398875) % 0.64)) /
          Math.ceil((count - run) / runs.length);
        for (let n = 0; n < 100; n++) {
          start(bus, (spaced * track.length + n * 21) % track.length);
          if (
            !haiyunCrossings(track).some(({ entry, exit }) => bus.s >= entry && bus.s <= exit) &&
            !this.buses.some((b) => overlaps(b.pose, bus.pose, 5)) &&
            !bodies.some((b) => overlaps(b, bus.pose, 5))
          )
            break;
        }
        this.buses.push(bus);
      }
    }
  }
  blocksCar(x: number, z: number, yaw: number, model: CarModel = "gt3") {
    let car: Body | undefined;
    for (const bus of this.nearby(x, z, 9)) {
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
    const buses = this.buses;
    const plans: (Body[] | undefined)[] = [];
    const speeds: number[] = [],
      clearance: number[] = [];
    // Keep room for a coach to leave even when the berth has been blocked.
    // A queue around the whole loop otherwise closes on its own tail.
    let inside = 0;
    for (const bus of buses) {
      const stop = this.dananStops.get(bus.track);
      if (stop !== undefined && !bus.away && bus.s > stop - dananEntry && bus.s < stop + dananExit)
        inside++;
    }
    let playerCrossing: boolean | undefined;
    for (const a of buses) {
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
        ((playerCrossing ??= bodies.some((p) => p.footRadius && overlaps(haiyunZebra, p, 0.65))) ||
          bodies.some((p) => overlaps(crossing.lane, p)) ||
          buses.some((b) => b !== a && !b.away && overlaps(crossing.lane, b.pose)))
      ) {
        const distance = crossing.entry - a.s;
        clearance[a.index] = distance;
        speeds[a.index] = Math.min(speeds[a.index]!, Math.sqrt(2 * brake * distance));
      }
      const danan = this.dananStops.get(a.track);
      if ((holdDananEntry || inside >= dananCapacity) && danan !== undefined) {
        const distance = danan - dananEntry - a.s;
        if (distance >= 0 && distance <= 44) {
          clearance[a.index] = distance;
          speeds[a.index] = Math.min(speeds[a.index]!, Math.sqrt(2 * brake * distance));
        }
      }
    }
    for (const junction of this.junctions) {
      let nearest = Infinity,
        candidate = -1;
      const approaching: { i: number; d: number }[] = [];
      for (const bus of buses) {
        if (bus.away) continue;
        const p = bus.pose,
          x = junction.x - p.x,
          z = junction.z - p.z;
        if (Math.abs(x) > 60 || Math.abs(z) > 60) continue;
        const d = Math.hypot(x, z) - junction.r;
        if (d > 42 || (d >= -5 && x * p.dx + z * p.dz <= 0)) continue;
        if (d > 0 && Math.abs(x * p.dz - z * p.dx) > junction.r + 4) continue;
        const age = d > 2 ? 0 : (junction.age.get(bus.index) ?? 0) + period;
        junction.age.set(bus.index, age);
        const priority = bus.index === junction.owner && d < 5 ? -100 : d - Math.min(9, age);
        if (priority < nearest) {
          nearest = priority;
          candidate = bus.index;
        }
        if (d >= 0) approaching.push({ i: bus.index, d });
      }
      junction.owner = candidate;
      for (const { i, d } of approaching)
        if (i !== candidate) {
          clearance[i] = Math.min(clearance[i] ?? Infinity, d);
          speeds[i] = Math.min(speeds[i]!, Math.sqrt(2 * brake * Math.max(0, d - 0.7)));
        }
    }
    const look = (bus: Bus) => (plans[bus.index] ??= preview(bus, clearance[bus.index]));
    const yieldTo = (a: Bus, b: Body, v: number) => {
      if (a.wait || a.away) return;
      const gap = room(a, look(a), b);
      speeds[a.index] = Math.min(speeds[a.index]!, Math.max(0, following(gap, v)));
    };
    for (const a of buses) {
      if (a.away) continue;
      const p = a.pose;
      for (const b of bodies)
        if (Math.abs(p.x - b.x) < 57 && Math.abs(p.z - b.z) < 57) yieldTo(a, b, 0);
      for (let i = 0; i < a.index; i++) {
        const b = buses[i]!,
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
          // it swings in the opposite direction to the bus nose.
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
    for (const a of buses) {
      if (a.away > 0) {
        a.away = Math.max(0, a.away - period);
        if (!a.away) {
          const candidate = coachPose(a.track, 0, a.scale);
          if (
            buses.some((b) => b !== a && !b.away && overlaps(b.pose, candidate, 5)) ||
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
      const stop = untilStop(a);
      const delta = Math.min(stop, clearance[a.index] ?? Infinity, (a.speed + v) * period * 0.5);
      const pose = coachPose(track, a.s + delta, a.scale);
      if (
        buses.some((b) => b !== a && !b.away && overlaps(pose, b.pose, 0.02)) ||
        bodies.some((b) => overlaps(pose, b, 0.02))
      ) {
        a.speed = 0;
        continue;
      }
      a.s += delta;
      a.pose = pose;
      a.speed = v;
      if (a.s >= track.length) {
        a.trips++;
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
          a.away = (track.length < 1000 ? 65 : 22) + ((a.index * 17) % 31);
          continue;
        }
      }
      if (delta === stop) {
        const call = track.calls[a.next++]!;
        a.s = call.s;
        a.calls++;
        a.wait =
          (["south", "yard", "flats", "gym", "student"].includes(call.id) ? 9 : 5) +
          (a.index % 3) * 0.6;
        a.speed = 0;
      }
    }
  }
}
