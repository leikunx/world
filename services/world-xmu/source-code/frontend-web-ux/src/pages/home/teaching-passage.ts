import type { Point } from "./game";
import type { WalkPoint } from "./walking-exit";
import { archAxis, archStart, teachingPoint, teachingSite } from "./zengcuoan-plan";

export const galleryDepth = 10.2;
const landingDepth = -4.65;

// The gallery piers and the tower plinths leave one continuous strip.
// The upper stairs open on the rear-window side of the classroom partitions.
export const teachingPassage = {
  arch: teachingPoint(archAxis, archStart),
  archTurn: teachingPoint(archAxis, galleryDepth),
  galleryTurn: teachingPoint(0, galleryDepth),
  lowerLanding: { ...teachingPoint(0, 2.95), floor: 1 },
  upperLanding: { ...teachingPoint(0, landingDepth), floor: 2 },
  room203: { ...teachingPoint(2.85, landingDepth), floor: 2 },
} satisfies Record<string, WalkPoint>;

const [originX, originZ, yaw] = teachingSite;
const cos = Math.cos(yaw);
const sin = Math.sin(yaw);

export function teachingPassageHint({ x, z }: Point, floor = 0) {
  const dx = x - originX;
  const dz = z - originZ;
  const u = dx * cos - dz * sin;
  const v = dx * sin + dz * cos;
  if (floor === 2 && u >= 2 && u <= 4.5 && v >= -6.2 && v <= -2.85) {
    return v > landingDepth + 0.4
      ? "大学物理 · 回楼梯先沿白柱走到后窗侧开口"
      : "大学物理 · 回楼梯从后窗侧开口横穿到中央平台";
  }
  // Finish the outdoor treads before turning across the line of plinths.
  const aboveGallery = v < galleryDepth - 0.35;
  if (
    Math.abs(u) <= 2 &&
    ((floor === 1 && v >= 2.5 && v <= 6.4) || (floor === 0 && v >= 5.4 && aboveGallery))
  ) {
    return "中央台阶 · 去拱门先下到台阶底，再靠双塔石墙";
  }
  if (floor !== 0 || u < -0.6 || u > 10.6) return;
  if (u >= 8.2 && v >= 9.45 && v <= 12.1) {
    return v > galleryDepth + 0.35
      ? "拱门通前院 · 去楼梯从双塔拱口向里走一步，再沿横廊"
      : "双塔拱门通前院 · 去楼梯沿石柱与塔身之间的横廊";
  }
  if (u >= 6 && v > galleryDepth + 0.35 && v <= 12.1) {
    return "去楼梯 · 退回双塔拱口，向里走一步，再沿横廊去中央台阶";
  }
  if (v >= 8.65 && aboveGallery) {
    return "教学楼出口 · 先靠双塔石墙，再沿横廊去拱门";
  }
  if (!aboveGallery && v <= galleryDepth + 0.55) {
    return "沿石柱与塔身之间的横廊 · 一端到中央台阶，一端到双塔拱门";
  }
}
