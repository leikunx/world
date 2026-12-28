import { annexRim } from "./annex-plan";
import { revisedGround } from "./edition";
import { inside, type Point } from "./site";

// 047 and 080 share the level of the green run-off in 跑25 at 87.27 s.
// The chord and step heights are an estimated fit, not a survey.
export const stepRise = 0.16;
export const setBack = 0.29;
// Return the lowered courtyard behind the front jamb, to the recessed
// door of 080. The three inner edges are concealed by the tower walls.
const portalReturn: Point[] = [
  [-124, 29.45],
  [-127.3772, 27.6392],
  [-129.9894, 34.2949],
  [-133.7501, 32.819],
];
export const recessedEdges = portalReturn.length - 1;
export const apronBack: Point[] = [
  ...portalReturn,
  [-136.3, 40.12],
  [-147.3, 35.56],
  [-161.1, 28.56],
  [-170.2, 15.43],
];
export const apronEnd: Point = [-124, 22.454];
export const upperYard: Point[] = [
  ...apronBack.slice(0, portalReturn.length + 1).reverse(),
  ...[...annexRim].reverse(),
  [-88, 20.36],
  [-88, 55.16],
  [-97.4, 55.16],
];
export const hardCourt: Point[] = [
  [-135.7, 21.18],
  apronEnd,
  ...apronBack.slice(0, portalReturn.length + 1),
  [-138.88, 38.56],
  [-135.7, 30.55],
];
const rear: Point[] = [
  [-135.7, 30.55],
  [-138.88, 38.56],
  [-147.22, 35.2],
  [-160.72, 27.91],
  [-169.2, 15.7],
];
const curveX = [
  -169.2, -167, -165, -163, -161, -159, -157, -155, -153, -151, -149, -147, -145, -143, -141, -139,
  -137.2,
];
const curve: Point[] = curveX.map((x) => {
  const d = x + 164;
  return [x, +(13.3 + 0.07 * d + 0.007 * d * d).toFixed(4)];
});
curve.push([-135.7, 21.18]);
export const treads = [0, setBack].map((z) => [
  ...curve.map(([x, v]): Point => [x, +(v + z).toFixed(4)]),
  ...rear,
]);
export function apronRise(x: number, z: number) {
  if (x < -169.2 || x > -135.7 || z < 13 || z > 39) return 0;
  if (inside(x, z, treads[1]!)) return 2 * stepRise;
  return inside(x, z, treads[0]!) ? stepRise : 0;
}

type Pole = readonly [number, number, number];
type Bar = readonly [number, number, number, number, number];
// These shafts are separate from the two rear ladder frames.
export const shafts: Pole[] = [
  [-159.2, 17.18, 2.24],
  [-158.08, 17.45, 2.24],
  [-156.96, 17.72, 2.24],
  [-155.52, 18.06, 2.39],
  [-154.4, 18.33, 2.39],
  [-153.28, 18.6, 2.39],
  [-151.86, 18.94, 2.3],
  [-150.74, 19.21, 2.3],
  [-149.62, 19.48, 2.3],
  [-148.18, 19.83, 2.38],
  [-147.06, 20.1, 2.38],
  [-145.94, 20.37, 2.38],
  [-144.5, 20.71, 2.2],
  [-143.38, 20.98, 2.2],
  [-142.26, 21.25, 2.2],
];
const ladderFrames = (
  [
    [-156.8, 21.05, -152.18, 22.31],
    [-151.15, 22.59, -146.53, 23.85],
  ] as const
).map(([x, z, a, b]): [Bar, Bar] => {
  const scale = 0.395 / Math.hypot(a - x, b - z);
  const u = (b - z) * scale;
  const v = (a - x) * scale;
  return [
    [x + u, z - v, a + u, b - v, 2.54],
    [x - u, z + v, a - u, b + v, 2.54],
  ];
});
const rails = ladderFrames.flat();
export const frameLegs: Pole[] = rails.flatMap(([x, z, a, b, h]): Pole[] => [
  [x, z, h],
  [a, b, h],
]);

// 跑25 shows seven transverse rungs on each raised ladder.
export const beams = revisedGround
  ? rails.concat(
      ladderFrames.flatMap(([[x, z, a, b, h], [u, v, c, d]]) =>
        Array.from({ length: 7 }, (_, i): Bar => {
          const t = (i + 1) / 8;
          return [x + (a - x) * t, z + (b - z) * t, u + (c - u) * t, v + (d - v) * t, h];
        }),
      ),
    )
  : rails;
