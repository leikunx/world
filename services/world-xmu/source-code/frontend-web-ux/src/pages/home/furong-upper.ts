import { map, type Pair } from "./geography";
import type { GradedPaving } from "./graded-paving";
import { bayWidth, frontagePlan, publicPorch } from "./porch-plan";
import { along } from "./public-places";

// The campus map identifies Furong 13. This door belongs to the game model.
const lot = 560033612;
const outline = map.buildings.find(([id]) => id === lot)![2];
const face = frontagePlan(outline, bayWidth(lot), lot).find(({ index }) => index === 3)!;
const door = publicPorch(lot, face)!;

export const furong13Entrance = {
  key: "b389988",
  x: -246.4,
  z: -207.8,
  walk: [-236.14, -214.53] satisfies Pair,
  look: along(face, door, 0.63),
  pitch: -0.04,
  access: {
    label: "宿舍楼外 · 门不通行",
    hint: "沿铺地到浅石檐下的短阶，可走到深色双扇门前。游戏内宿舍门关闭，实景入口与开放情况待核。",
  },
};

export function addFurong13Paving(paving: GradedPaving) {
  // Join the lowest existing tread to the near edge of the eight-metre road.
  // The road-facing edge follows the road bearing.
  const [x, z] = along(face, door, 2.65);
  paving.strip(
    [
      along(face, door - 1.2, 2.6),
      along(face, door - 1.2, 14.77),
      along(face, door + 1.2, 14.65),
      along(face, door + 1.2, 2.6),
    ],
    x,
    z,
    face.yaw - Math.PI / 2,
    2.4,
    0,
    1,
  );
}

export const furongUpperArchives = {
  "osm-560033610": {
    displayName: "芙蓉坡地 · 花池旁红砖楼外",
    aliases: ["花池旁红砖楼", "芙蓉坡地红砖外阶"],
    hint: "从坡边便道可看到游戏中的红砖墙、玻璃门、短阶与花池。只作楼外档案，楼名及入口待核。",
    locationOnly: true as const,
    archiveOnly: true as const,
    approach: {
      walk: [-200.4, -145.5] satisfies Pair,
      look: [-195.45, -145.65] satisfies Pair,
      pitch: -0.04,
    },
  },
  "osm-560033611": {
    displayName: "芙蓉坡地 · 两墙间玻璃立面",
    aliases: ["两墙间玻璃立面", "芙蓉坡边铺地"],
    hint: "站在坡边铺地，可从楼外辨认游戏里两段高墙之间的玻璃立面。只作楼外档案，楼名及入口待核。",
    locationOnly: true as const,
    archiveOnly: true as const,
    approach: {
      walk: [-198.2, -132.1] satisfies Pair,
      look: [-193.35, -133.25] satisfies Pair,
      pitch: -0.06,
    },
  },
  "osm-560033613": {
    displayName: "芙蓉坡地 · 转角窗墙外",
    aliases: ["芙蓉转角窗墙", "楼角窗墙外"],
    hint: "从草坡上的参照点可辨认游戏中的楼角和窗列。只作楼外档案，楼名及入口待核。",
    locationOnly: true as const,
    archiveOnly: true as const,
    approach: {
      walk: [-247.6, -176.3] satisfies Pair,
      look: [-242.6, -174.1] satisfies Pair,
      pitch: -0.15,
    },
  },
};
