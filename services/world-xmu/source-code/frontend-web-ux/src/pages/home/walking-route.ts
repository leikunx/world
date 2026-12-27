import {
  describeFengtingWalk,
  describeWalkDetour,
  fengtingWestCrossing,
} from "./route-explanation";
import { fengtingWestOpening, throughFengtingWallGap } from "./fengting-path";
import { fengtingWestWalk } from "./courtyard-gates";
import { travelTarget } from "./atlas";
import type { Scene } from "three";
import { exitPath, traceSteps, type WalkPoint } from "./walking-exit";
import { WalkingMarks } from "./walking-marks";
import { archAxis, archStart, teachingCourt, teachingPoint } from "./zengcuoan-plan";
import { eastPaths } from "./east-plan";
import {
  Game,
  angleDiff,
  clamp,
  distance,
  stampRadius,
  stops,
  type Point,
  type WalkTarget,
} from "./game";
import { map, distanceToSegment, type Outline } from "./geography";
import { artsApproach } from "./haibin-plan";
import { artsWalk, entranceView, onArtsLawn } from "./arts-plan";
import { inPassage, terrainHeight, tunnelZ } from "./relief";
import { reservoirGuide } from "./reservoir-loop";
import { dockPoint, dryGangway, nearBoatYard } from "./training-dock";
import mooring from "./mooring.json" with { type: "json" };
import {
  crossesDananBusYard,
  dananPedestrianPaths,
  dananRailBlocks,
  nearDananBusYard,
} from "./danan-pedestrian";

// A tunnel is an edge between two portals. None of the roads on the
// hillside above it may acquire a junction inside the tunnel.
type Node = Point & { way: number; near: Node[]; portal?: Node };
const cell = (x: number, z: number) => Math.floor(x / 16) * 8192 + Math.floor(z / 16);
class Roads {
  cells = new Map<number, Node[]>();
  west = this.add(-201, tunnelZ(-201), -1);
  east = this.add(808, tunnelZ(808), -2);
  constructor() {
    this.west.portal = this.east;
    this.east.portal = this.west;
  }
  private add(x: number, z: number, way: number) {
    const n: Node = { x, z, way, near: [] };
    const k = cell(x, z);
    const row = this.cells.get(k);
    if (row) row.push(n);
    else this.cells.set(k, [n]);
    return n;
  }
  private trace(way: number, line: Outline) {
    let prev: Node | undefined;
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1]!,
        [u, v] = line[i]!;
      const pieces = Math.ceil(Math.hypot(u - x, v - z) / 8);
      for (let j = prev ? 1 : 0; pieces && j <= pieces; j++) {
        const p = this.add(x + ((u - x) * j) / pieces, z + ((v - z) * j) / pieces, way);
        if (prev) {
          p.near.push(prev);
          prev.near.push(p);
        }
        prev = p;
      }
    }
  }
  *build() {
    for (const [id, , above, path] of map.roads) {
      if (above || id === 151338217) continue;
      this.trace(id, path);
      yield;
    }
    this.trace(artsApproach[0], artsApproach[3]);
    // Connect the west forecourt to the gate road through the ground-floor arcade.
    this.trace(
      -305,
      [entranceView.point, ...artsWalk].map(({ x, z }) => [x, z]),
    );
    this.trace(-302, reservoirGuide);
    // Follow the floating gangway onto the apron and turn at the side stairs.
    const bridge = (mooring.bridge[0]! + mooring.bridge[2]!) / 2;
    const v = mooring.sideSteps.v;
    const gate = mooring.walk.stations[mooring.walk.gateIndex]![0]!;
    this.trace(
      -303,
      [
        [bridge, -2.1],
        [bridge, v],
        [gate, v],
      ].map(([u, z]) => {
        const p = dockPoint(u!, z!);
        return [p.x, p.z];
      }),
    );
    // The 2 m outdoor search grid cannot resolve the narrow turn from
    // the classroom stair through the offset arch. Check each leg with
    // the same collision clearance as public roads.
    this.trace(
      -304,
      [
        teachingPoint(0, 10.12),
        teachingPoint(archAxis, 10.12),
        teachingPoint(archAxis, archStart),
        teachingCourt,
      ].map(({ x, z }) => [x, z]),
    );
    // Keep the narrow opening beside Fengting's west gate connected to
    // the exterior approach at No. 4 in both directions.
    this.trace(-306, fengtingWestWalk);
    eastPaths.forEach((path, i) => this.trace(-400 - i, path));
    dananPedestrianPaths.forEach((path, i) => this.trace(-500 - i, path));
  }
  around(p: Point, range: number) {
    const k = cell(p.x, p.z),
      r = Math.ceil(range / 16);
    const result: Node[] = [];
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++) {
        const group = this.cells.get(k + i * 8192 + j);
        if (group) for (const n of group) if (distance(p, n) < range) result.push(n);
      }
    return result;
  }
  neighbors(p: Node, reach: number) {
    return p.near.concat(this.around(p, reach).filter((n) => n.way !== p.way));
  }
}
let roads: Roads | undefined;

// The live collision index is shared. Ignore transient traffic while choosing
// a path, but preserve the parked car, terrain, water, walls and steps.
export function walkingSurvey(g: Game) {
  const plan = new Game();
  plan.obstacles = g.obstacles;
  plan.footbridge = g.footbridge;
  plan.walks = g.walks;
  plan.kerbHeight = g.kerbHeight;
  plan.car = { ...g.car };
  return plan;
}
// Trace and clearance must agree on the subdivision of long segments.
// Otherwise shifting a sample by a few centimetres while following the
// very same path can clip the safety margin at a wall and trigger a replan.
const divisions = (length: number) => (length > 80 ? 1 : Math.max(1, Math.ceil(length / 8)));
function roadClear(plan: Game, from: WalkPoint, to: WalkPoint, starting = false) {
  return guidedClear(plan, from, to, starting, true);
}

function guidedClear(plan: Game, from: WalkPoint, to: WalkPoint, starting = false, paving = false) {
  return !throughFengtingWallGap(from, to) && walkClear(plan, from, to, starting, paving);
}
export function walkClear(
  plan: Game,
  from: WalkPoint,
  to: WalkPoint,
  starting = false,
  preferPaving = false,
) {
  if (from.floor || to.floor) {
    if (!plan.walks) return false;
    const step = traceSteps(plan, from, to, starting);
    return step !== null && (step?.floor ?? 0) === (to.floor ?? 0);
  }
  if (!dryGangway(from, to)) return false;
  const length = distance(from, to);
  const pieces = divisions(length);
  const steps = pieces * Math.max(1, Math.ceil(length / pieces / 0.58));
  let height = terrainHeight(from.x, from.z);
  const last = { x: from.x, z: from.z };
  let wasStep = false;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      x = from.x * (1 - t) + to.x * t,
      z = from.z * (1 - t) + to.z * t;
    // Road search and look-ahead must agree on the kerb. Keep the assisted
    // search and temporary coach detours free to leave the pavement.
    if (preferPaving && onArtsLawn(x, z)) return false;
    if ((x < -195 || x > 802) && inPassage(x, z, 1.1)) return false;
    const r = starting ? Math.min(0.72, 0.34 + t * length * 0.18) : 0.72;
    if (dananRailBlocks(x, z, r) || plan.solid(x, z, r) || plan.touchesCar(x, z, r - 0.34))
      return false;
    const support = plan.walks?.sample(x, z);
    if (support?.floor) return false;
    const nearby = plan.walks?.nearby(x, z);
    if (nearby && !(i && (wasStep || support))) {
      const y = plan.kerbHeight?.(x, z) ?? terrainHeight(x, z);
      if (plan.walks!.blocked(x, z, y + 0.04, y + 1.78, r)) return false;
    }
    if (i && (wasStep || nearby)) {
      // Even when both endpoints are on the road, their chord can clip
      // a high landing. Use the walker's substeps in the indexed cells.
      const step = traceSteps(plan, last, { x, z }, starting);
      if (step === null || step?.floor) return false;
    }
    wasStep = !!support;
    last.x = x;
    last.z = z;
    const h = terrainHeight(x, z);
    if (Math.abs(h - height) > 0.43) return false;
    height = h;
  }
  return true;
}

// Directory pins include courtyards a block away from the nearest mapped
// road. Only extend the graph locally when the roads alone leave a gap or
// force a long detour. Never share these samples between different walks.
class Connections {
  private points = new Map<number, Node>();
  constructor(
    private start: Point,
    private target: Point,
  ) {}
  around(p: Point) {
    const result: Node[] = [];
    const gap = Math.min(distance(this.target, p), distance(this.start, p));
    if (gap > 150) return result;
    const step = gap < 30 ? 2 : 5;
    const ix = Math.round(p.x / step),
      iz = Math.round(p.z / step);
    for (let i = ix - 1; i <= ix + 1; i++)
      for (let j = iz - 1; j <= iz + 1; j++) {
        const key = (i * 8192 + j) * step;
        let n = this.points.get(key);
        if (!n) {
          n = { x: i * step, z: j * step, way: 0, near: [] };
          this.points.set(key, n);
        }
        if (p !== n) result.push(n);
      }
    return result;
  }
}

type Visit = { p: Node; length: number; score: number; prev?: Visit };
function trace(start: Point, visit: Visit, last?: Point) {
  const line: Point[] = last ? [last] : [];
  for (let v: Visit | undefined = visit; v; v = v.prev) line.push({ x: v.p.x, z: v.p.z });
  return traceLine(start, line.reverse());
}

function traceLine(start: Point, line: Point[]) {
  // A long final approach must not depend on pivoting on one exact spot.
  // Keep the same spacing as the surveyed roads. The tunnel is one edge.
  const result: Point[] = [];
  for (const to of line) {
    const from = result.at(-1) ?? start;
    const span = distance(from, to);
    const pieces = divisions(span);
    for (let i = 1; i < pieces; i++) {
      const t = i / pieces;
      result.push({ x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t });
    }
    result.push(to);
  }
  return result;
}

function* compactFengtingWalk(plan: Game, start: Point, line: Point[]) {
  // Only simplify local walks, preserving the mapped roads from farther away.
  if (
    distance(start, fengtingWestOpening) > 110 ||
    distance(line.at(-1)!, fengtingWestOpening) > 110
  )
    return line;
  const crossing = fengtingWestCrossing(start, line);
  if (crossing < 0) return line;
  const path = [start, ...line];
  const compact: Point[] = [];
  let from = 0;
  // Keep both sides of the west aperture while removing unnecessary
  // graph turns on the courtyard approach and the outside street.
  for (const end of [crossing, crossing + 1, path.length - 1]) {
    while (from < end) {
      let to = end;
      while (to > from + 1) {
        const clear = shortcut(plan, path[from]!, path[to]!);
        yield;
        if (clear) break;
        to--;
      }
      compact.push(path[to]!);
      from = to;
    }
  }
  return traceLine(start, compact);
}

function laneDistance(from: Point, to: Point, gap = distance(from, to)) {
  // Preserve short crossings for the platform and inside apron. Give the
  // verge and gate-side pavement precedence on a through walk.
  return crossesDananBusYard(from, to) ? gap * 6 : gap;
}

function shortcut(plan: Game, from: WalkPoint, to: WalkPoint) {
  return !crossesDananBusYard(from, to) && roadClear(plan, from, to, true);
}

// Yield throughout the search so slow devices can keep rendering and
// accepting input. Keep the graph immutable across independent searches.
export function* walkingRoute(
  g: Game,
  id: number | Point,
  nearTraffic?: Point,
): Generator<void, WalkPoint[] | undefined> {
  const stop = typeof id === "number" ? stops[id] : id;
  if (!stop) return;
  const plan = walkingSurvey(g);
  const busAt = g.busAt;
  // Keep the long-distance graph stable. At the terminal and on a recovery
  // near a blockage, check each sample against the current coach footprint.
  if (busAt)
    plan.busAt = (x, z, r, h) =>
      (nearDananBusYard(x, z) ||
        (!!nearTraffic && Math.abs(x - nearTraffic.x) < 52 && Math.abs(z - nearTraffic.z) < 52)) &&
      busAt(x, z, r, h);
  const support = g.footSupport;
  const stairs = support?.floor ? yield* exitPath(plan, g.subject, support) : [];
  if (!stairs) return;
  const start = stairs.at(-1) ?? { x: g.subject.x, z: g.subject.z };
  if (!g.underground && throughFengtingWallGap(start)) return;
  const route = yield* outside(plan, start, g.underground, stop, id, !!nearTraffic);
  if (route) return stairs.concat(route);
}

function* outside(
  plan: Game,
  start: Point,
  underground: boolean,
  stop: Point,
  id: number | Point,
  detour: boolean,
) {
  // A directory pin represents a walkable entrance, not a stamp radius.
  // A short clear approach should never send someone back to the road.
  if (
    typeof id !== "number" &&
    !underground &&
    distance(start, id) < 64 &&
    shortcut(plan, start, id)
  )
    return [id];
  if (!roads) {
    const index = new Roads();
    yield* index.build();
    roads = index;
  }
  const target = typeof id === "number" ? travelTarget(plan, stop, id) : id;
  const path = yield* findPath(roads, plan, start, underground, target, id);
  if (typeof id === "number" && (!detour || path)) return path;
  const length = (line: Point[]) =>
    line.reduce((sum, p, i) => sum + laneDistance(line[i - 1] ?? start, p), 0);
  if (path && length(path) < distance(start, target) * 1.65 + 18)
    return yield* compactFengtingWalk(plan, start, path);
  const assisted = yield* findPath(
    roads,
    plan,
    start,
    underground,
    target,
    id,
    new Connections(start, target),
  );
  const route = assisted && (!path || length(assisted) < length(path)) ? assisted : path;
  if (route) return yield* compactFengtingWalk(plan, start, route);
}

function* findPath(
  roads: Roads,
  plan: Game,
  start: Point,
  underground: boolean,
  target: Point,
  id: number | Point,
  connections?: Connections,
): Generator<void, Point[] | undefined> {
  // A player or destination on the lawn can always reach the public path.
  const clear =
    connections || onArtsLawn(start.x, start.z) || onArtsLawn(target.x, target.z)
      ? guidedClear
      : roadClear;
  const range = typeof id === "number" ? stampRadius(id) - 1.4 : 0;
  const gap = (p: Point) =>
    typeof id === "number" ? plan.landmarkDistance(id, p) : distance(p, target);
  const best = new Map<Node, number>();
  const queue: Visit[] = [];
  const visit = (p: Node, length: number, prev?: Visit) => {
    if ((best.get(p) ?? Infinity) <= length) return;
    best.set(p, length);
    const score = length + Math.max(0, gap(p) - range);
    let lo = 0,
      hi = queue.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (queue[mid]!.score > score) lo = mid + 1;
      else hi = mid;
    }
    queue.splice(lo, 0, { p, length, score, prev });
  };
  if (underground) {
    for (const p of [roads.west, roads.east]) visit(p, distance(start, p));
  } else {
    const nearby = roads.around(start, 80).sort((a, b) => distance(start, a) - distance(start, b));
    const join = nearDananBusYard(start.x, start.z) ? 44 : 27;
    for (const p of nearby) {
      const d = distance(start, p);
      if (d > join && best.size >= 3) break;
      if (clear(plan, start, p, true)) visit(p, laneDistance(start, p, d) * 1.12);
      yield;
    }
    if (connections) {
      for (const p of connections.around(start)) {
        if (guidedClear(plan, start, p, true)) visit(p, laneDistance(start, p) * 1.18);
        yield;
      }
    }
  }
  let shortest: Visit | undefined;
  let total = Infinity;
  while (queue.length) {
    const cur = queue.pop()!;
    const p = cur.p;
    if (best.get(p)! < cur.length) continue;
    if (cur.score >= total) break;
    if (gap(p) < range) return trace(start, cur);
    const finish = distance(p, target);
    if (finish < 75) {
      const length = cur.length + laneDistance(p, target, finish) * 1.12;
      if (length < total && clear(plan, p, target)) {
        shortest = cur;
        total = length;
      }
    }
    if (p.portal) visit(p.portal, cur.length + distance(p, p.portal), cur);
    const next = roads.neighbors(p, !p.way ? 9 : typeof id === "number" ? 10 : 19);
    if (connections) next.push(...connections.around(p));
    for (const n of next) {
      const weight = !p.way || !n.way ? 1.18 : p.way === n.way ? 1 : 1.08;
      const length = cur.length + laneDistance(p, n) * weight;
      if (length < (best.get(n) ?? Infinity) && clear(plan, p, n)) visit(n, length, cur);
    }
    yield;
  }
  return shortest ? trace(start, shortest, target) : undefined;
}

// Allow through traffic to clear before looking for a way around a stopped coach.
const yieldSeconds = 0.55;
const stalledSeconds = 2.2;
const recoverySeconds = 7;
const coachRecheckMs = 500;
type CoachBlockage = { from: Point; aim: Point; gap: number };

function coachAhead(g: Game, p: Point, aim: Point, gap: number) {
  if (!g.busAt) return false;
  const dx = (aim.x - p.x) / gap,
    dz = (aim.z - p.z) / gap;
  const along = Math.min(2.6, gap);
  return (
    g.busAt(p.x + dx * along, p.z + dz * along, 0.56, 0) ||
    g.busAt(p.x + (dx * along) / 2, p.z + (dz * along) / 2, 0.5, 0) ||
    g.busAt(p.x + dx * 0.32, p.z + dz * 0.32, 0.39, 0)
  );
}

function manualSteering(x: number, y: number) {
  return y < 0 || Math.abs(x) > y * 0.2;
}

export class WalkingGuide {
  following = false;
  private freeLook = false;
  detour?: string;
  publicRoute?: string;
  private replacingRoute = false;
  private explainUntil = 0;
  private marks?: WalkingMarks;
  private dirty = true;
  private search?: ReturnType<typeof walkingRoute>;
  private plan: Game;
  private obstacleCount: number;
  private from: Point;
  private line: WalkPoint[] = [];
  private lengths: number[] = [];
  private index = 0;
  private checked: Point | undefined;
  private retry?: Point;
  private coachBlockage?: CoachBlockage;
  private recheckCoachAt = 0;
  private recovery?: { origin: Point; blocked: Point; traffic: boolean };
  private progress?: { point: Point; remaining: number };
  private stalled = 0;
  private yielding = false;
  private failure?: string;
  constructor(
    private g: Game,
    readonly id: number | (Point & Pick<WalkTarget, "entrance" | "outlineCenter" | "pitch">),
    private readonly exactArrival = false,
  ) {
    this.from = { ...g.subject };
    this.plan = walkingSurvey(g);
    this.obstacleCount = g.obstacles.length;
    this.search = walkingRoute(g, id);
  }
  private reroute(nearTraffic = this.recovery?.origin) {
    this.dirty = true;
    this.line = [];
    this.detour = undefined;
    this.index = 0;
    this.from = { ...this.g.subject };
    this.plan = walkingSurvey(this.g);
    this.obstacleCount = this.g.obstacles.length;
    this.checked = undefined;
    this.retry = undefined;
    this.trafficWait = yieldSeconds;
    this.yielding = false;
    this.replacingRoute = true;
    this.search = walkingRoute(this.g, this.id, nearTraffic);
  }
  get state() {
    return this.search ? "planning" : this.line.length ? "ready" : "direct";
  }
  get inWallGap() {
    return !!this.retry && !this.g.underground && throughFengtingWallGap(this.g.subject);
  }
  get replanning() {
    return !!this.search && this.replacingRoute;
  }
  get aim() {
    return this.line[this.index];
  }
  get remaining() {
    return this.aim ? this.lengths[this.index]! + distance(this.g.subject, this.aim) : undefined;
  }
  get statusMessage() {
    if (this.failure) return this.failure;
    if (!this.following) return;
    if (this.recovery && this.search) return "前路受阻，正在查找步行绕路";
    if (this.yielding) return "前方公交占道，稍等片刻";
  }
  private bearing(aim: Point) {
    const { x, z } = this.g.subject;
    return Math.atan2(aim.x - x, z - aim.z);
  }
  get canRecenter() {
    const aim = this.aim;
    return (
      this.following &&
      !!aim &&
      this.g.walkingOnGround &&
      Math.abs(angleDiff(this.bearing(aim), this.g.view)) > 0.5
    );
  }
  recenterView() {
    const aim = this.aim;
    if (!this.following || !aim || !this.g.walkingOnGround) return false;
    this.freeLook = false;
    this.g.recenter();
    this.g.view = this.bearing(aim);
    return true;
  }
  holdLook(x: number, y: number) {
    this.freeLook = this.following && y > 0 && !manualSteering(x, y);
  }
  toggleFollow() {
    if (!this.aim) return;
    this.following = !this.following;
    this.resetProgress();
    if (this.following) this.recenterView();
  }
  private resetProgress() {
    this.progress = undefined;
    this.stalled = 0;
    this.recovery = undefined;
    this.yielding = false;
    this.failure = undefined;
    this.coachBlockage = undefined;
    this.trafficWait = yieldSeconds;
  }
  private endFollow(traffic: boolean) {
    const p = this.g.subject;
    const coach = traffic ? this.coachBlockage : undefined;
    const aim = this.aim ?? this.recovery?.blocked ?? p;
    const step = Math.PI / 4;
    const away = Math.round((this.bearing(aim) + Math.PI) / step);
    const retreat = [3, 1.5]
      .flatMap((reach) =>
        [0, 1, -1, 2, -2, 3, -3, 4].map((turn) => {
          const heading = (away + turn) * step;
          return { x: p.x + Math.sin(heading) * reach, z: p.z - Math.cos(heading) * reach };
        }),
      )
      .find((point) => this.g.loadedAt?.(point) !== false && walkClear(this.g, p, point, true));
    this.following = false;
    this.line = [];
    this.detour = undefined;
    this.search = undefined;
    this.dirty = true;
    this.resetProgress();
    this.coachBlockage = coach;
    this.recheckCoachAt = 0;
    const direction =
      retreat &&
      ["北", "东北", "东", "东南", "南", "西南", "西", "西北"][
        (Math.round(this.bearing(retreat) / step) + 8) % 8
      ];
    this.failure = direction
      ? "已退出跟随，先向" + direction + "侧空处退开"
      : traffic
        ? "已退出跟随，请等公交让出通道"
        : "已退出跟随，通道暂不可通行";
    this.retry = { x: p.x, z: p.z };
  }
  private checkProgress(dt: number, forward: number) {
    const point = this.g.subject;
    const remaining = this.remaining;
    const mark = this.progress;
    const movement = Math.max(0.03, forward * 0.48);
    if (remaining !== undefined) {
      if (!mark) this.progress = { point: { ...point }, remaining };
      else if (
        mark.remaining - remaining > movement &&
        distance(point, mark.point) > movement / 2
      ) {
        this.progress = { point: { ...point }, remaining };
        this.stalled = 0;
        if (this.recovery && distance(point, this.recovery.origin) > 4) this.recovery = undefined;
      }
    }
    this.stalled += dt;
    if (this.recovery) {
      if (this.stalled >= recoverySeconds || (!this.search && this.stalled >= stalledSeconds)) {
        this.endFollow(this.yielding || this.recovery.traffic);
        return false;
      }
    } else if (this.stalled >= stalledSeconds && this.aim && !this.g.underground) {
      this.recovery = { origin: { ...point }, blocked: this.aim, traffic: this.yielding };
      this.reroute();
    }
    return !this.search;
  }
  private preciseTurn(p: Point) {
    const next = this.line[this.index + 1];
    // Keep the current waypoint if turning from the player's position
    // would cut across an uncleared corner. Stay exact at stair landings
    // as well. The long tunnel link is not a surface shortcut.
    return (
      !!next &&
      !this.g.underground &&
      distance(p, next) < 900 &&
      !!(
        nearBoatYard(p.x, p.z, 2) ||
        nearDananBusYard(p.x, p.z) ||
        this.plan.walks?.nearby(p.x, p.z) ||
        this.plan.walks?.nearby(next.x, next.z) ||
        !walkClear(this.plan, p, next, true)
      )
    );
  }
  private measure() {
    this.lengths = [];
    let d = 0;
    for (let i = this.line.length - 1; i >= 0; i--) {
      this.lengths[i] = d;
      if (i > 0) d += distance(this.line[i]!, this.line[i - 1]!);
    }
  }
  // A yielding coach can wait indefinitely for someone walking straight
  // towards it. Only change the local leg on forward input. Rejoin an
  // existing point on the road after checking every leg against live
  // traffic, walls, water and steps. Wait if neither shoulder is clear.
  private trafficWait = yieldSeconds;
  private passCoach(aim: Point, gap: number, dt: number) {
    const { g } = this;
    const p = g.subject;
    if (!g.busAt || g.underground || gap < 0.5) return true;
    if (!coachAhead(g, p, aim, gap)) {
      this.trafficWait = yieldSeconds;
      return true;
    }
    const occupied = this.coachBlockage;
    if (!occupied || occupied.aim !== aim || occupied.from.x !== p.x || occupied.from.z !== p.z)
      this.coachBlockage = { from: { x: p.x, z: p.z }, aim, gap };
    this.trafficWait -= dt;
    if (this.trafficWait > 0) return false;
    // Use the terminal's surveyed walkways when a row of buses is blocking
    // the route. A single sideways step here can turn into another lane.
    if (nearDananBusYard(p.x, p.z)) return false;
    this.trafficWait = 0.3;
    // A short-lived obstruction may simply cross the road. If the
    // coach yields, align the bypass with the route beyond the bend,
    // not the blocked point that may now be under its front wheels.
    for (let i = this.index; i < Math.min(this.line.length, this.index + 6); i++) {
      const end = this.line[i]!;
      const run = distance(p, end);
      if (end.floor || run > 32) break;
      if (run < 4 || g.busAt(end.x, end.z, 0.72, 0) || !walkClear(this.plan, p, end, true))
        continue;
      const u = (end.x - p.x) / run,
        v = (end.z - p.z) / run;
      // At the front bumper an immediate sideways step can graze
      // the coach. Also test stepping diagonally away before passing.
      for (const width of [2.35, -2.35, 3.75, -3.75, 5.25, -5.25]) {
        for (const back of [0, Math.abs(width) * 0.58]) {
          const x = -v * width - u * back,
            z = u * width - v * back;
          const side = { x: p.x + x, z: p.z + z };
          // The chosen first step must also pass the next steering
          // tick's probes or we would repeatedly plan the same turn.
          if (coachAhead(g, p, side, Math.hypot(x, z)) || !walkClear(g, p, side, true)) continue;
          const turns = [side];
          if (!walkClear(g, side, end)) {
            const far = { x: end.x + x, z: end.z + z };
            if (!walkClear(g, side, far) || !walkClear(g, far, end)) continue;
            turns.push(far);
          }
          this.line.splice(this.index, i - this.index, ...turns);
          this.from = { ...p };
          this.measure();
          this.progress = undefined;
          this.dirty = true;
          this.trafficWait = yieldSeconds;
          return true;
        }
      }
    }
    return false;
  }
  // Only steer an existing forward input. Moving players can look around
  // while staying on the route. Manual steering still takes over.
  steer(x: number, y: number, dt: number, steady: boolean) {
    const g = this.g;
    if (!this.following) return;
    if ((g.manualView > 0 && !this.freeLook) || !g.walkingOnGround || manualSteering(x, y)) {
      this.following = false;
      this.freeLook = false;
      this.resetProgress();
      return;
    }
    if (!steady && this.freeLook) g.manualView = Math.max(0, g.manualView - dt);
    if (!y) {
      this.progress = undefined;
      this.stalled = 0;
      this.yielding = false;
      this.trafficWait = yieldSeconds;
      return;
    }
    if (!this.checkProgress(dt, y) || !this.aim) return { x: 0, y: 0 };
    const gap = distance(g.subject, this.aim);
    const onStairs = !!(this.aim.floor || g.footSupport);
    const cornerDistance = nearDananBusYard(g.subject.x, g.subject.z) ? 2.2 : 0.52;
    const corner = gap < cornerDistance && this.preciseTurn(g.subject);
    const exact = this.exactArrival && this.index === this.line.length - 1;
    if (!onStairs && !corner && !exact && gap < 0.5) return;
    if (gap < 0.018) return { x: 0, y: 0 };
    this.yielding = !onStairs && !this.passCoach(this.aim, gap, dt);
    if (this.yielding) return { x: 0, y: 0 };
    const heading = this.bearing(this.aim);
    if (!steady && g.manualView <= 0) {
      // Ease the view onto a nearby door while the player still walks
      // along the route. The feet keep their path, even on a side approach.
      let view = heading;
      const target = this.id;
      const focus =
        typeof target === "number" ? undefined : (target.entrance ?? target.outlineCenter);
      if (this.exactArrival && typeof target !== "number" && focus) {
        const left = this.remaining ?? Infinity;
        if (left < 7) {
          const t = clamp((7 - left) / 4.5, 0, 1);
          const aim = this.bearing(focus);
          view += angleDiff(aim, heading) * t * t * (3 - 2 * t);
          g.pitch += ((target.pitch ?? 0) - g.pitch) * t * (1 - Math.exp(-dt * 6));
        }
      }
      const delta = angleDiff(view, g.view);
      // Ease in with a slower turn after someone deliberately looked away.
      if (Math.abs(delta) < 0.18) this.freeLook = false;
      const rate = this.freeLook ? 1.6 : 2.8;
      g.view += clamp(delta * (1 - Math.exp(-dt * 6)), -dt * rate, dt * rate);
    }
    const relative = angleDiff(heading, g.view);
    // Give the next HUD tick time to choose a safe turn at the landing,
    // even with sprint held and automatic camera rotation disabled.
    const strength = Math.hypot(x, y);
    const limit = exact ? Math.max(0.035, gap * 0.25) : onStairs || corner ? 0.13 + gap * 0.49 : 1;
    const amount = Math.min(strength, limit);
    return { x: amount * Math.sin(relative), y: amount * Math.cos(relative) };
  }
  // Work within a small fraction of the HUD refresh. A changed destination
  // discards the old iterator without another callback or map update.
  update(now = performance.now()) {
    const support = this.g.footSupport;
    const floor = support?.floor;
    const p: WalkPoint = floor
      ? { x: this.g.subject.x, z: this.g.subject.z, floor }
      : this.g.subject;
    if ((this.aim || this.search) && !this.g.underground && throughFengtingWallGap(p)) {
      this.reroute();
    }
    if (this.retry) {
      const coach = this.coachBlockage;
      const leftWallGap = throughFengtingWallGap(this.retry) && !throughFengtingWallGap(p);
      const moved = leftWallGap || distance(this.retry, p) > (coach ? 2 : this.failure ? 3 : 10);
      let cleared = false;
      if (coach && now >= this.recheckCoachAt && !moved) {
        // Only poll the previously occupied leg. A parked coach should
        // never cause repeated graph searches or re-enable following.
        this.recheckCoachAt = now + coachRecheckMs;
        cleared = !coachAhead(this.g, coach.from, coach.aim, coach.gap);
      }
      if (moved || cleared) {
        this.resetProgress();
        this.reroute(coach ? { x: p.x, z: p.z } : undefined);
      }
    }
    if (this.search) {
      const end = performance.now() + 3;
      do {
        const next = this.search.next();
        if (next.done) {
          this.search = undefined;
          this.line = next.value ?? [];
          this.measure();
          this.detour = describeWalkDetour(this.from, this.line);
          if (this.line.length) this.publicRoute = describeFengtingWalk(this.from, this.line);
          this.explainUntil = (this.remaining ?? 0) - 40;
          this.progress = undefined;
          if (!this.line.length) {
            if (this.recovery) this.endFollow(this.recovery.traffic);
            else {
              this.following = false;
              this.retry = { ...p };
            }
          } else if (this.recovery) this.stalled = 0;
          break;
        }
      } while (performance.now() < end);
    }
    if (!this.aim) return;
    if (this.detour && this.remaining! < this.explainUntil) this.detour = undefined;
    if (
      this.plan.obstacles !== this.g.obstacles ||
      this.obstacleCount !== this.g.obstacles.length ||
      this.plan.footbridge !== this.g.footbridge ||
      this.plan.walks !== this.g.walks ||
      distance(this.plan.car, this.g.car) > 0.1 ||
      this.plan.car.yaw !== this.g.car.yaw
    ) {
      this.reroute();
      return;
    }
    if (
      this.checked &&
      distance(p, this.checked) < (support ? 0.01 : 0.06) &&
      distance(p, this.aim) >= 0.018
    )
      return;
    this.checked = { ...p };
    this.dirty = true;
    // The next few nodes can be collinear samples from one road. Look ahead
    // only through clear ground. A sharp bend at a stair must remain visible.
    const old = this.index;
    const clearance = this.following && this.g.busAt ? this.g : this.plan;
    const next = this.line[this.index + 1];
    const gap = distance(p, this.aim);
    if (
      next &&
      gap < 1.6 &&
      ((gap < 0.52 && !support && !this.aim.floor && (gap < 0.018 || !this.preciseTurn(p))) ||
        shortcut(clearance, p, next))
    )
      this.index++;
    if (this.g.underground) return;
    for (let i = Math.min(this.index + 5, this.line.length - 1); i > this.index; i--) {
      const to = this.line[i]!;
      if (distance(p, to) < 22 && shortcut(clearance, p, to)) {
        this.index = i;
        break;
      }
    }
    const to = this.aim!;
    if (old !== this.index) this.from = { ...p };
    const prev = this.from;
    const inTunnel = distance(prev, to) > 900 && Math.abs(p.z - tunnelZ(p.x)) < 4.2;
    if (inTunnel) return;
    const drift = distanceToSegment(p.x, p.z, [prev.x, prev.z], [to.x, to.z]);
    // On a segment we already checked, sampling it from a slightly different
    // origin can catch the outside margin of a corner and cause a false turn.
    // Recheck a changed segment or actual lateral deviation. The simulation
    // continues to resolve collisions every step.
    const changed = old !== this.index || drift > 0.08;
    if (drift > 10 || (changed && distance(p, to) > 2 && !guidedClear(this.plan, p, to, true))) {
      this.reroute();
    }
  }
  project(scene: Scene, visible: boolean) {
    const show = visible && !!this.aim;
    if (this.marks) this.marks.mesh.visible = show;
    if (!show || !this.dirty) return;
    this.marks ??= new WalkingMarks(scene);
    this.marks.draw(this.g, this.line, this.index, this.remaining!);
    this.dirty = false;
  }
  dispose() {
    this.marks?.dispose();
    this.marks = undefined;
  }
  draw(
    ctx: CanvasRenderingContext2D,
    x: (x: number) => number,
    z: (z: number) => number,
    full: boolean,
  ) {
    if (!this.aim) return;
    ctx.save();
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x(this.g.subject.x), z(this.g.subject.z));
    for (let i = this.index; i < this.line.length; i++) {
      const p = this.line[i]!;
      ctx.lineTo(x(p.x), z(p.z));
    }
    ctx.strokeStyle = "#062937";
    ctx.lineWidth = full ? 8 : 11;
    ctx.stroke();
    ctx.strokeStyle = "#48f6e7";
    ctx.lineWidth = full ? 4.5 : 6;
    ctx.stroke();
    ctx.restore();
  }
}
