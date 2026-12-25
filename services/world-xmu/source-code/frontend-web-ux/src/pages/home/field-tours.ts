import type { GuidedScene } from "./scene-guide";
import { sportsPoint } from "./haiyun-sports-grade";
import { terrainHeight } from "./relief";
import { barsPoint, shangxian, yanwu } from "./track-plan";

// The calibrated comparisons in the photo album remain unchanged. These
// stops put the camera next to the equipment, in the same frame as its mesh.
function lens(point: typeof barsPoint) {
  return (u: number, v: number, h: number, a: number, b: number, y: number, fov: number) => {
    const eye = point(u, v),
      aim = point(a, b);
    return [
      eye.x,
      terrainHeight(eye.x, eye.z) + h,
      eye.z,
      aim.x,
      terrainHeight(aim.x, aim.z) + y,
      aim.z,
      fov,
      0,
    ] as const;
  };
}
const bars = lens(barsPoint),
  sx = lens(shangxian.point),
  yw = lens(yanwu.point);
const hy = lens((u, v) => {
  const [x, z] = sportsPoint(u + 42.23, v + 249.4);
  return { x, z };
});

export const fieldTours: GuidedScene[] = [
  {
    id: "shangxian-bars",
    name: "上弦场 · 器械与球门",
    area: "建南楼群",
    fitPortrait: true,
    note: "从西弯道外的沙地出发，沿看台走到球场。",
    views: [
      bars(-10, 17.4, 1.73, 30, 4.8, 6.1, 40),
      bars(-0.29, 5.13, 1.61, 3.16, -0.59, 1.39, 46),
      bars(8.38, 3.49, 1.68, 15.8, -2.36, 1.5, 46),
      bars(5.89, 7.52, 1.82, 10.1, 5.45, 0.91, 50),
      bars(21.38, 8.37, 1.86, 24.1, 5.45, 1.13, 48),
      bars(27.66, 4.55, 1.53, 34.32, 0.56, 1.67, 51),
      sx(-42, 3.75, 1.64, -52, 0, 1.31, 39),
      sx(43, -4.16, 1.78, 52, 0, 1.25, 41),
      sx(-26, -24.4, 1.61, -26, -31.65, 1.11, 38),
      sx(31.56, -27.08, 1.62, 26, -31.65, 1.11, 41),
      bars(22, 9.4, 35, 22, 2.5, 0, 54),
    ],
    chapters: [
      {
        name: "上弦场西弯道",
        building: "沙地与看台",
        note: "站在器械区西端，左边是石阶和一列单杠，右边是绿色缓冲带。顺着沙地往前看，能望见建南大会堂。",
        walk: 0,
      },
      {
        name: "肋木",
        building: "器械区西端",
        note: "蓝色横档从近地处排到架顶。肋木旁边留出一条通向看台的路。",
        walk: 1,
        span: 7.5,
      },
      {
        name: "单杠",
        building: "靠近看台的一排",
        note: "顺着台阶下沿看过去，蓝柱顶端带着红帽，横杠架在相邻立柱之间。",
        walk: 2,
        span: 8.1,
      },
      {
        name: "低双杠",
        building: "沙地靠草地一侧",
        note: "每组有两道平行的扶杆。沿绿色缓冲带前行，能看到另一组更高的双杠。",
        walk: 3,
        span: 5.35,
      },
      {
        name: "高双杠",
        building: "器械区中段",
        note: "两根浅黄色长杆下各有一对蓝色支脚，旁边留出过人的间隔。",
        walk: 4,
        span: 5.11,
      },
      {
        name: "攀爬梯",
        building: "沙地东端",
        note: "抬头看黄色的横档。走到梯子另一头，红色弯道就在右手边。",
        walk: 5,
        span: 6.57,
      },
      {
        name: "西端球门",
        building: "足球场西侧",
        note: "从罚球区看向器械区。两根门柱之间可以走进去，后面是向外斜张的球网。",
        walk: 6,
        span: 9.25,
      },
      {
        name: "东端球门",
        building: "足球场东侧",
        note: "另一端的白色门框面对中圈。走近门柱，能看清横梁后面的侧撑。",
        walk: 7,
        span: 9.35,
      },
      {
        name: "看台前的训练门",
        building: "北边线西段",
        note: "小球门靠近跑道。越过球门能看见看台和上方的建南楼群。",
        walk: 8,
        span: 6.2,
      },
      {
        name: "训练门侧网",
        building: "北边线东段",
        note: "小球门侧面能看到白色斜撑，网绳围住两侧和背面，门前通向球场。",
        walk: 9,
        span: 6.1,
      },
      {
        name: "器械区全貌",
        building: "西弯道外侧",
        note: "沙地在看台与弯道之间，顺着场边逐渐收窄。沿绿色缓冲带可以绕开器械。",
        walk: 0,
      },
    ],
  },
  {
    id: "yanwu-track",
    name: "演武场 · 蓝跑道与看台",
    area: "演武运动场",
    fitPortrait: true,
    note: "沿蓝色跑道绕场，看两端的球门和东侧的弧形顶棚。",
    views: [
      yw(-35, -37.32, 1.56, 45, -36.44, 1.3, 53),
      yw(0, 26.83, 1.63, 0, 52.45, 3.15, 46),
      yw(24.4, 42.39, 1.6, 24.4, 51, 1.34, 47),
      yw(-42.54, 3.51, 1.67, -52.5, 0, 1.28, 40),
      yw(43.25, -3.62, 1.62, 52.5, 0, 1.28, 40),
      yw(-59, 36.25, 1.65, -59, 5, 4.99, 59),
      yw(70.5, 33, 1.59, 47.4, -15.5, 9.8, 43),
      yw(-57, -35.9, 1.62, -21, -22.5, 3.94, 48),
    ],
    chapters: [
      {
        name: "蓝色直道",
        building: "西侧",
        note: "白色分道线从脚下向前延伸。左侧是树带，右边的草坪里是足球场。",
        walk: 0,
      },
      {
        name: "演武场看台",
        building: "东侧中线",
        note: "深色弧顶下有灰柱和红色托架。两端各有一段露天阶梯。",
        walk: 1,
        span: 31,
      },
      {
        name: "看台台阶",
        building: "东北侧",
        note: "从浅色小台阶拾级而上，转身可以看见整片足球场。",
        walk: 2,
        span: 7.5,
      },
      {
        name: "西南端球门",
        building: "西南弯道",
        note: "球门正对中线，门后是蓝色弯道。沿白色底线走到门柱旁可以看清球网。",
        walk: 3,
        span: 9.3,
      },
      {
        name: "东北端球门",
        building: "东北弯道",
        note: "站在罚球区，白色横梁和两道侧网围住门内的草皮。",
        walk: 4,
        span: 9.3,
      },
      {
        name: "弯道与双塔",
        span: 34,
        building: "靠海一端",
        note: "从跑道上转向海边，前方是白色球门，远处能看见双子塔。",
        walk: 5,
      },
      {
        name: "树梢上的双子塔",
        building: "东北弯道",
        note: "从东北弯道外沿向西看，球门后方的青绿色缓冲区沿弯道展开，棕榈树上方是双子塔。",
        walk: 6,
        span: 55,
      },
      {
        name: "沿弯道望颂恩楼",
        building: "西南弯道",
        note: "沿蓝色跑道走向直道，抬头可以看到颂恩楼的红色塔顶。棕榈树带中间的开口通往篮球场。",
        walk: 7,
        span: 43,
      },
    ],
  },
  {
    id: "haiyun-goals",
    name: "海韵北区 · 足球场",
    area: "海韵北区田径场",
    fitPortrait: true,
    note: "从红跑道走向球门，再沿草皮边线到球场另一端。",
    views: [
      hy(2, -31.65, 1.72, 0, -41, 1.24, 41),
      hy(-3, 31.65, 1.68, 0, 41, 1.24, 41),
      hy(6.81, 38.65, 1.46, 2.1, 41.79, 1.23, 51),
    ],
    chapters: [
      {
        name: "西北端球门",
        building: "网球场一端",
        note: "越过门框是红色弯道，弯道后方是同一片坡地上的网球场。",
        walk: 0,
        span: 9.3,
      },
      {
        name: "东南端球门",
        building: "公寓区一端",
        note: "球场另一端的门框也面向中圈。两根立柱分别落在底线上。",
        walk: 1,
        span: 9.3,
      },
      {
        name: "球网与底撑",
        building: "东南端底线",
        note: "从门柱旁看，底撑和斜杆托住球网，门口可进入。",
        walk: 2,
        span: 4.7,
      },
    ],
  },
];
