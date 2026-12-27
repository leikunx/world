import type { WalkTarget } from "./game";

const campusMap = {
  label: "厦大校图 · 2026-12-21 快照",
  url: "https://map.xmu.edu.cn/#/home?campus=377507",
};

export const nanguangParcelReference = {
  key: "p389945",
  displayName: "南光鸟箱驿站",
  aliases: ["南光鸟箱驿站", "南光快递驿站"],
  access: {
    label: "历史位置 · 柜体未核",
    hint: "2024-08-22 厦大后勤指南记载在南光餐厅旁。图签来自 2026-12-21 厦大校图快照，柜体、取件位置和现行服务状态待核。",
  },
  origin: {
    label: "厦大后勤收寄指南 · 2024-08-22",
    url: "https://hqjt.xmu.edu.cn/info/1023/190731.htm",
  },
  additionalOrigin: campusMap,
  noStamp: true,
  sourceOnly: true,
};

const restroomKey = "p389973";
const restroomExteriorLabel = "南光六外侧路口";
const restroomStatus = "实际公厕入口和可用情况待核";

// This point is the junction of the two model paths outside 南光六.
// The view follows the sidewall and serves as an outdoor location clue.
export const nanguangRestroomExterior = {
  key: restroomKey,
  name: restroomExteriorLabel,
  x: -434.7,
  z: -68.6,
  lookAt: { x: -441, z: -72.1 },
  pitch: -0.09,
  arrivalHint: restroomStatus,
  reference: { label: restroomExteriorLabel, hint: restroomStatus, hideStamp: true },
  directLabel: "在南光六外侧路口步行",
  routeLabel: "导航到南光六外侧路口",
} satisfies WalkTarget & { directLabel: string; routeLabel: string };

export const nanguangRestroomReference = {
  key: restroomKey,
  aliases: ["南光厕所", "南光卫生间", "南光六公厕"],
  access: {
    label: "校图图签 · 公厕入口待核",
    hint: `2026-12-21 厦大校图收录南光公厕。游戏路线止于${restroomExteriorLabel}，${restroomStatus}。`,
  },
  origin: campusMap,
  walk: [nanguangRestroomExterior.x, nanguangRestroomExterior.z],
  look: [nanguangRestroomExterior.lookAt.x, nanguangRestroomExterior.lookAt.z],
  pitch: nanguangRestroomExterior.pitch,
  noStamp: true,
};

const cafeExteriorLabel = "成智楼外参考点";
const cafeStatus = "咖啡厅门面、入口、视野和营业状态待核";

export const chengzhiCafe = {
  name: "成智咖啡厅",
  aliases: ["成智楼咖啡厅"],
  parentKey: "b382432",
  label: "启用旧闻 · 现状待核",
  hint: `校方于 2012-03-13 报道成智咖啡厅启用。游戏路线止于成智楼外，${cafeStatus}。`,
  origin: {
    label: "厦大新闻 · 2012-03-13",
    url: "https://news.xmu.edu.cn/info/1008/6983.htm",
  },
};

export const chengzhiCafeExterior = {
  key: chengzhiCafe.parentKey,
  name: cafeExteriorLabel,
  x: -526.9,
  z: 103.1,
  lookAt: { x: -532.2, z: 105.7 },
  pitch: -0.09,
  arrivalHint: cafeStatus,
  reference: { label: cafeExteriorLabel, hint: cafeStatus, hideStamp: true },
  directLabel: "在成智楼外步行",
  routeLabel: "导航到成智楼外",
} satisfies WalkTarget & { directLabel: string; routeLabel: string };
