import type { Place } from "./campus-index";
import type { Point } from "./game";

// The game path starts south of the first granite flight. The last landing
// meets the hillside after eight flights. Dataset 340 supplies no summit fix.
export const wulaoTrail = {
  x: -849,
  foot: -929,
  end: -990.6,
  width: 3.35,
  arrival: { x: -849, z: -925.5 },
} as const;

const entrance = "五老峰山道入口";
const area = "南普陀寺";

export const wulaoTrailhead: Place = {
  key: "wulao-trailhead",
  noStamp: true,
  name: entrance,
  kind: "校园风光",
  ...wulaoTrail.arrival,
  walk: [wulaoTrail.arrival.x, wulaoTrail.arrival.z],
  look: [wulaoTrail.x, wulaoTrail.foot - 5],
  pitch: 0.06,
  aliases: ["五老峰", "五老", "五老峰登山口", "五老峰石阶"],
  access: {
    label: "步行山道",
    hint: "导航到南侧石阶起点。上行至当前石阶尽头可回望南普陀，沿原阶下行返回。",
  },
};

type TrailStage = "entrance" | "stairs" | "end";
type TrailGuide = { stage: TrailStage; name: string; area: string; hint: string };

const endGuide: TrailGuide = {
  stage: "end",
  name: "五老峰 · 石阶尽头",
  area,
  hint: "当前石阶在此结束。转身回望南普陀，沿原阶下行返回。",
};
const descendingFromEnd: TrailGuide = {
  ...endGuide,
  hint: "可回望南普陀。沿原阶下行返回山道入口。",
};
const approachGuide: TrailGuide = {
  stage: "entrance",
  name: entrance,
  area,
  hint: "从南端沿石阶上行，扶栏在左侧。",
};
const returnGuide: TrailGuide = {
  ...approachGuide,
  hint: "沿南侧来路下山，向北可沿石阶上行。",
};
const climbingGuide: TrailGuide = {
  stage: "stairs",
  name: "五老峰山道",
  area,
  hint: "沿石阶上行，至尽头可转身回望南普陀。",
};
const descendingGuide: TrailGuide = {
  ...climbingGuide,
  hint: "沿石阶下行返回山道入口，扶栏在右侧。",
};

export function wulaoGuideAt({ x, z }: Point, yaw: number): TrailGuide | undefined {
  const offset = Math.abs(x - wulaoTrail.x);
  const descending = Math.cos(yaw) < -0.25;
  if (z >= wulaoTrail.end - 12 && z <= wulaoTrail.end + 1.2 && offset <= 3.2)
    return descending ? descendingFromEnd : endGuide;

  if (z > wulaoTrail.foot + 0.4 && z < wulaoTrail.foot + 12 && offset <= 3.8)
    return descending ? returnGuide : approachGuide;

  if (z >= wulaoTrail.end && z <= wulaoTrail.foot + 0.4 && offset <= wulaoTrail.width / 2 + 0.6)
    return descending ? descendingGuide : climbingGuide;
}
