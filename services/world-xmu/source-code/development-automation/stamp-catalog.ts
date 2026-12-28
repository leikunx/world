import { haiyunEastDescription } from "../frontend-web-ux/src/pages/home/haiyun-east-descriptions";
import { haiyunEastStop } from "../frontend-web-ux/src/pages/home/haiyun-east-stops";
import {
  haiyunEastStampPorch,
  haiyunEastStampCeiling,
} from "../frontend-web-ux/src/pages/home/haiyun-east-stamps";
import { haiyunPhaseStop } from "../frontend-web-ux/src/pages/home/haiyun-phase-stops";
import { haiyunWestDescription } from "../frontend-web-ux/src/pages/home/haiyun-west-descriptions";
import {
  haiyunWestStampCeiling,
  haiyunWestStampPorches,
} from "../frontend-web-ux/src/pages/home/haiyun-west-stamps";
import { haiyunWestStop } from "../frontend-web-ux/src/pages/home/haiyun-west-stops";
import {
  HAIYUN_STATION_STAMP_KEY,
  haiyunStationStampPorches,
} from "../frontend-web-ux/src/pages/home/haiyun-station-stamp";
// One compact table for the browser and the installed Bun worker. The VM
// receives coordinates, never the map generator or its scene dependencies.
import { haiyunAcademicTarget } from "../frontend-web-ux/src/pages/home/haiyun-academic-address";
import {
  haiyunBlockApproach,
  haiyunBlockReference,
} from "../frontend-web-ux/src/pages/home/haiyun-block-presentation";
import { haiyunCampusGate } from "../frontend-web-ux/src/pages/home/haiyun-campus-gate";
import {
  haiyunCampusGatePorch,
  haiyunCampusGateStampKey,
} from "../frontend-web-ux/src/pages/home/haiyun-campus-gate-stamp";
import { haiyunWingPorch } from "../frontend-web-ux/src/pages/home/haiyun-wing-stamps";
import { haiyunWingForKey } from "../frontend-web-ux/src/pages/home/haiyun-wings";
import { campusPlaces } from "../frontend-web-ux/src/pages/home/campus-index";
import { travelTarget } from "../frontend-web-ux/src/pages/home/atlas";
import { terrainHeight } from "../frontend-web-ux/src/pages/home/relief";
import { northStampAddress, northStampPorch } from "../frontend-web-ux/src/pages/home/north-stamps";
import { stops, type StampPorch } from "../backend-service/landmarks";
import type { Game } from "../frontend-web-ux/src/pages/home/game";
import {
  inside,
  edgeDistance,
  map,
  type Outline,
} from "../frontend-web-ux/src/pages/home/geography";
import { hillsideLots } from "../frontend-web-ux/src/pages/home/hillside-lots";
import {
  diningCourts,
  apartmentNumbers,
  apartmentWings,
  northHousing,
  academics,
  blockOutline,
  galleries,
  northFloors,
} from "../frontend-web-ux/src/pages/home/east-plan";
import { haibinLots } from "../frontend-web-ux/src/pages/home/haibin-lots";
import { haibinRowLots } from "../frontend-web-ux/src/pages/home/haibin-rows";
import east from "../../data/survey/east-neighbors/footprints.json" with { type: "json" };
import coast from "../../data/survey/haiyun-neighbors/footprints.json" with { type: "json" };
import coverage from "../../data/survey/xmu-map/coverage.json" with { type: "json" };
import type { SiteRow } from "@libraries/xmu-multiplayer/protocol";

const round = (x: number) => Math.round(x * 10) / 10;
// The archived north-side markers fall inside the preceding row's approaches.
const westPins = new Map<string, readonly [number, number]>([
  ["seaside-W19", [684.98, 448.69]],
  ["seaside-W20", [703.58, 448.69]],
]);
const links = [
  "b392865",
  "s385234",
  "b382408",
  "",
  "",
  "",
  "b377588",
  "b389702",
  "b392867",
  "",
  "b392907",
  "b385228",
  "",
  "s386915",
  "b389900",
  "b388776",
  "s389686",
  "",
  "",
  "watersports",
];
export function catalog() {
  const rows = new Map<string, SiteRow>();
  const aliases: Record<string, string> = {};
  const porches: Record<string, StampPorch | StampPorch[]> = {};
  const footOnly = new Set<string>([haiyunCampusGateStampKey]);
  const refs: Record<string, (string | number)[]> = { ...coverage.records, ...coverage.additional };
  const roofs = new Set<string>();
  for (const p of campusPlaces) {
    const [type, u, v] = refs[p.key] ?? [];
    // A shop, ATM or AED does not create a second building at the same address.
    if (type === "host" || type === "near") {
      aliases[p.key] = String(u);
      continue;
    }
    const x = typeof u === "number" && type === "roof" ? u : p.x;
    const z = typeof v === "number" && type === "roof" ? v : p.z;
    const target = haiyunAcademicTarget(p);
    if (p.key === "b390018" && target?.entrance) {
      // C311 is a separate exterior reference. Use the office's modeled entrance.
      const dx = target.entrance.x - target.x;
      const dz = target.entrance.z - target.z;
      const length = Math.hypot(dx, dz);
      porches[p.key] = {
        x: target.x,
        z: target.z,
        sin: dx / length,
        cos: dz / length,
        start: -1.2,
        end: length + 0.45,
        halfWidth: 2.5,
      };
    }
    if (type === "roof") roofs.add(p.key);
    rows.set(p.key, [
      p.key,
      p.name,
      p.kind,
      round(x),
      round(z),
      target?.x ?? round(p.walk[0]!),
      target?.z ?? round(p.walk[1]!),
      Math.ceil(terrainHeight(x, z)) + (type === "roof" ? 50 : 18),
      [],
      [],
    ]);
  }
  for (const p of campusPlaces) {
    const row = rows.get(aliases[p.key]!);
    if (row && !haiyunAcademicTarget(p)?.reference?.hideStamp)
      row[8].push(round(p.walk[0]!), round(p.walk[1]!));
  }
  const legacy = stops.map((s, i) => {
    const k = links[i] || "stop-" + i;
    const target = travelTarget({ driving: false } as Game, s, i);
    const row: SiteRow = rows.get(k) ?? [
      k,
      s.name,
      "校园风光",
      s.x,
      s.z,
      round(target.x),
      round(target.z),
      Math.ceil(terrainHeight(s.x, s.z)) + 33,
      [],
      [],
    ];
    row[8].push(s.x, s.z, round(target.x), round(target.z));
    rows.set(k, row);
    return k;
  });
  // Associate individual footprints once, using calibrated roof samples. Keep
  // unmatched structures reachable even if the public directory has no name.
  const claimed = new Set<string>();
  const shapes: Record<string, string> = {};
  function attach(key: string, label: string, outline: Outline, height: number, prefer?: string) {
    const x = round(outline.reduce((s, p) => s + p[0], 0) / outline.length);
    const z = round(outline.reduce((s, p) => s + p[1], 0) / outline.length);
    let found = prefer && !claimed.has(prefer) ? rows.get(prefer) : undefined;
    if (!found) {
      let best = Infinity;
      for (const t of rows.values()) {
        if (!roofs.has(t[0]) || claimed.has(t[0])) continue;
        if (!inside(outline, t[3], t[4]) && edgeDistance(outline, t[3], t[4]) > 2.5) continue;
        const d = Math.hypot(x - t[3], z - t[4]);
        if (d < best) {
          best = d;
          found = t;
        }
      }
    }
    const roof = Math.ceil(terrainHeight(x, z) + height + 12);
    if (!found) {
      // Place the entrance outside an edge. Game.walkTo resolves obstacles.
      const a = outline[0]!,
        b = outline[1]!;
      const ex = (a[0] + b[0]) / 2,
        ez = (a[1] + b[1]) / 2;
      const f = 5 / Math.max(1, Math.hypot(ex - x, ez - z));
      found = [
        key,
        label,
        "楼宇",
        x,
        z,
        round(ex + (ex - x) * f),
        round(ez + (ez - z) * f),
        roof,
        [],
        [],
      ];
      rows.set(key, found);
    }
    claimed.add(found[0]);
    found[7] = Math.max(found[7], roof);
    found[9] = outline.flat().map(round);
    shapes[key] = found[0];
  }
  for (const [id, height, points] of map.buildings) {
    const [x, z] = points[0]!;
    const district = x > 300 ? "海韵" : x < -1000 ? "演武" : z < -475 ? "凌云" : "思明";
    attach("osm-" + id, district + "建筑 · " + String(id).slice(-5), points, height);
  }
  // This coastal footprint stands beyond the playable shoreline. The
  // closest legal public viewpoint is on the western side of the inlet.
  const overlook = rows.get(shapes["osm-1289670438"]!);
  if (overlook) {
    overlook[5] = 1519.9;
    overlook[6] = 612.2;
  }
  for (const [id, block] of Object.entries(hillsideLots)) {
    const row = rows.get(id);
    if (row && !row[9].length) attach("hillside-" + id, row[1], blockOutline(block), 26, id);
  }
  for (const { number, lot } of galleries) {
    const row = rows.get("haiyun-" + number);
    // A transverse gallery connects two wings of the same numbered house.
    if (row) row[8].push(round(lot[0]), round(lot[1]));
  }
  for (const [prefix, group, title] of [
    ["hy", apartmentWings, "海韵公寓"],
    ["north", northHousing, "海韵北区"],
    ["east", academics, "海韵教学区"],
    ["coast", haibinLots, "海滨住宅"],
    ["bay", haibinRowLots, "海滨东区"],
  ] as const) {
    for (const [i, block] of group.entries()) {
      const id = prefix + "-" + i;
      const [x, z] = block;
      const duplicate = [...rows.values()].find(
        (t) => t[9].length && Math.hypot(t[3] - x, t[4] - z) < 3,
      );
      if (duplicate) {
        shapes[id] = duplicate[0];
        continue;
      }
      const number = prefix === "hy" ? apartmentNumbers[i] : undefined;
      attach(
        id,
        title + (number ? number + "号楼 · 侧翼 " + (i + 1) : " · " + (i + 1)),
        blockOutline(block),
        prefix === "north" ? northFloors(i) * 3.3 : 32,
        number ? "haiyun-" + number : undefined,
      );
    }
  }
  // Independent neighbourhood surveys include individually modeled houses
  // that the campus directory groups together. Join them to named outlines first.
  for (const [prefix, area, group] of [
    ["eastside", "海滨", east.buildings],
    ["seaside", "海韵", coast.buildings],
  ] as const) {
    for (const b of group) {
      const id = prefix + "-" + b.id;
      const duplicate = [...rows.values()].find(
        (t) => t[9].length && Math.hypot(t[3] - b.x, t[4] - b.z) < 4,
      );
      if (duplicate) {
        shapes[id] = duplicate[0];
        continue;
      }
      const label = ("name" in b && b.name) || area + "街区 · " + b.id;
      attach(id, label, blockOutline([b.x, b.z, b.yaw, b.width, b.depth]), b.floors * 4);
    }
  }
  // Resolve names and door geometry here, before removing the scene from
  // the installed API. Preserve existing stamp keys and legacy aliases.
  for (const [key, row] of rows) {
    if (key === haiyunCampusGateStampKey) {
      porches[key] = haiyunCampusGatePorch;
      row[5] = haiyunCampusGate.x;
      row[6] = haiyunCampusGate.z;
      continue;
    }
    if (key === HAIYUN_STATION_STAMP_KEY) {
      porches[key] = haiyunStationStampPorches();
      footOnly.add(key);
      continue;
    }
    const east = haiyunEastStop(key);
    if (east) {
      row[1] = haiyunEastDescription(key)!.displayName;
      row[5] = east.walk.x;
      row[6] = east.walk.z;
      row[7] = haiyunEastStampCeiling(key)!;
      porches[key] = haiyunEastStampPorch(key)!;
      footOnly.add(key);
      continue;
    }
    const ref = haiyunBlockReference(key);
    const westPorches = haiyunWestStampPorches(key);
    if (westPorches) {
      const stop = haiyunWestStop(key) ?? haiyunPhaseStop(key);
      if (stop) {
        row[1] = haiyunWestDescription(key)?.displayName ?? row[1];
        row[5] = stop.walk.x;
        row[6] = stop.walk.z;
      }
      if (ref) aliases[ref.code] = key;
      row[7] = haiyunWestStampCeiling(key) ?? row[7];
      porches[key] = westPorches.length === 1 ? westPorches[0]! : [...westPorches];
      footOnly.add(key);
      continue;
    }
    const westPin = westPins.get(key);
    if (westPin) [row[5], row[6]] = westPin;
    const approach = ref && haiyunBlockApproach(key);
    if (ref && approach) {
      const [x, z] = approach.walk;
      aliases[ref.code] = key;
      row[5] = x;
      row[6] = z;
      porches[key] = { x, z, sin: 0, cos: 1, start: -2, end: 2, halfWidth: 2 };
      footOnly.add(key);
      continue;
    }
    const porch = northStampPorch(key) ?? haiyunWingPorch(key);
    if (porch) porches[key] = porch;
    const wing = haiyunWingForKey(key);
    const address = wing
      ? { name: wing.name, walkX: wing.approach.x, walkZ: wing.approach.z }
      : northStampAddress(key);
    if (address) {
      row[1] = address.name;
      row[5] = address.walkX;
      row[6] = address.walkZ;
    }
  }
  const { x, z } = diningCourts[0];
  const firstHall = { x, z };
  return {
    rows: [...rows.values()],
    aliases,
    legacy,
    shapes,
    porches,
    firstHall,
    footOnly: [...footOnly],
  };
}
export function catalogModule() {
  const { rows, aliases, legacy, porches, firstHall, footOnly } = catalog();
  const encode = ({ x, z, sin, cos, start, end, halfWidth }: StampPorch) => [
    x,
    z,
    sin,
    cos,
    start,
    end,
    halfWidth,
  ];
  const packed = Object.fromEntries(
    Object.entries(porches).map(([key, porch]) => [
      key,
      Array.isArray(porch) ? porch.map(encode) : encode(porch),
    ]),
  );
  const kinds = [...new Set(rows.map((row) => row[2]))];
  const packedRows = rows.map(([key, name, kind, ...details]) => [
    key,
    name,
    kinds.indexOf(kind),
    ...details,
  ]);
  const data = JSON.stringify({
    rows: packedRows,
    aliases,
    legacy,
    porches: packed,
    firstHall,
    footOnly,
  });
  // Reconstruct the runtime lookup shape once in the generated standalone module.
  return (
    `export const table=(()=>{const data=${data};const kinds=${JSON.stringify(kinds)};` +
    "const rows=data.rows.map(([key,name,kind,...details])=>[key,name,kinds[kind],...details]);" +
    "const decode=([x,z,sin,cos,start,end,halfWidth])=>({x,z,sin,cos,start,end,halfWidth});" +
    "const porches=Object.fromEntries(Object.entries(data.porches).map(([key,porch])=>" +
    "[key,!porch.length||Array.isArray(porch[0])?porch.map(decode):decode(porch)]));" +
    "return {...data,rows,porches};})();\n"
  );
}
