import type { Place } from "./campus-index";
import type { WalkTarget } from "./game";
import { libraryExitDoor } from "./library-exit";

const teachingKey = "b390034";
export const haiyunLibraryKey = "haiyun-library";
const libraryName = "海韵学生公寓分馆";
const libraryAliases = [
  "海韵学生公寓图书馆",
  "曾厝垵学生公寓分馆",
  "原信息工程分馆",
  "海韵分馆",
  "分馆南门",
  "海韵学生公寓分馆南门",
  "097 分馆",
];
const { outside, threshold } = libraryExitDoor;
const pitch = 0.02;
const label = "阅览室 · 圆厅南门";

export const haiyunLibraryPlace = {
  key: haiyunLibraryKey,
  name: libraryName,
  kind: "文化",
  x: threshold.x,
  z: threshold.z,
  walk: [outside.x, outside.z],
  look: [threshold.x, threshold.z],
  pitch,
  aliases: ["097", ...libraryAliases],
  access: {
    label,
    hint: "从教学楼前场沿铺地向西，绕到圆厅南侧，在「海韵学生公寓图书馆」门牌前会合。游戏中可沿门厅步行进馆。",
  },
  noStamp: true,
  origin: {
    label: "厦大图书馆 · 分馆介绍",
    url: "https://library.xmu.edu.cn/gybg/hyxsgyfg/fgjj.htm",
  },
  additionalOrigin: {
    label: "厦大校图 · 097 教学楼",
    url: "https://map.xmu.edu.cn/#/detail/fireBound/390034",
  },
  view: "?scene=zengcuoan-teaching&angle=4",
  related: { key: teachingKey, label: "查看曾厝垵学生公寓教学楼" },
} satisfies Place;

// The original building card and the library share the 097 survey record.
// A name specific to the branch should locate its round hall entrance.
export function libraryAddressPlace(place: Place): Place | undefined {
  if (place.key !== teachingKey) return;
  const aliases = (place.aliases ?? []).filter(
    (alias) => alias !== libraryName && !libraryAliases.includes(alias),
  );
  return {
    ...place,
    aliases: [...new Set([...aliases, "097 教学楼", "曾厝垵学生公寓教学楼入口"])],
  };
}

export function libraryAddressTarget(place: Place): WalkTarget | undefined {
  if (place.key !== haiyunLibraryKey) return;
  const arrivalHint = "在分馆南门外会合。面向图书馆门牌，可沿门厅步行进馆。";
  return {
    ...outside,
    key: haiyunLibraryKey,
    name: libraryName,
    entrance: threshold,
    pitch,
    surface: "ground",
    arrivalHint,
    reference: { label, hint: arrivalHint, hostKey: teachingKey, hideStamp: true },
  };
}
