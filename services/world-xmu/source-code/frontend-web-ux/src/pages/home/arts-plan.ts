import { artsArrival } from "../../../../backend-service/landmarks";
// The title overlooks Huandao Road and the sea. Its west return faces
// the car park. Each elevation has its own local frame in east/south metres.
export const artsFront = { x: 494, z: 435.56, yaw: Math.atan2(1.8, 16.3) };
// See data/survey/art-orientation. Dimensions are estimates in metres.
export const artsCourt = { x: 475.8, z: 412.6, yaw: -Math.PI / 2 - 0.052 };
export const artsSteps = {
  u: -26.08,
  first: 21.36,
  count: 32,
  run: 0.312,
  rise: 0.165,
  width: 13.71,
};
// The numbers above describe the single straight run in the archived survey
// export only. The 2024 campus roads plan shows a pair of concentric flights.
// Radii in SIM-1. Azimuth zero here is due south, positive angles fan east.
export const fan = { x: 458, z: 380.1, yaw: 0 };
export const gateFrame = { x: 458.8, z: 388.65, yaw: -0.546 };
export const westRuns = [
  {
    outer: 25.05,
    inner: 20.55,
    left: -0.973,
    right: 0.346,
    endLeft: -0.982,
    endRight: 0.159,
    at: 0,
    count: 18,
  },
  {
    outer: 20.55,
    inner: 17.55,
    left: -0.982,
    right: 0.159,
    endLeft: -0.911,
    endRight: 0.055,
    at: 18,
    count: 0,
  },
  {
    outer: 17.55,
    inner: 14.05,
    left: -0.911,
    right: 0.055,
    endLeft: -0.9,
    endRight: 0.041,
    at: 18,
    count: 14,
  },
] as const;
export type Band = (typeof westRuns)[number];
export function edgePoint(radius: number, angle: number) {
  return { x: fan.x + radius * Math.sin(angle), z: fan.z + radius * Math.cos(angle) };
}
export function arcPoint(band: Band, t: number, lane: number) {
  const left = band.left + (band.endLeft - band.left) * t;
  const right = band.right + (band.endRight - band.right) * t;
  return edgePoint(band.outer + (band.inner - band.outer) * t, left + lane * (right - left));
}
export function artsHeight(x: number, z: number, smooth = false) {
  const dx = x - fan.x,
    dz = z - fan.z;
  const r = Math.hypot(dx, dz);
  if (r > westRuns[0].outer || dz < 0) return 0;
  const angle = Math.atan2(dx, dz);
  for (const b of westRuns) {
    if (r < b.inner) continue;
    const t = (b.outer - r) / (b.outer - b.inner);
    if (angle < b.left + (b.endLeft - b.left) * t || angle > b.right + (b.endRight - b.right) * t)
      return 0;
    const step = t * b.count;
    return (b.at + (smooth ? step : Math.ceil(step - 1e-8))) * artsSteps.rise;
  }
  return angle >= -0.9 && angle <= 0.041 ? artsSteps.count * artsSteps.rise : 0;
}

// A branch near Z=405 joins the east street. The round canopy visible
// farther south is a separate projection, not the exit of the through road.
export const artsCanopy = 11.76;
export const artsPassage = { u: -6.23, width: 5.4, height: 3.64, west: 15, east: -46 };
export function artsPoint(u: number, v: number) {
  const c = Math.cos(artsCourt.yaw),
    s = Math.sin(artsCourt.yaw);
  return { x: artsCourt.x + c * u + s * v, z: artsCourt.z - s * u + c * v };
}
export const artsWalk = [
  artsPoint(artsPassage.u, artsPassage.west),
  artsPoint(artsPassage.u, artsPassage.east),
  { x: 536.7, z: 405.8 },
  { x: 542.0, z: 410.8 },
  { x: 542.4, z: 452 },
  { x: 542.9, z: 476.5 },
];

export const eastPathWidth = 3.89;
// Inside the bend the paved strip is bounded by the arcade, two kerbs
// and the north-south gate road. Walking across the grass is still legal.
export function onArtsLawn(x: number, z: number) {
  const exit = artsWalk[1]!,
    turn = artsWalk[2]!,
    street = artsWalk[3]!;
  const half = eastPathWidth / 2;
  if (x < exit.x || x >= street.x - half || z <= turn.z + half || z >= artsWalk[4]!.z) return false;
  const [a, b] = x < turn.x ? [exit, turn] : [turn, street];
  const slope = (b.z - a.z) / (b.x - a.x);
  return z > a.z + (x - a.x) * slope + half * Math.hypot(1, slope);
}

// 412, west forecourt. Aim between the gate on the left and the covered
// passage on the right so the sculpture studio stays in the same wide shot.
// The closer, straight-on view of the stair is a separate tour stop.
const look = { x: 460.23, z: 396.55 };
export const entranceView = {
  point: artsArrival,
  look,
  yaw: Math.atan2(look.x - artsArrival.x, artsArrival.z - look.z),
  pitch: 0.0918,
};
