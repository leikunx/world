import { lianxingStairStart } from "./lianxing-approach";
import { libraryFrame, libraryPoint } from "./library-frame";
import { qinyeStairStart } from "./qinye-front";
import { sportsStairStarts } from "./sports-front";
import { hall } from "./shangxian";
import { plaza } from "./ziqin-frame";
import { science, southStair } from "./science-plan";

// Spawn on the public approach in the entrance's own frame. The map label,
// photo tour and walk button must not put visitors on the rear service wall.
function start(x: number, z: number, yaw: number, u: number, v: number, pitch: number) {
  const sx = x + u * Math.cos(yaw) + v * Math.sin(yaw);
  const sz = z - u * Math.sin(yaw) + v * Math.cos(yaw);
  return [{ x: sx, z: sz }, -yaw, pitch] as const;
}
export const stairStarts: Record<string, ReturnType<typeof start>> = {
  联兴楼: lianxingStairStart,
  海韵实验楼: start(847, 416, -0.09, 0, 9.3, -0.12),
  科学艺术中心: start(science.x, science.z, science.yaw, 0, science.start, -0.14),
  "科学艺术中心 · 二楼侧梯": start(
    southStair.x,
    southStair.z,
    southStair.yaw,
    southStair.u,
    southStair.start,
    -0.16,
  ),
  芙蓉餐厅: start(-270.1, -145.3, 0.346, -1.83, 44, -0.11),
  颂恩楼: start(-757, -337, 1.16, 0, 42, -0.17),
  勤业餐厅: qinyeStairStart,
  ...sportsStairStarts,
  建南大会堂: start(hall.x, hall.z, hall.yaw, 0, 5.65, -0.14),
  自钦楼: start(plaza.x, plaza.z, plaza.yaw, 0, 11.5, -0.11),
  思明校区图书馆总馆: [libraryPoint(0, libraryFrame.start), -libraryFrame.yaw, -0.13],
};
const pins: Record<string, string> = {
  b382436: "联兴楼",
  b390022: "海韵实验楼",
  b382472: "自钦楼",
  b382413: "思明校区图书馆总馆",
  b382415: "科学艺术中心",
  "science-side": "科学艺术中心 · 二楼侧梯",
  b389962: "芙蓉餐厅",
  p389982: "芙蓉餐厅",
  b377588: "颂恩楼",
  "qinye-stair": "勤业餐厅",
  b380564: "明培体育馆",
  b380561: "王清明游泳馆",
};
export function stairVisit(key: string) {
  const site = stairStarts[pins[key] ?? ""];
  if (!site) return;
  const [{ x, z }, yaw] = site;
  // Aim at the arch itself even when the player stops off the centre line.
  if (key === "b382413") return { walk: [x, z], look: [libraryFrame.x, libraryFrame.z] };
  return { walk: [x, z], look: [x + 8 * Math.sin(yaw), z - 8 * Math.cos(yaw)] };
}
