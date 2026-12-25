import { siteView as view } from "./mapped-lots";
import type { GuidedScene } from "./scene-guide";

// Street-level comparisons. These are extra bearings. The five original
// album views (034–038), including their registration errors, stay frozen.
export const coastalTour: GuidedScene = {
  id: "haibin-east",
  name: "海滨东区 · 楼前与坡巷",
  aliases: ["海滨东区教工住宅", "海滨东区挡墙"],
  area: "海滨东区",
  building: "海滨东区住宅",
  note: "从楼前的棕榈树下看粉白阳台，转进两排房子间的坡巷。沿林边找绿网、覆藤的挡墙和通往上层的石阶。",
  fitPortrait: true,
  views: [
    view(417.2, 263.5, 1.68, 405, 248.7, 9.38, 64),
    view(378.1, 257.2, 1.75, 391.2, 245, 8.83, 64),
    view(378.8, 228.4, 1.84, 404, 228.5, 9.63, 57),
    view(490.24, 226.5, 10.38, 498.8, 222, 10.12, 52),
    view(383.8, 197, 1.83, 411, 209, 2.74, 62),
    view(383.8, 197, 1.83, 364, 185.4, 4.35, 65),
    view(536, 204.9, 1.88, 563, 201.1, 4.29, 60),
    view(536, 204.9, 1.88, 510.4, 199.15, 3.04, 59),
    view(617.91, 203.1, 1.76, 618.2, 193.68, 2.11, 62),
    view(617.91, 203.1, 1.76, 619.24, 211.97, 3.2, 67),
    view(485.6, 228.7, 1.88, 464, 225.6, 3.81, 61),
    view(485.6, 228.7, 1.88, 506.5, 222.43, 3.81, 61),
    view(660.3, 241.8, 1.87, 637.5, 239.85, 3.68, 64),
    view(660.3, 241.8, 1.87, 682.7, 237.8, 3.85, 65),
  ],
};
