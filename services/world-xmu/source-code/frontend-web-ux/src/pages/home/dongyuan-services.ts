import type { WalkTarget } from "./game";

const key = "p391222";
const label = "东苑路矮挡墙北端参考点";
const status = "联通营业厅门面、入口及现行营业状态待核";

// The December 2026 map records a nearby service, with no parent building.
// Keep its survey pin and direct the player to a recognizable outdoor corner.
export const dongyuanUnicomReference = {
  key,
  displayName: "联通营业厅 · 入口待核",
  kind: "周边服务资料",
  aliases: ["联通", "厦大联通", "东苑联通", "东苑路联通营业厅"],
  access: {
    label: "周边服务资料 · 入口待核",
    hint: `2026 年厦大校图收录联通营业厅，项目记录图签在东苑路边。游戏仅导航至${label}。${status}。`,
  },
  origin: {
    label: "2026 年厦大校图",
    url: "https://map.xmu.edu.cn/#/home?campus=377507",
  },
  walk: [-326.6, -211.3] as [number, number],
  look: [-314.8, -211.2] as [number, number],
  pitch: -0.09,
  noStamp: true,
};

const { walk, look, displayName, pitch } = dongyuanUnicomReference;
export const dongyuanUnicomExterior = {
  key,
  name: displayName,
  x: walk[0],
  z: walk[1],
  lookAt: { x: look[0], z: look[1] },
  pitch,
  arrivalHint: status,
  reference: { label, hint: status, hideStamp: true },
  directLabel: "在矮挡墙北端步行",
  routeLabel: "导航到矮挡墙北端",
} satisfies WalkTarget & { directLabel: string; routeLabel: string };
