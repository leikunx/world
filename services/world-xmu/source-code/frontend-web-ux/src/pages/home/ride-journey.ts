import {
  coachPose,
  haiyunBoardingLane,
  overlaps,
  playerBody,
  untilStop,
  type Body,
  type Bus,
} from "./transit-fleet";
import type { Call, Route } from "./transit-path";
import type { PlatformId } from "./transit-stops";
import type { Point } from "./game";

export type Leg = {
  route: Route;
  from: Call;
  next: Call;
  distance: number;
};

function following(r: Route, i: number) {
  return r.calls[i] ?? (r.loop ? r.calls[0] : undefined);
}

// Routes can be two disconnected pieces of the same line. Never connect
// the departure of the other piece to the end of the visible road.
export function directions(routes: Route[], id: PlatformId) {
  const result: Leg[] = [];
  for (const route of routes) {
    if (route.line.service === "限行绕行") continue;
    for (const [i, from] of route.calls.entries()) {
      if (from.id !== id) continue;
      const next = following(route, i + 1);
      if (!next) continue;
      const distance = next.s - from.s + (next.s <= from.s ? route.length : 0);
      result.push({ route, from, next, distance });
    }
  }
  return result;
}

export function stoppedAt(leg: Leg, buses: Bus[]) {
  return buses.find(
    (b) =>
      !b.away &&
      b.track === leg.route &&
      b.wait > 0 &&
      b.speed === 0 &&
      b.track.calls[b.next - 1] === leg.from,
  );
}

export type DepartureIssue = "no-coach" | "queue" | "parked-car" | "player" | "pedestrian";

const approachStart = -5;
const pulloutEnd = 12;
const laneMargin = 0.13;

// Reopening a ticket can select any line at this platform. Use the same
// coach positions as the departure guard. The walker can turn to the
// timetable after stopping, so allow for the diagonal as well as the feet.
export function waitingRadius(point: Point, legs: Leg[], buses: Bus[]) {
  const person = playerBody({ ...point, yaw: 0 }, 0, false);
  const reach =
    Math.max(person.footRadius ?? 0, Math.hypot(person.half, person.width)) + laneMargin;
  let radius = 0.4;
  for (const { route, from } of legs) {
    const bus = buses.find((b) => b.runs.includes(route));
    if (!bus) continue;
    for (let d = approachStart; d <= pulloutEnd; d++) {
      const b = coachPose(route, from.s + d, bus.scale);
      const x = point.x - b.x,
        z = point.z - b.z;
      // Separation on either coach axis is sufficient for every heading.
      const gap = Math.max(
        Math.abs(x * b.dx + z * b.dz) - b.half,
        Math.abs(z * b.dx - x * b.dz) - b.width,
      );
      radius = Math.min(radius, gap - reach);
      if (radius <= 0) return 0;
    }
  }
  return radius;
}

type DepartureTraffic = {
  bodies: () => Body[];
  traffic?: readonly { pose: Body; away: number }[];
  advance: (holdDananEntry: boolean) => void;
  moved?: () => void;
  fixed?: { car: Body; player?: Body };
  blocked?: (issue: DepartureIssue) => void;
};

// The ticket skips to a departure at an empty berth. Keep the same fleet,
// run and platform as ordinary service. A coach already here always wins.
// While the berth is in use, let the other bus (and people) clear it first.
export function* findDeparture(
  leg: Leg,
  buses: Bus[],
  traffic: DepartureTraffic,
): Generator<number, Bus | undefined> {
  const { route, from } = leg;
  const eligible = buses.filter((b) => b.runs.includes(route));
  if (!eligible.length) {
    traffic.blocked?.("no-coach");
    return;
  }
  const here = stoppedAt(leg, buses);
  const scale = eligible[0]!.scale;
  const pose = coachPose(route, from.s, scale);
  const approach = from.id === "zeng" ? haiyunBoardingLane(route, from.s, pose) : undefined;
  if (traffic.fixed) {
    const { car, player } = traffic.fixed;
    const blocksLane = (body: Body, start: number) => {
      for (let d = start; d <= pulloutEnd; d++)
        if (overlaps(body, coachPose(route, from.s + d, scale), laneMargin)) return true;
      return false;
    };
    // At an arrived coach, the passenger boards before it pulls out. A
    // parked car remains in the lane after boarding and can still block it.
    if (
      player &&
      (here ? overlaps(player, here.pose, laneMargin) : blocksLane(player, approachStart))
    ) {
      traffic.blocked?.("player");
      return;
    }
    if (blocksLane(car, here ? 0 : approachStart)) {
      traffic.blocked?.("parked-car");
      return;
    }
  }
  if (here) return here;
  // Hold new arrivals outside the depot while the other lines leave the
  // shared berth. The hold ends as soon as the ticket search ends.
  const danan = from.id === "south";
  const budget = danan ? 1800 : 900;
  const distance = (b: Bus) =>
    b.track !== route
      ? Infinity
      : b.s <= from.s
        ? from.s - b.s
        : route.loop
          ? from.s + route.length - b.s
          : Infinity;
  const pedestrians = () => traffic.bodies().some((b) => overlaps(b, pose, laneMargin));
  for (let tick = 0; tick <= budget; tick++) {
    const here = stoppedAt(leg, buses);
    if (here) return here;
    const inBerth = (b: Pick<Bus, "pose" | "away">) =>
      !b.away && (overlaps(b.pose, pose, 0.7) || (approach && overlaps(b.pose, approach)));
    const occupied = buses.some(inBerth) || traffic.traffic?.some(inBerth);
    if (!occupied && !pedestrians()) {
      // A coach already close to the platform finishes braking before
      // boarding. Use the next eligible coach once the berth has cleared.
      const next = eligible.reduce((a, b) => (distance(a) <= distance(b) ? a : b));
      if (next.track !== route || next.s > from.s) next.trips++;
      next.run = next.runs.indexOf(route);
      next.track = route;
      next.previous = next.s = from.s;
      next.pose = pose;
      next.speed = next.away = 0;
      next.next = route.calls.indexOf(from) + 1;
      next.calls++;
      next.wait = 5;
      traffic.moved?.();
      return next;
    }
    if (tick === budget) break;
    traffic.advance(danan);
    yield (tick + 1) / 10;
  }
  traffic.blocked?.(pedestrians() ? "pedestrian" : "queue");
}

export function upcoming(route: Route, next: number) {
  const calls = route.calls.slice(next);
  if (route.loop) calls.push(...route.calls.slice(0, next));
  return calls;
}

export class Ride {
  destination?: Call;
  private bookedHere = false;
  get requested() {
    return this.destination !== undefined && this.destination === this.next;
  }
  current?: Call;
  private count: number;
  private start: number;

  constructor(readonly bus: Bus) {
    this.count = bus.calls;
    this.start = this.end - untilStop(bus);
  }
  get next() {
    return following(this.bus.track, this.bus.next);
  }
  private get end() {
    return this.next?.s ?? this.bus.s;
  }
  get distance() {
    return this.current || !this.next ? 0 : untilStop(this.bus);
  }
  get progress() {
    if (this.current) return 1;
    return Math.max(0, Math.min(1, 1 - this.distance / Math.max(1, this.end - this.start)));
  }
  get terminal() {
    return this.next === undefined;
  }
  get mustLeave() {
    return !!this.current && (this.terminal || this.bookedHere);
  }
  toggle() {
    if (!this.current) this.destination = this.requested ? undefined : this.next;
  }
  update() {
    const b = this.bus;
    if (b.calls !== this.count) {
      this.count = b.calls;
      this.current = b.track.calls[b.next - 1];
      this.bookedHere = this.destination === this.current;
      if (this.next) this.start = this.end - untilStop(b);
    } else if (this.current && !b.wait) {
      this.current = undefined;
    }
  }
}
