import { shangxian } from "./track-plan";

export type Shot = "lake" | "field";

type Point = [number, number, number];
type Light = 0 | 1 | 2 | 3;
type Orbit = {
  eye: Point;
  target: Point;
  center: [number, number];
  arc: number;
  rise: number;
  fov: number;
  light: Light;
};

const sampleAspect = 8 / 5;
export const wardrobeShotMinimumAspect = 5 / 4;

// These starting lenses and arcs reproduce the two six-second capture samples.
const orbits: Record<Shot, Orbit> = {
  lake: {
    eye: [-514, 27, -222],
    target: [-760, 25, -267],
    center: [-630, -253],
    arc: -10,
    rise: 4,
    fov: 44,
    light: 1,
  },
  field: {
    eye: [-574, 69, 152],
    target: [-790, 19, 64],
    center: [shangxian.x, shangxian.z],
    arc: -12,
    rise: 3,
    fov: 58,
    light: 0,
  },
};

const radians = Math.PI / 180;

export function wardrobeShot(
  id: Shot,
  phase: number,
  aspect: number,
): { eye: Point; target: Point; fov: number; light: Light } {
  const orbit = orbits[id];
  const t = Math.min(1, Math.max(0, phase));
  // Quintic easing gives the sample its still start and finish.
  const eased = t * t * t * (10 + t * (-15 + t * 6));
  const angle = orbit.arc * eased * radians;
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  const [centerX, centerZ] = orbit.center;
  const [x, y, z] = orbit.eye;
  const east = x - centerX;
  const south = z - centerZ;
  const sampleFov = orbit.fov - eased;
  // On narrower canvases extend the frame vertically to keep both sides of the shot.
  const fit = sampleAspect / Math.max(aspect, wardrobeShotMinimumAspect);
  const fov =
    fit > 1 ? (2 * Math.atan(Math.tan((sampleFov * radians) / 2) * fit)) / radians : sampleFov;
  return {
    eye: [
      centerX + east * cosine - south * sine,
      y + orbit.rise * eased,
      centerZ + east * sine + south * cosine,
    ],
    target: [...orbit.target],
    fov,
    light: orbit.light,
  };
}
