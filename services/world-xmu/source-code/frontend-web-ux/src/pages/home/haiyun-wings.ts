import type { Place } from "./campus-index";
import { apartmentNumbers, apartmentWing, apartmentWings } from "./east-plan";
import type { WalkTarget } from "./game";

interface Residence {
  number: number;
  mainId: string;
  sideId?: string;
  mainSetback?: number;
  sideSetback?: number;
  approachLateral?: number;
  clue?: string;
  sideClue?: string;
}

const galleryClue = "中庭两端可从架空连廊下步行穿过。";
const openEndClue = "出院可沿铺地走向与架空连廊相反的开敞端。";
const residences: readonly Residence[] = [
  {
    number: 1,
    mainId: "298",
    sideId: "P416",
    clue: "门前一侧有直线砖边。",
    sideClue: "门前砖边折成直角。",
  },
  { number: 2, mainId: "299", sideId: "P417", clue: openEndClue },
  {
    number: 3,
    mainId: "300",
    sideId: "P418",
    clue: "门前石板缝沿走向延伸。",
    sideClue: "门前石板缝横向排列。",
  },
  { number: 4, mainId: "301", sideId: "P419", clue: openEndClue },
  { number: 5, mainId: "302", sideId: "P420", clue: "沿楼端步道进入中庭，南翼靠一期餐厅一侧。" },
  { number: 6, mainId: "303", sideId: "P410", clue: "南翼门前有宽台阶和扶手。" },
  {
    number: 7,
    mainId: "304",
    sideId: "P411",
    mainSetback: 4.75,
    sideSetback: 4.75,
    approachLateral: 0.9,
    clue: "沿架空连廊下的步道进入中庭。",
  },
  {
    number: 8,
    mainId: "305",
    sideId: "P421",
    mainSetback: 5.5,
    approachLateral: -1.2,
    clue: "沿园区步道绕进中庭，围栏外不能直达这扇门。",
  },
  { number: 9, mainId: "306", sideId: "P412" },
  { number: 10, mainId: "307", sideId: "P413" },
  { number: 11, mainId: "308", clue: "沿门前步道可往12号楼。" },
  { number: 12, mainId: "309", clue: "沿门前步道可往11号楼。" },
  { number: 13, mainId: "310", sideId: "P422", clue: "沿中庭步道绕过花坛，可往西南端出院。" },
  { number: 14, mainId: "311", sideId: "P423", clue: openEndClue },
  { number: 15, mainId: "312", clue: "沿门前的低坡步道可往14号楼。" },
  {
    number: 16,
    mainId: "313",
    sideId: "P414",
    mainSetback: 4.75,
    sideSetback: 4.75,
    clue: galleryClue,
  },
  { number: 17, mainId: "314", sideId: "P415", clue: galleryClue },
  { number: 18, mainId: "315", mainSetback: 4.75, clue: "沿围栏内侧的园路可往二期餐厅。" },
];

function exteriorWing(residence: Residence, primary: boolean) {
  const {
    number,
    mainId,
    sideId,
    mainSetback = 6,
    sideSetback = 5,
    approachLateral = 0,
    clue = "",
    sideClue = clue,
  } = residence;
  const main = apartmentNumbers.indexOf(number);
  const side = apartmentNumbers.lastIndexOf(number);
  const index = primary ? main : side;
  const block = apartmentWings[index]!;
  const [x, z, yaw, , depth] = block;
  const wing = apartmentWing(index);
  const entrance = wing || "入口";
  const buildingKey = "haiyun-" + number;
  const sideKey = "hy-" + side;
  const key = primary ? buildingKey : sideKey;
  const buildingName = "海韵学生公寓" + number + "号楼";
  const name = buildingName + " · " + entrance;
  const directions = primary ? clue : sideClue;
  const legacyLabel = "海韵公寓" + number + "号楼 · 侧翼 " + (side + 1);
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const at = (offset: number, lateral = 0) => ({
    x: x + sin * (depth / 2 + offset) + cos * lateral,
    z: z + cos * (depth / 2 + offset) - sin * lateral,
  });

  return {
    key,
    buildingKey,
    number,
    index,
    block,
    primary,
    wing,
    name,
    buildingName,
    // Match the offset of the closed door in housing-steps.dormSteps.
    door: at(0.96),
    // The doors of 7 and 8 face across narrow courts. Stagger their meeting
    // points on clear ground and aim the view at each corresponding door.
    approach: at(primary ? mainSetback : sideSetback, approachLateral),
    aliases: [
      "海韵" + number + entrance,
      "海韵" + number + "号楼" + entrance,
      "海韵公寓" + number + "号楼" + entrance,
      "曾厝垵学生公寓" + number + "号楼" + entrance,
      number + "号楼" + entrance,
      ...(primary ? [mainId] : [sideId!, buildingName, legacyLabel, "打卡 · " + legacyLabel]),
    ],
    access: {
      label: number + "号楼" + entrance + " · 楼外会合",
      hint: wing
        ? "在" + wing + "朝中庭的门前会合。" + directions + "翼名为游戏方位，游戏内宿舍门关闭。"
        : "在" + number + "号楼入口外会合。" + directions + "游戏内宿舍门关闭。",
    },
    related: wing
      ? {
          key: primary ? sideKey : buildingKey,
          label: "查看" + apartmentWing(primary ? side : main) + "楼外会合点",
        }
      : undefined,
  };
}

export const haiyunWings = residences.flatMap((residence) => [
  exteriorWing(residence, true),
  ...(residence.sideId ? [exteriorWing(residence, false)] : []),
]);

export function haiyunWingForKey(key?: string) {
  return haiyunWings.find((wing) => wing.key === key);
}

type Wing = (typeof haiyunWings)[number];

function entranceFields(wing: Wing) {
  const { approach, door, access, related } = wing;
  return {
    walk: [approach.x, approach.z],
    look: [door.x, door.z],
    pitch: 0.015,
    access,
    related,
  };
}

// The public building card retains its identity and the historic side-wing
// stamp keeps its own key. Both cards point to the same numbered courtyard.
export const haiyunWingPlaces: Place[] = haiyunWings
  .filter(({ primary }) => !primary)
  .map((wing) => ({
    key: wing.key,
    name: wing.name,
    kind: "居住",
    x: wing.block[0],
    z: wing.block[1],
    aliases: wing.aliases,
    origin: { label: "公寓区估绘", url: "https://www.openstreetmap.org/way/1587334090" },
    ...entranceFields(wing),
  }));

export function haiyunWingPlace(place: Place): Place | undefined {
  const wing = haiyunWingForKey(place.key);
  if (!wing?.primary) return;
  return {
    ...place,
    displayName: wing.name,
    aliases: [...new Set([...(place.aliases ?? []), ...wing.aliases])],
    ...entranceFields(wing),
  };
}

export function haiyunWingTarget(place: Place): WalkTarget | undefined {
  const wing = haiyunWingForKey(place.key);
  if (!wing) return;
  return {
    ...wing.approach,
    key: wing.key,
    name: wing.name,
    entrance: wing.door,
    pitch: 0.015,
    surface: "ground",
    manualEntrance: true,
    arrivalHint: wing.access.hint,
  };
}
