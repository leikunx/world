import { northStampAddress } from "./north-stamps";
import type { Place } from "./campus-index";
import { northHousing, secondPhase } from "./east-plan";
import type { WalkTarget } from "./game";
import { northMeeting } from "./north-meetings";

const chineseNumbers = [
  "一",
  "二",
  "三",
  "四",
  "五",
  "六",
  "七",
  "八",
  "九",
  "十",
  "十一",
  "十二",
  "十三",
];

// Keep the original passport keys and share links. The number identifies
// a building in the game only, including the towers across the road.
export const northPlaces = northHousing.map(([x, z], index): Place => {
  const n = index + 1;
  const phase = secondPhase(index);
  const district = phase ? "海韵教工住宅二期" : "海韵北区教工住宅";
  const meeting = northMeeting(index)!;
  const key = "north-" + index;
  const aliases = [String(n), chineseNumbers[index]!].flatMap((number) => [
    "海韵北区 · " + number,
    "海韵北区" + number,
    "海韵北区" + number + "号",
    "海韵北区" + number + "号楼",
    "海韵北区住宅" + number,
    district + number,
    district + number + "号楼",
    "北区教工住宅 · 游戏楼号 " + number,
    "游戏楼号 " + number,
  ]);
  return {
    key,
    name: northStampAddress(key)!.name,
    kind: "居住",
    x,
    z,
    aliases,
    walk: [meeting.x, meeting.z],
    look: [meeting.lookX, meeting.lookZ],
    pitch: -0.09,
    access: {
      label: "模型门廊外 · 游戏楼号 " + n,
      hint: "编号仅用于游戏内查找。绕到门廊正面，在门外铺地会合。真实门牌与入口待核。",
    },
    related: phase
      ? { key: "haiyun-housing-phase-2", label: "查看教工住宅二期" }
      : { key: "g-north", label: "查看海韵北区住宅门" },
  };
});
const byKey = new Map(northPlaces.map((place) => [place.key, place]));

export function northTarget(key: string): WalkTarget | undefined {
  const place = byKey.get(key);
  if (!place) return;
  return {
    key,
    name: place.name,
    x: place.walk[0]!,
    z: place.walk[1]!,
    entrance: { x: place.look![0]!, z: place.look![1]! },
    pitch: place.pitch,
    arrivalHint: place.access!.hint,
  };
}
