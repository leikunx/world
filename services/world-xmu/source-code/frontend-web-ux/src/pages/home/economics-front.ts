import type { Pair } from "./geography";
import { terrainHeight } from "./relief";
import type { CollegeScene } from "./college-scenes";

type View = CollegeScene["views"][number];

// The School of Economics portico projects from the south edge of the
// building. The Chow Institute entrance is on the other side of the lot.
export const economicsFrame = [-1084.75, -506.05, -0.0068] as const;
export const economicsKey = "b382397";
const name = "经济楼";
const [east, south, yaw] = economicsFrame;
const sin = Math.sin(yaw);
const cos = Math.cos(yaw);
const at = (u: number, v: number): Pair => [east + u * cos + v * sin, south - u * sin + v * cos];

const eye = at(12, 23);
const aim = at(0.75, 4.3);
export const economicsStandardView: View = [
  eye[0],
  terrainHeight(...eye) + 3.1,
  eye[1],
  aim[0],
  terrainHeight(east, south) + 7.6,
  aim[1],
  54,
  0,
];

// Walk closer on the side of the bronze. The aim passes beside the plinth
// and through the middle arch toward the existing closed doors.
export const economicsFront = {
  walk: at(6, 16),
  look: at(1.55, 3.1),
  pitch: -0.465,
  access: {
    label: "三拱门廊外 · 仅外观",
    hint: "沿铜像旁的石阶可看三拱门廊和经济楼题名。游戏内仅开放楼外参观。",
  },
};

export function economicsVisit(key: string) {
  if (key === economicsKey) return economicsFront;
}

export function economicsName(key: string) {
  if (key === economicsKey) return name;
}

export function economicsHint(key: string) {
  if (key === economicsKey) return name + " · " + economicsFront.access.label;
}

export function economicsAt(x: number, z: number) {
  const dx = x - east;
  const dz = z - south;
  const u = dx * cos - dz * sin;
  const v = dx * sin + dz * cos;
  if (Math.abs(u) <= 9.1 && v >= 2.4 && v <= 18.2) return economicsKey;
}
