import { MathUtils, type AnimationAction } from "three";

const { lerp, smoothstep } = MathUtils;

// Reference frame, target height, distance, azimuth, elevation, horizontal
// offset. The 191–199 movement is deliberately confined to the studio replay.
const shots = [
  [0, 1.49, 2.33, 0, 0.17, -0.189],
  [8, 1.43, 2.33, -0.12, 0.11, -0.143],
  [14, 1.49, 2.28, 0.23, 0.146, -0.215],
  [20, 1.466, 2.31, 0.52, 0.187, -0.233],
  [25, 1.5, 2.31, 0.615, 0.17, -0.212],
  [31, 1.43, 2.31, 0.49, 0.17, -0.19],
  [37, 1.49, 2.34, 0.33, 0.162, -0.187],
  [43, 1.48, 2.28, 0, 0.147, -0.158],
  [51, 1.48, 2.32, -0.04, 0.14, -0.153],
  [59, 1.42, 2.31, 0.04, 0.11, -0.146],
  [67, 1.46, 2.31, 0, 0.143, -0.146],
  [74, 1.495, 2.33, -0.064, 0.14, -0.127],
  [81, 1.462, 2.29, -0.15, 0.165, -0.124],
  [85, 1.423, 2.4, -0.55, 0.18, -0.11],
  [90, 1.421, 2.61, -1.32, 0.21, -0.094],
  [94, 1.399, 3.15, -1.69, 0.21, -0.058],
  [100, 1.46, 4.89, -2.53, 0.305, -0.09],
  [108, 1.46, 5.32, -3.05, 0.28, -0.086],
  [115, 1.46, 5.52, -Math.PI, 0.24, -0.08],
  [124, 1.44, 5.58, -Math.PI, 0.22, -0.089],
  [134, 1.325, 5.15, -Math.PI, 0.199, -0.1],
  [147, 1.385, 5.16, -Math.PI, 0.211, -0.099],
  [163, 1.51, 5.48, -Math.PI, 0.184, -0.103],
  [169, 1.641, 5.46, -Math.PI, 0.13, -0.099],
  [178, 1.766, 5.61, -Math.PI, 0.178, -0.092],
  [182, 1.823, 5.62, -Math.PI, 0.21, -0.078],
  [185, 1.706, 5.83, -3.04, 0.118, -0.083],
  [188, 1.608, 5.72, -3.04, 0.079, -0.1],
  [190, 1.631, 5.75, -3.04, 0.092, -0.1],
  [191, 1.575, 5.85, -3.09, -0.076, -0.1],
  [192, 1.77, 5.09, -Math.PI, -0.47, -0.108],
  [193, 1.756, 4.1, -3.033, -0.517, -0.112],
  [194, 1.69, 3.42, -2.94, -0.49, -0.114],
  [195, 1.669, 2.54, -2.891, -0.531, -0.186],
  [196, 1.762, 1.87, -2.908, -0.656, -0.295],
  [197, 1.77, 1.76, -2.878, -0.605, -0.322],
  [198, 1.793, 1.82, -2.811, -0.475, -0.303],
  [199, 1.845, 1.88, -2.78, -0.292, -0.291],
  [200, 1.909, 1.9, -2.74, -0.156, -0.253],
  [202, 1.93, 2.1, -2.85, 0.041, -0.243],
  [206, 1.873, 2.53, -2.87, 0.055, -0.181],
  [211, 1.74, 3.08, -3.033, 0.06, -0.16],
  [218, 1.601, 4.392, -3.02, 0.195, -0.135],
  [222, 1.55, 4.54, -2.973, 0.17, -0.119],
  [231, 1.556, 4.64, -2.781, 0.115, -0.109],
  [240, 1.583, 4.51, -2.662, 0.069, -0.097],
  [247, 1.635, 4.59, -2.663, 0.105, -0.096],
];
export function shotAt(frame: number) {
  const end = Math.max(
    1,
    shots.findIndex((v) => v[0]! >= Math.min(frame, 247)),
  );
  const a = shots[end - 1]!,
    b = shots[end]!;
  // Catmull-Rom tangents in units per frame, limited to the adjacent interval
  // to avoid overshoot on the cut from the long shot to the soles.
  const before = shots[end - 2] ?? a,
    after = shots[end + 1] ?? b;
  const span = b[0]! - a[0]!;
  const u = MathUtils.clamp((frame - a[0]!) / span, 0, 1);
  return a.slice(1).map((v, i) => {
    const y = b[i + 1]!;
    const d1 = ((y - before[i + 1]!) * span) / (b[0]! - before[0]!);
    const d2 = ((after[i + 1]! - v) * span) / (after[0]! - a[0]!);
    const limit = 2 * Math.abs(y - v);
    return (
      lerp(v, y, u * u * (3 - 2 * u)) +
      u *
        (1 - u) *
        ((1 - u) * MathUtils.clamp(d1, -limit, limit) - u * MathUtils.clamp(d2, -limit, limit))
    );
  });
}

export function glance(frame: number) {
  const face = (a: number, b: number) => smoothstep(frame, a, b);
  return (
    -1.02 +
    2.06 * (face(1, 6) - face(9, 14)) +
    0.6 * face(15, 22) -
    0.43 * face(33, 40) +
    1.62 * face(40, 49) +
    0.572 * face(60, 73) -
    2.116 * face(82.3, 88.1) +
    0.034 * face(89, 94) +
    0.654 * face(94, 109)
  );
}

// Blending by source time is reversible. Scrubbing backwards evaluates exactly
// the same pose as playing forwards, including the first push off the ground.
export function compose(actions: Map<string, AnimationAction>, frame: number) {
  const run = smoothstep(frame, 115, 123);
  const hover = smoothstep(frame, 162, 168);
  const glide = smoothstep(frame, 181, 187);
  const weights: Record<string, number> = {
    Walk: 1 - run,
    Run: run - hover,
    Hover: hover - glide,
    Glide: glide,
  };
  const seconds = frame / 24;
  const cycle = (0.72 + seconds * 0.94 + Math.max(0, frame - 117) * 0.037) % 1;
  for (const [name, clip] of actions) {
    const weight = weights[name] ?? 0;
    if (weight > 0) {
      clip.stopFading().setEffectiveWeight(weight).play();
      clip.time = name === "Run" || name === "Walk" ? cycle : seconds % 1;
    } else if (clip.isScheduled()) clip.stop();
  }
  return frame < 119 ? "Walk" : frame < 165 ? "Run" : frame < 184 ? "Hover" : "Glide";
}

export function flightPitch(frame: number) {
  return (
    0.46 * (smoothstep(frame, 183, 186.5) - smoothstep(frame, 191, 195)) +
    0.09 * smoothstep(frame, 219, 231) +
    0.014 * smoothstep(frame, 240, 247)
  );
}
