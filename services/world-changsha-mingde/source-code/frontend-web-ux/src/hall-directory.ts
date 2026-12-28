import { artFront } from "./arts-square-plan";
import { edition, beforeStand } from "./edition";
import { offset, track, artsEntry } from "./fixtures";
import { gym } from "./gym-plan";
import { rostrum } from "./hall-plan";
import { librarySouth } from "./library-entrance-plan";
import { sizhenDisplayNote, sizhenDoorNote } from "./hall-interpretation";
import type { Place, Point, Zone } from "./site";

function entry(
  id: string,
  name: string,
  [x, z]: Point,
  heading: number,
  note: string,
  zone?: Zone,
): Place {
  const angle = (heading * Math.PI) / 180;
  return {
    id: "hall-" + id,
    name,
    x,
    z,
    heading,
    pitch: id === "arts" || id === "arts-front" ? 8 : id === "gym" ? 14 : 0,
    pin: [x + Math.sin(angle) * 5, 2.7, z - Math.cos(angle) * 5],
    note,
    zone,
  };
}
export const indoorCourt: Place = {
  id: "gym-court",
  name: "怀求体育馆 · 篮球场",
  x: -48.9,
  z: 42.8,
  heading: -49,
  // Keep the first cross-court pass above the player in third person.
  pitch: 0,
  pin: [-61.625, 6.23, 36],
  zone: "west",
  note: "按 J 或点投篮，红队接球就投。场边屏幕显示本轮命中和出手次数。",
};
export const hallEntrances: Place[] = [
  entry(
    "library",
    "图书馆门厅",
    librarySouth.approach,
    0,
    librarySouth.aligned
      ? "登上三阶，穿过两道门。进门后向西前往期刊架与楼层导览。"
      : "登上三阶，穿过两道门。左边是期刊架，前方可看楼层导览。",
    "north",
  ),
  entry(
    "sizhen",
    "四箴堂门厅",
    [110, -5.7],
    180,
    sizhenDoorNote + sizhenDisplayNote + "沿展廊走到木刻前，按 J 或点「读木刻」看简体释文。",
  ),
  entry(
    "arts",
    "弼时艺术馆",
    offset(artsEntry, 0, 11.9),
    (-artsEntry[2] * 180) / Math.PI,
    edition
      ? "登上六级弧形台阶，穿过玻璃门。门厅通往西厅和东厅。"
      : "教学通道一侧的入口。经西厅向南可到广场弧形门厅。",
  ),
  ...(edition
    ? []
    : [
        entry(
          "arts-front",
          "弼时艺术馆 · 广场正门",
          offset(artFront, 0, 11.9),
          45,
          "从南门广场踏上六级弧形石阶。左侧坡道与玻璃正门同层，进门可到东西两厅。",
        ),
      ]),
  entry(
    "dorm-north",
    "学生宿舍北楼",
    [54, 51.1],
    90,
    "从风雨长廊一侧进入首层公共过道。寝室保留闭门。",
  ),
  entry("dorm-middle", "学生宿舍中楼", [86, 69.7], 180, "沿庭院铺石路进入一层外廊与内走道。"),
  entry("dorm-south", "学生宿舍南楼", [84, 111.3], 180, "穿过小径前的柱廊，进入首层公共过道。"),
  entry(
    "faculty",
    "教师公寓",
    [69, 135.7],
    180,
    "沿庭院小路进入公寓的公共门厅。住户房门保持关闭。",
  ),
  entry(
    "gym",
    "怀求体育馆北阶",
    [gym.x, 0],
    180,
    "沿中路上两段石阶，穿过玻璃门和前厅走进体育馆。",
    "west",
  ),
  entry(
    "rostrum",
    beforeStand ? "西直道树带" : "主席台双梯",
    offset(track, (rostrum.front + rostrum.inner) / 2, 0),
    track[2] * (-180 / Math.PI),
    beforeStand
      ? "面向北边沿西直道走，左手是早期的树带。2016 年影像中这里已建有看台。"
      : "沿跑道西侧的台阶上看台，在平台左转可走进主席台。",
    "west",
  ),
];
