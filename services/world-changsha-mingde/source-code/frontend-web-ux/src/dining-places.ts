import { revisedGround } from "./edition";
import { needed, rad, type Place } from "./site";

export const studentDevelopmentCenter = "学生发展中心";
export const internationalName = revisedGround ? studentDevelopmentCenter : "国际部";
export const westDiningName = "西侧餐区（示意）";
export const birthdayWalkName = "学生食堂一楼 · 生日角示意";
export const birthdayWalkNote = "漫游仅一楼可进，窗边生日角为示意。";
export const birthdayEvidenceNote =
  "校方 2025 年 2 月 12 日元宵报道记录了食堂三楼的生日角。现今楼层、门位和上楼路线待核。";
export const staffDiningNote =
  "校方 2023 年指南记载学生发展中心一楼为教工食堂，2025 年开放日公告称同址第二食堂。漫游停在楼外步道，餐厅入口及室内布局待核。";
export const staffDiningArea = revisedGround
  ? "学生发展中心一楼 · 楼外定位，入口待核"
  : "南区 · 膳食堂";

// Visitors can enter the two rooms from the same mapped building, without
// adding duplicate footprints to the picker or extra stamps to a saved game.
export const studentHall: Place = {
  id: "student-dining",
  name: "学生食堂",
  x: 40,
  z: 78.5,
  heading: 180,
  pitch: 6,
  pin: [40, 4, 88],
  note: birthdayWalkNote + birthdayEvidenceNote + "游戏中的营养健康角在取餐台左端。",
};
export const birthdayView: Place = {
  ...studentHall,
  name: birthdayWalkName,
  x: 48.36,
  z: 91.16,
  heading: 88,
  pitch: -11.8,
  pin: [50.25, 1.1, 90.94],
  note: birthdayWalkNote + birthdayEvidenceNote,
};
const previousFacultyHall: Place = {
  id: "staff-dining",
  name: "教师食堂",
  x: 13.5,
  z: 119,
  heading: 90,
  pitch: 6,
  pin: [23, 4, 119],
  note: "膳食堂西侧的教工用餐区为场景设计，实际位置未核实。",
};
export const westDining: Place = revisedGround
  ? {
      ...previousFacultyHall,
      id: "west-dining",
      name: westDiningName,
      note: "膳食堂西侧保留原可步行的示意餐区。",
    }
  : previousFacultyHall;

// Use the mapped walkway in front of 013. The pin identifies the outside
// approach to the building, where the canteen doorway is still unverified.
const approach = [-29.67, -130.3] as const;
export const facultyHall: Place = revisedGround
  ? {
      ...previousFacultyHall,
      x: approach[0],
      z: approach[1],
      heading: Math.atan2(-34.5 - approach[0], approach[1] + 141) / rad,
      pitch: 1,
      pin: [-35, 1.2, -132],
      zone: needed(...approach),
      note: staffDiningNote,
    }
  : previousFacultyHall;

export function diningArrival(id: string) {
  switch (id) {
    case "birthday":
      return { place: birthdayView, area: "南区 · 膳食堂" };
    case "student-dining":
      return { place: studentHall, area: "南区 · 膳食堂" };
    case "staff-dining":
      return { place: facultyHall, area: staffDiningArea };
    case "west-dining":
      if (revisedGround) return { place: westDining, area: "南区 · 膳食堂" };
  }
}
export const hallAt = (x: number, z: number) =>
  x >= 23 && x <= 57 && z >= 86 && z < 107
    ? studentHall
    : x >= 20 && x < 39 && z >= 107 && z <= 131
      ? westDining
      : undefined;
