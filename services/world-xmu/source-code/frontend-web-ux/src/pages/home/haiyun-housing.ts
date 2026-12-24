import { staffPlan } from "./east-plan";
import { frameAt } from "./lot-kit";
import { siteView as view } from "./mapped-lots";
import type { GuidedScene } from "./scene-guide";

const [x, z, yaw] = staffPlan[2]!,
  at = frameAt(x, z, yaw);
export const housingWalk = at(0, 17.6);
export const housingScene: GuidedScene = {
  id: "haiyun-housing",
  name: "海韵北区住宅",
  aliases: ["海韵北区教工住宅", "海韵北区教工区", "海韵北区住宅区"],
  area: "海韵北区",
  building: "坡地住宅 · 芙蓉隧道东口",
  note: "从芙蓉隧道东口上坡，左侧是海韵北区。门后的几排住宅沿山坡错落排开，路对面还有一片住宅。",
  fitPortrait: true,
  views: [
    view(910, -239, 2.3, 902, -249.5, 3.4, 57),
    view(...at(4, 26), 2.3, ...at(1, 0), 13, 69, 1),
    view(880, -318, 2.46, 919, -332, 19, 72, 3),
    view(875, -381, 22, 842, -395, 20, 58),
    view(1035, -141, 179, 881, -322, 6, 48, 1),
  ],
};
