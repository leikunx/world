import { diningCourts } from "./east-plan";
import { diningLocal } from "./haiyun-dining-plan";
import { distanceToSegment, type Pair } from "./geography";
import { teachingFrontLocation } from "./haiyun-location";
import { haiyunRoomAt, haiyunRoomDoorAt, type HaiyunRoomId } from "./haiyun-rooms";
import { terrainHeight } from "./relief";
import { branch, teachingPoint } from "./zengcuoan-plan";

const roomContext = {
  library: { en: "Haiyun Library", hint: "阅览室 · 从南侧正门出馆" },
  "first-dining": { en: "Haiyun First Dining Hall", hint: "一楼用餐区 · 两侧拱窗下可出入" },
  "second-dining": { en: "Haiyun Second Dining Hall", hint: "用餐区 · 经临街台阶出入" },
} satisfies Record<HaiyunRoomId, { en: string; hint: string }>;

const libraryForecourt = {
  name: "海韵学生公寓分馆 · 南门前",
  en: "Haiyun Library South Entrance",
  hint: "从圆厅南门进分馆 · 沿铺地向东到教学楼",
};
const libraryPath = {
  name: "教学楼与分馆间步道",
  en: "Classrooms and Library Walk",
  hint: "沿铺地向西，绕到圆厅南门",
};
const firstDiningFront = {
  name: "曾厝垵学生公寓1期食堂",
  en: "Haiyun First Dining Hall",
  hint: "两侧拱窗下的入口通往一楼",
};
const firstDiningSouth = {
  name: "海韵学生公寓餐厅 · 一期南侧",
  en: "South of Haiyun First Dining Hall",
  hint: "朝一期餐厅走，两侧拱窗下可进一楼",
};
const secondDiningFront = {
  name: "海韵学生公寓二期餐厅 · 门前",
  en: "Haiyun Second Dining Hall Entrance",
  hint: "沿临街台阶进入二期餐厅",
};

const teachingCourt = teachingPoint(0, 21);
const forecourtPath: Pair[] = [
  [teachingCourt.x, teachingCourt.z],
  [1102, -270],
  [branch.x, branch.z + 16],
];
const [firstHall] = diningCourts;

export function haiyunIndoorLocation(
  x: number,
  z: number,
  footY: number,
): { name: string; en: string; hint: string } | undefined {
  if (x < 1044 || x > 1294 || z < -478 || z > -259) return;
  const room = haiyunRoomAt(x, z, footY);
  if (room) return { name: room.name, ...roomContext[room.id] };
  if (Math.abs(footY - terrainHeight(x, z)) > 1.2) return;

  const libraryDepth = z - branch.z;
  // The south landing is 5.8 m wide and centred 14.1 m from the round hall.
  if (Math.abs(x - branch.x) <= 3 && libraryDepth >= 11.5 && libraryDepth <= 17)
    return libraryForecourt;
  const teaching = teachingFrontLocation(x, z);
  if (teaching) return { ...teaching, hint: "去分馆沿铺地向西，绕到圆厅南门" };
  if (
    forecourtPath.some(
      (end, i) => i > 0 && distanceToSegment(x, z, forecourtPath[i - 1]!, end) <= 2.2,
    )
  )
    return libraryPath;

  const diningAcross = Math.abs(x - firstHall.x);
  const diningDepth = z - firstHall.z;
  // The modelled front paving ends 22 m south of the dining hall centre.
  if (diningAcross <= 21.5 && diningDepth >= 12.2 && diningDepth <= 22.1) return firstDiningFront;
  if (diningAcross <= 16 && diningDepth > 22.1 && diningDepth <= 43) return firstDiningSouth;
  const [across, out] = diningLocal(x, z);
  if (
    haiyunRoomDoorAt(x, z, undefined)?.room.id === "second-dining" ||
    (Math.abs(across) <= 3.4 && out >= 15.525 && out <= 22.06)
  )
    return secondDiningFront;
}
