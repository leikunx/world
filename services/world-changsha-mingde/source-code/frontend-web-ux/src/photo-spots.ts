import { atCrown } from "./crown-walk";
import { beforeStand, earlyBend } from "./edition";
import { eastWallSpot } from "./study-keys";
import type { Place } from "./site";

// Named viewpoints only. Entries are in campus coordinates. An overhead
// photograph enters the walk at its paired ground spot, never in mid-air.
type Pose = readonly [x: number, z: number, heading: number, pitch: number, altitude?: number];
export type Spot = {
  id: string;
  label: string;
  pose?: Pose;
  walk?: Pose;
  lens?: readonly [verticalFov: number, near: number, far: number];
};
const straightView: Pose = [-154.46974, -66.16376, -88, 4];
const field: Spot[] = [
  { id: "", label: "航拍全景" },
  {
    id: "corner",
    label: earlyBend ? "南弯树列" : "南弯树池",
    pose: [-145, 19, earlyBend ? 109 : -105, -3],
  },
  { id: "east", label: "篮球场边", pose: [-49, -11, -5, 2] },
  { id: "north", label: "挡墙仰视", pose: [-90, -149, 56, 9] },
  { id: "west", label: "新联路", pose: [-175, -65, 174, 4] },
  { id: "top", label: "垂直俯瞰", pose: [-104, -64, 0, -90, 125], walk: [-104, -64, 0, 0] },
  { id: "bank", label: "北弯林带", pose: [-108, -134, 35, 12] },
  { id: "across-road", label: "看台对街", pose: [-196, -71, 89, 6] },
];
const bend: Spot[] = [
  { id: "toward", label: "望向体育馆", pose: [-145, 29, 89, 4] },
  { id: "apron", label: "南侧场地", pose: [-114, 42, 0, -9] },
  { id: "back", label: "回望西南角", pose: [-89, 33, -89, 0] },
  { id: "bend", label: "南弯俯瞰", pose: [-129, 27, 0, -90, 66], walk: [-114, 42, 0, -9] },
];
const row: Spot[] = [
  { id: "straight", label: "西侧树带", pose: straightView },
  { id: "southbound", label: "沿直道向南", pose: [-151, -122, 186, 0] },
  { id: "northbound", label: "沿直道向北", pose: [-150, 4, -10, 0] },
  { id: "strip", label: "西侧俯瞰", pose: [-159, -65, 0, -90, 112], walk: straightView },
];
if (earlyBend) field.push(...bend);
if (beforeStand) field.push(...row);
export function retainSpot(shot: Spot, version: string) {
  if (film.includes(shot)) return version === "2012";
  if (row.includes(shot)) return version === "2012";
  if (bend.includes(shot)) return version === "2012" || version === "memory";
  return true;
}
// Ground-level registration of the 2012 sports footage. The top view
// enters beside the three steps, clear of the seat mechanism.
const film: Spot[] = [
  { id: "film", label: "校庆镜头", pose: [-133, 21.5, 180, 0] },
  { id: "trainer", label: "双人健身器", pose: [-137.6, 24.2, 132, -3] },
  { id: "paint", label: "横杆侧面", pose: [-129.1, 29.5, -91, -4] },
  { id: "well", label: "树池后方", pose: [-137.3, 34.2, 23, -4] },
  { id: "apron-top", label: "台阶俯瞰", pose: [-134, 33, 0, -73, 15], walk: [-133, 21.5, 180, 0] },
];
const exercise: Spot[] = [
  { id: "", label: "高低单杠" },
  { id: "parallel", label: "双杠近景", pose: [-138, 22, 162, -9] },
  { id: "side", label: "从围墙看", pose: [-154, 22, 98, -4] },
  { id: "across", label: "从东向西", pose: [-126, 27, -89, -3] },
  { id: "overhead", label: "场地俯瞰", pose: [-135, 31, -82, -67, 24], walk: [-138, 22, 162, -9] },
];
if (beforeStand) exercise.push(...film);
const entrance: Spot[] = [
  { id: "", label: "报道机位" },
  { id: "portico", label: "门廊全景", pose: [110, -9.65, 180, 9] },
  { id: "stairs", label: "台阶顶端", pose: [110, 0.85, 180, 0] },
  { id: "light", label: "向阳走廊", pose: [110.1, 2.2, 128, -3] },
  { id: "window", label: "高窗", pose: [110, 5.8, -66, 3] },
  { id: "wood", label: earlyBend ? "木刻和铜像" : "木刻", pose: [110, 9.6, 180, -3] },
  { id: "return", label: "回望广场", pose: [110, 12.1, 0, 6] },
  // Look along the west wing. Both layouts use the same direction and
  // lens, with the visitor's eye 1.70 m above the local floor.
  {
    id: "west-gallery",
    label: "展廊西望",
    pose: [110, 7.6, -92.86240523, -2.71611752],
    lens: [60, 0.04, 1200],
  },
];
// Ground stations from the 2013 anniversary evidence, in walking order.
// These are observations in the game, not fitted camera poses of the originals.
const bronze: Spot[] = [
  { id: "", label: "院士墙" },
  { id: "tablet", label: "院士摇篮", pose: [102, -102.08, 0, -5] },
  { id: "reliefs", label: "铜浮雕", pose: [75.4, -103.12, 0, -9] },
  { id: "promenade", label: "沿墙东望", pose: [72, -103, 62, -4] },
];
const bridge: Spot[] = [
  { id: "bridge", label: "太白桥", pose: [139, -101.6, -84, 1] },
  { id: "north-rail", label: "北栏题字", pose: [127.2917, -101.3, 0, -24] },
  { id: "south-rail", label: "南栏坐狮", pose: [129.2083, -101.9, 180, -24] },
  { id: "shore", label: "西岸回望", pose: [110, -102.2, 75, -6] },
];
const pavilion: Spot[] = [
  { id: "pavilion", label: "楚辞亭", pose: [108.45, -101.6, 0, 10] },
  { id: "eaves", label: "亭下花格", pose: [109.9, -106, -20, 23] },
  { id: "inside", label: "亭内看桥", pose: [108.45, -109.8, 162, -2] },
];
// The four distant belts are not individual numbered trees. A camera over
// the north pond enters the walk on the east bank, facing back across it.
const eastBank: Pose = [145.9, -124, -98, 5];
const pond: Spot[] = [
  { id: "bridge-north", label: "太白桥北望", pose: [133, -101.6, 11, 2] },
  { id: "east-bank", label: "北池东岸", pose: eastBank },
  { id: "pond-top", label: "北池俯瞰", pose: [137, -114, 0, -89, 35], walk: eastBank },
];
const east: Spot[] = [{ id: eastWallSpot, label: "书香路树影", pose: [164, 1, 54, 8] }];
export function spotsFor(place: string): readonly Spot[] {
  switch (place) {
    case "lake":
      return pond;
    case "gate":
      return east;
    case "academicians":
      return bronze;
    case "taibai":
      return bridge;
    case "chuci":
      return pavilion;
    case "tree-beds":
      return field;
    case "shuren":
      return entrance;
    case "bars":
      return exercise;
    default:
      return [];
  }
}
export function arrivalAt(place: Place, id: string): Place {
  if (place.id === "tree-beds" && id.startsWith("tree-")) return atCrown(id, place);
  const spot = spotsFor(place.id).find((s) => s.id === id);
  const pose = spot?.walk ?? spot?.pose;
  if (!pose || pose[4]) return place;
  const [x, z, heading, pitch] = pose;
  if (place.id === "lake" || place.id === "gate") {
    const name = spot?.walk ? "北池东岸" : spot!.label;
    return { ...place, name, x, z, heading, pitch, pin: [x, 0.3, z] };
  }
  const name =
    place.id === "tree-beds" && spot?.id && spot.id !== "corner"
      ? "田径场 · " + spot.label
      : place.name;
  return { ...place, name, x, z, heading, pitch };
}
