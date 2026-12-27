import { frameAt } from "./lot-kit";
import { siteView as view } from "./mapped-lots";
import type { GuidedScene } from "./scene-guide";
import { furongHouses } from "./furong-plan";

function facade(i: number) {
  const [x, z, yaw] = furongHouses[i]!;
  return frameAt(x, z, yaw);
}
const one = facade(0),
  two = facade(1),
  three = facade(2),
  four = facade(3);
const stops = [
  ["第一楼 · 正中入口", "石窗台在红砖墙上横向伸出。往两侧走，楼下有连廊。", 0],
  ["第一楼 · 湖畔折脊", "从高处看两翼逐段降低的屋脊。中央门楼和两端都有独立挑檐。", 0],
  ["第一楼 · 棕榈夹道", "沿树列中的直路走向第一楼，过马路前留意来车。", 2],
  ["第二楼 · 北端转角", "灰石山墙与红砖正面在转角相接，檐角翘起。", 3],
  ["第二楼 · 侧门", "灰石墙上的拱形铁门前有矮石阶。门保持关闭。", 4],
  ["第二楼 · 瓶形栏杆", "沿铁栅栏看红砖柱间的绿釉栏杆，顶层拱券上嵌浅色石块。", 5],
  ["第二楼 · 中央门楼", "从树荫下斜看拱门、转角隅石与两侧连廊。", 6],
  ["第二楼 · 露台", "两排窗上方有开放的露台，抬头能看见檐下椽木。", 6],
  ["第三楼 · 草坪小径", "从草坪看棕榈下的小路、树篱与宿舍外廊。", 8],
  ["第三楼 · 廊下", "从花园上台阶进入连廊。房门关闭，沿廊可从另一端离开。", 9],
  ["第四楼 · 石墙与山花", "广场对面，拱门上方有三扇一排的竖窗，红砖压顶沿山花逐级收起。", 10],
  ["第四楼 · 广场一侧", "看浅色石墙的两翼、窗套，还有铁栏和自行车。", 11],
  ["第四楼 · 入口上方", "红砖与浅色石墙交接的地方留有题名框。", 10],
] as const;

// Keep the five original album cameras. In particular 087 is over the
// third garden, while the side door in the 2004 survey belongs to No. 2.
export const furongTour: GuidedScene = {
  id: "furong-arcades",
  name: "芙蓉楼群 · 四楼八廊",
  area: "芙蓉楼群",
  aliases: ["芙蓉宿舍连廊", "芙蓉宿舍围栏", "芙蓉一至四楼", "芙蓉宿舍楼群", "芙蓉宿舍"],
  note: "沿芙蓉湖看四栋宿舍的屋顶、拱门和外廊。两侧连廊可步行，宿舍门保持关闭。",
  fitPortrait: true,
  chapters: stops.map(([name, note, walk]) => ({ name, note, walk, building: "芙蓉楼群" })),
  views: [
    view(...one(0.19, 22.6), 1.76, ...one(0, 6.87), 6.88, 57),
    view(...one(56, 104), 52, ...one(6, 8), 5.53, 37),
    view(...one(0.28, 52), 1.65, ...one(0, 6), 4.17, 56),
    view(...two(-74.6, 17.75), 1.72, ...two(-63.1, 6.33), 8.85, 69, 1),
    view(...two(-73, 0.21), 1.66, ...two(-63.6, 0), 4.12, 61),
    view(...two(-24.2, 15.83), 1.71, ...two(-19, 5.99), 6.61, 61, 1),
    view(...two(13.09, 16.76), 1.68, ...two(0, 7.27), 6.82, 64),
    view(...two(3.51, 16.98), 9.2, ...two(0, 7.1), 13.04, 60),
    view(...three(-1.52, 30), 1.74, ...three(0, 7.05), 3.96, 59),
    view(...three(11.18, 10.92), 1.69, ...three(11.18, 5.41), 2.92, 68),
    view(...four(0.25, 27.8), 1.71, ...four(0, 8.4), 6.83, 51),
    view(...four(-14.15, 25.73), 1.76, ...four(-7.31, 7.82), 6.87, 58),
    view(...four(0.15, 19.04), 1.68, ...four(0, 8.43), 11.42, 52),
  ],
};
