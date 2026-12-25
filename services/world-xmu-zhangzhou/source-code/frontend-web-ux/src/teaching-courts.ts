// Heights above the same flat building pads as the Sculta footprint.
// J13–15 and J17 identify the features. Their dimensions are estimates.
import {
  hall,
  science,
  lecture,
  passage,
  stairEdge,
  stairFront,
  engineerTower,
} from "./court-profile";
import { wings, local, toLocal, type Wing, type Pose } from "./survey";
import type { AddSolid } from "./hills";

export const engineering = wings.find((w) => w.id === "technology-glass-2")!;
export const publicRoom = wings.find((w) => w.id === "public-link-1")!;
export const trade = wings.find((w) => w.id === "economics-south-1")!;
export function courtLevel(x: number, z: number) {
  if (Math.abs(x - hall.x) < 17 && Math.abs(z - hall.z) < 17) {
    const p = toLocal(hall, { x, z });
    const a = Math.max(Math.abs(p.x), p.z);
    if (p.z >= -hall.edge && a <= stairEdge)
      return Math.min(hall.count, 1 + Math.floor((stairEdge - a) / hall.run)) * hall.rise;
  }
  if (Math.abs(x - publicRoom.x) < 25 && Math.abs(z - publicRoom.z) < 25) {
    const u = toLocal(publicRoom, { x, z });
    if (u.x >= -publicRoom.w / 2 && u.x <= lecture.axis && Math.abs(u.z) <= 5.625) return 0.19;
  }
  if (Math.abs(x - trade.x) < 22 && Math.abs(z - trade.z) < 22) {
    const p = toLocal(trade, { x, z });
    if (
      p.x >= -trade.w / 2 &&
      p.x <= trade.w / 2 - 0.37 - passage.radius + 0.66 &&
      Math.abs(p.z - passage.offset) <= passage.width / 2
    )
      return 0.26;
  }
  if (Math.abs(x - engineering.x) < 22 && Math.abs(z - engineering.z) < 22) {
    const p = toLocal(engineering, { x, z });
    if (Math.abs(p.x - science.landing) <= science.width / 2 && p.z >= 0.8 && p.z <= stairFront)
      return (
        Math.min(
          science.count,
          1 + Math.floor(((stairFront - p.z) * science.count) / science.depth),
        ) * science.rise
      );
  }
}

// In the upper links the deck is a ceiling, not a solid wall to ground.
// All pillars, treads and overhanging cornices are present at both LODs.
export function courtSolids(w: Wing, add: AddSolid) {
  function box(
    p: Pose,
    x: number,
    z: number,
    width: number,
    depth: number,
    h: number,
    low = 0,
    angle = 0,
  ) {
    const a = local(p, x, z);
    add(a.x, a.z, width, depth, h, low, p.yaw + angle);
  }
  function round(x: number, r: number, top: number) {
    // Inscribed strips are more accurate than a bounding square where
    // the footpath rounds the corner of a drum.
    for (let i = 0; i < 24; i++) {
      const a = ((i + 0.5) * Math.PI) / 12;
      box(w, x + r * 0.5 * Math.sin(a), r * 0.5 * Math.cos(a), r * 0.265, r, top, 0, a);
    }
  }
  if (w === publicRoom) {
    round(lecture.axis, lecture.radius + 0.19, lecture.top + 0.31);
    box(w, -5.03, 0, 23.62, 11.63, 19.29);
    box(w, 3, 0, 31.5, 11.44, 19.29, 3.795);
    for (const sign of [-1, 1]) box(w, -1, sign * 5.31, 23.32, 0.105, 1.26);
    box(w, 10.9, -9.38, 6.83, 8.11, 17.86, 3.29);
    for (const x of [-w.w / 2 + 1, -6.2, 1.9, 9.3])
      for (const s of [-1, 1]) box(w, x, 5.26 * s, 0.44, 0.45, 19.13);
    return true;
  }
  if (w === engineering) {
    box(w, 0, 0.92, w.w + 0.36, 16.34, 20.5325, 4.91);
    box(w, engineerTower(w), 2.2, 8.44, 9.7, 30.68);
    box(w, engineerTower(w) + 5.75, 2.2, 4.49, 10.87, 21.75, 20.92);
    for (let i = 0; i < 6; i++) box(w, (i - 2.5) * science.bay, 5.35, 0.56, 0.56, 5.24);
    box(w, 5.54, -1.73, 12.22, 5.16, 5.22);
    box(w, 15.46, -9.26, 6.67, 6.79, 18.15, 3.385);
    for (const side of [-1, 1]) box(w, 15.46 + 3.17 * side, -10.47, 0.33, 0.348, 18.12);
    return true;
  }
  if (w.id === "humanities-2") {
    box(hall, 0, 0, hall.side + 0.27, hall.side + 0.29, hall.top);
    box(hall, 0, 0, hall.canopy + 0.1, hall.canopy + 0.1, hall.top + 0.32, hall.top - 0.45);
    for (const s of [-1, 1])
      for (let i = -2; i <= 2; i++) {
        box(hall, s * 8.14, i * 4.07, 0.385, 0.385, hall.top);
        if (Math.abs(i) < 2) box(hall, i * 4.07, s * 8.14, 0.385, 0.385, hall.top);
      }
  }
  if (w === trade) {
    round(w.w / 2 - 0.37, passage.radius + 0.14, passage.height + 0.55);
    box(w, -2.76, passage.offset, 28.98, passage.width, passage.height, 3.517);
    for (let j = -3; j <= 2; j++)
      for (const s of [-1, 1])
        box(w, j * 5, passage.offset + s * 1.97, 0.457, 0.457, passage.height);
    return true;
  }
  if (w.id === "economics-link-1") {
    for (const x of [-14.82, 22.69]) {
      box(w, x, 13.66, 4.71, 18.24, 14.29, 3.3);
      for (const v of [-6.81, -1.31, 5.49])
        for (const s of [-1, 1]) box(w, x - 2.141 * s, 13.66 - v, 0.401, 0.433, 14.28);
    }
  }
  return false;
}

// The old rectangular roofs project over air on the new drum and
// gallery. Use only inset surfaces that exist on both render meshes.
export function courtRoof(x: number, z: number) {
  if (Math.abs(x - publicRoom.x) < 31 && Math.abs(z - publicRoom.z) < 31) {
    const u = toLocal(publicRoom, { x, z });
    if (Math.hypot(u.x - lecture.axis, u.z) <= lecture.radius - 0.56) return lecture.top + 0.313;
    if (u.x >= -publicRoom.w / 2 + 0.75 && u.x <= lecture.axis && Math.abs(u.z) < 4.86)
      return 19.29;
  }
  if (Math.abs(x - engineering.x) < 29 && Math.abs(z - engineering.z) < 29) {
    const u = toLocal(engineering, { x, z });
    if (Math.abs(u.x) <= engineering.w / 2 - 0.8 && Math.abs(u.z) < 6.22) return 20.5325;
  }
  if (Math.abs(x - trade.x) < 26 && Math.abs(z - trade.z) < 26) {
    const u = toLocal(trade, { x, z });
    if (Math.hypot(u.x - trade.w / 2 + 0.37, u.z) < passage.radius - 1.08)
      return passage.height + 0.44;
    if (
      u.x >= -trade.w / 2 + 0.75 &&
      u.x < trade.w / 2 - passage.radius &&
      Math.abs(u.z - passage.offset) < passage.width / 2 - 0.64
    )
      return passage.height;
  }
}
