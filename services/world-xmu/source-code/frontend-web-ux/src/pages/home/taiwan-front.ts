import type { Pair } from "./geography";
import { taiwanFrame } from "./taiwan-camera";

export const taiwanKey = "b388347";
export const taiwanName = "台湾研究院";
export const taiwanHint = "台湾研究院 · 红门外 · 仅外观";

const [x, z, yaw] = taiwanFrame;
const c = Math.cos(yaw);
const s = Math.sin(yaw);

// From this point the full inscription and both door leaves are visible
// between the existing columns. The walk ends outside the short stairs.
export const taiwanFront = {
  walk: [x + 8.5 * s, z + 8.5 * c] as Pair,
  look: [x + 1.79 * s, z + 1.79 * c] as Pair,
  pitch: -0.15,
};

export function taiwanFrontAt(east: number, south: number) {
  const dx = east - x;
  const dz = south - z;
  const ahead = dx * s + dz * c;
  const across = dx * c - dz * s;
  if (ahead >= 1.6 && ahead <= 13 && Math.abs(across) <= (ahead < 4.5 ? 3.2 : 4.9))
    return taiwanKey;
}

export function taiwanVisit(key: string) {
  if (key !== taiwanKey) return;
  return {
    ...taiwanFront,
    access: { label: "红门外", hint: "可查看金字横匾和红门。游戏内开放楼外参观。" },
  };
}
