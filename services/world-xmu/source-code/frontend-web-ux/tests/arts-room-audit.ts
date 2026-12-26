import {
  Box3,
  DoubleSide,
  FrontSide,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Scene,
  type BufferGeometry,
  type Matrix4,
} from "three";
import { buildings } from "../src/pages/home/architecture";
import { artsBuildings } from "../src/pages/home/arts";
import { frame, north, west } from "../src/pages/home/arts/frame";
import type { Room } from "../src/pages/home/arts/school";
import { Campus } from "../src/pages/home/campus";
import { distance, Game, type Point } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import type { Floor, WalkSurfaces } from "../src/pages/home/walk-surfaces";

// Run explicitly with Bun from the owning service. The JSON goes to stdout.
// Both assemblies use the headless runtime geometry and the normal Game.tick path.
if (!process.env.WORLD_XMU_DATA_DIRECTORY) {
  throw Error("Set WORLD_XMU_DATA_DIRECTORY to an isolated data directory");
}

const playerRadius = 0.34;
const playerHeight = 1.8;
const walkStepLimit = 0.246;
const waypointTolerance = 0.035;
const probeInterval = 0.1;
const footTolerance = 0.055;
const maxHeadroom = 5.45;
const frameRates = [30, 60] as const;
const scenarioNames = ["arts", "campus"] as const;
type Scenario = (typeof scenarioNames)[number];
type Phase = "entry" | "return";

// B101 is the small hall below the two B ensemble classrooms. A411 is
// the posted fourth-floor meeting-room code in the third doorway.
const classroomsPerStorey = {
  A: [4, 4, 4, 4],
  B: [0, 0, 1, 1],
  C: [5, 5, 5, 5],
  D: [7, 7, 7, 7],
  E: [3, 3, 3, 3, 3, 3],
  F: [3, 3, 3, 3, 3, 3],
};
const classroomCodes = Object.entries(classroomsPerStorey).flatMap(([wing, counts]) =>
  counts.flatMap((count, storey) =>
    Array.from({ length: count }, (_, room) => {
      const code = wing + (100 * (storey + 1) + room + 1);
      return code === "A403" ? "A411" : code;
    }),
  ),
);

const n = (x: number, z: number) => frame(north, x, z);
const w = (x: number, z: number) => frame(west, x, z);
const round = (v: number) => Math.round(v * 1000) / 1000;
const storeyHeight = (floor: Floor) => 22.28 + (floor - 2) * 3.84;

interface Route {
  id: string;
  floor: Floor;
  path: readonly [Point, ...Point[]];
  hint: string;
  endFloor?: Floor;
  classroom?: boolean;
  corridorHint?: boolean;
}

const specialRoutes: readonly Route[] = [
  {
    id: "B101 小音乐厅",
    floor: 2,
    path: [n(41.4, -18.45), n(41.4, -20.44), n(38.694, -20.44)],
    hint: "小音乐厅",
    corridorHint: true,
  },
  {
    id: "415 卫生间",
    floor: 0,
    endFloor: 1,
    path: [w(6.2, 19.85), w(6.2, 13.55), w(2.62, 13.55)],
    hint: "卫生间",
  },
  {
    id: "415 雕塑工作室",
    floor: 0,
    endFloor: 1,
    path: [w(5.3, 19.85), w(5.3, 25.2)],
    hint: "雕塑工作室",
  },
  {
    id: "414 展厅与门厅",
    floor: 2,
    path: [w(5.24, 4.77), w(5.24, 9.04), w(14, 9.04)],
    hint: "展厅兼门厅",
  },
  {
    id: "426 音乐厅及舞台",
    floor: 3,
    path: [w(30.3, 19.66), w(26, 19.66), w(26, 14.38), w(14, 14.38)],
    hint: "舞台",
  },
  {
    id: "427 汉森咖啡厅",
    floor: 3,
    path: [w(32.4, 20), w(32.4, 37.5), w(13, 37.5)],
    hint: "咖啡厅",
  },
  {
    id: "426 音乐厅观海露台",
    floor: 4,
    path: [w(31.5, 34), w(31.5, 37.45), w(18, 38.8)],
    hint: "观海露台",
  },
  {
    id: "428 D 高墙天台",
    floor: 5,
    endFloor: 6,
    path: [
      n(53.14, -29.16),
      n(59.04, -29.16),
      n(59.04, -25.93),
      n(53.14, -25.93),
      n(53.14, -10.32),
      n(54.9, -10.32),
    ],
    hint: "高墙天台",
  },
  {
    id: "429 E 画室外平台",
    floor: 7,
    path: [n(-0.25, -37.61), n(-0.25, -33.08)],
    hint: "油画画室外平台",
  },
  {
    id: "430 E 小天台",
    floor: 7,
    endFloor: 8,
    path: [n(15.43, -37.53), n(15.43, -45.25), n(18.37, -45.25), n(18.37, -37.53), n(12, -36.75)],
    hint: "小天台",
  },
];

const closedAreas = [
  { id: "A 屋盖", p: n(18, -12), floor: 6 },
  { id: "B 屋盖", p: n(35.25, -25.25), floor: 6 },
  { id: "C 屋盖", p: n(39.05, -43), floor: 6 },
  { id: "F 屋盖", p: n(-31.15, -43), floor: 8 },
  { id: "B 二楼小厅上空", p: n(38.694, -20.44), floor: 3 },
] as const;

interface MeshInstance {
  geometry: BufferGeometry;
  matrix: Matrix4;
  bounds: Box3;
  color: string;
}

// Index vertical columns of real draw geometry. Decorative mesh instances
// also count, even when they do not register a collision barrier.
function indexMeshes(campus: Campus) {
  const cells = new Map<string, MeshInstance[]>();
  const cell = (v: number) => Math.floor(v / 3);
  let instances = 0;
  for (const [geometry, list] of campus.bins) {
    geometry.computeBoundingBox();
    for (const { matrix, color } of list) {
      const bounds = geometry.boundingBox!.clone().applyMatrix4(matrix);
      const instance = { geometry, matrix, bounds, color: `#${color.getHexString()}` };
      for (let x = cell(bounds.min.x); x <= cell(bounds.max.x); x++) {
        for (let z = cell(bounds.min.z); z <= cell(bounds.max.z); z++) {
          const key = `${x}:${z}`;
          const bucket = cells.get(key);
          if (bucket) bucket.push(instance);
          else cells.set(key, [instance]);
        }
      }
      instances++;
    }
  }

  const material = new MeshBasicMaterial({ side: DoubleSide });
  const mesh = new Mesh(undefined, material);
  const ray = new Raycaster();

  function vertical(x: number, z: number, start: number, end: number) {
    ray.ray.origin.set(x, start, z);
    ray.ray.direction.set(0, Math.sign(end - start), 0);
    ray.far = Math.abs(end - start);
    material.side = end < start ? FrontSide : DoubleSide;
    const low = Math.min(start, end);
    const high = Math.max(start, end);
    let nearest: { y: number; distance: number; color: string } | undefined;
    for (const { geometry, matrix, bounds, color } of cells.get(`${cell(x)}:${cell(z)}`) ?? []) {
      const { min, max } = bounds;
      if (x < min.x || x > max.x || z < min.z || z > max.z || max.y < low || min.y > high) continue;
      mesh.geometry = geometry;
      mesh.matrixWorld.copy(matrix);
      const hit = ray.intersectObject(mesh, false)[0];
      if (hit && (!nearest || hit.distance < nearest.distance))
        nearest = { y: hit.point.y, distance: hit.distance, color };
    }
    return nearest;
  }

  return { instances, vertical, dispose: () => material.dispose() };
}

type Probes = ReturnType<typeof indexMeshes>;
interface Pose extends Point {
  y: number;
  floor: Floor;
}

function reportRoute(
  game: Game,
  surfaces: WalkSurfaces,
  probes: Probes,
  route: Route,
  fps: number,
) {
  const dt = 1 / fps;
  const [start, ...waypoints] = route.path;
  const endFloor = route.endFloor ?? route.floor;
  const pose = (): Pose => ({
    x: round(game.player.x),
    z: round(game.player.z),
    y: round(game.height),
    floor: game.footSupport?.floor ?? 0,
  });
  const roomAtPlayer = () => surfaces.roomAt(game.player.x, game.player.z, game.height);
  const issues = new Map<string, { kind: string; phase: Phase; message: string; at: Pose }>();
  let phase: Phase = "entry";
  let lastProbe: Point | undefined;
  let travelled = 0;
  let headRays = 0;
  let footRays = 0;
  let terrainFootContacts = 0;
  let lowest: { clearance: number; at: Pose; phase: Phase; color?: string } | undefined;

  function issue(kind: string, message: string) {
    const key = `${phase}:${kind}`;
    if (!issues.has(key)) issues.set(key, { kind, phase, message, at: pose() });
  }

  function checkFloor(floor: Floor) {
    const support = game.footSupport;
    if ((support?.floor ?? 0) !== floor)
      issue("floor", `Expected walking floor ${floor}, found ${support?.floor ?? 0}`);
    if (route.classroom && Math.abs(game.height - storeyHeight(floor)) > 0.012)
      issue("height", `Expected floor ${floor} at ${storeyHeight(floor)} m`);
  }

  function measure(force = false) {
    const { x, z } = game.player;
    const y = game.height;
    if (route.classroom) checkFloor(route.floor);
    if (surfaces.blocked(x, z, y + 0.04, y + 1.78, playerRadius))
      issue("body overlap", "The walking body intersects a barrier");
    if (!force && lastProbe && distance(lastProbe, game.player) < probeInterval) return;
    lastProbe = { x, z };

    const sin = Math.sin(game.view);
    const cos = Math.cos(game.view);
    for (const lateral of [0, -0.3, 0.3]) {
      const hit = probes.vertical(x + lateral * cos, z + lateral * sin, y + 0.45, y + maxHeadroom);
      const clearance = hit ? hit.y - y : maxHeadroom;
      headRays++;
      if (!lowest || clearance < lowest.clearance)
        lowest = { clearance, at: pose(), phase, color: hit?.color };
      if (clearance < playerHeight)
        issue("headroom", `${round(clearance)} m at lateral offset ${lateral} m`);
    }

    // The deck index and the rendered upper face must agree at the foot.
    footRays++;
    const foot = probes.vertical(x, z, y + footTolerance, y - footTolerance);
    if (!foot) {
      // Open ground is rendered separately from the building instances.
      const groundContact =
        (game.footSupport?.floor ?? 0) === 0 && Math.abs(terrainHeight(x, z) - y) <= footTolerance;
      if (groundContact) terrainFootContacts++;
      else issue("foot contact", `No surface within ${footTolerance} m of the foot`);
    }
  }

  function walk(to: Point) {
    const budget = Math.ceil((distance(game.player, to) / 0.6 + 2) / dt);
    for (let tick = 0; tick < budget && distance(game.player, to) > waypointTolerance; tick++) {
      const before = { ...game.player };
      const y = game.height;
      const remaining = distance(before, to);
      game.view = Math.atan2(to.x - before.x, before.z - to.z);
      game.tick(dt, 0, Math.min(1, remaining * 3), false, false);
      travelled += distance(before, game.player);
      if (Math.abs(game.height - y) > walkStepLimit)
        issue("height jump", `Moved ${round(game.height - y)} m vertically in one tick`);
      measure();
    }
    if (distance(game.player, to) > waypointTolerance) {
      issue("movement", `Could not walk to (${round(to.x)}, ${round(to.z)})`);
      return false;
    }
    measure(true);
    return true;
  }

  game.reset();
  const placed = route.floor
    ? game.teleport(start, 0, undefined, route.floor)
    : game.walkTo(start, 0);
  let entered = false;
  let returned = false;
  let entryHint: ReturnType<typeof roomAtPlayer>;
  let returnHint: ReturnType<typeof roomAtPlayer>;
  if (!placed || distance(game.player, start) > 0.02) {
    issue("start", `Could not place the player at (${round(start.x)}, ${round(start.z)})`);
  } else {
    checkFloor(route.floor);
    measure(true);
    entered = waypoints.every(walk);
    if (entered) {
      checkFloor(endFloor);
      entryHint = roomAtPlayer();
      if (!entryHint?.hint.includes(route.hint) || (route.classroom && entryHint.code !== route.id))
        issue("room", `Expected ${route.hint}, found ${entryHint?.hint ?? "no room"}`);
      phase = "return";
      lastProbe = undefined;
      returned = route.path.slice(0, -1).reverse().every(walk);
      if (returned) {
        checkFloor(route.floor);
        returnHint = roomAtPlayer();
        if (route.corridorHint && !returnHint?.openAir)
          issue("corridor", `Expected the return corridor, found ${returnHint?.hint ?? "no room"}`);
      }
    }
  }

  return {
    id: route.id,
    fps,
    entered,
    returned,
    entryHint: entryHint?.hint ?? null,
    returnHint: returnHint?.hint ?? null,
    travelled: round(travelled),
    lowestHeadroom: lowest ? { ...lowest, clearance: round(lowest.clearance) } : null,
    headRays,
    footRays,
    terrainFootContacts,
    issues: [...issues.values()],
  };
}

function audit(scenario: Scenario) {
  const game = new Game();
  const campus = new Campus(new Scene(), game, true);
  campus.sign = () => {};
  if (scenario === "campus") {
    buildings(campus);
    campus.lot = "";
    campus.base = undefined;
    campus.place();
  }
  const rooms = new Map<string, Room>();
  const inventoryIssues: string[] = [];
  artsBuildings(campus, (room) => {
    if (room.id === "雕塑") return; // This entrance is in specialRoutes.
    if (rooms.has(room.id)) inventoryIssues.push(`Duplicate room ${room.id}`);
    rooms.set(room.id, room);
  });
  const surfaces = game.walks;
  if (!surfaces) throw Error(`${scenario}: Arts surfaces were not registered`);
  const probes = indexMeshes(campus);
  const routes: Route[] = [];
  for (const id of classroomCodes) {
    const room = rooms.get(id);
    if (!room) {
      inventoryIssues.push(`Missing room ${id}`);
      continue;
    }
    rooms.delete(id);
    const floor = (Number(id[1]) + 1) as Floor;
    routes.push({
      id,
      floor,
      path: [
        frame(room.axes, -1.55, 1.55),
        frame(room.axes, 0, 1.55),
        frame(room.axes, 0, 0),
        frame(room.axes, 0, -2.05),
      ],
      hint: id,
      classroom: true,
      corridorHint: true,
    });
  }
  for (const id of rooms.keys()) inventoryIssues.push(`Unexpected room ${id}`);
  routes.push(...specialRoutes);
  const results = routes.flatMap((route) =>
    frameRates.map((fps) => reportRoute(game, surfaces, probes, route, fps)),
  );
  probes.dispose();
  const unexpectedDecks = closedAreas.filter(({ p, floor }) => surfaces.sample(p.x, p.z, floor));
  const brokenRoutes = results.filter(
    (r) => !r.entered || !r.returned || r.issues.length > 0,
  ).length;
  const headroom = results.flatMap((r) => (r.lowestHeadroom ? [r.lowestHeadroom.clearance] : []));
  return {
    scenario,
    passed: !brokenRoutes && !inventoryIssues.length && !unexpectedDecks.length,
    counts: {
      numberedRooms: classroomCodes.length + 1, // B101 is the first special route.
      extraRoutes: specialRoutes.length - 1,
      routes: routes.length,
      attempts: results.length,
      reached: results.filter((r) => r.entered).length,
      returned: results.filter((r) => r.returned).length,
      brokenRoutes,
      meshInstances: probes.instances,
      clearanceRays: results.reduce((sum, r) => sum + r.headRays, 0),
      footRays: results.reduce((sum, r) => sum + r.footRays, 0),
      terrainFootContacts: results.reduce((sum, r) => sum + r.terrainFootContacts, 0),
    },
    minimumHeadroom: headroom.length ? Math.min(...headroom) : null,
    inventoryIssues,
    unexpectedDecks,
    results,
  };
}

const results = scenarioNames.map(audit);
console.log(JSON.stringify({ bun: Bun.version, frameRates, results }, null, 2));
for (const { scenario, counts, minimumHeadroom, passed } of results)
  console.error(
    `${scenario}: ${counts.reached}/${counts.attempts} entered, ${counts.returned}/${counts.attempts} returned, minimum headroom ${minimumHeadroom} m (${passed ? "pass" : "fail"})`,
  );
if (results.some((r) => !r.passed)) process.exitCode = 1;
