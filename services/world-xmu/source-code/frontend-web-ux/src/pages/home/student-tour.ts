import type { GuidedScene } from "./scene-guide";
import { terrainHeight } from "./relief";
import { plaza } from "./ziqin-frame";
import { studentCentre } from "./hall-shell";

// 084 looks into the southeast corner. 085 is normal to the long street.
// The historic lenses are retained in the reference gallery.
const [x, z, yaw, base] = studentCentre.frame as [number, number, number, number];
function view(
  u: number,
  v: number,
  eye: number,
  a: number,
  b: number,
  height: number,
  fov: number,
  angle = yaw,
) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const tx = angle === yaw ? x : plaza.x,
    tz = angle === yaw ? z : plaza.z;
  const px = tx + c * u + s * v,
    pz = tz - s * u + c * v;
  return [
    px,
    terrainHeight(px, pz) + eye,
    pz,
    tx + c * a + s * b,
    base + height,
    tz - s * a + c * b,
    fov,
    0,
  ] as const;
}
export const studentTour: GuidedScene = {
  id: "ziqin-corner",
  name: "自钦楼 · 转角与广场",
  aliases: ["自钦楼主入口", "自钦楼小剧场", "自钦楼广场"],
  area: "三家村",
  fitPortrait: true,
  note: "从三家村广场沿树列走到街角，先看双柱托起的扇形挑檐，再沿弧形台阶走到关闭的玻璃门前。",
  views: [
    view(0.62, 26.63, 1.71, 1.72, 1.13, 9.37, 56, plaza.yaw),
    view(-5.13, 37.29, 1.69, -5.44, 12.18, 8.41, 55),
    view(0, 11.5, 1.68, 0, 0.64, 6.51, 72, plaza.yaw),
    view(33.14, -1.1, 1.73, 19.34, 0.84, 7.8, 65),
    view(35.5, 37.7, 55.26, 0, 0, 3.76, 47),
    view(19.65, 17.7, 7.31, 19.45, 5.65, 14.74, 24),
    view(23.85, 12.13, 1.62, 17.54, 6.56, 2.2, 17),
  ],
  chapters: [
    {
      name: "自钦楼 · 东南角",
      building: "广场侧",
      note: "沿着台阶看过去，弧形玻璃门厅夹在两翼之间。门厅右侧的红砖弧墙上有一扇圆窗。",
      walk: 2,
    },
    {
      name: "沿街长立面",
      building: "三家村广场",
      note: "圆形铺地前竖着一排树干。沿着浅色挑檐向右看，可以找到转角主入口。",
      walk: 1,
    },
    {
      name: "双柱下的台阶",
      building: "主入口",
      note: "抬头看弧形挑檐的拼缝和两根圆柱。步行可以走到门前，玻璃门关闭。",
      walk: 2,
    },
    {
      name: "东翼与转角",
      building: "东侧道路",
      note: "窗带沿街向北伸展。沿东翼向南走，就能回到入口。",
      walk: 3,
    },
    {
      name: "两翼交接处",
      building: "俯视",
      note: "长翼贴着广场，短翼沿东侧道路。楼后的扇形屋盖覆盖小剧场。",
      walk: 2,
    },
    {
      name: "竖排题字",
      building: "圆窗右侧",
      note: "浅色石壁顶端有竖排的“自钦楼”三字。下到台阶附近再看另一处题字。",
      walk: 2,
    },
    {
      name: "石座金字",
      building: "台阶右侧",
      note: "沿红砖弧墙下方的石座，可以读到“厦门大学学生活动中心”。",
      walk: 2,
    },
  ],
};
