import { beforeStand, libraryTrial, revisedGround } from "./edition";
import {
  birthdayWalkName,
  birthdayView,
  studentDevelopmentCenter,
  westDiningName,
} from "./dining-places";
import { chengdeApproach } from "./lake-approach";
import { alignedLibrarySouth, librarySouth, previousLibrarySouth } from "./library-entrance-plan";
import { northCourtGuidePoints } from "./north-court-plan";
// Player itineraries in local metres. Follow clearances at doors, corners
// and stair half-landings in both directions. Loaded only by a tour request.
import { needed, rad, type Place, type Point, type TourLook } from "./site";
import { storey } from "./school-plan";

type Stop = readonly [point: number, ...TourLook];
type Walk = {
  id: string;
  title: string;
  ends: readonly [from: string, to: string];
  bearings: readonly [number, number, number, number];
  path: readonly Point[];
  stops: readonly Stop[];
  upstairs?: boolean;
};
// A visitor can preview another period before leaving this walk.
// The endpoint and the halfway sightline change together in 2012.
function trackWalk(wooded: boolean): Walk {
  return {
    id: "R08",
    title: wooded ? "跑道与西侧树带" : "跑道与看台",
    ends: ["国际部", wooded ? "西直道树带" : "主席台"],
    bearings: [0, 9, 90, -5],
    path: [
      [-36, -124],
      [-42, -127],
      [-58.6, -126.59],
      [-63.29864, -126.77773],
      [-66, -110],
      [-106.6, -64.2],
      [-154.46974, -66.16376],
    ],
    stops: [
      [2, -93, -8, "田径场北阶"],
      [5, -90, 5, wooded ? "足球场 · 西直道树带" : "足球场 · 西侧主席台"],
    ],
  };
}
const originalWalks: readonly Walk[] = [
  {
    id: "R01",
    title: "晨光入校",
    ends: ["东门", "乐诚堂北院"],
    bearings: [-90, 9, -90, 1],
    path: [
      [172, -34],
      [117, -34],
      [104, -34],
      [102, -37.8],
      [96, -37.8],
      [87, -34],
      [62, -34],
      [60, -34],
      [61, -40],
      [60, -53.9],
      [38, -53.9],
    ],
    stops: [
      [0, -90, 9, "东门 · 书香路"],
      [2, -90, -5, "前坪书雕 · 《大学》"],
      [5, -90, 20, "乐诚堂 · 中门拱下"],
    ],
  },
  {
    id: "R02",
    title: "上楼听课",
    ends: ["乐诚堂北院", "二层教室"],
    bearings: [-153, 0, -90, 1],
    path: [
      [38, -53.9],
      [32.87955, -37.98],
      [32.87955, -38.08],
      [32.87955, -31.16],
      [35.24773, -31.16],
      [35.24773, -38.08],
      [37.58682, -38.08],
      [44.74955, -37.15],
      [44.74954, -31.66],
    ],
    stops: [
      [1, -177, 1, "中翼 · 折返梯"],
      [4, 0, 6, "二层 · 楼梯平台"],
    ],
    upstairs: true,
  },
  {
    id: "R03",
    title: "借阅与校史",
    ends: ["黄兴图书馆", "院士墙"],
    bearings: [0, 32, 0, -3],
    path: [
      previousLibrarySouth.approach,
      previousLibrarySouth.interior,
      [101, -84],
      [82, -84.2],
      [73, -84.2],
      [68.8, -84.2],
      [68.8, -101.6],
      [72, -102],
      [74, -101],
      [87, -101.6],
    ],
    stops: [
      [0, 0, 32, "黄兴图书馆 · 正门", 74],
      [1, 0, 0, "阅览区 · 楼层索引"],
      [4, 90, 1, "西门支廊"],
      [9, 6, -3, "院士墙 · 向右看题石"],
    ],
  },
  {
    id: "R04",
    title: "过桥登阶",
    ends: ["太白桥东", "成德楼南翼"],
    bearings: [-90, 1, -90, 0],
    path: [
      [146.5, -101.6],
      [128.25, -101.6],
      [108.45, -101.6],
      [108.45, -110.12],
      [111.63198, -113.30198],
      [110.2, -115.1],
      [107.14, -115.1],
      [107.14, -119.2],
      [107.14, -123.28],
      [107.14, -127.45],
      [104.6, -127.45],
    ],
    stops: [
      [1, -90, 3, "太白桥 · 西望"],
      [2, 0, 10, "楚辞亭 · 重檐之间"],
      [5, -12, 3, "成德楼 · 石阶在左"],
    ],
  },
  {
    id: "R05",
    title: "临湖缓坡",
    ends: ["太白桥东", "成德楼南翼"],
    bearings: [-90, 1, -90, 0],
    path: [
      [146.5, -101.6],
      [128.25, -101.6],
      [108.45, -101.6],
      [108.45, -110.12],
      [111.63198, -113.30198],
      [110.2, -115.1],
      [108.58, -115.1],
      [108.58, -119.2],
      [108.58, -123.28],
      [108.58, -127.45],
      [104.6, -127.45],
    ],
    stops: [
      [1, -90, 3, "太白桥"],
      [2, 0, 10, "楚辞亭"],
      [5, -9, 3, "成德楼 · 右侧坡道"],
    ],
  },
  {
    id: "R06",
    title: "雨天午餐",
    ends: ["成德楼教室", "学生生日角"],
    bearings: [152, -4, 88, -12],
    path: [
      [85.62167, -145],
      [85.62167, -147.5],
      [78, -147.5],
      [78, -136.5],
      [68.8, -136.36],
      [68.8, -101.6],
      [68.8, -47.6],
      [65.68, -47.6],
      [65.68, -43],
      [65.86, -40.6],
      [65.86, -34],
      [65.86, -25.12],
      [65.68, -24.04],
      [65.68, -20.4],
      [69, -20.4],
      [69, 0.67],
      [63, 0.67],
      [63, 15.7],
      [58, 15.7],
      [58, 20],
      [57.45, 35.5],
      [57.45, 51.1],
      [57.45, 60.5],
      [58, 71.8],
      [56.05, 71.8],
      [56.05, 83.8],
      [40, 83.8],
      [40, 90.25],
      [48.36, 90.25],
      [48.36, 91.16],
    ],
    stops: [
      [0, 152, -4, "成德楼北翼 · 教室"],
      [5, 180, 1, "风雨长廊 · 北段"],
      [21, 0, 1, "风雨长廊 · 南段"],
      [26, 180, 10, "学生食堂"],
    ],
  },
  {
    id: "R07",
    title: "北区换课",
    ends: ["国际部", "乐诚堂北院"],
    bearings: [0, 9, -90, 0],
    path: [
      [-36, -124],
      [5, -119],
      [32, -119],
      [26.83, -84.5],
      [25, -80],
      [23, -80],
      [24, -66],
      [35, -55],
      [38, -53.9],
    ],
    stops: [
      [2, 31, 5, "达材楼"],
      [3, -170, 2, "乐诚堂北翼"],
    ],
  },
  trackWalk(beforeStand),
  {
    id: "R09",
    title: "球馆训练",
    ends: ["田径场", "馆内球场"],
    bearings: [0, 0, -49, 0],
    path: [
      [-78.09766, -2.68003],
      [-63, -13],
      [-61.08789, -13.79216],
      [-61.57156, -2.00208],
      [-57.11531, -1.81927],
      [-54, -2],
      [-18.15, -46.15],
      [-46.6, 0],
      [-46.6, 14],
      [-46.6, 26],
      [-48.9, 42.8],
    ],
    stops: [
      [3, 90, 0, "田径场南梯"],
      [6, -62, 0, "室外篮球场"],
      [7, 180, 11, "怀求体育馆"],
    ],
  },
  {
    id: "R10",
    title: "艺术馆双厅",
    ends: ["南门", "艺术馆东厅"],
    bearings: [-139, 26, -178, 1],
    path: [
      [-20, 103],
      [-11, 63],
      [0, 36],
      [43.19843, 36.16117],
      [35.47, 45.21],
      [32, 49.3],
      [25, 49.3],
      [32.25, 49.3],
      [32.25, 58.5],
    ],
    stops: [
      [0, -139, 26, "南门 · 明德中学", 56],
      [3, -140, 8, "弼时艺术馆 · 教学侧入口"],
      [6, -94, 1, "西厅"],
    ],
  },
  {
    id: "R11",
    title: "生活区往返",
    ends: ["教师公寓", "教师食堂"],
    bearings: [180, 9, 90, 0],
    path: [
      [69, 135.7],
      [105, 132],
      [113, 129],
      [127, 125],
      [127, 115],
      [84, 111.3],
      [120, 95],
      [123, 93],
      [123, 85],
      [86, 84],
      [86, 69.7],
      [59, 60],
      [58, 60],
      [57, 54],
      [54, 51.1],
      [57, 54],
      [57.45, 63],
      [55.8, 82],
      [49, 84],
      [24, 85],
      [22, 88],
      [16, 104],
      [16, 119],
      [27, 119],
    ],
    stops: [
      [5, 180, 10, "学生宿舍南楼"],
      [10, 180, 10, "学生宿舍中楼"],
      [14, 90, 5, "学生宿舍北楼"],
      [22, 90, 5, "教师食堂"],
    ],
  },
  {
    id: "R12",
    title: "木刻与南院",
    ends: ["四箴堂", "乐诚堂南院"],
    bearings: [180, 25, -90, 0],
    path: [
      [110, -5.7],
      [110, 7.6],
      [104, 10],
      [83, 14],
      [79, 16],
      [78.35, 16.25],
      [73, 16.25],
      [68, 14],
      [56, 1],
      [48, 0.6],
      [46, -3],
      [37, -13.5],
    ],
    stops: [
      [0, 180, 25, "四箴堂 · 模拟门廊", 74],
      [1, 180, 0, "四箴堂 · 模拟木刻展廊"],
      [6, 90, 1, "西门支廊"],
    ],
  },
  {
    id: "R13",
    title: "诗墙与北庭",
    ends: ["诗墙", "宿舍中楼"],
    bearings: [114, -3, 90, 1],
    path: [
      [159, 84],
      [160.5, 71.1],
      [141, 69.6],
      [112, 66.4],
      [85.6, 71.8],
      [85.6075, 84.9],
    ],
    stops: [
      [0, 114, -3, "宿舍东侧 · 诗墙"],
      [2, -90, 2, "宿舍架空通道"],
    ],
  },
  {
    id: "R14",
    title: "宿舍两庭",
    ends: ["宿舍南楼", "宿舍北楼"],
    bearings: [-90, 1, -90, 1],
    path: [
      [83.98824, 119.68],
      [84, 111.3],
      [98, 105.4],
      [124, 105.2],
      [123.9025, 84.9],
      [85.6075, 84.9],
      [86, 69.4],
      [57.45, 66],
      [57.45, 51.1],
      [61.6, 50.5],
    ],
    stops: [
      [3, -90, 0, "宿舍南庭"],
      [6, 0, 6, "宿舍北庭"],
    ],
  },
  {
    id: "R15",
    title: "餐厅健康角",
    ends: ["教师公寓门厅", "学生生日角"],
    bearings: [0, 0, 88, -12],
    path: [
      [69.5, 144.03],
      [69, 135.7],
      [18, 132],
      [18, 80.4],
      [40, 83.8],
      [40, 98],
      [40, 103],
      [55.4, 103],
      [40, 103],
      [40, 90.25],
      [48.36, 90.25],
      [48.36, 91.16],
    ],
    stops: [
      [5, 180, 2, "学生餐厅 · 供餐窗口"],
      [7, 158, 2, "营养健康角"],
    ],
  },
  {
    id: "R16",
    title: "西南活动区",
    ends: ["南门", "体育馆南侧"],
    bearings: [-139, 26, 104, 2],
    path: [
      [-20, 103],
      [-42, 75],
      [-70, 68],
      [-86, 56],
      [-99, 46],
      [-115, 33],
      [-89, 33],
      [-88, 55],
      [-75, 64],
      [-47, 66],
    ],
    stops: [
      [0, -139, 26, "南门 · 明德中学", 56],
      [1, -35, 0, "南门林荫道"],
      [5, -32, -2, "西南活动场"],
    ],
  },
  {
    id: "R17",
    title: "东门至北排",
    ends: ["东门内", "达材楼北面"],
    bearings: [-90, 6, -108, 2],
    path: [
      [151, -34],
      [148, -70],
      [146.5, -101.6],
      [146, -124],
      [146, -151],
      [116, -154],
      [103, -153],
      [32, -152],
    ],
    stops: [
      [2, -90, 2, "太白桥东岸"],
      [3, -90, 0, "屈子湖"],
      [6, -123, 5, "成德楼北翼"],
    ],
  },
  {
    id: "R18",
    title: "湖畔教学走廊",
    ends: ["院士墙", "成德楼"],
    bearings: [0, -3, 180, 2],
    path: [
      [87, -101.6],
      [101.8, -101.6],
      [108.45, -101.6],
      [108.45, -110.12],
      [111.63198, -113.30198],
      [110.2, -115.1],
      [107.14, -115.1],
      [107.14, -119.2],
      [107.14, -127.45],
      [99.6, -127.45],
      [101.4, -132],
      [101.4, -134.6],
      [100, -136],
      [69, -136.5],
    ],
    stops: [
      [0, 0, -3, "院士墙"],
      [1, 0, -6, "题石 · 院士摇篮"],
      [2, 0, 10, "楚辞亭"],
      [9, 108, 2, "成德楼南翼"],
    ],
  },
  {
    id: "R19",
    title: "中轴路",
    ends: ["国际部", "风雨长廊南段"],
    bearings: [0, 12, 0, 1],
    path: [
      [-36, -124],
      [-9, -80],
      [-4, -69],
      [-6, -24],
      [38, -25],
      [38, -26],
      [37, -13.5],
      [23, 1],
      [22, 1],
      [22, 14],
      [36, 28],
      [49.6, 51.1],
      [57.45, 51.1],
    ],
    stops: [
      [4, 3, 3, "乐诚堂中翼"],
      [10, 180, 11, "弼时艺术馆北面"],
    ],
  },
  {
    id: "R20",
    title: "读书与观墙",
    ends: ["前坪书雕", "太白桥"],
    bearings: [-90, -5, -85, 0],
    path: [
      [104, -34],
      [109, -50],
      [109, -63],
      previousLibrarySouth.approach,
      [78, -67],
      [77, -66],
      [76, -78],
      [73, -83],
      [73, -84.2],
      [69, -93],
      [68.8, -94],
      [68.8, -101.6],
      [72, -102],
      [74, -101],
      [87, -101.6],
      [101.8, -101.6],
      [108.45, -101.6],
      [108.45, -110.12],
      [108.45, -101.6],
      [128.25, -101.6],
    ],
    stops: [
      [0, -90, -5, "前坪书形雕塑"],
      [1, -4.8, 16, "黄兴图书馆"],
      [14, 0, -3, "院士墙"],
      [15, 0, -6, "题石 · 院士摇篮"],
      [16, 0, 10, "楚辞亭"],
    ],
  },
  {
    id: "R21",
    title: "北排换课",
    ends: ["国际部", "达材楼东南路"],
    bearings: [0, 10, 0, 9],
    path: [
      [-36, -124],
      [-29.67, -130.3],
      [-4, -129],
      [-9.25, -140.04],
      [-4, -139.6],
      [-4, -128],
      [-4, -119],
      [32, -119],
      [52.25, -124.71],
      [42.23, -102.22],
    ],
    stops: [
      [1, 52, 4, "国际部"],
      [7, 31, 5, "达材楼"],
    ],
  },
  {
    id: "R22",
    title: "球场与体育馆",
    ends: ["教学区西路", "田径场南梯"],
    bearings: [-90, 2, -90, -7],
    path: [
      [-5, 6.06],
      [-32.77, 5.98],
      [-33, 3],
      [-35, 3],
      [-45, 8],
      [-46.6, 12],
      [-47.54, 6.5],
      [-54.52, 1],
      [-55, -2],
      [-61.57156, -2.00208],
    ],
    stops: [
      [1, 81, 1, "体育馆北侧步道"],
      [5, 180, -2, "体育馆北侧通道"],
    ],
  },
  {
    id: "R23",
    title: "宿舍东路",
    ends: ["诗墙", "宿舍北庭"],
    bearings: [114, -3, 90, 2],
    path: [
      [159, 84],
      [153.32, 85.28],
      [160.52, 71.09],
      [141, 69.6],
      [112, 66.4],
    ],
    stops: [
      [0, 114, -3, "诗墙"],
      [3, -90, 2, "北楼与中楼间的通道"],
    ],
  },
  {
    id: "R24",
    title: "公寓散步",
    ends: ["公寓南侧路", "教师公寓门厅"],
    bearings: [-80, 4, 0, 0],
    path: [
      [52.32, 153.64],
      [46, 154],
      [48, 135],
      [57.74, 132.52],
      [66.61, 130.91],
      [74.86, 133.33],
      [69.38, 139.8],
      [69.5, 144.03],
    ],
    stops: [
      [1, 54, 12, "教师公寓西侧"],
      [5, -150, 3, "公寓前路"],
    ],
  },
];
// Preserve the old waypoints for the comparison editions.
function currentWalk(w: Walk): Walk {
  switch (w.id) {
    case "R01":
      return {
        ...w,
        bearings: [-90, 9, 143, 6],
        // From the foot of the wide stair, pass the seated figure on the
        // south, turn behind the cabinet and descend to the court.
        path: [
          ...w.path.slice(0, 6),
          [79, -34],
          [75.3, -34],
          [74.75, -31.65],
          [70.8, -31.65],
          [67.8, -31.65],
          [65.86, -34],
          [62, -34],
          [62, -50.5],
          [49.6, -50.5],
          [49.6, -66],
          [24, -66],
        ],
      };
    case "R02":
      return {
        ...w,
        bearings: [90, 0, -90, 1],
        path: [[24, -66], [29.75, -66], [29.75, -41], [32.87955, -41], ...w.path.slice(1)],
        stops: w.stops.map(([at, ...look]) => [at + 3, ...look]),
      };
    case "R07":
      return { ...w, bearings: [0, 9, 143, 6], path: w.path.slice(0, 7) };
    case "R05": {
      // Use the route table's five-decimal precision for the shared approach.
      const approach = chengdeApproach(true, true).map(
        ([x, z]): Point => [Number(x.toFixed(5)), Number(z.toFixed(5))],
      );
      return { ...w, path: [...w.path.slice(0, 4), ...approach, w.path.at(-1)!] };
    }
    default:
      return w;
  }
}
const currentWalks = originalWalks.map(currentWalk);
function withLibraryEntrance(walks: readonly Walk[], entry = librarySouth) {
  if (!entry.aligned) return walks;
  return walks.map((walk): Walk => {
    if (walk.id === "R03")
      return {
        ...walk,
        path: [entry.approach, entry.interior, ...walk.path.slice(2)],
      };
    if (walk.id === "R20") {
      const [viewX, viewZ] = walk.path[1]!;
      const heading = Math.atan2(entry.x - viewX, viewZ - entry.face) / rad;
      return {
        ...walk,
        path: walk.path.map((point) =>
          point === previousLibrarySouth.approach ? entry.approach : point,
        ),
        stops: walk.stops.map(
          ([at, yaw, ...look]): Stop => [at, at === 1 ? heading : yaw, ...look],
        ),
      };
    }
    return walk;
  });
}
export const trails = withLibraryEntrance(revisedGround ? currentWalks : originalWalks);
export function routesFor(period: string) {
  const wooded = period === "2012";
  const base = period ? originalWalks : currentWalks;
  const current = !period || (period === "ground8" && libraryTrial);
  const walks = current ? withLibraryEntrance(base, alignedLibrarySouth) : base;
  return wooded === beforeStand
    ? walks
    : walks.map((w) => (w.id === "R08" ? trackWalk(wooded) : w));
}
const northCourtGuide: Walk = {
  id: "N014",
  title: "北院硬地绕行",
  ends: ["乐诚堂北翼外廊", "北院西侧校道"],
  bearings: [180, 0, -90, 0],
  path: northCourtGuidePoints,
  stops: [[2, 143, 0, "北院 · 沿硬地绕过花池"]],
};

// Keep recorded route cues for replay. The visitor-facing labels can follow
// the current place names without moving a waypoint or changing a camera.
export function tourLabel(name: string, currentNames: boolean) {
  if (name === "学生生日角") return birthdayWalkName;
  if (!currentNames) return name;
  if (name === "教师食堂") return westDiningName;
  if (name === "国际部") return studentDevelopmentCenter;
  return name;
}

export function trailTrip(id: string, reverse: boolean, currentNames = false) {
  const trip =
    revisedGround && id === northCourtGuide.id ? northCourtGuide : trails.find((t) => t.id === id);
  if (!trip) return;
  const last = trip.path.length - 1;
  const label = (name: string) => tourLabel(name, currentNames && revisedGround);
  const point = (end: 0 | 1): Place => {
    const [x, z] = trip.path[end ? last : 0]!;
    const rise = end && trip.upstairs ? storey : 0;
    const name = label(trip.ends[end]);
    return {
      id: "trail-" + trip.id + "-" + end,
      name,
      x,
      z,
      rise,
      heading: trip.bearings[2 * end]!,
      pitch: trip.bearings[2 * end + 1]!,
      pin: [x, rise + 1.7, z],
      zone: needed(x, z),
      note: name === birthdayWalkName ? birthdayView.note : trip.title,
    };
  };
  const start = point(reverse ? 1 : 0),
    dest = point(reverse ? 0 : 1);
  const points = trip.path.slice(1, -1);
  dest.trail = reverse ? points.reverse() : points;
  dest.looks = new Map(
    trip.stops.map(([at, heading, pitch, caption, ...width]) => [
      reverse ? last - at : at,
      [heading, pitch, label(caption), ...width],
    ]),
  );
  return { start, dest };
}
