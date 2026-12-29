import { frameAt } from "./lot-kit";
import { apartmentHall, apartmentWings } from "./east-plan";
import { terrainHeight } from "./relief";

import { siteView as view } from "./mapped-lots";
import { sportsPoint } from "./haiyun-sports-grade";
import type { GuidedScene } from "./scene-guide";

const [gx, gz, angle] = apartmentWings[11]!;
const relative = frameAt(gx, gz, angle + Math.PI);
const hall = frameAt(apartmentHall.x, apartmentHall.z, apartmentHall.yaw);
const [ax, az] = relative(8.9, -6.83);
const [bx, bz] = relative(-6.1, -8.64);
const floor = terrainHeight(gx, gz) + 3 * 3.22 + 0.26;
const stops = [
  ["双塔与拱门", "穿过拱门通向教学楼南廊。对照两翼的红色外廊、后退的窗墙和白色圆塔。", 0],
  ["楼顶题字", "从庭前仰看楼顶架上的六个字。两侧楼梯塔上各有一扇狭长的绿窗。", 1],
  ["曾厝垵北路入口", "车行道从两座帐篷之间穿过，伸缩门收拢在两侧。", 2],
  ["门房", "路边大树下是低矮的白墙门房，朝街的一面开有连续的绿窗。", 3],
  ["街角窗带", "沿坡道抬头看转角的绿窗与空调外机。", 4],
  ["入口树池", "经过黄色网格线后转向红砖步道。", 5],
  ["新楼外侧", "十六号楼的矩形阳台下种着带支撑的小树。", 6],
  ["中庭沿线", "槽沟沿着十六号楼中庭的长轴延伸。", 7],
  ["楼间通道", "两翼之间有多层连廊，首层旁边能看到镂空墙。", 8],
  ["玻璃门前", "宽台阶两侧带扶手。登上门阶后可以转身下楼。", 9],
  ["树下小路", "穿过树荫，留意楼脚通风栅栏和花坛。", 10],
  ["对面楼翼", "从高处看两栋宿舍之间的连廊。步行从下方小路开始。", 10],
  ["庭前花篱", "沿入口左侧看自行车架、绿篱和拱门旁的棕榈。", 12],
  ["楼层外廊", "外廊内侧有门，外侧有镂空栏板，顶上能看见管线。实拍未标明楼号。步行从中庭开始。", 7],
  ["圆窗与券拱", "转到楼端看屋脊下的圆窗、红色瓦顶与顶层的一排拱券。", 15],
  ["坡道树列", "沿海韵北侧的宿舍坡路回望山墙。", 15],
] as const;
// 040–046 span different blocks and dates. Keep the album's original
// lenses for regression; offer separate ground-level views of the courts.
export const haiyunLanes: GuidedScene = {
  id: "haiyun-courts",
  name: "海韵学生公寓 · 门厅与楼院",
  area: "海韵学生公寓",
  aliases: ["海韵宿舍楼", "学生公寓门厅", "海韵宿舍围栏"],
  building: "海韵学生公寓",
  note: "从教学楼南面双塔门厅到东侧树荫下的门房，沿红砖步道上坡。留意新楼的方格阳台、庭院尽头的花格墙和楼间的过街连廊。",
  fitPortrait: true,
  chapters: stops.map(([name, note, walk]) => ({ name, note, walk, building: "海韵学生公寓" })),
  views: [
    view(...hall(0, 34.7), 2.35, ...hall(0, 0), 10.1, 45),
    view(...hall(-0.43, 31.5), 1.69, ...hall(0, 0), 24.25, 33, 0),
    view(1189.06, -370.8, 1.7, 1166.9, -370, 3.4, 60, 3),
    view(1188.89, -360.4, 1.68, 1181.3, -362.7, 1.9, 58, 3),
    view(1169.6, -389.7, 1.68, 1182.1, -412.5, 5.8, 56, 3),
    view(1167.23, -353.2, 1.69, 1167.35, -384.75, 3.17, 53, 3),
    view(1158.7, -389.8, 1.68, 1128, -402.1, 9.4, 63, 3),
    view(1110, -410.26, 1.72, 1133, -424.3, 4, 58),
    view(1117.47, -476.38, 1.68, 1112.78, -469.47, 2.65, 66, 3),
    view(1145.457, -526.712, 1.7, 1156.921, -521.882, 3.5, 51, 3),
    view(1130.7, -509.8, 1.69, 1156.7, -522.6, 8.36, 64, 3),
    view(1120.7, -506.6, 10.2, 1156.5, -514.6, 15.4, 48),
    view(...hall(-15.8, 15.18), 1.68, ...hall(-6.8, 3.83), 2.11, 61),
    [ax, floor + 1.47, az, bx, floor - 0.56, bz, 71, 3],
    view(1112.19, -493.03, 19.7, 1128.24, -525.92, 17.32, 31),
    view(1114.15, -501.55, 1.7, 1124.26, -531.12, 11.33, 58),
  ],
};
export const haiyunRails: GuidedScene = {
  id: "haiyun-rail",
  name: "海韵北区田径场 · 场边小路",
  area: "海韵学生公寓",
  building: "海韵北区田径场",
  aliases: ["海韵运动场围栏"],
  note: "在跑道东北侧，从场外看条石座上的黑色铁栏。沿小路向西北走，经过网球场时能看到藤蔓和花丛。",
  fitPortrait: true,
  views: [
    view(...sportsPoint(85.6, 246), 1.77, ...sportsPoint(79, 246), 1.24, 64, 0),
    view(...sportsPoint(84.4, 254), 1.67, ...sportsPoint(81.7, 231), 1.66, 63, 3),
    view(...sportsPoint(84, 124), 1.81, ...sportsPoint(81.7, 139), 1.53, 66, 0),
    view(...sportsPoint(84.3, 114), 1.82, ...sportsPoint(80.75, 115), 1.43, 58, 3),
    view(...sportsPoint(76.6, 231), 1.69, ...sportsPoint(82.2, 249), 1.22, 58, 3),
  ],
};

const approachStops = [
  ["楼间下坡", "从海韵 9 号楼与第二餐厅之间顺坡往下走，前方树缝里能望见红跑道。"],
  ["坡口横沟", "跨过坡脚的沟盖，留意横向来车，穿过路面走向两棵树之间。"],
  ["场边宽阶", "沿浅色石面走上平台，越过青蓝色缓冲带就到了跑道。"],
  ["树荫下的横路", "顺着场边看，树池、路缘和宽阶依次展开，最低的一层在前面收住。"],
  ["从跑道回公寓", "下宽阶后穿过横路，沿两栋楼中间的坡道往上走。"],
] as const;
export const haiyunApproach: GuidedScene = {
  id: "haiyun-approach",
  name: "海韵北区田径场 · 公寓坡道与宽阶",
  area: "海韵学生公寓",
  building: "海韵北区田径场",
  aliases: ["海韵操场台阶", "海韵公寓坡道"],
  note: "从公寓下坡，穿过横路，沿树池旁的宽阶上跑道。",
  fitPortrait: true,
  chapters: approachStops.map(([name, note], walk) => ({
    name,
    note,
    walk,
    building: "海韵北区田径场",
  })),
  views: [
    view(...sportsPoint(-66, 283.07), 1.58, ...sportsPoint(-11, 289.86), 1.15, 55),
    view(...sportsPoint(-13, 289.76), 1.58, ...sportsPoint(4.3, 290.4), 0.52, 55),
    view(...sportsPoint(1.4, 290.4), 1.58, ...sportsPoint(6.35, 290.4), 0.39, 55),
    view(...sportsPoint(-1, 275), 1.58, ...sportsPoint(0.55, 295), 1.1, 55),
    view(
      ...sportsPoint(6.8, 290.4),
      terrainHeight(...sportsPoint(12, 290.4)) + 1.58 - terrainHeight(...sportsPoint(6.8, 290.4)),
      ...sportsPoint(-30, 288.75),
      0.16,
      55,
    ),
  ],
};
