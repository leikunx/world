import type { Place } from "./campus-index";
import type { WalkTarget } from "./game";
import { softwareParkArcade, softwareParkWestGate } from "./software-park-walk";

const parkKey = "software";

function walkPlace(target: WalkTarget & { key: string }) {
  const focus = target.lookAt ?? target.entrance ?? target;
  return {
    key: target.key,
    name: target.name,
    kind: "园区",
    x: target.x,
    z: target.z,
    walk: [target.x, target.z],
    look: [focus.x, focus.z],
    pitch: target.pitch,
    noStamp: true,
  };
}

const arcadePlace = {
  ...walkPlace(softwareParkArcade),
  aliases: ["软件园西侧柱廊", "软件园西侧门廊", "软件园低楼门廊"],
  access: {
    label: "游戏楼外 · 有顶门廊",
    hint: "沿园内步道到西侧低楼的有顶门廊，可在廊下回看来路。玻璃内侧暂无可走空间。",
  },
} satisfies Place;

const gatePlace = {
  ...walkPlace(softwareParkWestGate),
  aliases: ["软件园西门", "厦门软件园西门"],
  access: {
    label: "园区西门",
    hint: "白色斜框上有「厦门软件园」红字。游戏里可步行穿门到园内步道。",
  },
  related: { key: arcadePlace.key, label: "看园区低楼门廊" },
} satisfies Place;

const parkPlace = {
  ...gatePlace,
  key: parkKey,
  name: "厦门软件园一期",
  x: 1066,
  z: 359,
  aliases: ["345", "厦门软件园", "软件园一期", "软件园"],
  access: {
    label: "园区漫游 · 从西门步行",
    hint: "园区在曾厝垵西路东侧。步行从白色斜框的西门开始，可沿园路看低楼和弧形主楼。",
  },
  view: "?place=厦门软件园一期",
} satisfies Place;

export const softwareDirectoryPlaces: readonly Place[] = [parkPlace, gatePlace, arcadePlace];

export function softwareDirectoryTarget(key: string) {
  if (key === parkKey || key === softwareParkWestGate.key) return softwareParkWestGate;
  if (key === softwareParkArcade.key) return softwareParkArcade;
}

// The guide describes the area. The information card has no map pin or
// coordinate. The related action opens a separate card for the park gate.
export const softwareParkRestaurant = {
  key: "场所-408",
  name: "海韵园餐厅",
  aliases: ["408", "海韵餐厅", "软件园一期海韵园餐厅"],
  kind: "餐饮",
  label: "2025 年校方资料 · 入口待核",
  hint: "2025 年厦大后勤集团觅食指南登记在海韵北路软件园一期。具体门牌、入口和当前营业情况待核。",
  origin: {
    label: "厦大后勤集团 · 2025-08-28 觅食指南",
    url: "https://hqjt.xmu.edu.cn/info/1023/273572.htm",
  },
  related: { key: gatePlace.key, label: "看软件园西门" },
} as const;
