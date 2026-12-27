import type { Place } from "./campus-index";
import type { Point } from "./game";
import { terrainHeight } from "./relief";

// The tennis court next to the central aisle in the north row of the
// west bank. Keep the frame aligned with the court built in net-courts.
const yaw = 0.183;
const c = Math.cos(yaw);
const s = Math.sin(yaw);
const center = { x: -407.7 + 27.6 * c - 49 * s, z: -178 - 27.6 * s - 49 * c };

export function dongyuanPoint(u: number, v: number): Point {
  return { x: center.x + u * c + v * s, z: center.z - u * s + v * c };
}

export function dongyuanLocal(point: Point) {
  const x = point.x - center.x;
  const z = point.z - center.z;
  return { u: x * c - z * s, v: x * s + z * c };
}

function floor(u: number, v: number) {
  const { x, z } = dongyuanPoint(u, v);
  return terrainHeight(x, z) + 0.033;
}

const ground = terrainHeight(center.x, center.z);
export const dongyuanCourt = {
  key: "dongyuan-tennis-meeting",
  name: "东苑球场 · 西侧北排网球场",
  aliases: ["东苑球场集合点", "东苑网球集合点", "东苑北排网球场"],
  center,
  meeting: dongyuanPoint(7.9, 0),
  yaw,
  halfWidth: 5.485,
  halfLength: 11.885,
  netHalfWidth: 6.4,
  netTop: ground + 1.034,
  netBottom: ground + 0.09,
  floor,
  players: [dongyuanPoint(0, -7), dongyuanPoint(0, 7)],
} as const;

const { key, name, aliases, meeting, center: net } = dongyuanCourt;
export const dongyuanCourtPlace: Place = {
  ...meeting,
  key,
  name,
  kind: "运动",
  aliases: [...aliases],
  walk: [meeting.x, meeting.z],
  look: [net.x, net.z],
  noStamp: true,
  access: {
    label: "网球集合点 · 游戏场地",
    hint: "沿中央林荫通道到西侧北排，在靠通道的蓝绿场地、球网东端集合。",
  },
};
