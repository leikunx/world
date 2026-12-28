import type { Place } from "./campus-index";
import type { WalkTarget } from "./game";
import { gatePoint, gates } from "./gates";
import { haiyunStudentStop } from "./haiyun-student-stop";
import { teachingMeetingKey } from "./teaching-meeting";
import { xiliGate } from "./xili-approach";
import { xiliPoint } from "./xili-plan";

type HaiyunAddress = Place & {
  walk: [number, number];
  look: [number, number];
  access: NonNullable<Place["access"]>;
};

const mainGateKey = "b392915";
const westGateKey = "g-apartments-west";
const northGateKey = "g-north";
const northHousingKey = "haiyun-housing";
const phaseTwoKey = "haiyun-housing-phase-2";
const xiliGateKey = "门线-P253";
const mainGate = gates.find(({ id }) => id === "apartments")!;
const westGate = gates.find(({ id }) => id === "apartments-west")!;
const northGate = gates.find(({ id }) => id === "north")!;

// Stand on the street-side paving and face the gate openings.
const westApproach = gatePoint(westGate, 0, 2.5);
const northApproach = gatePoint(northGate, -4.2, 4);
const mainGateAliases = [
  "143",
  mainGate.name,
  "海韵学生公寓主入口",
  "曾厝垵北路主入口",
  "学生公寓主门",
  "公寓主门会合",
  "学生公寓主门会合点",
];
const phaseTwoStair = xiliPoint(-20.6, -4.8);

export const haiyunAddressPlaces: readonly HaiyunAddress[] = [
  {
    key: westGateKey,
    name: "海韵学生公寓西门",
    kind: "校门",
    x: westGate.x,
    z: westGate.z,
    walk: [westApproach.x, westApproach.z],
    look: [westGate.x, westGate.z],
    pitch: -0.06,
    aliases: ["347", westGate.name, ...westGate.aliases, "西门会合", "学生公寓西门会合点"],
    access: {
      label: "西门外 · 游戏内步行可达",
      hint: "西门街侧会合，门内实拍可见白色雨棚。入门后沿广场铺地向东绕开自行车架，可到教学楼双塔穿廊。实际开放情况待核。",
    },
    view: "?gate=apartments-west",
    noStamp: true,
    related: { key: teachingMeetingKey, label: "到双塔穿廊会合" },
  },
  {
    key: northGateKey,
    name: "海韵北区住宅门",
    kind: "校门",
    x: northGate.x,
    z: northGate.z,
    walk: [northApproach.x, northApproach.z],
    look: [northGate.x, northGate.z],
    pitch: -0.06,
    aliases: [
      "348",
      northGate.name,
      ...northGate.aliases.filter((name) => name !== "海韵北区"),
      "海韵北区教工住宅门",
    ],
    access: {
      label: "教工住宅 · 人行入口",
      hint: "门外可见红色「入口」牌和黄色网格。游戏中可步行穿过铁门进入教工住宅北区。实际开放情况待核。",
    },
    view: "?gate=north",
    noStamp: true,
    related: { key: northHousingKey, label: "查看海韵北区住宅" },
  },
  {
    key: phaseTwoKey,
    name: "海韵教工住宅二期",
    kind: "居住",
    x: phaseTwoStair[0],
    z: phaseTwoStair[1],
    walk: xiliPoint(-20.6, -0.32),
    look: phaseTwoStair,
    pitch: -0.13,
    aliases: ["海韵二期", "海韵教工住宅2期"],
    access: {
      label: "教工住宅二期 · 转角梯外",
      hint: "在转角台阶下的铺地会合。游戏中可沿台阶上门廊。西里车道门另有独立的街侧位置。",
    },
    noStamp: true,
    related: { key: xiliGateKey, label: "查看西里车道门" },
  },
  {
    key: xiliGateKey,
    name: "海韵教工住宅二期西里车道门",
    kind: "院门",
    x: xiliGate.x,
    z: xiliGate.z,
    walk: [xiliGate.outside.x, xiliGate.outside.z],
    look: [xiliGate.x, xiliGate.z],
    pitch: -0.08,
    aliases: ["386", "P253", "西里车道门", "海韵教工住宅二期入口"],
    access: {
      label: "车道闸栏关闭 · 街侧查看",
      hint: "在西里街侧看灰白门架。游戏内车栏关闭。由院内沿道路往北二路可步行出院。实地开放情况待核。",
    },
    noStamp: true,
    related: { key: phaseTwoKey, label: "查看海韵教工住宅二期" },
  },
];

const mainGateAccess = {
  label: "学生公寓 · 主入口外",
  hint: "在曾厝垵北路弯道的主入口外会合。游戏中可沿门房旁通道步行进入生活区。实际开放情况待核。",
};

// Apply aliases to the records that already own the campus-map and progress IDs.
export function haiyunAddressPlace(place: Place): Place | undefined {
  if (place.key === mainGateKey)
    return {
      ...place,
      aliases: [...new Set([...(place.aliases ?? []), ...mainGateAliases])],
      access: mainGateAccess,
      view: "?gate=apartments",
      look: [mainGate.x, mainGate.z],
      pitch: haiyunStudentStop.pitch,
      related: { key: westGateKey, label: "查看海韵学生公寓西门" },
    };
  if (place.key === haiyunStudentStop.key)
    return {
      ...place,
      aliases: [
        ...new Set([
          ...(place.aliases ?? []).filter((alias) => !mainGateAliases.includes(alias)),
          "330",
          "学生公寓生活区",
          "海韵学生公寓生活区",
          "海韵公寓",
        ]),
      ],
      related: { key: mainGateKey, label: "查看海韵学生公寓大门" },
    };
  if (place.key === northHousingKey)
    return {
      ...place,
      aliases: [...new Set([...(place.aliases ?? []), "324", "海韵北区"])],
      related: { key: northGateKey, label: "查看海韵北区住宅门" },
    };
}

export function haiyunAddressTarget(place: Place): WalkTarget | undefined {
  if (place.key === mainGateKey)
    return {
      key: place.key,
      name: place.name,
      x: haiyunStudentStop.x,
      z: haiyunStudentStop.z,
      entrance: haiyunStudentStop.entrance,
      pitch: haiyunStudentStop.pitch,
      surface: "ground",
      arrivalHint: mainGateAccess.hint,
    };
  const address = haiyunAddressPlaces.find(({ key }) => key === place.key);
  if (!address) return;
  return {
    key: address.key,
    name: address.name,
    x: address.walk[0],
    z: address.walk[1],
    entrance: { x: address.look[0], z: address.look[1] },
    pitch: address.pitch,
    surface: "ground",
    arrivalHint: address.access.hint,
    reference: { ...address.access, hideStamp: true },
  };
}
