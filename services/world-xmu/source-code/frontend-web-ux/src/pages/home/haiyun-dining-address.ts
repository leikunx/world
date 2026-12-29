import type { Place } from "./campus-index";
import { diningCourts } from "./east-plan";
import { diningDoor, diningWalk } from "./haiyun-dining-plan";
import type { WalkTarget } from "./game";

const firstDiningKey = "b390040";
const firstDiningPoi = "p389991";
const firstDiningAlias = "海韵一期餐厅";
const secondDiningKey = "b390043";
const secondDiningPoi = "p389992";
const secondDiningAlias = "海韵二期餐厅";
const [firstHall] = diningCourts;

// Stop on the right entrance's axis after following the library approach.
const rightDoor = { x: firstHall.x + 17.25, z: firstHall.z + 15 };
const firstDining = {
  key: firstDiningKey,
  name: "曾厝垵学生公寓1期食堂",
  x: rightDoor.x,
  z: rightDoor.z + 3.5,
  entrance: rightDoor,
  pitch: -0.09,
  surface: "ground",
  arrivalHint: "右侧入口 · 拱窗下进一楼",
} satisfies WalkTarget;

// The second hall's central steps and main sign are both visible from
// the 333-04 approach. The straight approach leads to the central aisle.
const secondDining = {
  key: secondDiningKey,
  name: "曾厝垵学生公寓2期食堂",
  ...diningWalk,
  entrance: diningDoor,
  pitch: -0.24,
  surface: "ground",
  manualEntrance: true,
  arrivalHint: "二期餐厅 · 正门台阶",
} satisfies WalkTarget;

const diningAddresses = [
  {
    target: firstDining,
    poi: firstDiningPoi,
    alias: firstDiningAlias,
    aliases: ["098", "曾厝垵学生公寓一期餐厅", "海韵学生公寓一期餐厅", "海韵一期食堂"],
    hint: "到正面右侧的铺地，沿扇形拱窗下的通道步行进一楼。",
  },
  {
    target: secondDining,
    poi: secondDiningPoi,
    alias: secondDiningAlias,
    aliases: [
      "099",
      "海韵二期食堂",
      "曾厝垵学生公寓二期餐厅",
      "海韵学生公寓二期餐厅",
      "海韵公寓第二餐厅",
    ],
    hint: "面向「海韵公寓第二餐厅」门头，经过中央台阶进正门，到一楼中央过道。",
  },
];

export function canonicalHaiyunDiningKey(key: string) {
  return key === firstDiningPoi ? firstDiningKey : key;
}

function diningAddress(key: string) {
  return diningAddresses.find(({ target, poi }) => key === target.key || key === poi);
}

export function haiyunDiningTarget(key: string) {
  return diningAddress(key)?.target;
}

export function haiyunDiningAddress(place: Place): Place | undefined {
  const address = diningAddress(place.key);
  if (!address) return;
  const {
    target: { x, z, entrance, pitch, arrivalHint, key },
    alias,
    aliases,
    hint,
    poi,
  } = address;
  return {
    ...place,
    walk: [x, z],
    look: [entrance.x, entrance.z],
    pitch,
    access: { label: arrivalHint, hint },
    ...(place.key === key || key === firstDiningKey
      ? {
          aliases: [...new Set([...(place.aliases ?? []), poi, alias, ...aliases])],
          additionalOrigin: {
            label: `校图地点 · ${alias}`,
            url: `https://map.xmu.edu.cn/#/poi/detail/poi/${poi.slice(1)}`,
          },
        }
      : {}),
  };
}
