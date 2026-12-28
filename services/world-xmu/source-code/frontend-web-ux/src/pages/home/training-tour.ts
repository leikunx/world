import { lakeLevel } from "./relief";
import type { GuidedScene } from "./scene-guide";
import { dockHeight, dockPoint } from "./training-dock";

const water = lakeLevel + 0.018;
export function trainingFloor(x: number, z: number) {
  return water + (dockHeight(x, z) ?? 0);
}

function view(u: number, v: number, y: number, a: number, b: number, height: number, fov: number) {
  const eye = dockPoint(u, v),
    target = dockPoint(a, b);
  return [eye.x, water + y, eye.z, target.x, water + height, target.z, fov, 0] as const;
}

// High views return to the pier, not the water or a moored boat. The
// last camera points along the clear strip beyond the end of the arm.
export const trainingTour: GuidedScene = {
  id: "water-centre",
  name: "水上运动中心 · 舟艇训练",
  area: "思源谷水库",
  note: "在水上运动中心打卡后，打开水上载具，选择皮划艇或桨板。",
  fitPortrait: true,
  chapters: [
    {
      name: "水上训练基地",
      building: "思源谷水库",
      note: "从水面回看船屋和浮台。进入漫游后可在这里打卡。",
      walk: 1,
    },
    {
      name: "浮台看艇",
      building: "水上运动中心",
      note: "浮台旁停着单人皮艇和蓝白桨板。打卡后点水上载具选艇。",
      walk: 1,
    },
    {
      name: "沿浮台出发",
      building: "舟艇训练水域",
      note: "朝正前方走入水中即可划行，靠岸后自动下艇。",
      walk: 2,
    },
  ],
  views: [
    view(13, 29, 19, -2, -3, 0.8, 48),
    view(-3.9, 0.7, 1.97, -1.9, 6.8, 0.2, 57),
    view(-4.8, 10, 1.97, -4.8, 25, 0.36, 60),
  ],
};
