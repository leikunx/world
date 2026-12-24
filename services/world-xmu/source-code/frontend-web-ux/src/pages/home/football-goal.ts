import type { Campus } from "./campus";
import * as T from "three";

const frame = "#fffef5";
// Keep the inside face of the posts on the pitch line. Every game quality
// has the same supports and net volume. Only the twine frequency changes.
export const paintedTube = new T.CylinderGeometry(1, 1, 1, 10);
paintedTube.userData.finish = new T.MeshLambertMaterial();
export function drawGoal(c: Campus, width: number, height: number, depth: number) {
  // Local +Z lies behind the goal line, towards the net.
  const r = width > 6 ? 0.06 : 0.047,
    w = width / 2 + r,
    bottom = 0.069;
  const h = height + bottom + r;
  const rod = (
    x: number,
    y: number,
    z: number,
    radius: number,
    len: number,
    rz = 0,
    rx = 0,
    color = frame,
  ) => c.add(paintedTube, x, y, z, radius, len, radius, color, 0, rz, rx);
  const beam = (y: number, z: number, radius: number, tone = frame) =>
    rod(0, y, z, radius, 2 * (w + radius), Math.PI / 2, 0, tone);
  const strut = (
    x: number,
    low: number,
    high: number,
    z0: number,
    z1: number,
    radius: number,
    color = frame,
  ) =>
    rod(
      x,
      (low + high) / 2,
      (z0 + z1) / 2,
      radius,
      Math.hypot(high - low, z1 - z0),
      0,
      Math.atan2(z1 - z0, high - low),
      color,
    );
  const top = depth * 0.32;
  beam(h, 0, r);
  beam(bottom + 0.04, depth, 0.04);
  beam(h, top, 0.028);
  for (const side of [-1, 1]) {
    const x = w * side;
    rod(x, h / 2, 0, r, h);
    strut(x, h, h, 0, top, 0.033);
    strut(x, bottom + 0.04, h, depth, top, 0.035);
    strut(x, bottom + 0.04, bottom + 0.04, 0, depth, 0.041);
    rod(x, bottom + 0.09, 0, r * 1.26, 0.18, 0, 0, "#d5d7d6");
    c.solid(x, 0, r * 2, r * 2, h + r, true);
    c.solid(x, depth * 0.5, 0.076, depth, h, true);
  }
  // Leave the mouth open for a player. Block the sloping rear net.
  c.solid(0, depth * 0.83, width, 0.074, h, true);
  const cols = Math.ceil(width / (c.high ? 0.162 : 0.31)),
    rows = c.high ? 15 : 8;
  const cord = c.high ? 0.009 : 0.014;
  const tone = "#d1dcd8";
  for (let j = 1; j < cols; j++) {
    const x = -w + (j * 2 * w) / cols;
    strut(x, bottom + 0.05, h, depth, top, cord, tone);
    strut(x, h, h, 0, top, cord, tone);
  }
  for (let j = 1; j < rows; j++) {
    const f = j / rows,
      z = depth + (top - depth) * f,
      y = bottom + 0.05 + (h - bottom - 0.05) * f;
    beam(y, z, cord, tone);
    for (const side of [-1, 1]) strut(side * w, y, y, 0, z, cord, tone);
  }
  for (let j = 1; j <= (c.high ? 9 : 4); j++) {
    const z = (j * depth) / (c.high ? 10 : 5);
    const topY = h - (h - bottom - 0.05) * Math.max(0, (z - top) / (depth - top));
    for (const side of [-1, 1]) strut(side * w, bottom + 0.05, topY, z, z, cord, tone);
    if (z < top) beam(h, z, cord, tone);
  }
}
