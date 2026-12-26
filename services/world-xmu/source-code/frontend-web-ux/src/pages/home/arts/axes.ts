import type { Part } from "./frame";
import { artsPoint, artsSteps } from "../arts-plan";
// SIM-1. The entrance steps and teaching wings meet at the upper plaza.
// See 074/411–430. All positions within a floor plan are estimates in metres.
export const plaza = artsSteps.count * artsSteps.rise;
export const pitch = 3.84;
export const level = (i: number) => plaza + pitch * i;
const hub = artsPoint(artsSteps.u, 0);
export const base = 17;
export type Frame = { x: number; z: number; yaw: number };
export const north: Frame = { ...hub, yaw: 0.048 };
export const west: Frame = { ...hub, yaw: -0.052 };
export function frame(p: Frame, x: number, z: number, yaw = 0): Frame {
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw);
  return { x: p.x + x * c + z * s, z: p.z - x * s + z * c, yaw: p.yaw + yaw };
}
export type Wing = {
  letter: string;
  section: Part;
  at: Frame;
  depth: number;
  n: number;
  // Wall axes from the west (the north in D). Circulation bays have no desks.
  bays: readonly number[];
  stairs: number[];
  through?: number[];
  climb?: number;
};
export const wings: Wing[] = [
  {
    letter: "A",
    section: "417 A楼",
    at: frame(north, 0, -6),
    depth: 11.5,
    n: 4,
    bays: [-7, 0, 8, 14, 22, 30, 38, 43],
    stairs: [2],
    through: [0, 6],
  },
  {
    letter: "F",
    section: "420 F楼",
    at: frame(north, 0, -36),
    depth: 11.5,
    n: 6,
    bays: [-48, -42, -34.8, -27.5, -20, -14],
    stairs: [0, 4],
  },
  {
    letter: "E",
    section: "424 E楼",
    at: frame(north, 0, -36),
    depth: 11.5,
    n: 6,
    bays: [-14, -5, 4.5, 13.8, 20],
    stairs: [3],
    climb: 3,
  },
  {
    letter: "C",
    section: "422 C楼",
    at: frame(north, 0, -36),
    depth: 14.2,
    n: 4,
    bays: [20, 25.3, 30.4, 36.5, 41.6, 46.7, 51.5],
    stairs: [2],
  },
  {
    letter: "D",
    section: "423 D楼",
    at: frame(north, 51.5, -47, -Math.PI / 2),
    depth: 9.5,
    n: 4,
    bays: [0, 5.4, 10.8, 16.2, 22.8, 28.2, 33.6, 39, 44],
    stairs: [3],
    climb: 3,
  },
];
