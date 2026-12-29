import { diningYaw } from "../frontend-web-ux/src/pages/home/haiyun-dining-plan.ts";
import { hallLots } from "../frontend-web-ux/src/pages/home/furong-plan.ts";
import { coastalRows } from "../frontend-web-ux/src/pages/home/coastal-row-plan.ts";
import { rows, schools } from "../frontend-web-ux/src/pages/home/public-places.ts";
import { science, southStair } from "../frontend-web-ux/src/pages/home/science-plan.ts";
import { entranceSurvey } from "./entrance-survey.mjs";
import { templePagodaOutlines } from "../frontend-web-ux/src/pages/home/temple-pagodas.ts";
// The static Blender viewer preserves the original survey. Bake vertical offsets
// for the game only, one level per building, in the verified GLB node order.
import { terrainHeight as original } from "../blender/master-relief.ts";
import { branch, referenceBranch } from "../frontend-web-ux/src/pages/home/zengcuoan-plan.ts";
import { hall } from "../frontend-web-ux/src/pages/home/fengyu-plan.ts";
import { foundations } from "./foundations.mjs";
import { resolve } from "node:path";
import { terrainHeight, lakeLevel, tunnelFloor } from "../frontend-web-ux/src/pages/home/relief.ts";
import { map, span } from "../frontend-web-ux/src/pages/home/geography.ts";
import { gates } from "../frontend-web-ux/src/pages/home/gates.ts";
import * as plan from "../frontend-web-ux/src/pages/home/east-plan.ts";
import east from "../../data/survey/east-neighbors/footprints.json";
import haiyun from "../../data/survey/haiyun-neighbors/footprints.json";
import roofSurvey from "../../data/survey/xmu-map/roofs.json";
import manifest from "../../models/manifest.json";

const groups = await Bun.file(process.argv[2]).json();
const levels = new Map();
const offsets = new Map();
const origins = new Map();
const transforms = new Map();
function place(name, a, b, x, z, yaw) {
  if (a === x && b === z && yaw === 0) return;
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  offsets.set(name, [x - a, z - b]);
  transforms.set(name, [x - a * cos - b * sin, z - b * cos + a * sin, cos, sin]);
}
place("海韵图书馆", referenceBranch.x, referenceBranch.z, branch.x, branch.z, 0);
for (const [label, source, target] of [
  ["海韵学生住宿", plan.masterResidences, plan.residencePlan],
  ["海韵北区教工住宿", plan.masterStaff, plan.staffPlan],
]) {
  source.forEach(([a, b, angle], i) => {
    const [x, z, yaw] = target[i];
    place(label + " · " + (i + 1), a, b, x, z, yaw - angle);
  });
}
const { masterHall, westCourt, northGate, northMaster, diningCourts, westGate, westMaster } = plan;
place(
  "学生公寓西门",
  westMaster.x,
  westMaster.z,
  westGate.x,
  westGate.z,
  westGate.yaw - westMaster.yaw,
);
place(
  "海韵北区门",
  northMaster.x,
  northMaster.z,
  northGate.x,
  northGate.z,
  northGate.yaw - northMaster.yaw,
);
for (const hall of diningCourts) {
  const { name, x, z, sourceX, sourceZ } = hall;
  place(name, sourceX, sourceZ, x, z, hall === diningCourts[1] ? diningYaw : 0);
}
place(
  "学生公寓主入口",
  masterHall.x,
  masterHall.z,
  westCourt.x,
  westCourt.z,
  westCourt.yaw - masterHall.yaw,
);
function lot(name, x, z) {
  const [dx, dz] = offsets.get(name) ?? [0, 0];
  origins.set(name, original(x - dx, z - dz));
  levels.set(name, terrainHeight(x, z) - origins.get(name));
}
for (const [id, , poly] of map.buildings) {
  const { x, z } = span(poly);
  lot(manifest.mapping[id], x, z);
}
for (const { name, x, z, id } of gates) {
  // The master combines the twin stairs and their apron as one lot.
  if (id === "apartments") lot(name, westCourt.x, westCourt.z);
  else lot(name, x, z);
}
for (const [label, group] of [
  ["海韵学生住宿", plan.residencePlan],
  ["海韵北区教工住宿", plan.staffPlan],
  ["海滨东区教工住宅", plan.coastalHousing],
  ["海韵教学实验楼", plan.academics],
])
  group.forEach(([x, z], i) => lot(label + " · " + (i + 1), x, z));
for (const b of haiyun.buildings) lot("海韵周边 · " + b.id, b.x, b.z);
for (const b of east.buildings)
  lot(
    (b.name ?? "海滨周边住宅") + " · " + b.id,
    b.x - (Math.sin(b.yaw) * b.depth) / 2,
    b.z - (Math.cos(b.yaw) * b.depth) / 2,
  );
for (const [name, x, z] of [
  ["大南校门公交场站", -757, -542],
  ["南普陀寺", -853, -703],
  ["演武场看台", -974.7, -92.8],
  ...diningCourts.map(({ name, x, z }) => [name, x, z]),
  ["海韵图书馆", branch.x, branch.z],
  ["海滨餐厅", 156.8, 228.5],
  ["勤业餐厅", -461, -409],
  ["明培体育馆", -1140, -234],
  ["王清明游泳馆", -1240, -150],
  ["公交候车亭", -1278.4, -115],
  ["群贤楼群 · 156122784", -975, -252],
  ["艺术学院 · 1486350758", 479, 389],
  ["法学院 · 1486350759", 266, 294],
])
  lot(name, x, z);
levels.set("芙蓉隧道", tunnelFloor);
levels.set("芙蓉隧道西口上盖 · 560033609", tunnelFloor);
levels.set("情人谷亭廊", lakeLevel - 41);
for (const [
  name,
  {
    origin: [x, z],
  },
] of Object.entries(manifest.entries))
  if (name.startsWith("厦门软件园一期")) lot(name, x, -z);

// Courtyard plants and hardscape are regenerated from the current ground.
// Match the surveyed local centres, including lots on the old hillside.
const roofIds = new Set(Object.values(roofSurvey).flat());
const roofLots = new Map(
  map.buildings
    .filter(([id]) => roofIds.has(id))
    .map(([id, h, poly]) => {
      const { x, z } = span(poly);
      // Heights in the master include the hillside under the original lot.
      return ["OSM " + id, { h: h + original(x, z), count: 0 }];
    }),
);
if (roofLots.size !== roofIds.size) throw Error("Unknown roof lot");
let aprons = 0;
let hallInstances = 0;
let dananFittings = 0;
let oldPortalParts = 0;
let baichengWings = 0;
let baichengMullions = 0;
let qunxianTrees = 0;
let qunxianLines = 0;
let museumTrunks = 0;
let northGateStripes = 0;
const coastalLots = new Map(
  plan.coastalHousing.map((_, i) => ["海滨东区教工住宅 · " + (i + 1), 0]),
);
const doorway = entranceSurvey(groups, origins);
const shops = new Map(
  rows.map((r) => ["OSM " + r.lot, map.buildings.find(([id]) => id === r.lot)[1]]),
);
const teaching = new Set(schools.map((s) => "OSM " + s.lot));
function offset(name, x, z, localHeight) {
  // The ten flat diagonal strips in the master predate the graded stone
  // forecourt. The game now paints the framed cross-hatching on that surface.
  if (name === "海韵北区门" && Math.abs(localHeight - 0.125) < 0.001) {
    const { x: gx, z: gz, yaw } = northGate;
    const u = (x - gx) * Math.cos(yaw) - (z - gz) * Math.sin(yaw);
    const v = (x - gx) * Math.sin(yaw) + (z - gz) * Math.cos(yaw);
    if (Math.abs(u) < 2.53 && Math.abs(v - 4.31) < 0.002) {
      northGateStripes++;
      return null;
    }
  }
  // Keep both solid portals and the gatehouse in the Blender master.
  // Replace the old six stripes and the floating east shelter/stubs
  // with the collision-bearing fittings in furong-portal.ts.
  if (name === "芙蓉隧道") {
    const angle = Math.atan2(69.4, 1003.8);
    const out = (x - 805.4) * Math.cos(angle) - (z + 186.3) * Math.sin(angle);
    if ((x < -198 && Math.abs(localHeight - 0.029) < 0.001) || Math.abs(out - 7.325) < 0.03) {
      oldPortalParts++;
      return null;
    }
  }
  // Only the two stems beside the museum in group 380. Their crowns
  // and kerbs are regenerated together outside the opening in historic.ts.
  if (name === "群贤楼群 · 156122784") {
    const u = (x + 977) * Math.cos(-0.437) - (z + 250) * Math.sin(-0.437);
    const v = (x + 977) * Math.sin(-0.437) + (z + 250) * Math.cos(-0.437);
    if (
      Math.hypot(u - 53.68, v - 2.49, localHeight - 2.115) < 0.002 ||
      Math.hypot(u - 62.31, v - 2.76, localHeight - 2.516) < 0.002
    ) {
      museumTrunks++;
      return null;
    }
  }
  // 136 and 134 show passageways between the central piers and two
  // lantern pavilions. Keep the arch intact, retire both glazed solids,
  // including the older window trim. Rebuild in gate-courts.ts.
  if (name === "白城校门") {
    const u = (x + 283.3) * Math.cos(0.113) - (z - 155) * Math.sin(0.113);
    if (Math.abs(u) > 6.31) {
      baichengWings++;
      return null;
    }
  }
  // The 16 vertical mullions of the old glass facade were exported
  // with the garden group. Its central stone courses stay in place.
  if (name === "三家村及校门附属" && Math.abs(localHeight - 2.52) < 0.01) {
    const u = (x + 283.3) * Math.cos(0.113) - (z - 155) * Math.sin(0.113);
    const v = (x + 283.3) * Math.sin(0.113) + (z - 155) * Math.cos(0.113);
    if (Math.abs(u) > 6.31 && Math.abs(u) < 16 && Math.abs(v - 2.13) < 0.01) {
      baichengMullions++;
      return null;
    }
  }
  // There are low flowering tubs in front of the Qunxian pavilions in
  // 128 and 132. Their replacement uses shorter stems on the sloping court.
  if (name === "群贤校门" && Math.abs(localHeight - 2.45) < 0.01) {
    qunxianTrees++;
    return null;
  }
  // 132 shows a pair of nested arcs on the right. Do not run the
  // mirrored angular line of the west wing through them.
  if (name === "群贤校门" && localHeight > 6) {
    const u = (x + 1160.8) * Math.cos(-2.026) - (z + 308.2) * Math.sin(-2.026);
    const v = (x + 1160.8) * Math.sin(-2.026) + (z + 308.2) * Math.cos(-2.026);
    if (u > 7.6 && v > 1.6) {
      qunxianLines++;
      return null;
    }
  }
  // Five street bays in the Haiyun classroom block. Keep the turret,
  // rear and side elevations, roof, and the window rows above the cut.
  if (name === "海韵教学实验楼 · 5") {
    const [a, b, yaw] = plan.academics[4];
    const u = (x - a) * Math.cos(yaw) - (z - b) * Math.sin(yaw);
    const v = (x - a) * Math.sin(yaw) + (z - b) * Math.cos(yaw);
    if (Math.hypot(u, v) < 0.01 && Math.abs(localHeight - 11.5) < 0.01) return null;
    if (v > 19 && u > -19.1 && u < 12.7 && localHeight < 11) return null;
  }
  // The teaching wing opens two floors. Remove the exported continuous
  // footprint, through-height pilasters and two rows of windows and trim.
  if (teaching.has(name) && localHeight - origins.get(name) < 8.06) return null;
  // Remove the continuous shell, ground-floor kit and full-height mouldings
  // only on the shop buildings. The upper windows and roof retain their
  // exact original instance positions. The game supplies the cut walls.
  const shop = shops.get(name);
  if (shop !== undefined) {
    const h = localHeight - origins.get(name);
    if (h < 4.13 || Math.abs(h - 0.49 * shop) < 0.01 || Math.abs(h - 0.497 * shop) < 0.01)
      return null;
  }
  const fitted = doorway(name, x, z, localHeight);
  if (fitted !== undefined) return fitted;
  if (name === "明培体育馆") {
    const v = (x + 1140) * Math.sin(-0.42) + (z + 234) * Math.cos(-0.42);
    if (Math.abs(v - 18.1) < 0.01 && Math.abs(localHeight - origins.get(name) - 4.82) < 0.01)
      return null;
  }
  if (name === "海韵园塔楼与门廊") {
    const { x: ox, z: oz, yaw } = plan.teachingGate;
    const u = (x - ox) * Math.cos(yaw) - (z - oz) * Math.sin(yaw);
    const v = (x - ox) * Math.sin(yaw) + (z - oz) * Math.cos(yaw);
    if (v < -15.35 && v > -20.31 && Math.abs(Math.abs(u + 0.6) - 5.63) < 1.82) return null;
  }
  // Only the game replaces these fixed instances. Preserve the master,
  // lower walls, side wings and glazing in the aligned scene.
  if (name === "OSM 154987231") {
    const v = (x - science.x) * Math.sin(science.yaw) + (z - science.z) * Math.cos(science.yaw);
    // The original step block, columns and first canopy project through
    // the new landing. Its gable also extends to the nose of the portico.
    // Replace the high truss, roof fittings and both curved skins (whose
    // pivots are at the lot origin). Keep the lower hall and side wings.
    const h = localHeight - origins.get(name);
    if (h > 15.1 || (h <= 0 && Math.abs(v) < 0.01)) {
      oldGable++;
      return null;
    }
    if (v > 47 && h < 15) return null;
  }
  if (name === "OSM 560033614") {
    const u = (x + 270.1) * Math.cos(0.346) - (z + 145.3) * Math.sin(0.346);
    const v = (x + 270.1) * Math.sin(0.346) + (z + 145.3) * Math.cos(0.346);
    // Solid hall, closed entrance and the old single flight in the court.
    if (Math.hypot(u - 1.9, v + 9.92) < 0.01 || v > 34.95) return null;
    if (u > -10.13 && u < 4 && v > 11.12 && localHeight - origins.get(name) < 12) return null;
  }
  // Lower the continuous envelope into the footing below the new dining
  // room. The upper shell and east doors now use the two-storey room plan.
  if (name === "OSM 154987224" && localHeight === 0) return levels.get(name) - 11.88;
  // The old eight blocks straddled the actual alleys. The game now
  // generates individual numbered shells on the grade, including roofs.
  if (coastalLots.has(name)) {
    coastalLots.set(name, coastalLots.get(name) + 1);
    return null;
  }
  // One original shell and foundation. Replace only the generic trim,
  // windows and pitched roof, which would break through the new flat roof.
  if (name === "OSM 560033648" && localHeight !== 0) {
    dananFittings++;
    return null;
  }
  // The slab and 30 mortar joints between Song’en and the water now
  // follow the measured grade in furong-walks. Retain the tower steps.
  if (name === "OSM 156122776" && localHeight < 0.03) {
    const u = (x + 757) * Math.cos(1.16) - (z + 337) * Math.sin(1.16);
    const v = (x + 757) * Math.sin(1.16) + (z + 337) * Math.cos(1.16);
    if (v >= 49.7 && v <= 69.4 && Math.abs(u) < 33.4) return null;
  }
  // These lots used the standard hip plus twelve trim pieces. Preserve
  // every facade fitting and the exact shape of the footprint below.
  const roof = roofLots.get(name);
  if (roof && localHeight > roof.h + 0.02) {
    roof.count++;
    return null;
  }
  // The gym is one clear span with a pitched metal roof. Sink the solid
  // Blender shell to eave level and let fengyu.ts supply the doors, windows,
  // portico and roof. Its 13 default roof parts were already counted above.
  if (name === "OSM 152570634") {
    hallInstances++;
    return localHeight === 0 ? levels.get(name) - hall.inset : null;
  }
  // Nanguang Canteen has two storeys at this gable. The runtime entrance
  // replaces the three generic window rows and the hedge on this face.
  if (name === "OSM 154987224") {
    const dx = x + 514.65,
      dz = z + 80.7;
    const depth = (dx * 17.4 - dz * 3.7) / Math.hypot(17.4, 3.7);
    if (depth > -0.05) return null;
  }
  const staff = name.startsWith("海韵北区教工住宿 · ");
  if (staff || name.startsWith("海韵学生住宿 · ")) {
    const [a, b, angle, w, d] = (staff ? plan.staffPlan : plan.residencePlan)[
      Number(name.split(" · ")[1]) - 1
    ];
    const u = (x - a) * Math.cos(angle) - (z - b) * Math.sin(angle);
    const v = (x - a) * Math.sin(angle) + (z - b) * Math.cos(angle) - d / 2;
    if (
      Math.hypot(u, v - 4) < 0.05 ||
      (!staff && Math.hypot(Math.abs(u) - w * 0.26, v - 2.4) < 0.05)
    ) {
      aprons++;
      return null;
    }
  }
  // Runtime steps, walls and the upper bore are remeshed along their full length.
  if (name === "凌云隧道" || name.startsWith("外围墙 · ")) return null;
  // Long entrance aprons and OSM walks formerly crossed the new surface
  // at head height. Repaint these footprints directly on the grade.
  if (name === "海韵园") return null;
  if (name === "海韵园塔楼与门廊" && Math.hypot(x - 845.921, z - 427.951) < 0.05) return null;
  if (
    name === "学生公寓主入口" &&
    Math.hypot(
      x - westCourt.x - 10 * Math.sin(westCourt.yaw),
      z - westCourt.z - 10 * Math.cos(westCourt.yaw),
    ) < 0.05
  )
    return null;
  if (name === "厦门软件园一期 · 西侧入口") return null;
  if (name === "大南校门公交场站" && x < -880) return terrainHeight(-915, -582.44);
  if (levels.has(name)) return levels.get(name);
  if (name === "海韵园塔楼与门廊") {
    for (const [a, b] of [
      [929, 446],
      [867, 414],
    ])
      if (Math.hypot(x - a, z - b) < 6) return terrainHeight(a, b);
  } else if (name !== "三家村及校门附属") throw Error("Unregistered lot " + name);
  return terrainHeight(x, z) - original(x, z);
}
// Sparse horizontal runs in original (pre-compaction) GLB instance order.
// In the master the peak faces the shop on the east. Rotate the main
// auditorium so the ridge, columns and glass follow the photographed west
// stair. Keep the lower wing (including its rounded end) on Furong Road.
const centre = [science.x + southStair.x, science.z + southStair.z, -1, 0];
let southWing = 0,
  oldGable = 0;
function placement(name, x, z) {
  if (name !== "OSM 154987231") return transforms.get(name);
  const u =
    (x - southStair.x) * Math.sin(southStair.yaw) + (z - southStair.z) * Math.cos(southStair.yaw);
  if (u <= 25.8) return centre;
  southWing++;
}
const placements = {};
const housing = {};
// The sandbox uses the historical ground elevations, so it cannot blindly
// replay all the omissions in the walk. Only cut lots rebuilt in both views.
const redrawn = {};
// Keep the original ceiling and window rows. Each of the six historic
// wings in 044 replaces only the hip and four straight verges. The same
// omissions apply in the sandbox and the walking view.
const gables = new Map(
  plan.gableWings.map((wing) => ["海韵学生住宿 · " + (plan.residencePlan.indexOf(wing) + 1), 0]),
);
const newWings = new Map(
  plan.residencePlan.flatMap((_, i) =>
    plan.isHaiyun2015(plan.apartmentNumbers[i]) ? [["海韵学生住宿 · " + (i + 1), 0]] : [],
  ),
);
// East 25 has three aligned stair cores under one roof, previously split
// across two independent footprint surveys. Keep the master GLB unchanged.
// Both viewers now draw the meshed doorways and angled student centre.
newWings.set("OSM 560033573", 0);
// Each Shimao lot replaces two stacks of 66 disks and one stack of
// 66 mullions. The podium 564921673 retains its original placement.
newWings.set("OSM 564921671", 0);
newWings.set("OSM 564921672", 0);
newWings.set("OSM 154987228", 0);
// Both mapped pagodas use the shared stone silhouette in the game and sandbox.
for (const { id } of templePagodaOutlines) newWings.set("OSM " + id, 0);
newWings.set("演武场看台", 0);
newWings.set("学生公寓主入口", 0);
// The walkable Arts wings replace the entire archival lot, including its infill.
newWings.set("艺术学院 · 1486350758", 0);
// Refitted pavilions and arcades replace every instance on the four lots.
// Their roofs and supports use the same schedule as the white models.
for (const id of hallLots) newWings.set("OSM " + id, 0);
// The paler tiled rows share one revised facade and roof in both views.
for (const { id } of coastalRows)
  newWings.set(id.startsWith("Y") ? "海韵周边 · " + id.slice(1) : "海滨周边住宅 · " + id, 0);
newWings.set("海滨周边住宅 · E01", 0);
newWings.set("海韵周边 · W01", 0);
const seats = {};
const housingLots = new Set(
  [...transforms.keys()].filter(
    (name) =>
      name === "学生公寓主入口" ||
      name === "海韵北区门" ||
      name === "学生公寓西门" ||
      diningCourts.some((hall) => hall.name === name) ||
      name.startsWith("海韵学生住宿 · ") ||
      name.startsWith("海韵北区教工住宿 · "),
  ),
);
const shifts = groups.map((group, index) => {
  const runs = [];
  let previous;
  for (const [j, [name, [x, y, z]]] of group.entries()) {
    const roofEnd = gables.has(name) && (Math.abs(y - 20.7) < 0.001 || Math.abs(y - 20.62) < 0.001);
    const redraw = newWings.has(name) || roofEnd;
    if (redraw) {
      const counts = roofEnd ? gables : newWings;
      counts.set(name, counts.get(name) + 1);
      const cuts = (redrawn[index] ??= []);
      if (cuts.length && cuts.at(-2) + cuts.at(-1) === j) cuts[cuts.length - 1]++;
      else cuts.push(j, 1);
    }
    const transform = redraw ? undefined : placement(name, x, z);
    let u = x,
      v = z;
    if (transform) {
      const steps = (placements[index] ??= []);
      const [dx, dz, cos, sin] = transform;
      u = x * cos + z * sin + dx;
      v = z * cos - x * sin + dz;
      if (previous === transform) steps[steps.length - 5]++;
      else {
        if (housingLots.has(name)) {
          (housing[index] ??= []).push(steps.length);
          const origin = origins.get(name);
          if (origin) (seats[index] ??= {})[steps.length] = -origin;
        }
        steps.push(j, 1, ...transform);
      }
    }
    previous = transform;
    const dy = redraw ? null : offset(name, u, v, y);
    if (dy !== null && !Number.isFinite(dy)) throw Error(name);
    const mm = dy === null ? null : Math.round(dy * 1000);
    if (runs.length && runs.at(-1) === mm) runs[runs.length - 2]++;
    else runs.push(1, mm);
  }
  return runs;
});
if (oldGable !== 516) throw Error("Unexpected science roof group " + oldGable);
if (southWing !== 97) throw Error("Unexpected science and art centre annex");
for (const [name, roof] of roofLots)
  if (!newWings.has(name) && roof.count !== 13) throw Error("Unexpected roof detail " + name);
for (const [name, removed] of coastalLots)
  if (!removed || removed !== manifest.entries[name].parts)
    throw Error("Unexpected residential group " + name);
if (qunxianLines !== 8) throw Error("Unexpected Qunxian right lintel");
if (museumTrunks !== 2) throw Error("Unexpected Jimei palm count");
if (baichengMullions !== 16 || qunxianTrees !== 6) throw Error("Unexpected gate garden count");
if (baichengWings !== 34) throw Error("Unexpected Baicheng wing count");
if (oldPortalParts !== 22) throw Error("Unexpected Furong fittings " + oldPortalParts);
if (northGateStripes !== 10)
  throw Error("Unexpected Haiyun North gate stripes " + northGateStripes);
if (dananFittings + 1 !== manifest.entries["OSM 560033648"].parts)
  throw Error("Unexpected Danan kindergarten shell or fittings");
if (hallInstances + 13 !== manifest.entries["OSM 152570634"].parts)
  throw Error("Unexpected Fengyu Hall shell or fittings");
for (const [name, removed] of gables)
  if (removed !== 5) throw Error("Unexpected Haiyun roof " + name);
for (const [name, removed] of newWings)
  if (!removed || removed !== manifest.entries[name].parts)
    throw Error("Incomplete lot replacement " + name);
console.log("Terrain aprons", aprons);
const count = groups.reduce((n, b) => n + b.length, 0);
if (shifts.length !== manifest.drawGroups || count !== manifest.instances)
  throw Error("Batch mismatch");
const bases = await foundations(
  resolve(import.meta.dir, "../..", manifest.glb),
  groups,
  shifts,
  placements,
  origins,
);
await Bun.write(
  resolve(import.meta.dir, "../../data/survey/terrain/buildings.json"),
  JSON.stringify({ glb: manifest.glbSHA256, shifts, placements, bases, housing, seats, redrawn }) +
    "\n",
);
console.log("Registered", count, shifts.length, shifts.flat().length / 2);
