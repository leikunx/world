import { collegeFrames, type CollegeFrame } from "./college-scenes";
import type { Point } from "./game";
import { frameAt } from "./lot-kit";
import { terrainHeight } from "./relief";

type Approach = {
  across: number;
  stand: number;
  threshold: number;
  door: number;
  doorHeight: number;
  hint: string;
};

function exterior(frame: CollegeFrame, approach: Approach) {
  const project = frameAt(...frame);
  const walk = project(approach.across, approach.stand);
  const look = project(approach.across, approach.door);
  const [x, z] = project(approach.across, approach.threshold);
  const threshold: Point = { x, z };
  return {
    threshold,
    visit: {
      walk,
      look,
      get pitch() {
        const eye = terrainHeight(...walk) + 1.62;
        const target = terrainHeight(frame[0], frame[1]) + approach.doorHeight;
        return Math.atan2(eye - target, approach.stand - approach.door);
      },
      access: {
        label: "门前台阶 · 仅外观",
        hint: approach.hint + "实景门位待核，游戏内仅开放外观。",
      },
    },
  };
}

const sites = new Map([
  [
    "b382442",
    exterior(collegeFrames.news, {
      // The inner pane of the eastern door stays clear of the portico columns.
      across: 1.09,
      stand: 10.2,
      threshold: 2.05,
      door: 1.51,
      doorHeight: 2.18,
      hint: "走到红色横牌下的铺地，沿两根方柱之间的短阶走到玻璃门外。",
    }),
  ],
  [
    "b382444",
    exterior(collegeFrames.dezhen, {
      across: 0,
      stand: 8.5,
      threshold: 3.65,
      door: 3.12,
      doorHeight: 2.56,
      hint: "沿南光路绕到楼北侧，面向匾下的木门，从台阶中间走到门外。",
    }),
  ],
]);

export function collegeThresholdVisit(key: string) {
  return sites.get(key)?.visit;
}

export function collegeThreshold(key: string) {
  return sites.get(key)?.threshold;
}
