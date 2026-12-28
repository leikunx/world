import { haiyunStudentWalk } from "./haiyun-student-stop";
import { sanjiaPlazaPlace, sanjiaPlazaWalk, sanjiaPlazaFraming } from "./sanjia-plaza";
import { canOpenMailbox } from "./mailbox-approach";
import { galleries } from "./east-plan";
import { hillsideLots } from "./hillside-lots";
import { haibinLots } from "./haibin-lots";
import { completeGrid } from "./heightmap";
import { nanputuoBank } from "./nanputuo-stop";
import { waterSportsCenter, nanputuoIndex } from "../../../../backend-service/landmarks";
import { dockHeading, dockOrigin } from "./training-dock";
import { apartmentWings, northHousing, academics, blockOutline, eastPaths } from "./east-plan";
import { entranceView } from "./arts-plan";
import { artsApproach } from "./haibin-plan";
import { reservoirLink } from "./reservoir-loop";
import { terrainHeight, grid, tunnelYaw, tunnelZ } from "./relief";
import { mainland, map, isYanwuCourt, type Outline } from "./geography";
import { distance, Game, stops, type Point, type WalkTarget } from "./game";
import { canReadInscription } from "./chen-plaza";
export { chenWalk, canReadInscription } from "./chen-plaza";
export const centerOfMap = { x: -280, z: -135 };
export const mapScale = 0.19;
export const songenWalk: [number, number, number, number] = [-711, -316, -1.14, -0.48];
// The numbered map stop is on the plaza. Aim at the tower itself, even when
// the walker reaches the discovery radius from a side street.
export const songenTower = { x: -750.7, z: -334.8 };
export const songenForecourt = {
  name: "颂恩楼（嘉庚三）",
  key: "b377588",
  x: songenWalk[0],
  z: songenWalk[1],
  pitch: songenWalk[3],
  entrance: songenTower,
} satisfies WalkTarget;
const pinRadius = 8;

export function mapSelection(canvas: HTMLCanvasElement, e: MouseEvent, g: Game) {
  const rect = canvas.getBoundingClientRect();
  const left = e.clientX - rect.left - canvas.clientLeft;
  const top = e.clientY - rect.top - canvas.clientTop;
  const point = {
    x:
      centerOfMap.x +
      ((left / (rect.width - 2 * canvas.clientLeft) - 0.5) * canvas.width) / mapScale,
    z:
      centerOfMap.z +
      ((top / (rect.height - 2 * canvas.clientTop) - 0.5) * canvas.height) / mapScale,
  };
  let id = -1;
  let nearest = pinRadius - 0.5;
  stops.forEach((stop, i) => {
    const d = distance(stop, point) * mapScale;
    if (d <= nearest) {
      nearest = d;
      id = i;
    }
  });
  const carDistance = distance(g.car, point) * mapScale;
  if (!g.driving && carDistance < nearest && carDistance <= 11) return { point: g.car, id: -1 };
  return { point, id };
}

export function previewTravel(canvas: HTMLCanvasElement, g: Game) {
  const hint = document.getElementById("travelPreview")!;
  canvas.onpointermove = (e) => {
    if (e.pointerType !== "mouse") return;
    const { point, id } = mapSelection(canvas, e, g);
    const place = stops[id];
    const meters = Math.round(distance(g.subject, place ?? point));
    const label = place
      ? "传送到" + place.name
      : point === g.car
        ? "回到车旁"
        : g.walks?.sample(point.x, point.z)?.floor ||
            g.solid(point.x, point.z, g.driving ? 1.05 : 0.34)
          ? "寻找附近安全落点"
          : "传送到这里";
    const copy = label + " · " + meters + " 米";
    if (hint.textContent !== copy) hint.textContent = copy;
    if (hint.hidden) hint.hidden = false;
    const width = hint.offsetWidth;
    hint.style.left = Math.max(8, Math.min(innerWidth - width - 8, e.clientX - width / 2)) + "px";
    hint.style.top = (e.clientY > 58 ? e.clientY - 46 : e.clientY + 15) + "px";
  };
  canvas.onpointerleave = canvas.onpointerdown = () => {
    hint.hidden = true;
  };
}

// Street-level approaches in marker order. Keep the player outside archways
// with a clear view of the landmark instead of looking out from underneath it.
const approaches: [number, number, number, number][] = [
  [-752.9, -516.6, 2.155, -0.265],
  [-539, -244, -1.17, -0.069],
  [-733, 57, 0.163, -0.31],
  [-858, -622, 0.065, -0.065],
  [-1478, -125, -1.395, -0.555],
  [-268, 259, 2.5, 0.04],
  songenWalk,
  [-734, 78, 3.18, 0.06],
  [-1178, -316.6, 2.026, -0.09],
  [-997, -213, 0.49, -0.165],
  [-280.7, 171.6, -0.14, -0.177],
  [-981, -80, 0.45, -0.05],
  sanjiaPlazaWalk,
  [-102.5, -319.3, 0.07, -0.06],
  [entranceView.point.x, entranceView.point.z, entranceView.yaw, entranceView.pitch],
  [245, 230, 3.17, -0.21],
  [-210, tunnelZ(-210), Math.PI / 2 - tunnelYaw, -0.08],
  haiyunStudentWalk,
  [854, 449, -0.16, -0.19],
  [dockOrigin.x, dockOrigin.z, dockHeading, 0.35],
];

// Level ground on the east bank, facing the pontoon. Leave the deck free
// for pedestrians and space beside the car to get out.
const shoreParking: [number, number, number, number] = [
  90.5,
  -332.5,
  Math.atan2(dockOrigin.x - 90.5, -332.5 - dockOrigin.z),
  0.16,
];

// Leave the timetable and the middle arch beside the avatar. A first-person
// camera has no intervening body and can look straight at the same point.
export function arrivalFraming(key: string | undefined, firstPerson: boolean, pitch?: number) {
  if (key === sanjiaPlazaPlace.key)
    return firstPerson ? { offset: 0, pitch: 0.15 } : sanjiaPlazaFraming;
  if (key === "p389923")
    return firstPerson ? { offset: 0, pitch: 0.02 } : { offset: -0.6, pitch: -0.12 };
  return { offset: key === "b382397" && !firstPerson ? -0.135 : 0, pitch };
}

export type PrepareArrival = (target: Point & { yaw: number }, arrive: () => void) => void;

// The clickable pin and the safe street-level approach can be different.
// Load for the same point the player will actually use, including the
// parking area when arriving at the dock by car.
export function travelTarget(g: Game, point: Point, id: number) {
  if (id === nanputuoIndex && g.walkingOnGround) return { ...nanputuoBank, freePin: false };
  const approach = g.driving && stops[id] === waterSportsCenter ? shoreParking : approaches[id];
  const [x, z, yaw, pitch] = approach ?? [
    point.x,
    point.z,
    point === g.car ? g.car.yaw : g.view,
    undefined,
  ];
  return { x, z, yaw, pitch, freePin: id < 0 && point !== g.car };
}

export function travelTo(g: Game, point: Point, id: number) {
  const target = travelTarget(g, point, id);
  const { x, z, yaw, pitch } = target;
  if (!g.teleport(target, yaw, pitch)) return;
  if (point === g.car) return "已回到车旁";
  g.stampArrival = id;
  if (distance({ x, z }, g.subject) > 0.1) return "已移至附近的安全位置";
  return approaches[id] ? "已抵达 · " + stops[id]!.name : "已移至所选位置";
}

// The eastern roofs are outside the gate radar. A player may already have
// opened either larger map by the time those footprints arrive.
let haibinRowLots: typeof import("./haibin-rows").haibinRowLots = [];
export async function loadCoastalMap() {
  const rows = await import("./haibin-rows");
  haibinRowLots = rows.haibinRowLots;
  mappedAreas = undefined;
}

function drawBase(c: CanvasRenderingContext2D, areas: Game["areas"], walls: Outline[]) {
  function area(p: Outline, color: string, holes: Outline[] = []) {
    c.beginPath();
    for (const ring of [p, ...holes]) {
      c.moveTo(...ring[0]!);
      for (let i = 1; i < ring.length; i++) c.lineTo(...ring[i]!);
      c.closePath();
    }
    c.fillStyle = color;
    c.fill("evenodd");
  }
  area(mainland, "#638862");
  // Merge adjacent cells of the same elevation band. The map is drawn
  // once at integer coordinates so contiguous rectangles share exact edges.
  const bandColors = Array.from({ length: 9 }, (_, i) => "rgba(22,65,49," + 0.07 * i + ")");
  for (let j = 0; j < grid.rows; j += 2) {
    const z = grid.z + j * grid.step;
    let start = grid.x,
      band = 0;
    for (let i = 0; i < grid.cols + 2; i += 2) {
      const x = grid.x + i * grid.step;
      const next = i < grid.cols ? Math.min(8, Math.floor(terrainHeight(x, z) / 10)) : 0;
      if (next === band) continue;
      if (band > 0) {
        c.fillStyle = bandColors[band]!;
        c.fillRect(start, z, x - start, 2 * grid.step);
      }
      start = x;
      band = next;
    }
  }
  for (const p of map.sand) area(p, "#d9bd7d");
  for (const [id, p] of map.fields) area(p, isYanwuCourt(id) ? "#45978d" : "#82ae61");
  for (const site of areas) if (site.color) area(site.outline, site.color, site.holes);
  for (const [id, p] of map.water) area(p, "#36a3b8", map.waterHoles[id]);
  for (const [, h, p] of map.buildings) area(p, h > 26 ? "#294752" : "#395753");
  for (const b of [
    ...apartmentWings,
    ...galleries.map(({ lot }) => lot),
    ...northHousing,
    ...haibinLots,
    ...haibinRowLots,
    ...Object.values(hillsideLots),
    ...academics,
  ])
    area(blockOutline(b), "#395753");
  area(
    Array.from({ length: 40 }, (_, i) => [
      -462 + 21.12 * Math.cos(i * 0.15708),
      -411 + 16.75 * Math.sin(i * 0.15708),
    ]),
    "#395753",
  );
  for (const path of eastPaths) {
    c.beginPath();
    for (const [x, z] of path) c.lineTo(x, z);
    c.lineWidth = 7.5;
    c.strokeStyle = "#fff0d3";
    c.stroke();
  }
  c.lineJoin = "round";
  c.lineCap = "round";
  const lakeside: (typeof map.roads)[number] = [-302, 2.2, 0, reservoirLink];
  for (const [id, w, , p] of [...map.roads, artsApproach, lakeside]) {
    c.setLineDash(id === 151338217 || id === 152575078 ? [15, 8] : []);
    c.beginPath();
    for (const [x, z] of p) c.lineTo(x, z);
    c.lineWidth = w;
    c.strokeStyle = [127162425, 127162412, 127162282, 152575077, 152575078].includes(id)
      ? "#ffb365"
      : w < 4
        ? "#ffedc58c"
        : "#fff0d3";
    c.stroke();
  }
  // Draw once with the district basemap so route arrows pass over the
  // actual breaks in the wall. Do not close the open chains.
  c.setLineDash([]);
  c.lineCap = "butt";
  c.lineWidth = 1.85;
  c.strokeStyle = "#352f25cf";
  c.beginPath();
  for (const path of walls) {
    c.moveTo(...path[0]!);
    for (let i = 1; i < path.length; i++) c.lineTo(...path[i]!);
  }
  c.stroke();
}
let base: HTMLCanvasElement;
let fullSurvey = false;
let mappedAreas: Game["areas"] | undefined;
export function cachedMap({ areas, walls }: Game) {
  // The first radar can be drawn before the rest of the terrain arrives.
  if (!base || completeGrid !== fullSurvey || mappedAreas !== areas) {
    mappedAreas = areas;
    fullSurvey = completeGrid;
    base = document.createElement("canvas");
    base.width = 3240;
    base.height = 1710;
    const c = base.getContext("2d")!;
    c.translate(1900, 1000);
    drawBase(c, areas, walls);
  }
  return base;
}
export function mapContext(g: Game, full: boolean, compact = false) {
  const canvas = document.getElementById(
    compact ? "compact" : full ? "atlas" : "radar",
  ) as HTMLCanvasElement;
  const ctx = canvas.getContext("2d")!;
  const scale = full ? mapScale : 1.23;
  const center = full ? centerOfMap : g.subject;
  const x = (v: number) => (v - center.x) * scale + canvas.width / 2;
  const z = (v: number) => (v - center.z) * scale + canvas.height / 2;
  const circle = (a: number, b: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x(a), z(b), r, 0, 2 * Math.PI);
    ctx.fill();
  };
  ctx.fillStyle = full ? "#143a4c" : "#247693";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const source = cachedMap(g);
  ctx.drawImage(source, x(-1900), z(-1000), source.width * scale, source.height * scale);
  ctx.textAlign = "center";
  if (full) {
    ctx.fillStyle = "#f8cb7a";
    ctx.font = "bold 17px sans-serif";
    ctx.fillText("情人谷  ·  两侧上坡路线", canvas.width / 2, 56);
    ctx.fillStyle = "#dae9e4";
    ctx.font = "15px sans-serif";
    ctx.fillText("沿橙色路线从凌云路或法学院路口上山", canvas.width / 2, 80);
    if (!compact) {
      ctx.fillText("虚线为隧道  ·  芙蓉隧道可步行或骑摩托", canvas.width / 2, 458);
      ctx.fillText("游戏内高差约 40 米", canvas.width / 2, 483);
    }
  }
  return { ctx, x, z, circle, canvas, radius: full ? pinRadius : 7 };
}
import { routeUnavailableLabel, walkRouteUnavailable } from "./route-recovery";
export function guide(
  g: Game,
  chosen: number,
  waypoint?: WalkTarget & { navigate: boolean },
  route?: import("./walking-route").WalkingGuide,
  loading = false,
  hint?: string,
  onward?: string,
  museum?: string,
  failed = false,
) {
  const id = chosen >= 0 ? chosen : g.nearest(true);
  const next = waypoint ?? stops[id];
  const bank = !waypoint && id === nanputuoIndex && g.walkingOnGround ? nanputuoBank : undefined;
  const arrow = document.getElementById("bearing")!;
  const selected = chosen >= 0 || waypoint?.navigate;
  const reading = !selected && canReadInscription(g);
  // The point used to arrive at a building is outside. Do not send
  // visitors back there while they are exploring the interior.
  const mailbox = !selected && !reading && canOpenMailbox(g);
  const exhibit = !selected && !reading && !mailbox && museum;
  const interior = !selected && !reading && !mailbox && !exhibit && hint;
  const trail = mailbox
    ? "给未来的自己留明信片"
    : exhibit
      ? "外观参观 · 查看展馆导览"
      : !selected && !reading && !interior && onward;
  const unavailable = !!selected && !loading && walkRouteUnavailable(route?.state, failed);
  const state = unavailable
    ? "unavailable"
    : mailbox
      ? "mailbox"
      : reading
        ? "inscription"
        : exhibit
          ? "museum"
          : trail
            ? "next"
            : !selected
              ? ""
              : loading
                ? "planning"
                : (route?.state ?? "direct");
  arrow.toggleAttribute(
    "hidden",
    !next ||
      (unavailable && !route?.retreatPoint) ||
      state === "planning" ||
      reading ||
      !!interior ||
      !!trail,
  );
  if (next && !reading && !interior && !trail && (!unavailable || route?.retreatPoint)) {
    const aim = route?.retreatPoint ?? route?.aim ?? bank ?? next;
    const bearing = Math.atan2(aim.x - g.subject.x, g.subject.z - aim.z);
    arrow.style.transform = "rotate(" + (bearing - g.view) + "rad)";
  }
  let label = document.getElementById("target") as HTMLButtonElement;
  if (label.dataset.route !== state) {
    // Safari can retain the follow switch's accessibility role after
    // aria-pressed is removed. Reading is a new action, not a toggle.
    if (reading || trail || unavailable) {
      const previous = label;
      const focused = previous === document.activeElement;
      label = document.createElement("button");
      label.id = previous.id;
      label.onclick = previous.onclick;
      label.append(...previous.childNodes);
      previous.replaceWith(label);
      if (focused) label.focus({ preventScroll: true });
    }
    label.dataset.route = state;
    label.disabled = !reading && !trail && !unavailable && state !== "ready";
    label.title = unavailable
      ? "查看其他走法 (G)"
      : mailbox
        ? "打开厦大信箱 (G)"
        : reading
          ? "读铭文 (G)"
          : exhibit
            ? "查看展馆导览 (G)"
            : trail
              ? "继续步行导航 (G)"
              : label.disabled
                ? ""
                : "切换跟随路线 (G)";
  }
  if (exhibit) {
    if (label.dataset.site !== exhibit) label.dataset.site = exhibit;
  } else if (label.dataset.site) delete label.dataset.site;
  const destination = document.getElementById("destination")!;
  const active = state === "ready" && route?.following;
  if (label.disabled || reading || trail || unavailable) label.removeAttribute("aria-pressed");
  else if (label.getAttribute("aria-pressed") !== String(!!active))
    label.setAttribute("aria-pressed", String(!!active));
  const reference = waypoint?.reference;
  const name = reference
    ? reference.hostKey && waypoint
      ? waypoint.name + " · " + reference.label
      : reference.label + " · " + reference.hint
    : next && next.name + (waypoint?.outside ? " · " + waypoint.outside : "");
  const copy =
    (unavailable && routeUnavailableLabel + " · " + name) ||
    (selected && route?.statusMessage) ||
    interior ||
    (trail
      ? trail
      : reading
        ? "陈嘉庚雕像  ·  读铭文"
        : next && state === "planning"
          ? name + (route?.replanning ? "  ·  正在重新规划步行路线" : "  ·  正在规划步行路线")
          : next
            ? name +
              "  ·  " +
              (state === "direct" ? "直线 " : state === "ready" ? "步行 " : "") +
              Math.ceil(
                route?.remaining ??
                  (waypoint || bank
                    ? distance(waypoint ?? bank!, g.subject)
                    : g.landmarkDistance(id)),
              ) +
              "\u00a0m" +
              (state === "ready" ? (active ? "  ·  跟随中" : "  ·  跟随") : "")
            : "✓ 地标探索完成");
  if (destination.textContent !== copy) destination.textContent = copy;
  const note = document.getElementById("routeNote")!;
  const reason = unavailable
    ? (route?.statusMessage ?? "点此查看可选操作 · G")
    : state === "ready" && !route?.statusMessage
      ? (route?.crossingHint ?? route?.publicRoute ?? route?.detour)
      : state === "direct" && route?.inWallGap
        ? "暂时没有可跟随的步道，直线距离仅供辨别方向"
        : undefined;
  if (note.textContent !== (reason ?? "")) {
    note.textContent = reason ?? "";
    note.hidden = !reason;
  }
}
