import * as T from "three";
import { Panels, type Point } from "./sport-panels";
import type { WheelSet } from "./sport-wheels";

// Metres. The car faces -Z. Both the wheel openings and the rotating hubs
// use these coordinates, including the staggered 20/21-inch wheels.
export const gt3Wheels: WheelSet = {
  front: { z: -1.249, offset: 0.772, radius: 0.343, width: 0.255 },
  rear: { z: 1.208, offset: 0.761, radius: 0.361, width: 0.315 },
  centreLock: true,
};

export function panels() {
  return {
    paint: new Panels(),
    glass: new Panels(),
    liner: new Panels(),
    carbon: new Panels(),
    alloy: new Panels(),
    led: new Panels(),
    tail: new Panels(),
    brake: new Panels(),
  };
}
export type Finish = ReturnType<typeof panels>;
export const steps = (count: number) => Array.from({ length: count + 1 }, (_, i) => i / count);
const { smoothstep, lerp } = T.MathUtils;

// Longitudinal stations. Half width, fender, centre line, half roof and
// window sill. The low centre of the bonnet rises between the headlamps.
// The rear window follows the roof into the engine cover in a single arc.
const stations = [
  [-2.25, 0.843, 0.482, 0.485, 0.364, 0.464],
  [-2.15, 0.864, 0.556, 0.519, 0.39, 0.496],
  [-1.974, 0.883, 0.667, 0.579, 0.426, 0.552],
  [-1.752, 0.899, 0.769, 0.644, 0.454, 0.626],
  [-1.48, 0.91, 0.82, 0.705, 0.506, 0.69],
  [-1.22, 0.911, 0.837, 0.757, 0.56, 0.744],
  [-0.98, 0.898, 0.839, 0.818, 0.605, 0.8],
  [-0.875, 0.89, 0.837, 0.865, 0.621, 0.82],
  [-0.72, 0.878, 0.827, 0.968, 0.591, 0.826],
  [-0.48, 0.864, 0.816, 1.114, 0.55, 0.829],
  [-0.235, 0.859, 0.813, 1.229, 0.517, 0.832],
  [-0.05, 0.86, 0.817, 1.266, 0.509, 0.835],
  [0.221, 0.866, 0.829, 1.279, 0.509, 0.84],
  [0.464, 0.878, 0.847, 1.265, 0.51, 0.846],
  [0.775, 0.9, 0.887, 1.221, 0.522, 0.855],
  [1.02, 0.919, 0.918, 1.164, 0.531, 0.865],
  [1.274, 0.926, 0.926, 1.09, 0.536, 0.877],
  [1.55, 0.916, 0.909, 0.998, 0.541, 0.885],
  [1.79, 0.893, 0.868, 0.921, 0.536, 0.88],
  [1.966, 0.877, 0.841, 0.884, 0.552, 0.856],
  [2.118, 0.855, 0.813, 0.87, 0.567, 0.835],
  [2.25, 0.815, 0.772, 0.806, 0.577, 0.779],
];
const loft = new T.CubicInterpolant(
  new Float32Array(stations.map((s) => s[0]!)),
  new Float32Array(stations.flatMap((s) => s.slice(1))),
  5,
);

// Wrap both ends around the corners. The same surface supports the lamp
// strips, grilles and spoiler so the trim follows the curved bodywork.
export function bumper(x: number, y: number, rear: boolean, lift = 0): Point {
  const corner = Math.abs(x) / 0.833;
  const crown = rear
    ? 0.032 * smoothstep(y, 0.51, 0.555) * (1 - smoothstep(y, 0.572, 0.679)) -
      0.026 * smoothstep(y, 0.729, 0.82) -
      0.036 * (1 - smoothstep(y, 0.1, 0.29)) +
      0.022 * smoothstep(Math.abs(x), 0.477, 0.65) * (1 - smoothstep(y, 0.49, 0.55))
    : 0.016 - 0.051 * smoothstep(y, 0.388, 0.503) - 0.027 * (1 - smoothstep(y, 0.17, 0.34));
  const round = (rear ? 0.137 : 0.174) * corner ** 3.3 + 0.064 * corner ** 10;
  const relief = crown * (1 - smoothstep(corner, 0.78, 0.92));
  return [x, y, (rear ? 1 : -1) * (2.25 + relief - round + lift)];
}

function section(z: number) {
  const f = loft.evaluate(z);
  const w = f[0]!,
    crest = f[1]!,
    roof = f[2]!,
    rail = f[3]!,
    sill = f[4]!;
  const axle = z < 0 ? gt3Wheels.front : gt3Wheels.rear;
  const distance = Math.abs(z - axle.z);
  const opening = axle.radius + 0.038;
  const arch =
    distance <= opening + 0.00001
      ? axle.radius + Math.sqrt(Math.max(0, opening * opening - distance ** 2))
      : 0.137;
  const waist = Math.max(crest - 0.108, arch + 0.037);
  const inset = 1 - smoothstep(Math.abs(z + 0.09), 0.38, 0.95);
  const nose = 1 - smoothstep(z, -1.19, -0.865);
  const shoulder = lerp((0.74 * w) / 0.86, 0.833 * w, nose);
  const edge = lerp(Math.min(sill, roof - 0.059), crest, nose);
  const top = lerp(roof - 0.065, lerp(roof, crest, 0.56), nose);
  const post = rail + 0.052;
  const window = (t: number): [number, number] => [
    lerp(post, shoulder, t) + 0.014 * Math.sin(t * Math.PI),
    lerp(top, edge, t),
  ];
  // Close the quarter light to a rounded point above the rear wheel.
  const quarter = smoothstep(z, 0.48, 1.18);
  const ends = smoothstep(z, 1.03, 1.175) + (1 - smoothstep(z, -0.795, -0.54));
  const upper = 0.24 * quarter + 0.31 * ends;
  const lower = 1 - 0.106 * quarter - 0.174 * ends;
  const seal = 0.045 + 0.03 * ends;
  const end = smoothstep(Math.abs(z), 1.67, 2.21);
  const undercut = z > 0 ? 0.09 : 0.048;
  const heights: [number, number][] = [
    [0, roof],
    [rail * 0.4, roof - 0.003],
    [rail * 0.74, roof - 0.012],
    [rail * 0.94, lerp(roof - 0.025, roof - 0.003, nose)],
    [rail, lerp(roof - 0.033, roof + 0.015, nose)],
    [rail + 0.021, lerp(roof - 0.044, lerp(roof, crest, 0.29), nose)],
    window(upper),
    window(upper + seal),
    // Keep the intermediate samples inside the seals as the quarter
    // window closes, so the skin never folds back over the rear fender.
    window(lerp(upper + seal, lower - seal, 1 / 3)),
    window(lerp(upper + seal, lower - seal, 2 / 3)),
    window(lower - seal),
    window(lower),
    [lerp(shoulder, w, 0.22), lerp(edge - 0.012, crest, 0.57)],
    [0.935 * w, crest],
    [0.966 * w, crest - 0.009],
    [0.992 * w, Math.max(crest - 0.046, waist + 0.014)],
    [w, waist],
    [w - 0.002 - 0.007 * end, lerp(waist, arch, 0.24)],
    [w - 0.014 - 0.043 * inset - 0.038 * end, lerp(waist, arch, 0.68)],
    [w - 0.013 - 0.012 * inset - undercut * end, arch + 0.019],
    [w - 0.006 - undercut * end, arch],
    [w - 0.022 - undercut * end, arch - 0.004],
    [0.56, arch - 0.004],
    [0.55, 0.13],
  ];
  const taper = smoothstep(Math.abs(z), 1.66, 2.25);
  return heights.map(([x, y]): Point => {
    const end = bumper(x, y, z > 0);
    return [x, y, z + (end[2] - Math.sign(z) * 2.25) * taper];
  });
}

// Sample a longitudinal section, then interpolate across the actual skin.
// A small normal offset keeps lamp bezels and panel lines clear at grazing angles.
export function bonnet(x: number, z: number, lift = 0): Point {
  const row = section(z);
  for (let i = 1; i <= 15; i++) {
    const [a, h, u] = row[i - 1]!,
      [b, k, v] = row[i]!;
    if (Math.abs(x) <= b) {
      const f = (Math.abs(x) - a) / (b - a);
      return [x, lerp(h, k, f) + lift, lerp(u, v, f)];
    }
  }
  return [x, row[15]![1] + lift, row[15]![2]];
}

export function flank(side: number, y: number, z: number, lift = 0): Point {
  const row = section(z);
  for (let i = 20; i >= 11; i--) {
    const [a, h, u] = row[i - 1]!,
      [b, k, v] = row[i]!;
    if (y >= k && y <= h && h > k) {
      const f = Math.max(0, (h - y) / (h - k));
      return [side * (lerp(a, b, f) + lift), y, lerp(u, v, f)];
    }
  }
  const low = y < row[20]![1];
  const edge = row[low ? 20 : 11]!;
  return [side * (edge[0] + lift), low ? y : edge[1], edge[2]];
}

export function shell(s: Finish) {
  const samples = new Set(stations.map((r) => r[0]!));
  for (const axle of [gt3Wheels.front, gt3Wheels.rear]) {
    const opening = axle.radius + 0.038;
    for (const t of steps(30)) samples.add(axle.z + opening * Math.cos(Math.PI * t));
    for (const side of [-1, 1]) samples.add(axle.z + side * (opening + 0.001));
  }
  for (const z of [
    -0.951, -0.922, -0.758, -0.723, -0.189, -0.155, 0.436, 0.495, 0.671, 0.7, 1.116, 1.151, 1.55,
    1.58, 1.899,
  ])
    samples.add(z);
  // Subdivide the gaps uniformly so the specular lobe stays smooth even
  // where a wheel cutout passes under the windscreen.
  const anchors = [...samples].sort((a, b) => a - b);
  const zs = [anchors[0]!];
  for (const z of anchors.slice(1)) {
    const last = zs.at(-1)!;
    const n = Math.ceil((z - last) / 0.056);
    for (let j = 1; j < n; j++) zs.push(lerp(last, z, j / n));
    zs.push(z);
  }
  const rows = zs.map(section);
  function material(band: number, z: number) {
    if (band === 0) {
      if ((z >= -0.922 && z < -0.189) || (z >= 0.7 && z < 1.55)) return s.glass;
      if ((z >= -0.951 && z < -0.155) || (z >= 0.671 && z < 1.899)) return s.liner;
    }
    if (band >= 6 && band < 11 && z >= -0.758 && z < 1.151) {
      if (band === 7 && z >= -0.723 && z < 1.116 && (z < 0.436 || z >= 0.495)) return s.glass;
      return s.liner;
    }
    if (band >= 20) return s.liner;
    return s.paint;
  }
  // The floor between the inner wheel housings stays flat from end to end.
  s.liner.grid(
    [rows[0]!, rows.at(-1)!].map((row) => {
      const [x, y, z] = row[23]!;
      return [
        [x, y, z],
        [-x, y, z],
      ];
    }),
  );
  const bands = [0, 4, 6, 7, 10, 11, 16, 19, 20, 21, 22, 23];
  for (let i = 0; i < bands.length - 1; i++) {
    const from = bands[i]!,
      to = bands[i + 1]!;
    let start = 0;
    for (let j = 1; j < rows.length; j++) {
      const panel = material(from, zs[start]!);
      if (j < rows.length - 1 && material(from, zs[j]!) === panel) continue;
      const strip = rows.slice(start, j + 1).map((row) => row.slice(from, to + 1));
      const mirror = (row: Point[]) => row.map(([x, y, z]): Point => [-x, y, z]).reverse();
      if (from === 0) panel.grid(strip.map((row) => [...mirror(row).slice(0, -1), ...row]));
      else {
        panel.grid(strip);
        panel.grid(strip.map(mirror));
      }
      start = j;
    }
  }

  // Fill the ends with a rounded fascia. Carry the wheel-arch shoulder
  // into the wraparound tail rather than closing it with a flat polygon.
  for (const rear of [false, true]) {
    const end = rear ? rows.at(-1)! : rows[0]!;
    const rowsAtEnd: Point[][] = [];
    for (let j = 15; j <= 20; j++) {
      const [width, y] = end[j]!;
      const [w0, y0] = end[j - 1]!;
      const n = j === 15 ? 1 : Math.max(1, Math.ceil((y0 - y) / 0.03));
      for (let k = 1; k <= n; k++)
        rowsAtEnd.push(
          steps(40).map((t) =>
            bumper((2 * t - 1) * lerp(w0, width, k / n), lerp(y0, y, k / n), rear),
          ),
        );
    }
    const crown = end.slice(0, 16);
    const top = crown
      .slice(1)
      .reverse()
      .map(([x, y, z]): Point => [-x, y, z])
      .concat(crown);
    const y = end[15]![1];
    s.paint.grid([top, top.map(([x]) => bumper(x, y, rear))], !rear);
    s.paint.grid(rowsAtEnd, !rear);
  }
}
