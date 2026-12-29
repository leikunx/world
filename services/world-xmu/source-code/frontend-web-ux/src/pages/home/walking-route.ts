import { haiyunStudentApproach } from "../../../../backend-service/landmarks";
import { platforms } from "./transit-stops";
import { sportsLocal, sportsPoint } from "./sports-coordinates";
import { apartmentLane } from "./track-approach";
import { diningJunction, diningLocal, diningRoad } from "./haiyun-dining-plan";
import { cutsSoftwarePortal, softwareParkWalkingPath } from "./software-park-walk";
import { sportsGatePath, sportsExitPath, sportsOpening } from "./sports-exit";
import { libraryExitHint, libraryExitPath } from "./library-exit";
import { skipsNanguangStairBend } from "./nanguang-trail";
import {
  describeFengtingWalk,
  describeWalkDetour,
  fengtingWestCrossing,
} from "./route-explanation";
import { fengtingWestOpening, throughFengtingWallGap } from "./fengting-path";
import { fengtingWestWalk } from "./courtyard-gates";
import { chemistryGroundPaths } from "./chemistry-ground-paths";
import {
  cutsHaiyunCampusCrossing,
  haiyunCampusCrossing,
  haiyunCampusCrossingPath,
  haiyunCampusGate,
} from "./haiyun-campus-gate";
import {
  keepsResidencePaving,
  nearResidencePaving,
  onResidencePaving,
  residencePaths,
} from "./residence-paths";
import { travelTarget } from "./atlas";
import type { Scene } from "three";
import { exitPath, traceSteps, type WalkPoint } from "./walking-exit";
import { WalkingMarks } from "./walking-marks";
import {
  boreDestinationClear,
  isBoreWalkPoint,
  walkWithinBore,
  type WalkSurfacePoint,
} from "./tunnel-walk";
import type { Support } from "./walk-surfaces";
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
import { qunxianPassage } from "./qunxian-passage";
import {
  westVillageCrossingAhead,
  westVillagePedestrianPaths,
  westVillageRoadExposure,
} from "./west-village-pedestrian";
import { dockPoint, dryGangway, nearBoatYard } from "./training-dock";
import mooring from "./mooring.json" with { type: "json" };
import {
  crossesDananBusYard,
  dananPedestrianPaths,
  dananRailBlocks,
  nearDananBusYard,
} from "./danan-pedestrian";
import { bypassLeg, bypassRadius, coachAhead, walkingBypass } from "./walking-bypass";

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
  private trace(way: number, line: Outline, spacing = 8) {
    let prev: Node | undefined;
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1]!,
        [u, v] = line[i]!;
      const pieces = Math.ceil(Math.hypot(u - x, v - z) / spacing);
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
    // Route through the same opening used by the gate's ground markings.
    // The mapped vehicle centreline does not resolve the side of the queue.
    this.trace(
      -307,
      qunxianPassage.map(({ x, z }) => [x, z]),
    );
    this.trace(
      -308,
      [haiyunCampusCrossing.campus, haiyunCampusCrossing.station].map(({ x, z }) => [x, z]),
      4,
    );
    eastPaths.forEach((path, i) => this.trace(-400 - i, path));
    dananPedestrianPaths.forEach((path, i) => this.trace(-500 - i, path));
    westVillagePedestrianPaths.forEach((path, i) => this.trace(-600 - i, path));
    chemistryGroundPaths.forEach((path, i) => this.trace(-700 - i, path));
    residencePaths.forEach(({ line }, i) => this.trace(-800 - i, line, 4));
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
const routeClearance = 0.72;
function roadClear(plan: Game, from: WalkPoint, to: WalkPoint, starting = false) {
  return guidedClear(plan, from, to, starting, true);
}

function guidedClear(plan: Game, from: WalkPoint, to: WalkPoint, starting = false, paving = false) {
  return (
    !throughFengtingWallGap(from, to) &&
    !cutsHaiyunCampusCrossing(from, to) &&
    (from.floor || to.floor || keepsResidencePaving(from, to)) &&
    walkClear(plan, from, to, starting, paving)
  );
}
export function walkClear(
  plan: Game,
  from: WalkPoint,
  to: WalkPoint,
  starting = false,
  preferPaving = false,
  clearance = routeClearance,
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
  let previous: Support | undefined;
  const shoulder = Math.min(0.22, Math.max(0, clearance - 0.42)) / (length || 1);
  const sideX = (from.z - to.z) * shoulder;
  const sideZ = (to.x - from.x) * shoulder;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      x = from.x * (1 - t) + to.x * t,
      z = from.z * (1 - t) + to.z * t;
    // Road search and look-ahead must agree on the kerb. Keep the assisted
    // search and temporary coach detours free to leave the pavement.
    if (preferPaving && onArtsLawn(x, z)) return false;
    if ((x < -195 || x > 802) && inPassage(x, z, 1.1)) return false;
    const r = starting ? Math.min(clearance, 0.34 + t * length * 0.18) : clearance;
    if (dananRailBlocks(x, z, r) || plan.solid(x, z, r) || plan.touchesCar(x, z, r - 0.34))
      return false;
    const support = plan.walks?.sample(x, z);
    if (support?.floor) return false;
    const nearby = plan.walks?.nearby(x, z);
    if (nearby && !(i && (previous || support))) {
      const y = plan.pavementHeight(x, z) ?? terrainHeight(x, z);
      if (plan.walks!.blocked(x, z, y + 0.04, y + 1.78, r)) return false;
    }
    if (i && (previous || nearby)) {
      // Even when both endpoints are on the road, their chord can clip
      // a high landing. Use the walker's substeps in the indexed cells.
      const step = traceSteps(plan, last, { x, z }, starting);
      if (step === null || step?.floor) return false;
      if (shoulder && plan.walks) {
        // A centre trace can slide through the corner of a single tread.
        // Check both sides of the walking corridor where a stair can
        // change the support height between rendered frames.
        for (const side of [-1, 1]) {
          const dx = side * sideX;
          const dz = side * sideZ;
          const edge = { x: x + dx, z: z + dz };
          const begin = { x: last.x + dx, z: last.z + dz };
          if (
            !(
              support?.deck.count ||
              previous?.deck.count ||
              plan.walks.sample(edge.x, edge.z)?.deck.count ||
              plan.walks.sample(begin.x, begin.z)?.deck.count
            )
          )
            continue;
          const edgeSupport = traceSteps(plan, begin, edge, starting);
          if (edgeSupport === null || edgeSupport?.floor) return false;
        }
      }
    }
    previous = support;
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
  if (crossesDananBusYard(from, to)) return gap * 6;
  const exposed = westVillageRoadExposure(from, to);
  const crossing = exposed > 0 && westVillageCrossingAhead(from, to);
  return gap + exposed * (crossing ? 0.5 : 4);
}

function shortcut(plan: Game, from: WalkPoint, to: WalkPoint, indoorTarget = false) {
  if (isBoreWalkPoint(to) || skipsNanguangStairBend(from, to)) return false;
  if (crossesDananBusYard(from, to) || cutsSoftwarePortal(from, to)) return false;
  if (westVillageRoadExposure(from, to) > 1.5 && !westVillageCrossingAhead(from, to)) return false;
  if (indoorTarget && from.floor && from.floor === to.floor)
    return traceSteps(plan, from, to, true, from.floor)?.floor === from.floor;
  return roadClear(plan, from, to, true);
}

type DirectoryWalkPoint = WalkSurfacePoint & Pick<WalkTarget, "key">;

// Yield throughout the search so slow devices can keep rendering and
// accepting input. Keep the graph immutable across independent searches.
export function* walkingRoute(
  g: Game,
  id: number | DirectoryWalkPoint,
  nearTraffic?: Point,
): Generator<void, WalkPoint[] | undefined> {
  const stop = typeof id === "number" ? stops[id] : id;
  if (!stop || (isBoreWalkPoint(id) && !boreDestinationClear(id))) return;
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
  if (typeof id !== "number" && id.floor) {
    if (support && (support.floor || support.deck.count))
      return yield* exitPath(plan, g.subject, support, { ...id, floor: id.floor });
    return;
  }
  if (typeof id !== "number" && !g.underground && !support?.floor && !support?.deck.count) {
    const gate = sportsGatePath(g.subject, stop, (a, b, starting) =>
      walkClear(plan, a, b, starting),
    );
    if (gate) return gate;
  }
  if (typeof id !== "number" && !g.underground && !support?.floor) {
    const approach = yield* approachRoute(plan, g.subject, id, !!nearTraffic);
    if (approach) return approach;
  }
  // Join the road graph from flat ground even when the starting flight is outdoors.
  const stairs =
    support && (support.floor || support.deck.count)
      ? yield* exitPath(plan, g.subject, support)
      : [];
  if (!stairs) return;
  const exit =
    !g.underground && !stairs.length
      ? yield* libraryExitPath(g.subject, (a, b, starting) => walkClear(plan, a, b, starting))
      : [];
  if (!exit) return;
  const start = exit.at(-1) ?? stairs.at(-1) ?? { x: g.subject.x, z: g.subject.z };
  if (!g.underground && throughFengtingWallGap(start)) return;
  if (g.underground && isBoreWalkPoint(id)) return stairs.concat(walkWithinBore(start, id));
  if (typeof id !== "number" && !g.underground) {
    const crossing = yield* haiyunCrossingRoute(plan, start, id, !!nearTraffic);
    if (crossing !== undefined) return crossing ? stairs.concat(exit, crossing) : undefined;
    const parkPath = softwareParkWalkingPath(start, id, (a, b, starting) =>
      guidedClear(plan, a, b, starting),
    );
    if (parkPath) return stairs.concat(exit, parkPath);
  }
  const route = yield* outside(plan, start, g.underground, stop, id, !!nearTraffic);
  if (route) return stairs.concat(exit, route);
}

// Both bus stops and the apartment gate feed the residential drive.
// The stop anchors are on the road. Include the projected kerb and the
// nearby boarding area without loading the network to plan a walk.
function apartmentAccess(p: Point) {
  return (
    haiyunStudentApproach(p.x, p.z) ||
    [platforms.flats, platforms.student].some(([, , x, z]) => Math.hypot(p.x - x, p.z - z) < 16)
  );
}

// Stay on the residential drive when going to the track. Its directory
// point is up the far straight. A direct chord to it cuts behind block 9
// and down the old bank. Keep the same destination and walk the straight.
function* approachRoute(
  plan: Game,
  from: Point,
  to: DirectoryWalkPoint,
  detour: boolean,
): Generator<void, WalkPoint[] | undefined> {
  const nearTrack = (p: Point) => p.x >= 1190 && p.z <= -355;
  if (!nearTrack(from) && !nearTrack(to)) return;
  const a = sportsLocal(from.x, from.z),
    b = sportsLocal(to.x, to.z);
  const track = ([u, v]: [number, number]) => u >= 9 && u <= 73 && v >= 208 && v <= 306;
  const lane = ([u, v]: [number, number]) =>
    u >= -105 && u < 9 && Math.abs(v - apartmentLane(u)) < 5.1;
  const atDining = ({ x, z }: Point) => {
    const [across, out] = diningLocal(x, z);
    return Math.abs(across) <= 6 && out >= 11.9 && out <= diningRoad + 0.7;
  };
  const outward =
    track(b) &&
    (lane(a) ||
      atDining(from) ||
      apartmentAccess(from) ||
      (to.key === "haiyun-track" &&
        ((a[0] >= -86 && a[0] <= -30 && a[1] >= 241 && a[1] <= 268) ||
          (a[0] >= -134 && a[0] <= -104 && a[1] >= 304 && a[1] <= 325))));
  if (
    !outward &&
    !(
      track(a) &&
      (lane(b) ||
        apartmentAccess(to) ||
        to.key === "haiyun-9" ||
        to.key === "hy-5" ||
        to.key === "b390043" ||
        to.key === "p389992")
    )
  )
    return;
  const origin = outward ? a : b;
  const point = (u: number) => {
    const [x, z] = sportsPoint(u, apartmentLane(u));
    return { x, z, keepTurn: u === 13.5 || u === -2.69 || u === -46.04 };
  };
  const join = point(-66);
  const dining = atDining(outward ? from : to);
  const direct = dining || lane(origin);
  const path: WalkPoint[] = [-46.04, -8.14, -2.69, 2.55, 7.7, 13.5]
    .filter((u) => u > (direct ? origin[0] : -66) + 0.3)
    .map(point);
  if (dining && distance(outward ? from : to, diningJunction) > 0.3)
    path.unshift({ ...diningJunction, keepTurn: true });
  const start = outward ? (direct ? from : join) : from;
  const end = outward ? to : direct ? to : join;
  if (!outward) path.reverse();
  if (distance(path.at(-1)!, end) < 0.3) path.pop();
  path.push(end);
  let previous = start;
  for (let i = 0; i < path.length; i++) {
    const next = path[i]!;
    if (!guidedClear(plan, previous, next, i === 0 && (direct || !outward))) return;
    previous = next;
    yield;
  }
  if (direct) return path;
  const access = outward
    ? yield* outside(plan, from, false, join, join, detour)
    : yield* outside(plan, join, false, to, to, detour);
  if (access) return outward ? access.concat(path) : path.concat(access);
}

function* haiyunCrossingRoute(
  plan: Game,
  start: Point,
  target: DirectoryWalkPoint,
  detour: boolean,
): Generator<void, WalkPoint[] | null | undefined> {
  const clear = (a: Point, b: Point, starting: boolean) => guidedClear(plan, a, b, starting);
  const direct = haiyunCampusCrossingPath(start, target, clear);
  if (direct !== undefined) return direct;
  const { campus } = haiyunCampusCrossing;

  // Join the campus-side apron before crossing when starting at a classroom.
  if (
    target.key === "p389913" &&
    start.x >= 820 &&
    start.x < campus.x &&
    start.z >= 380 &&
    start.z <= 515
  ) {
    const crossing = haiyunCampusCrossingPath(campus, target, clear);
    if (!crossing) return null;
    const approach = yield* outside(plan, start, false, campus, campus, detour);
    return approach ? approach.concat(crossing) : null;
  }

  if (target.key === "b390021") {
    const crossing = haiyunCampusCrossingPath(
      start,
      { ...campus, key: haiyunCampusGate.key },
      clear,
    );
    if (!crossing) return crossing;
    const approach = yield* outside(plan, campus, false, target, target, detour);
    return approach ? crossing.slice(0, -1).concat(approach) : null;
  }
}

function* outside(
  plan: Game,
  start: Point,
  underground: boolean,
  stop: Point,
  id: number | WalkSurfacePoint,
  detour: boolean,
) {
  // A directory pin represents a walkable entrance, not a stamp radius.
  // A short clear approach should never send someone back to the road.
  if (
    typeof id !== "number" &&
    !underground &&
    distance(start, id) < 64 &&
    (!onResidencePaving(id) || onResidencePaving(start) || distance(start, id) < 2) &&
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
  if ((typeof id === "number" && (!detour || path)) || (path && isBoreWalkPoint(id))) return path;
  const length = (line: Point[]) =>
    line.reduce((sum, p, i) => sum + laneDistance(line[i - 1] ?? start, p), 0);
  if (
    path &&
    ((nearResidencePaving(start) && onResidencePaving(target)) ||
      length(path) < distance(start, target) * 1.65 + 18)
  )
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
  target: WalkSurfacePoint,
  id: number | WalkSurfacePoint,
  connections?: Connections,
): Generator<void, Point[] | undefined> {
  // A player or destination on the lawn can always reach the public path.
  const clear =
    connections || onArtsLawn(start.x, start.z) || onArtsLawn(target.x, target.z)
      ? guidedClear
      : roadClear;
  const bore = isBoreWalkPoint(target) ? target : undefined;
  const range = typeof id === "number" ? stampRadius(id) - 1.4 : 0;
  const gap = (p: Point) =>
    typeof id === "number" ? plan.landmarkDistance(id, p) : distance(p, target);
  const pavedArrival = typeof id !== "number" && onResidencePaving(target);
  const pavedStart = !underground && pavedArrival && nearResidencePaving(start);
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
      if ((!pavedStart || onResidencePaving(p)) && clear(plan, start, p, true))
        visit(p, laneDistance(start, p, d) * 1.12);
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
    if (bore) {
      // Only a portal can enter the bore. A road on the hill above it
      // may share the same plan coordinates as the viewing stop.
      if (p.portal) return trace(start, cur).concat(bore);
    } else {
      const finish = distance(p, target);
      if (gap(p) < range || (pavedArrival && finish < 0.001)) return trace(start, cur);
      if (finish < 75 && (!pavedArrival || onResidencePaving(p))) {
        const length = cur.length + laneDistance(p, target, finish) * 1.12;
        if (length < total && clear(plan, p, target)) {
          shortest = cur;
          total = length;
        }
      }
      if (p.portal) visit(p.portal, cur.length + distance(p, p.portal), cur);
    }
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
const retreatReach = 0.45;
const coachRecheckMs = 500;
type CoachBlockage = { from: Point; aim: Point };
const bypassPavements = [...dananPedestrianPaths, ...westVillagePedestrianPaths];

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
  private coachSearch?: ReturnType<typeof walkingBypass>;
  private coachRetryDelay = 0;
  private bypass?: { through: number; start: Point; prior: number };
  private blockedLine?: { line: WalkPoint[]; index: number };
  private recheckCoachAt = 0;
  private recovery?: { origin: Point; blocked: Point };
  private progress?: { point: Point; remaining: number };
  private stalled = 0;
  private yielding = false;
  private failure?: string;
  private retreat?: { point: WalkPoint; fromTread: boolean };
  constructor(
    private g: Game,
    readonly id:
      | number
      | (WalkSurfacePoint & Pick<WalkTarget, "entrance" | "outlineCenter" | "pitch">),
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
    this.retreat = undefined;
    this.trafficWait = 0;
    this.coachBlockage = undefined;
    this.coachSearch = undefined;
    this.coachRetryDelay = 0;
    this.bypass = undefined;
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
    if (this.bypass && distance(this.bypass.start, this.g.subject) < 0.03) return this.bypass.prior;
    return this.routeDistance;
  }
  private get routeDistance() {
    return this.aim ? this.lengths[this.index]! + distance(this.g.subject, this.aim) : undefined;
  }
  fieldExit() {
    const g = this.g,
      support = g.footSupport;
    if (!g.walkingOnGround || g.underground || support?.floor || support?.deck.count) return;
    const plan = walkingSurvey(g);
    if (sportsExitPath(g.subject, (a, b, starting) => walkClear(plan, a, b, starting)))
      return {
        ...sportsOpening.outside,
        name: "篮球场侧开口",
        arrivalHint: "已走出围网 · 这里通向篮球场，原目的地的路线仍待确认",
      };
  }
  get retreatPoint() {
    return this.retreat?.point;
  }
  get statusMessage() {
    if (this.failure) {
      const point = this.retreatPoint;
      if (!point) return this.failure;
      const offset = angleDiff(this.bearing(point), this.g.view);
      const side = ["前", "右前", "右", "右后", "后", "左后", "左", "左前"][
        (Math.round(offset / (Math.PI / 4)) + 8) % 8
      ];
      return this.failure + " · 箭头在视角" + side + "方";
    }
    if (!this.following) return;
    if (this.recovery && this.search) return "前路受阻，正在查找步行绕路";
    if (this.yielding)
      return this.trafficWait < yieldSeconds
        ? "公交占道 · 按住前进尝试绕行"
        : "前路受阻，正在查找步行绕路";
  }
  get crossingHint() {
    const exit = libraryExitHint(this.g.subject);
    if (exit) return exit;
    if (
      this.following &&
      !this.yielding &&
      this.g.walkingOnGround &&
      !this.g.underground &&
      this.aim &&
      westVillageCrossingAhead(this.g.subject, this.aim)
    )
      return "前方过街 · 留意来车";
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
  toggleFollow(keepCamera = false) {
    if (!this.aim) return;
    this.following = !this.following;
    this.resetProgress();
    if (this.following && !keepCamera) this.recenterView();
  }
  private resetProgress() {
    this.progress = undefined;
    this.stalled = 0;
    this.recovery = undefined;
    this.yielding = false;
    this.failure = undefined;
    this.coachBlockage = undefined;
    this.coachSearch = undefined;
    this.coachRetryDelay = 0;
    this.trafficWait = 0;
  }
  private endFollow(traffic: boolean) {
    const p = this.g.subject;
    const coach = traffic ? this.coachBlockage : undefined;
    const aim = coach?.aim ?? this.aim ?? this.recovery?.blocked ?? p;
    const support = this.g.footSupport;
    const step = Math.PI / 4;
    const away = Math.round((this.bearing(aim) + Math.PI) / step);
    const retreat = [3, 1.5]
      .flatMap((reach) =>
        [0, 1, -1, 2, -2, 3, -3, 4].map((turn) => {
          const heading = (away + turn) * step;
          return {
            x: p.x + Math.sin(heading) * reach,
            z: p.z - Math.cos(heading) * reach,
            floor: support?.floor,
          };
        }),
      )
      .find((point) => {
        if (traffic) return this.clearBypass(p, point, true);
        if (this.g.loadedAt?.(point) === false) return false;
        if (!support) return walkClear(this.g, p, point, true);
        const to = traceSteps(this.g, { ...p, floor: support.floor }, point, true);
        return to !== null && (to?.floor ?? 0) === support.floor && !to?.deck.count;
      });
    this.blockedLine = coach ? { line: this.line, index: this.index } : undefined;
    this.bypass = undefined;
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
    this.retreat = retreat ? { point: retreat, fromTread: !!support?.deck.count } : undefined;
  }
  private checkProgress(dt: number, forward: number) {
    const point = this.g.subject;
    const remaining = this.routeDistance;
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
        this.endFollow(false);
        return false;
      }
    } else if (this.stalled >= stalledSeconds && this.aim && !this.g.underground) {
      if (this.bypass || this.coachBlockage) {
        this.endFollow(!!this.coachBlockage);
        return false;
      }
      this.recovery = { origin: { ...point }, blocked: this.aim };
      this.reroute();
    }
    return !this.search;
  }
  private preciseTurn(p: Point) {
    const next = this.line[this.index + 1];
    if (next && isBoreWalkPoint(next)) return !this.g.underground;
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
        !keepsResidencePaving(p, next) ||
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
  private obstaclesRequireReplan(from: Point) {
    const obstacles = this.g.obstacles;
    if (obstacles.length === this.obstacleCount) return false;
    if (!this.following || obstacles.length < this.obstacleCount) return true;

    // Static obstacle lists are append-only. Late transit furniture can
    // extend the shared index far away from the route in use.
    const added = obstacles.slice(this.obstacleCount);
    this.obstacleCount = obstacles.length;
    this.plan.kerbHeight = this.g.kerbHeight;
    for (let i = this.index; i < this.line.length; i++) {
      const to = this.line[i]!;
      const left = Math.min(from.x, to.x) - routeClearance;
      const right = Math.max(from.x, to.x) + routeClearance;
      const front = Math.min(from.z, to.z) - routeClearance;
      const back = Math.max(from.z, to.z) + routeClearance;
      if (
        added.some(
          ({ x, z, w, d }) =>
            x + w / 2 >= left && x - w / 2 <= right && z + d / 2 >= front && z - d / 2 <= back,
        )
      )
        return true;
      from = to;
    }
    return false;
  }
  private trafficWait = 0;
  private clearBypass(from: Point, to: Point, starting: boolean) {
    return (
      bypassLeg(this.g, from, to, starting) &&
      !throughFengtingWallGap(from, to) &&
      !cutsHaiyunCampusCrossing(from, to) &&
      walkClear(this.plan, from, to, starting, false, bypassRadius)
    );
  }
  private passCoach(aim: Point, dt: number) {
    const { g } = this;
    const p = g.subject;
    if (!g.busAt || g.underground) return true;
    const hit = coachAhead(g, p, aim);
    if (!hit) {
      this.coachSearch = undefined;
      if (this.coachBlockage && distance(this.coachBlockage.from, p) > 0.22) {
        this.coachBlockage = undefined;
        this.coachRetryDelay = 0;
        this.trafficWait = 0;
      }
      return true;
    }
    if (!this.coachBlockage || distance(this.coachBlockage.from, p) > 0.22) {
      this.coachBlockage = { from: { ...p }, aim: hit };
      this.coachSearch = undefined;
      this.coachRetryDelay = 0;
      this.trafficWait = 0;
    } else {
      this.coachBlockage.aim = hit;
    }
    this.trafficWait += dt;
    if (this.trafficWait >= stalledSeconds) {
      this.endFollow(true);
      return false;
    }
    this.coachRetryDelay = Math.max(0, this.coachRetryDelay - dt);
    if (this.trafficWait < yieldSeconds || this.coachRetryDelay) return false;
    if (!this.coachSearch) {
      this.coachSearch = walkingBypass(
        g,
        { ...p },
        this.line,
        this.index,
        this.clearBypass.bind(this),
        bypassPavements,
      );
      return false;
    }
    const end = performance.now() + 2;
    do {
      const next = this.coachSearch.next();
      if (!next.done) continue;
      this.coachSearch = undefined;
      this.coachRetryDelay = 0.23;
      const bypass = next.value;
      if (!bypass) return false;
      // Traffic may move while the local search is running. Check every
      // selected leg again from the feet before it becomes the aim.
      let from: Point = p;
      for (const to of bypass.points) {
        if (!this.clearBypass(from, to, from === p)) return false;
        from = to;
      }
      const prior = this.remaining!;
      this.line.splice(this.index, bypass.next - this.index, ...bypass.points);
      this.bypass = { through: this.index + bypass.points.length - 1, start: { ...p }, prior };
      this.from = { ...p };
      this.measure();
      this.progress = undefined;
      this.checked = undefined;
      this.dirty = true;
      return true;
    } while (performance.now() < end);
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
      return;
    }
    if (this.search) {
      this.checkProgress(dt, y);
      return { x: 0, y: 0 };
    }
    if (!this.aim) return { x: 0, y: 0 };
    const onStairs = !!(this.aim.floor || g.footSupport);
    this.yielding = !onStairs && !this.passCoach(this.aim, dt);
    if (this.yielding || !this.checkProgress(dt, y) || !this.aim) return { x: 0, y: 0 };
    const gap = distance(g.subject, this.aim);
    const cornerDistance = nearDananBusYard(g.subject.x, g.subject.z) ? 2.2 : 0.52;
    const corner = gap < cornerDistance && this.preciseTurn(g.subject);
    const exact = this.exactArrival && this.index === this.line.length - 1;
    if (!this.bypass && !onStairs && !corner && !exact && gap < 0.5) return;
    if (gap < 0.018) return { x: 0, y: 0 };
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
    const limit =
      exact || this.bypass
        ? Math.max(0.035, gap * (exact ? 0.25 : 0.36))
        : onStairs || corner
          ? 0.13 + gap * 0.49
          : 1;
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
      const reachedRetreat =
        this.retreat &&
        distance(this.retreat.point, p) < retreatReach &&
        (!this.retreat.fromTread || !support?.deck.count);
      const moved =
        leftWallGap ||
        reachedRetreat ||
        distance(this.retry, p) > (coach ? 2 : this.failure ? 3 : 10);
      let cleared = false;
      if (coach && now >= this.recheckCoachAt && !moved) {
        // Only poll the previously occupied leg. A parked coach should
        // never cause repeated graph searches or re-enable following.
        this.recheckCoachAt = now + coachRecheckMs;
        cleared = !this.g.busAt?.(coach.aim.x, coach.aim.z, 0.34, 0);
      }
      if (moved || cleared) {
        const route = this.blockedLine;
        this.blockedLine = undefined;
        this.resetProgress();
        if (cleared && !moved && route) {
          this.line = route.line;
          this.index = route.index;
          this.from = { ...p };
          this.retry = undefined;
          this.retreat = undefined;
          this.checked = undefined;
          this.dirty = true;
        } else this.reroute(coach ? { x: p.x, z: p.z } : undefined);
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
            if (this.recovery) this.endFollow(false);
            else {
              this.following = false;
              this.retry = { ...p };
            }
          } else if (this.recovery) this.stalled = 0;
          break;
        }
      } while (performance.now() < end);
    }
    if (!this.aim) {
      if (this.retreat && (!this.checked || distance(this.checked, p) > 0.08)) {
        this.checked = { ...p };
        this.dirty = true;
      }
      return;
    }
    if (this.detour && this.remaining! < this.explainUntil) this.detour = undefined;
    if (
      this.plan.obstacles !== this.g.obstacles ||
      this.obstaclesRequireReplan(p) ||
      this.plan.footbridge !== this.g.footbridge ||
      this.plan.walks !== this.g.walks ||
      distance(this.plan.car, this.g.car) > 0.1 ||
      this.plan.car.yaw !== this.g.car.yaw
    ) {
      this.reroute();
      return;
    }
    if (this.yielding || this.coachSearch) return;
    if (this.bypass && this.following) {
      this.dirty = true;
      const next = this.line[this.index + 1];
      if (
        !next ||
        distance(p, this.aim) >= 0.18 ||
        !walkClear(this.plan, p, next, true, false, bypassRadius)
      )
        return;
      this.index++;
      this.from = { ...p };
      this.checked = undefined;
      if (this.index > this.bypass.through) this.bypass = undefined;
      return;
    }
    this.bypass = undefined;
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
    const indoorTarget = typeof this.id !== "number" && !!this.id.floor;
    const next = this.line[this.index + 1];
    const gap = distance(p, this.aim);
    if (
      next &&
      gap < (this.aim.keepTurn ? 0.4 : 1.6) &&
      ((gap < 0.52 && !support && !this.aim.floor && (gap < 0.018 || !this.preciseTurn(p))) ||
        shortcut(clearance, p, next, indoorTarget))
    )
      this.index++;
    if (this.g.underground) return;
    let last = Math.min(this.index + 5, this.line.length - 1);
    for (let i = this.index; i < last; i++) if (this.line[i]!.keepTurn) last = i;
    for (let i = last; i > this.index; i--) {
      const to = this.line[i]!;
      if (distance(p, to) < 22 && shortcut(clearance, p, to, indoorTarget)) {
        this.index = i;
        break;
      }
    }
    const to = this.aim!;
    if (old !== this.index) this.from = { ...p };
    const prev = this.from;
    const inTunnel = distance(prev, to) > 900 && Math.abs(p.z - tunnelZ(p.x)) < 4.2;
    if (inTunnel || isBoreWalkPoint(to)) return;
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
    const retreat = this.retreatPoint;
    const show = visible && !!(this.aim || retreat);
    if (this.marks) this.marks.mesh.visible = show;
    if (!show || !this.dirty) return;
    this.marks ??= new WalkingMarks(scene);
    if (retreat) this.marks.drawRetreat(this.g, retreat);
    else this.marks.draw(this.g, this.line, this.index, this.remaining!);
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
