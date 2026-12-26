import { gateFrame } from "../arts-plan";
import { frame, level, north, plaza, type Frame } from "./axes";

// Single survey for the campus viewer, Blender and walking. Heights and
// intermediate landings are estimates. See 414/01-真实资料/阶顶航拍.json.
export const centreFront = { x: 438.5, z: 375.05, yaw: 0.563 };
export const onAxis = (p: Frame) => (x: number, z: number) => frame(p, x, z);
const g = onAxis(gateFrame),
  n = onAxis(north);
export const pier = frame(north, -8.91, -15.7, -1.07);
export const hallVent = { x: 16.91, z: 10.67, r: 3.29, top: 24.61 };
export const exposedPlan = { left: -15.47, right: -11.73, length: 3.24, outer: -31.18 };
// The north sill runs down three treads to a small recessed apron. Offset
// the tilted slab along its normal to put the top on the walking plane.
const drop = 0.42,
  run = 4.1,
  depth = 0.21,
  tilt = Math.atan2(drop, run),
  end = -19.7;
export const northApron = {
  x: -5.67,
  width: 11.06,
  front: -18.55,
  end,
  low: plaza - drop,
  drop,
  run,
  slope: {
    tilt,
    depth,
    length: Math.hypot(run, drop),
    z: end - run / 2 - depth * 0.5 * Math.sin(tilt),
    y: plaza - drop / 2 - depth * 0.5 * Math.cos(tilt),
  },
};
export const hallOval = { x: 1.18, z: 14.73, rx: 1.78, rz: 5.38, top: 21.28, angle: -0.13 };
const halfway = level(1) + 1.92;
const turn = halfway + 2.88;
export interface Rise {
  at: Frame;
  width: number;
  count: number;
  run: number;
  low: number;
  high: number;
  floor: 2 | 3 | 4;
  title: string;
}
export const gateStairs: Rise[] = [
  {
    at: frame(gateFrame, -0.33, -2.49, Math.PI / 2),
    width: 2.92,
    count: 11,
    run: 0.3,
    low: plaza,
    high: plaza + 1.92,
    floor: 2,
    title: "方门内 · 往石刻广场",
  },
  {
    at: frame(gateFrame, -5.83, -2.49, Math.PI / 2),
    width: 2.92,
    count: 11,
    run: 0.3,
    low: plaza + 1.92,
    high: level(1),
    floor: 2,
    title: "登台后右转 · A 楼与内院",
  },
];
// Two exposed flights share a west return. The platform centre falls at
// SIM-1 (483,358). Distinguish the short run near the bridge from that return.
export const innerStairs: Rise[] = [
  {
    at: n(-8.04, -24.1),
    width: 3.18,
    count: 11,
    run: 0.32,
    low: level(1),
    high: halfway,
    floor: 3,
    title: "连桥下 · 石坎短梯",
  },
  {
    at: frame(north, 15.1, -27.05, Math.PI / 2),
    width: 2.9,
    count: 18,
    run: 0.38,
    low: halfway,
    high: turn,
    floor: 3,
    title: "内院石梯 · 上行后折返",
  },
  {
    at: frame(north, 8.26, -30.33, -Math.PI / 2),
    width: 2.9,
    count: 18,
    run: 0.38,
    low: turn,
    high: level(3),
    floor: 4,
    title: "白栏梯 · 上行往 E 楼外廊",
  },
];
export interface Shelf {
  outline: Frame[];
  y: number;
  floor: 2 | 3 | 4 | 5;
  bottom: number;
}
function shelf(y: number, floor: Shelf["floor"], outline: Frame[], bottom = y - 0.28): Shelf {
  return { outline, y, floor, bottom };
}
export const gateLanding = shelf(
  plaza + 1.92,
  2,
  [g(-5.83, -3.95), g(-3.63, -3.95), g(-3.63, -1.03), g(-5.83, -1.03)],
  plaza - 0.07,
);
export const courtTop = shelf(level(1), 3, [
  g(-12.09, -1.03),
  g(-9.13, -1.03),
  g(-9.13, -3.95),
  g(4.66, -3.95),
  g(7.45, -3.98),
  n(-6, 4.42),
  n(-3.15, 5.2),
  n(0.03, 5.6),
  n(0.03, -6.04),
  n(-7.04, -6.04),
  n(-7.04, -17.46),
  n(-0.14, -17.46),
  n(-0.14, -24.1),
  n(-6.45, -24.1),
  n(-9.63, -24.1),
  n(-19, -24.1),
  n(-24.66, -17.43),
  g(-12.09, -7.32),
]);
// Overlap thresholds by a few centimetres to absorb round-off on skew seams.
export const bridgeFoot = shelf(
  plaza,
  2,
  [
    n(-45, -36.042),
    n(30.49, -36.042),
    n(30.49, -17.47),
    // A's inner threshold, three low steps and the recessed stone apron.
    n(-0.14, -17.47),
    n(-0.14, -23.8),
    n(-11.2, -23.8),
    n(-11.2, -17.47),
    n(-7.06, -17.47),
    n(-7.06, -5.82),
    n(-11.57, -5.82),
    n(-15.22, -10.94),
    n(-28, -13.7),
    n(-45, -28.65),
  ],
  -0.24,
);
export const rockShelf = shelf(
  halfway,
  3,
  [
    n(-9.63, -31.18),
    n(-9.63, -32.76),
    n(5.2, -32.76),
    n(5.2, -25.6),
    n(8.26, -25.6),
    n(15.1, -25.6),
    n(15.1, -28.5),
    n(18.97, -28.5),
    n(18.97, -20.17),
    n(-0.14, -20.17),
    n(-0.14, -24.1),
    n(-2.72, -24.1),
    n(-2.72, -27.62),
    n(-6.45, -27.62),
    n(-9.63, -27.62),
  ],
  plaza - 0.16,
);
export const returnShelf = shelf(
  turn,
  3,
  [n(5.2, -31.78), n(8.26, -31.78), n(8.26, -25.6), n(5.2, -25.6)],
  plaza - 0.16,
);
export const upperShelf = shelf(
  level(3),
  5,
  [n(15.1, -28.5), n(18.97, -28.5), n(18.97, -36.04), n(15.1, -36.04)],
  plaza - 0.16,
);
export const shelfList = [gateLanding, courtTop, bridgeFoot, rockShelf, returnShelf, upperShelf];
