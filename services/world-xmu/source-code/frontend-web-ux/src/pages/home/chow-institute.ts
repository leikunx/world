import type { CollegeScene } from "./college-scenes";
import type { Pair } from "./geography";
import { terrainHeight } from "./relief";

// The N-wing portico and its red sign are already modeled.
export const chowFrame = [-1051.85, -560.4, 0] as const;
export const chowSign = {
  text: "CHOW INSTITUTE",
  mesh: "economics-chow-title",
  x: chowFrame[0],
  get y() {
    return terrainHeight(chowFrame[0], chowFrame[1]) + 4.94;
  },
  z: chowFrame[1] + 3.39,
};

// Stand just behind the recorded sightline to fit the full sign in portrait.
const walk: Pair = [-1053.08, -548.62];
const look: Pair = [chowSign.x, chowSign.z];
const routeHint = "走进经济楼 N 座内院。在短阶外转向北侧玻璃门，看门楣上的红字 CHOW INSTITUTE。";
export const chowInstitute = {
  key: "chow-institute",
  name: "邹至庄经济研究院",
  aliases: ["邹至庄", "CHOW INSTITUTE"],
  walk,
  look,
  pitch: -0.32,
  heading: Math.atan2(look[0] - walk[0], walk[1] - look[1]),
  routeHint,
  access: {
    label: "N 座内院 · 楼外",
    hint: routeHint + "游戏内仅开放楼外参观。",
  },
};

export function chowVisit(key: string) {
  if (key === chowInstitute.key) return chowInstitute;
}

export function chowAt(x: number, z: number) {
  const across = x - chowFrame[0];
  const depth = z - chowFrame[1];
  if (Math.abs(across) <= 5.5 && depth >= 1.65 && depth <= 13) return chowInstitute.key;
}

type View = CollegeScene["views"][number];

function courtyardView(eye: Pair, height: number, fov: number): View {
  return [
    eye[0],
    terrainHeight(...eye) + height,
    eye[1],
    chowSign.x,
    chowSign.y - 0.48,
    chowSign.z,
    fov,
    0,
  ];
}

export const chowTour: CollegeScene = {
  id: "chow",
  name: chowInstitute.name,
  area: "群贤片区",
  building: "经济楼 N 座",
  note: chowInstitute.access.hint,
  source: "https://chow.xmu.edu.cn/xygk/xzbgs.htm",
  get views() {
    return [courtyardView(walk, 1.72, 55), courtyardView([-1044.2, -547.2], 2.15, 47)];
  },
};

export const wiseInstitute = {
  key: "wise-institute",
  name: "王亚南经济研究院",
  aliases: ["王亚南", "WISE"],
  parentKey: "b382397",
  access: {
    label: "A 座楼外参考",
    hint: "王亚南经济研究院位于经济楼 A 座。可从楼外看铜像和三拱门廊，独立入口待核。",
  },
};
