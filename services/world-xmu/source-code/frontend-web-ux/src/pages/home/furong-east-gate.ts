import type { Place } from "./campus-index";
import type { Pair } from "./geography";

// The short flight on Furong East Road rises southwards to the shared court.
// Reuse the same jambs and tread schedule in the game and the orbit viewer.
export const furongGateJambs = [
  [-282.1, -89.91],
  [-277.58, -90.68],
] satisfies [Pair, Pair];
const [west, east] = furongGateJambs;
export const furongGate = {
  x: (west[0] + east[0]) / 2,
  z: (west[1] + east[1]) / 2,
  yaw: Math.atan2(east[1] - west[1], west[0] - east[0]),
  width: 5.1,
  lip: 0.42,
  count: 5,
  run: 0.392,
  rise: 0.163,
};

const streetHint =
  "游戏内闭门。去芙蓉8、芙蓉11楼前，沿街向西，绕过铁栏西端后沿楼外小路走。现实通行待核。";
const insideHint = "院门在游戏内关闭。沿院内向西，绕过铁栏西端返回街面。现实通行待核。";
const { x, z, yaw } = furongGate;
const sin = Math.sin(yaw);
const cos = Math.cos(yaw);

export const furongEastGatePlace = {
  key: "courtyard-370",
  name: "芙蓉宿舍园区芙蓉东路院门",
  en: "Furong East Road Courtyard Gate",
  kind: "院门",
  x,
  z,
  walk: [-280.67, -95.73],
  look: [x, z],
  aliases: ["370", "C80", "芙蓉园区入口", "芙蓉东路院门"],
  noStamp: true,
  access: { label: "游戏内闭门 · 外侧查看", hint: streetHint },
} satisfies Place & { en: string };

export function furongEastGateAt(px: number, pz: number) {
  const dx = px - x;
  const dz = pz - z;
  const street = dx * sin + dz * cos >= 0;
  if (Math.hypot(dx, dz) >= (street ? 7 : 5.5)) return;
  return {
    place: furongEastGatePlace,
    side: street ? ("street" as const) : ("inside" as const),
    hint: street ? streetHint : insideHint,
  };
}
