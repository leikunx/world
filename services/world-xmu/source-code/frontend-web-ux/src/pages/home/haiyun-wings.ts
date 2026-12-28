import type { Place } from "./campus-index";
import { apartmentNumbers, apartmentWing, apartmentWings } from "./east-plan";
import type { WalkTarget } from "./game";

const courts = [
  { number: 5, mainId: "302", sideId: "P420", mainSetback: 6, sideSetback: 5 },
  { number: 16, mainId: "313", sideId: "P414", mainSetback: 4.75, sideSetback: 4.75 },
  { number: 17, mainId: "314", sideId: "P415", mainSetback: 6, sideSetback: 5 },
] as const;

function exteriorWing(court: (typeof courts)[number], primary: boolean) {
  const { number, mainId, sideId, mainSetback, sideSetback } = court;
  const main = apartmentNumbers.indexOf(number);
  const side = apartmentNumbers.lastIndexOf(number);
  const index = primary ? main : side;
  const block = apartmentWings[index]!;
  const [x, z, yaw, , depth] = block;
  const wing = apartmentWing(index);
  const buildingKey = "haiyun-" + number;
  const sideKey = "hy-" + side;
  const key = primary ? buildingKey : sideKey;
  const buildingName = "海韵学生公寓" + number + "号楼";
  const name = buildingName + " · " + wing;
  const legacyLabel = "海韵公寓" + number + "号楼 · 侧翼 " + (side + 1);
  const at = (offset: number) => ({
    x: x + Math.sin(yaw) * (depth / 2 + offset),
    z: z + Math.cos(yaw) * (depth / 2 + offset),
  });
  const courtyard =
    number === 5 ? "沿楼端步道进入中庭，南翼靠一期餐厅一侧。" : "中庭两端可从架空连廊下步行穿过。";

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
    approach: at(primary ? mainSetback : sideSetback),
    aliases: [
      "海韵" + number + wing,
      "海韵公寓" + number + "号楼" + wing,
      "曾厝垵学生公寓" + number + "号楼" + wing,
      number + "号楼" + wing,
      primary ? mainId : sideId,
      ...(primary ? [] : [legacyLabel, "打卡 · " + legacyLabel]),
    ],
    access: {
      label: number + "号楼" + wing + " · 楼外会合",
      hint: "在" + wing + "朝中庭的门前会合。" + courtyard + "翼名为游戏方位，游戏内宿舍门关闭。",
    },
    related: {
      key: primary ? sideKey : buildingKey,
      label: "查看" + apartmentWing(primary ? side : main) + "楼外会合点",
    },
  };
}

export const haiyunWings = courts.flatMap((court) => [
  exteriorWing(court, true),
  exteriorWing(court, false),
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
    arrivalHint: wing.access.hint,
    reference: wing.access,
  };
}
