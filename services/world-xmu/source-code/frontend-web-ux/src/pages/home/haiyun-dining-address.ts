import type { Place } from "./campus-index";
import { diningCourts } from "./east-plan";
import type { WalkTarget } from "./game";

const firstDiningKey = "b390040";
const firstDiningPoi = "p389991";
const firstDiningName = "曾厝垵学生公寓1期食堂";
const firstDiningAlias = "海韵一期餐厅";
const firstHall = diningCourts[0];

// The library approach comes from the same side as the right arched window.
// Stop on the entrance axis before the threshold so the next step is straight.
const rightDoor = { x: firstHall.x + 17.25, z: firstHall.z + 15 };
const firstDining = {
  key: firstDiningKey,
  name: firstDiningName,
  x: rightDoor.x,
  z: rightDoor.z + 3.5,
  entrance: rightDoor,
  pitch: -0.09,
  surface: "ground",
  arrivalHint: "右侧入口 · 拱窗下进一楼",
} satisfies WalkTarget;

export function canonicalHaiyunDiningKey(key: string) {
  return key === firstDiningPoi ? firstDiningKey : key;
}

export function haiyunDiningTarget(key: string) {
  if (canonicalHaiyunDiningKey(key) === firstDiningKey) return firstDining;
}

export function haiyunDiningAddress(place: Place): Place | undefined {
  const target = haiyunDiningTarget(place.key);
  if (!target) return;
  const { x, z, entrance, pitch, arrivalHint } = target;
  return {
    ...place,
    walk: [x, z],
    look: [entrance.x, entrance.z],
    pitch,
    aliases: [
      ...new Set([
        ...(place.aliases ?? []),
        "098",
        firstDiningPoi,
        firstDiningAlias,
        "曾厝垵学生公寓一期餐厅",
        "海韵学生公寓一期餐厅",
        "海韵一期食堂",
      ]),
    ],
    access: { label: arrivalHint, hint: "到正面右侧的铺地，沿扇形拱窗下的通道步行进一楼。" },
    additionalOrigin: {
      label: `校图地点 · ${firstDiningAlias}`,
      url: "https://map.xmu.edu.cn/#/poi/detail/poi/389991",
    },
  };
}
