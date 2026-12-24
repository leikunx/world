import type { GuidedScene } from "./scene-guide";
import { hall } from "./shangxian";

// Local measurements are right, inward from the portico and height above its
// landing. Keep these cameras separate from the historic five exterior shots.
function view(
  u: number,
  d: number,
  h: number,
  right: number,
  inward: number,
  height: number,
  fov: number,
) {
  const c = Math.cos(hall.yaw),
    s = Math.sin(hall.yaw);
  const x = (a: number, b: number) => hall.x + c * a - s * b;
  const z = (a: number, b: number) => hall.z - s * a - c * b;
  return [
    x(u, d),
    15.04 + h,
    z(u, d),
    x(right, inward),
    15.04 + height,
    z(right, inward),
    fov,
    0,
  ] as const;
}

export const auditoriumTour: GuidedScene = {
  id: "jiannan-inside",
  name: "建南大会堂 · 会堂内外",
  aliases: ["建南礼堂", "建南大会堂内部", "建南大会堂二楼", "建南大会堂舞台"],
  area: "建南楼群",
  fitPortrait: true,
  note: "从上弦场登上平台，穿过南面柱廊，沿中间过道走向舞台。",
  views: [
    view(0, -5.65, 0.54, 0, 2, 3.36, 70),
    view(0, 3.85, 1.62, 0, 32.3, 1.06, 71),
    view(0, 17.29, 1.32, 0, 54.4, 3.72, 64),
    view(-8.85, 33.25, 0.79, 12.17, 20.01, 3.38, 63),
    view(0.25, 30.5, 0.71, 1.94, 31.82, 0.039, 53),
    view(-18.8, 31.7, 0.81, -20.57, 34.24, 0.81, 76),
    view(0, 15, 5.97, 0, 49.56, 1.91, 59),
    view(14.92, 33.73, 6.02, -4.06, 45.7, 0.93, 67),
    view(0, 39.3, 0.62, 0, 55.34, 3.14, 65),
    view(0, 55.92, 1.37, 0, 15.6, 3.15, 52),
    view(27.49, 33.25, 0.02, 19.55, 33.25, 1.32, 76),
    view(-27.86, 33.25, -0.01, -19.55, 33.25, 1.27, 74),
    view(29.5, 14.11, 1.5, 20.05, 26.1, 0.87, 68),
    view(-36.7, 55.5, 6.5, -19.5, 35.8, 3.1, 54),
    view(0, -12, 1.25, 0, 1.94, 2.76, 64),
    view(0, -9.54, 13.84, 0, 0, 14.01, 21),
    view(0, -34.23, -7.34, 0, -27.85, -7.57, 44),
    view(0, -31.57, -7.26, 0, -27.85, -6.83, 18),
    view(-10.2, 15.24, 5.38, -6.27, 11.76, 5.57, 62),
    view(-5.15, 13.4, 6.05, -3.81, 7.58, 5.52, 64),
    view(-0.34, 48.87, 0.63, -0.09, 59.5, 3.39, 68),
  ],
  chapters: [
    {
      name: "建南大会堂 · 南门廊",
      building: "上弦场一侧",
      note: "走上外五级和内三级台阶，四根大柱后有三道拱门。中间的门直通观众席。",
      walk: 0,
    },
    {
      name: "南门厅",
      building: "一楼",
      note: "直走到观众席，向两侧转可找到通往二楼的楼梯。",
      walk: 1,
    },
    {
      name: "中间过道",
      building: "一楼观众席",
      note: "沿着木座间的坡道往前。靠近舞台后，左右各有一段上台的小台阶。",
      walk: 2,
    },
    {
      name: "柱廊与楼座",
      building: "一楼观众席",
      note: "浅色圆柱承托楼座，顶灯沿深色的纵向分缝排列。",
      walk: 3,
    },
    {
      name: "木椅与座号",
      building: "一楼观众席",
      note: "木椅按校方 2014 年的座次图排布。看椅背上的白色座号，中间过道两旁分列单双号。",
      walk: 4,
    },
    {
      name: "侧门与横道",
      building: "西侧走道",
      note: "靠外墙的走道贯通三道侧门。进门后沿墙走，可以绕到舞台侧面。",
      walk: 5,
    },
    {
      name: "二楼正中",
      building: "后区楼座",
      note: "从这里俯看中间过道与舞台。选择步行会回到南门厅，向两侧转，到靠墙的楼梯上楼。",
      walk: 1,
    },
    {
      name: "二楼东侧",
      building: "侧翼楼座",
      note: "两侧的楼座向舞台延伸。步行可从南门厅出发，沿东侧楼梯上来。",
      walk: 1,
    },
    {
      name: "舞台前沿",
      building: "一楼前排",
      note: "抬头能看到舞台灯和深红幕布。走到前排尽头，沿左右小阶上台。",
      walk: 8,
    },
    {
      name: "回望观众席",
      building: "舞台",
      note: "中央过道尽头是南门。走下舞台，沿这条过道向上便能回到上弦场。",
      walk: 9,
    },
    {
      name: "东侧中门",
      building: "看台东侧",
      note: "从平台前的小路拾级而上，可进入木椅外侧的过道。",
      walk: 10,
    },
    {
      name: "西侧中门",
      building: "看台西侧",
      note: "从侧门直行进入西侧过道。门两边的窗户无法通行。",
      walk: 11,
    },
    {
      name: "东侧门列",
      building: "门廊至舞台",
      note: "沿长墙看三道门。不同高度的门前踏步衔接街道与观众席的坡面。",
      walk: 10,
    },
    {
      name: "西侧门列",
      building: "舞台至门廊",
      note: "面向会堂，右边是上弦场。西侧开间参考侧立面复原，各门的现场编号仍待确认。",
      walk: 11,
    },
    {
      name: "正门三拱",
      span: 24.5,
      building: "上弦场中央看台",
      note: "四根柱子后有三道拱门，两扇矩窗在拱门之间。选择步行可从中门进入。",
      walk: 0,
    },
    {
      name: "石刻楼名",
      span: 5.85,
      building: "大会堂上层",
      note: "刻额由右向左读作“建南大會堂”。中间的“大”字左右舒展，两旁是石栏。",
      walk: 0,
    },
    {
      name: "上弦场主席台",
      span: 8.95,
      building: "中央看台",
      note: "向上能看见居中的横匾，右联“自饶远势波千顷”，左联“渐满清辉月上弦”。",
      walk: 16,
    },
    {
      name: "上弦场题字",
      span: 1.98,
      building: "看台下",
      note: "虞愚先生题写的“上弦場”从右向左读。沿主席台两侧的台阶上行便是建南大会堂。",
      walk: 16,
    },
    {
      name: "二楼木长凳",
      building: "楼座前排",
      note: "一楼是带座号的独立木椅。二楼则是成排的长凳，座板和靠背由横木条拼接。",
      walk: 1,
    },
    {
      name: "木阶与放映间",
      building: "楼座后排",
      note: "沿排间的木阶向上走，前方是后排正中的放映间。转过身就能俯瞰舞台。",
      walk: 1,
    },
    {
      name: "舞台屏幕",
      span: 22.15,
      building: "舞台前",
      note: "2016 年修缮时，原有两块侧屏之间增加了宽九米、高五米的活动屏。空场时三块屏幕都熄着。",
      walk: 8,
    },
  ],
};
