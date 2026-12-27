import type { CollegeScene } from "./college-scenes";
import type { Pair } from "./geography";
import { terrainHeight } from "./relief";

type View = CollegeScene["views"][number];

export const qinyeKey = "b382489";
export const qinyeDiningKey = "p382496";
export const qinyeRestroomKey = "p390036";
export const qinyeStairKey = "qinye-stair";

// Model frame. Local +v points toward the sign, forecourt and street.
export const qinyeFrame = [-462, -411, -0.4] as const;
const [east, south, yaw] = qinyeFrame;
const sin = Math.sin(yaw);
const cos = Math.cos(yaw);
const at = (u: number, v: number): Pair => [east + u * cos + v * sin, south - u * sin + v * cos];
const name = "勤业餐厅";
const stairName = "勤业餐厅外梯";

export const qinyeFront = {
  // Stand in the paved forecourt, with the flight to the right of the
  // lettering and the canopy behind the camera.
  walk: at(-10.75, 21.3),
  look: at(3, 17),
  pitch: -0.2,
  access: {
    label: "餐厅正面 · 楼外",
    hint: "可从正面前场辨认餐厅题名、弧形柱廊和右侧外梯。",
  },
};

const qinyeRestroom = {
  ...qinyeFront,
  noStamp: true,
  access: {
    label: "勤业餐厅楼外参考点",
    hint: "一楼公厕的入口位置待核。步行导航到勤业餐厅正面楼外。",
  },
};

export const qinyeStairVisit = {
  walk: at(20.3, 16.93),
  look: at(10, 16.93),
  pitch: -0.16,
  access: {
    label: "右侧外梯 · 室外平台",
    hint: "从右侧外梯登上室外平台，可原路下楼。",
  },
};

export const qinyeStairStart = [
  { x: qinyeStairVisit.walk[0], z: qinyeStairVisit.walk[1] },
  -Math.PI / 2 - yaw,
  qinyeStairVisit.pitch,
] as const;

const [eyeX, eyeZ] = at(-14.5, 23.5);
const [aimX, aimZ] = qinyeFront.look;
export const qinyeStandardView: View = [
  eyeX,
  terrainHeight(eyeX, eyeZ) + 2.2,
  eyeZ,
  aimX,
  terrainHeight(east, south) + 5.4,
  aimZ,
  56,
  0,
];

export function qinyeVisit(key: string) {
  if (key === qinyeKey || key === qinyeDiningKey) return qinyeFront;
  if (key === qinyeRestroomKey) return qinyeRestroom;
  if (key === qinyeStairKey) return qinyeStairVisit;
}

export function qinyeName(key: string) {
  if (key === qinyeKey || key === qinyeDiningKey) return name;
  if (key === qinyeRestroomKey) return qinyeRestroom.access.label;
  if (key === qinyeStairKey) return stairName;
}

export function qinyeHint(key: string) {
  return qinyeVisit(key)?.access.hint;
}

export function qinyeArrivalShoulder(x: number, z: number) {
  // Move the third-person lens clear of the player's head at the sign.
  const [east, south] = qinyeFront.walk;
  return Math.hypot(x - east, z - south) < 1.35 ? 0.85 : 0;
}

export function qinyeAt(x: number, z: number) {
  const dx = x - east;
  const dz = z - south;
  const u = dx * cos - dz * sin;
  const v = dx * sin + dz * cos;
  const forecourt = u >= -17 && u <= 21 && v >= 15 && v <= 23.5;
  if (forecourt) return qinyeKey;
}
