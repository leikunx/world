import type { Place } from "./site";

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
  note: "进北门左转，窗边两张白色圆桌是生日角。取餐台左端是营养健康角。",
};
export const birthdayView: Place = {
  ...studentHall,
  x: 48.36,
  z: 91.16,
  heading: 88,
  pitch: -11.8,
  pin: [50.25, 1.1, 90.94],
  note: "生日角参照校方照片布置，具体位置为推定。",
};
export const facultyHall: Place = {
  id: "staff-dining",
  name: "教师食堂",
  x: 13.5,
  z: 119,
  heading: 90,
  pitch: 6,
  pin: [23, 4, 119],
  note: "膳食堂西侧的教工用餐区为场景设计，实际位置未核实。",
};
export const hallAt = (x: number, z: number) =>
  x >= 23 && x <= 57 && z >= 86 && z < 107
    ? studentHall
    : x >= 20 && x < 39 && z >= 107 && z <= 131
      ? facultyHall
      : undefined;
