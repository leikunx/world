import { beforeStand } from "./edition";
import { internationalName, staffDiningArea } from "./dining-places";
// A stamp is a destination, not a catchment area. At the far edges of
// campus the nearest of the original ten pins can be another building
// or even the lake. Use the public walkways and surveyed frontage first.
import {
  fieldCoords,
  flights,
  gateV,
  inField,
  lengthOf,
  northFlight,
  onSouthLanding,
  stairHalf,
  stairOuter,
} from "./field-plan";
import { residencePaths } from "./covered-plan";
import { gap, inside, line, places, type Place, type Point } from "./site";

function mark(id: string, name: string, x: number, z: number, heading: number = 0): Place {
  const zone = x < 1 ? "west" : z < -92 ? "north" : undefined;
  return { id, name, x, z, heading, pitch: 0, pin: [x, 0.3, z], note: "", zone };
}
function road(way: number, spot: Place, width: number) {
  const points = line(470178000 + way);
  const segments = points.slice(1).map((b, i): [Point, Point] => [points[i]!, b]);
  const xs = points.map((p) => p[0]),
    zs = points.map((p) => p[1]);
  return {
    spot,
    segments,
    width,
    left: Math.min(...xs) - width,
    right: Math.max(...xs) + width,
    north: Math.min(...zs) - width,
    south: Math.max(...zs) + width,
  };
}
const northSteps = mark("north-steps", "田径场北阶", -58.6, -126.59, -90);
const southSteps = mark("south-steps", "田径场南双梯", -61.57, -2, -90);
const forecourt = mark("forecourt", "馆前平台", -57.4, -1.8, 180);
const stand = mark("podium", beforeStand ? "西直道树带" : "主席台", -157, -66, -90);
const trackStation = places.find((p) => p.id === "track")!;
const southLane = mark("south-path", "南门林荫步道", -45, 74, -65);
const sciencePath = mark("north-path", "教学区北路", 30, -119, 90);
const westRoad = mark("west-road", "教学区西路", -5, -65);
const southRoad = mark("south-road", "前坪南横路", 68, 32, 90);
const staffNorth = mark("staff-north", "公寓与南楼间步道", 78, 133, 90);
const northClassrooms = mark("north-wing", "乐诚堂北翼", 33, -76);
const passage = mark("chengde-link", "成德楼两翼连廊", 103, -132, 0);
const north = mark("chengde-north-wing", "成德楼北翼", 103.5, -142.7, 180);
const south = mark("chengde-south-wing", "成德楼南翼", 90.6, -122.5);
const foot = mark("football", "足球场", -106.6, -64.2, -90),
  pitch = line(470178179);
const court = mark("basketball", "篮球场", -34.35, -61.6),
  courtArea = line(470178155);
const southGate = mark("south", "南门", -25.38, 109.46, -140);
const faculty = mark("staff", "教师公寓", 69.5, 145.3, 180);
const northCourt = mark("residence-north", "宿舍北庭", 102, 68, 90);
const southCourt = mark("residence-south", "宿舍南庭", 102, 105, -90);
const northHall = mark("dorm-north", "学生宿舍北楼", 109, 48.8);
const middleHall = mark("dorm-middle", "学生宿舍中楼", 100.5, 84.9, 180);
const southHall = mark("dorm-south", "学生宿舍南楼", 92, 120, 180);
const wingPassages = [
  mark("link-north", "北中架空通道", 141, 69.6, 90),
  mark("link-south", "中南架空通道", 124, 105.2, 90),
] as const;
const yard = mark("south-yard", "乐诚堂南院", 37, -13.5, 90);
const eastBank = mark("east-bank", "屈子湖东岸步道", 145, -123);
const farNorth = mark("north-road", "教学楼北环路", 56, -154, -90);
const science = mark("dacai", "达材楼", 33.2, -138.8);
const international = mark("international", internationalName, -34.5, -141);
const dormEast = mark("dorm-east", "宿舍东路口", 160.52, 71.09, -90);
const traffic = [
  road(259, mark("lab-west", "达材楼西侧横道", -4, -139.5, 90), 2.2),
  road(230, mark("intl-front", "国际部门前步道", -20, -129.7, 90), 2.2),
  road(253, mark("lab-path", "达材楼东南小路", 47.24, -113.46), 1.9),
  road(227, mark("arena-north", "体育馆北侧步道", -32.77, 5.98, -90), 2.4),
  road(203, mark("staff-south", "教师公寓南侧路", 52.32, 153.64, -90), 2.3),
  road(234, staffNorth, 3.6),
  road(252, sciencePath, 3.5),
  road(147, westRoad, 4.3),
  road(153, southRoad, 4.3),
  road(187, mark("arts-path", "艺术馆东侧小路", 49, 51, 90), 2),
  road(228, southLane, 3.6),
  road(229, mark("dining-crossing", "食堂前路口", 18, 80.4, 90), 4.3),
  road(201, dormEast, 3.9),
];
const eastRoad = mark("east-road", "东环路", 148, -68);
const dining = mark("dining", "膳食堂", 40, 90, 180);
export function houseLink(x: number, z: number) {
  if (x < 120 || z < 58) return;
  for (const [i, path] of residencePaths.entries()) {
    if (Math.abs(z - path.z) <= path.depth / 2 && Math.abs(x - path.x) <= path.width / 2)
      return wingPassages[i];
  }
}
export function nearby(x: number, z: number) {
  // The gym stamp is a long shot from a basketball court. A selected
  // shot has its own arrival, crossing the court should keep its name.
  for (const p of places) {
    const radius = p.id === "gym" ? 0.5 : 3.5;
    if ((p.x - x) ** 2 + (p.z - z) ** 2 < radius ** 2) return p;
  }
  if (z < -114 && x >= 74 && x <= 133) {
    if (x >= 98.5 && x <= 108.1 && z >= -136.8 && z <= -127) return passage;
    if (z < -151.2) return farNorth;
    if (z <= -134.6) return north;
    if (x <= 111.5 && z < -115.7) return south;
  }
  if (x > 136 && z < -104 && z >= -151) return eastBank;
  if (x < -12 && x > -40 && z >= 96 && z <= 121) return southGate;
  if (x < -52 && x > -174 && z > -158 && z < 28) {
    const [u, v] = fieldCoords(x, z);
    for (const flight of flights) {
      const du = flight.u - u,
        dv = flight.v - v;
      const run = du * flight.dx + dv * flight.dz;
      if (
        run >= 0 &&
        run <= lengthOf(flight) &&
        Math.abs(du * flight.dz - dv * flight.dx) <= flight.width / 2
      )
        return flight === northFlight ? northSteps : southSteps;
    }
    if (onSouthLanding(u, v)) return southSteps;
    // Follow the top landing until it meets the surveyed edge of the courts.
    if (
      u >= stairOuter &&
      u <= stairOuter + 6 &&
      Math.abs(v - gateV) <= stairHalf &&
      !inside(x, z, courtArea)
    )
      return forecourt;
    if (inField(x, z)) {
      if (u < -46) return stand;
      return inside(x, z, pitch) ? foot : trackStation;
    }
  }
  if (x > 139 && x < 155 && z >= -101 && z < -42) return eastRoad;
  if (x >= -56 && x < 150 && z < -151) return farNorth;
  for (const r of traffic) {
    if (x < r.left || x > r.right || z < r.north || z > r.south) continue;
    for (const [a, b] of r.segments)
      if (gap(x, z, a, b) <= r.width) {
        // Way 147 winds south past the teaching district into the gate approach.
        if (r.spot === westRoad && z > 36) return southLane;
        return r.spot;
      }
  }
  if (z < -122 && x >= -54 && x < -12) return international;
  if (z < -122 && x >= 2 && x <= 64) return science;
  if (x >= -15 && x <= 64 && z <= -112) return sciencePath;
  if (x >= 3 && x < 63 && z < -83) return northClassrooms;
  if (x < 0 && inside(x, z, courtArea)) return court;
  if (x >= -18 && x <= 4 && z >= -112 && z <= 17) return westRoad;
  if (x >= 4 && x < 62 && z >= -26 && z < 0) return yard;
  if (x >= 0 && x < 60 && z >= 17 && z < 37) return southRoad;
  if ((z > 79 && z < 96 && x < -9 && x > -44) || (x > -18 && x < 0 && z >= 37 && z <= 85))
    return southLane;
  if (z >= 130 && z < 142 && x >= 96 && x <= 130) return staffNorth;
  if (z > 130 && x >= 45 && x <= 96) return faculty;
  if (x >= 57 && x < 154 && z >= 37 && z < 130) {
    if (z < 60) return northHall;
    if (z < 74) return northCourt;
    if (z < 97) return middleHall;
    if (z < 114) return southCourt;
    if (x < 128) return southHall;
  }
  if (x >= 154 && z >= 37 && z <= 97) return dormEast;
  if (z >= 78 && z < 137 && x >= 8 && x < 58) return dining;
}

// Streamed zones overlap districts. For example the south gate and
// international classrooms share the athletics bundle on the west side.
const districts = new Map<string, string>();
for (const [area, stops] of [
  [
    "东广场",
    "gate plaza book gate-lions motto-stone history-stone virtue-stone sizhen hall-sizhen shuren sizhen-link east-road south-road",
  ],
  [
    "湖畔",
    "library hall-library library-link walk lake east-bank chuci taibai academicians chengde chengde-link",
  ],
  [
    "教学区",
    "clock garden south-yard north-wing chengde-north-wing chengde-south-wing north-road lab-path lab-west north-path west-road dacai international intl-front",
  ],
  [
    "运动区",
    "track podium north-steps south-steps gym hall-gym basketball football gym-court terrace forecourt arena-north inside-stand playground bars tree-beds",
  ],
  ["南区", "south south-path dining dining-crossing walk-south arts-path"],
  [
    "生活区",
    "poem dorm dorm-north dorm-middle dorm-south dorm-east staff staff-south staff-north residence-north residence-south link-north link-south hall-dorm-north hall-dorm-middle hall-dorm-south hall-staff",
  ],
  ["艺术区", "arts hall-arts hall-arts-front arts-east arts-west"],
] as const) {
  for (const id of stops.split(" ")) districts.set(id, area);
}
export function walkingArea(p: Place, z: number, arrival?: string) {
  if (p.id === "walk" && z > 0) return "生活区";
  if (p.id === "staff-dining") return staffDiningArea;
  if (p.id.endsWith("-dining") || p.id === "birthday") return "南区 · 膳食堂";
  if (p.id.startsWith("inside-") && p.id !== "inside-stand") return "首层公共区";
  return (
    districts.get(p.id) ??
    arrival ??
    (p.zone === "north" ? "湖畔" : p.zone === "west" ? "运动区" : "校园")
  );
}
