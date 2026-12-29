import type { GuidedScene } from "./scene-guide";
import { terrainHeight } from "./relief";
import {
  catLane,
  fromFront,
  marketRoad,
  pawStation,
  postOffice,
  stalls,
  streetAt,
  westRoad,
  type Frame,
} from "./street-plan";

// Views are placed on the walking strip. In a chapter looking at an activity,
// the same coordinates and facing work when switching to walking mode.
function shot(
  a: { x: number; z: number },
  b: { x: number; z: number },
  height: number,
  angle = 62,
  light = 0,
  eye = 1.64,
) {
  return [
    a.x,
    terrainHeight(a.x, a.z) + eye,
    a.z,
    b.x,
    terrainHeight(b.x, b.z) + height,
    b.z,
    angle,
    light,
  ] as const;
}
const near = (f: Frame, s: number, h: number, light = 0) =>
  shot(fromFront(f, 0, s), f, h, "menu" in f ? 77 : 66, light);
function chapter(name: string, building: string, note: string, walk: number) {
  return { name, building, note, walk };
}
export const streetScenes: readonly GuidedScene[] = [
  {
    id: "apartment-market",
    name: "学生公寓小吃街",
    area: "海韵学生公寓外",
    aliases: ["堕落街", "厦大学生公寓", "小吃街", "夜市", "烤串", "公寓美食街"],
    note: "从公寓主门出来，沿着绿砖和黄条往南走。向摊主点一份小吃，看看今晚哪家最合口味。",
    views: [
      shot(streetAt(marketRoad, 9, -7.45), streetAt(marketRoad, 26, -9.45), 1.31, 67, 2),
      near(stalls[0]!, 3.45, 1.71, 0),
      near(stalls[1]!, 3.45, 1.69, 2),
      shot(streetAt(marketRoad, 32, -7.2), streetAt(marketRoad, 11, 7.75), 1.3, 57, 0),
      near(stalls[2]!, 3.45, 1.63, 2),
      shot(streetAt(marketRoad, 68, -7.2), streetAt(marketRoad, 95, -9.45), 1.25, 60, 1),
      shot(streetAt(marketRoad, 130, -7.3), streetAt(marketRoad, 140, -14.2), 1.2, 63, 0),
    ],
    chapters: [
      chapter(
        "夜市开摊",
        "学生公寓 · 门外弯道",
        "在此步行，沿左手的摊位往南走。靠近窗口后转向摊主，按 E 或轻点屏幕点餐。",
        0,
      ),
      chapter("手抓饼", "第一排 · 门南", "选加蛋或加脆饼，听听摊主怎么招呼你。", 1),
      chapter("铁板鱿鱼", "树池旁 · 热食", "面朝铁板，点一份孜然或微辣鱿鱼。", 2),
      chapter("回望公寓", "门前白条 · 车棚外", "从摊位一侧回看。路对面的树荫下停着一排自行车。", 3),
      chapter("水果捞", "过街口 · 冷食", "换个口味，试试酸奶或椰奶。", 4),
      chapter("绿砖与树池", "沿街南行", "靠铺面一侧沿黄条走，留意烤冷面和香煎土豆。", 5),
      chapter("前坪", "支路以南", "从路口向东看，摊位退到开敞的前坪后面。", 6),
    ],
  },
  {
    id: "dingaozai",
    name: "顶澳仔猫街",
    area: "厦大西村外",
    aliases: ["猫街", "顶澳仔", "西村", "护猫", "演武路"],
    note: "西村站往北转进顶澳仔。顺着沿街黄线往西，看到蓝墙上的 8 号牌就到了。沿巷往里走，试试按下护猫爪印。",
    views: [
      shot(streetAt(catLane, 2.2, 0.55), streetAt(catLane, 10, 3.4), 1.51, 65, 0),
      near(pawStation, 2.68, 1.39, 0),
      shot(streetAt(catLane, 49), streetAt(catLane, 70, 0.5), 1.68, 64, 2),
      shot(streetAt(catLane, 106.85), streetAt(catLane, 101.8), 2.3, 64, 0),
      shot(streetAt(catLane, 91), streetAt(catLane, 102), 1.87, 63, 1),
      shot({ x: -1174, z: -494 }, { x: -1166.2, z: -543.5 }, 1.3, 57),
      shot({ x: -1166, z: -542.3 }, streetAt(westRoad, 8.1, 1), 0.33, 63),
      shot(streetAt(westRoad, 69, -4.2), postOffice, 1.42, 64),
      shot({ x: -1160.77, z: -419.1 }, { x: -1158.53, z: -438.7 }, 5.62, 59),
      [-1159.7, 13.52, -451.42, -1183.2, 13.3, -453.3, 66, 0],
      shot({ x: -1179.87, z: -480.69 }, { x: -1181.95, z: -463.62 }, 4.88, 63),
    ],
    chapters: [
      chapter(
        "南口的 8 号牌",
        "顶澳仔 · 南口",
        "从西村往西走，到这里右转进巷。两只立体猫守着蓝白墙。",
        0,
      ),
      chapter(
        "按一下猫爪",
        "蓝墙旁 · 文明护猫",
        "在此步行，面向猫爪按 E 或轻点按钮。数字记录你本次游玩的按爪次数。",
        1,
      ),
      chapter("巷里的灯笼", "沿猫街往北", "在暖灯、墙绘和手绘脚印之间散步。", 2),
      chapter("猫耳拱门", "思明南路 · 北口", "绕过错开的栏杆进入巷道。对面的石阶在马路另一边。", 3),
      chapter("回到思明南路", "北口内侧", "回头看，橙白猫背后是思明南路。", 4),
      chapter(
        "西村站外",
        "演武路西侧",
        "从群贤门一侧可经人行天桥到达。沿西侧步道往北，到路口再往西。",
        5,
      ),
      chapter(
        "顶澳仔东口",
        "西村 · 转角",
        "白条在这条支街上。沿街向西走，经过邮局一带就能到猫街。",
        6,
      ),
      chapter("沿街往西", "顶澳仔 · 街边", "沿人行道走，看到 8 号牌旁的猫像就转向北。", 7),
      chapter("从群贤上天桥", "演武路 · 校园侧", "登上红砖台阶，沿栏杆走到花箱尽头，左转过桥。", 8),
      chapter(
        "演武路上方",
        "人行天桥 · 主跨",
        "从校园侧看向西村。下桥前向右转，走北面的楼梯去西村站。在此步行从校园侧梯脚出发。",
        8,
      ),
      chapter(
        "西村站旁",
        "天桥 · 西北梯脚",
        "回头是站台。绕过候车棚继续向北，在顶澳仔路口转向猫街。",
        10,
      ),
    ],
  },
];
