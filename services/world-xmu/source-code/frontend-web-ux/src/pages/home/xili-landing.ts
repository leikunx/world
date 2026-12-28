import { inside } from "./geography";
import type { Support } from "./walk-surfaces";
import { xiliPoint, xiliPorch, xiliSteps } from "./xili-plan";

const terrace = xiliPorch.map(([u, v]) => xiliPoint(u, v));
const { x: stairX, z: stairZ, yaw, width, depth, count, run } = xiliSteps;
const cos = Math.cos(yaw);
const sin = Math.sin(yaw);

export function xiliLandingHint(x: number, z: number, support: Support | undefined) {
  if (!support || support.floor || support.deck.count) return;
  const dx = x - stairX;
  const dz = z - stairZ;
  const along = dx * sin + dz * cos;
  const across = dx * cos - dz * sin;
  if (along < -count * run && along > -depth && Math.abs(across) < width / 2)
    return "西里外阶平台 · 面朝上阶方向右转，沿台地到转角台阶";
  if (inside(terrace, x, z)) return "西里沿街台地 · 两端台阶都可回到街面";
}
