import type { Design } from "./garage-design";
import { blend, ink, mix, rubber, sides, steel, type Panels, type Point3 } from "./garage-panels";

// Longitudinal sections share the same edge coordinates with the lamp
// housings, seams and glass. Dimensions are in game metres, nose at -Z.
export function section(d: Design) {
  const { length, width, nose, waist, stern, flare, radius, front, rear } = d;
  const color = Number.parseInt(d.color.slice(1), 16);
  const sill = d.four ? 0.183 : d.cabin === "canopy" ? 0.139 : 0.157;
  // Bumpers return under the car and meet the bonnet at a second, softer
  // radius. Use the same profile at the wing seam and for trim on the face.
  const coupe = d.cabin === "canopy",
    round = d.grille === "oval";
  const pinch = (v: number) =>
    0.068 * Math.max(0, 1 - v * 2.1) ** 2 - 0.035 * Math.sin(v * Math.PI);
  const endWeight = (s: number) => (1 - s) ** 9 + s ** 9;
  function z(s: number, p = 0, v = 1) {
    const bottom = Math.max(0, 1 - v * 2.94) ** 2;
    const brow = Math.max(0, (v - 0.51) / 0.49) ** 2;
    const line = Math.exp(-(((v - 0.655) * 7.8) ** 2));
    const curve = p * p * (0.062 + flare * 0.47) + p ** 6 * (round ? 0.131 : 0.099);
    const nose =
      curve + (coupe ? 0.111 : 0.077) * bottom + (round ? 0.087 : 0.062) * brow + 0.009 * line;
    const tail =
      curve * (d.four ? 0.86 : 1) +
      (coupe ? 0.123 : 0.088) * bottom +
      (d.four ? 0.066 : 0.045) * brow +
      (0.017 + flare * 0.094) * line;
    // Do not move tyre centres or suspension with the bumper.
    const end = s < 0.5 ? (1 - s) ** 9 * nose : -(s ** 9) * tail;
    const middle = Math.max(0, 1 - Math.min(s, 1 - s) * 4);
    return (s - 0.5) * length + end * middle * (2 - middle);
  }
  const swell = (s: number) =>
    Math.exp(-((s - front) ** 2) / 0.012) + Math.exp(-((s - rear) ** 2) / 0.014);
  const span = (s: number) =>
    width *
    0.5 *
    (1 -
      flare * 0.43 * Math.max(0, 1 - swell(s)) -
      (0.045 + flare * 0.66) * (1 - s) ** 10 -
      (0.015 + flare * 0.22) * s ** 11);
  function crown(s: number) {
    const bonnet = nose + (waist - nose) * (1 - Math.max(0, 1 - s / d.screen) ** 1.78);
    const rise = Math.max(0, (s - d.screen) / (1 - d.screen));
    return bonnet + (stern - waist) * rise + (0.02 + flare * 0.21) * Math.sin(Math.PI * rise);
  }
  function deck(s: number, p: number): Point3 {
    const bulge = swell(s);
    const shoulder = Math.max(0, (radius * 2 + 0.129 - crown(s)) * bulge) + flare * bulge * 0.19;
    const t = Math.abs(p) / 0.95;
    const y =
      crown(s) +
      shoulder * (2 * t * t - t ** 4) -
      0.026 * t ** 4 +
      (0.014 + flare * 0.08) * Math.exp(-(((t - 0.77) * 9) ** 2)) * (1 - s ** 6);
    return [p * span(s), y, z(s, p)];
  }
  function arch(s: number) {
    const distance = Math.min(Math.abs(z(s, 0.95) - z(front)), Math.abs(z(s, 0.95) - z(rear)));
    const r = radius + 0.055;
    if (distance >= r + 0.008) return sill;
    if (distance >= r) return mix(radius, sill, (distance - r) / 0.008);
    return radius + Math.sqrt(r * r - distance * distance);
  }
  function side(s: number, v: number, sign: number, lift = 0): Point3 {
    const y = deck(s, 0.95)[1],
      base = arch(s);
    const flare = Math.min(1, (base - sill) * 6);
    const w = 0.95 + Math.sin(Math.PI * v) * 0.042 + 0.012 * Math.sin(3 * Math.PI * v);
    const foot = (0.056 - 0.078 * flare) * Math.max(0, 1 - 4 * v);
    const x = span(s) * (w - foot) + lift;
    const edge = 0.95 * span(s) * (1 - pinch(v)) + lift;
    return [sign * mix(x, edge, endWeight(s)), mix(base, y, v), z(s, 0.95, v)];
  }
  function face(end: -1 | 1, p: number, y: number, out = 0): Point3 {
    const s = end === 1 ? 1 : 0;
    const v = Math.max(0, Math.min(1, (y - sill) / (deck(s, p * 0.95)[1] - sill)));
    return [span(s) * p * 0.95 * (1 - pinch(v)), y, z(s, p * 0.95, v) + end * out];
  }
  function plateSeat(end: -1 | 1) {
    const y = end === -1 ? sill + 0.114 : Math.min(d.stern - 0.291, sill + 0.282);
    // The flat plate remains proud of the curved panel and its surround.
    return { y, z: end * (length / 2 + (end === -1 ? 0.036 : 0.009)), width: 0.464, height: 0.139 };
  }
  return { d, color, sill, span, crown, deck, side, face, z, arch, plateSeat };
}
export type Section = ReturnType<typeof section>;

export function shell(f: Section, { paint, metal }: Panels) {
  const { d, color, sill, deck, side, face, z, span } = f;
  const cuts = new Set<number>([d.screen, d.header, d.back, d.pillar]);
  for (let i = 0; i <= 32; i++) cuts.add(i / 32);
  // Tailor the bottom edge of the body to the tyre. Extra stations at
  // each jamb keep the vertical return separate from the circular lip.
  for (const axle of [d.front, d.rear]) {
    for (let i = -9; i <= 9; i++)
      cuts.add(axle + ((d.radius + 0.055) * Math.sin((i * Math.PI) / 18)) / d.length);
    for (const sign of sides) {
      for (const gap of [0.057, 0.064, 0.079])
        cuts.add(axle + (sign * (d.radius + gap)) / d.length);
    }
  }
  const stations = [...cuts].sort((a, b) => a - b);
  for (const sign of sides) {
    const steps = stations.length - 1;
    paint.grid(color, steps, 12, (_, v, i) => side(stations[i]!, v, sign));
    metal.grid(rubber, steps, 1, (_, v, i) => {
      const s = stations[i]!,
        p = side(s, 0, sign);
      if (!v) return p;
      return [sign * span(s) * 0.54, p[1] - 0.024, p[2]];
    });
    // Return into a recessed, dark wheel tub, never a painted panel across the wheel.
    metal.grid(ink, steps, 1, (_, v, i) => {
      const s = stations[i]!,
        p = side(s, 0, sign);
      return [sign * span(s) * 0.54, v ? p[1] - 0.024 : sill - 0.035, p[2]];
    });
    const rim = stations.filter((s) => f.arch(s) > sill);
    for (const axle of [d.front, d.rear]) {
      const points = rim.filter((s) => Math.abs(s - axle) < 0.16);
      paint.grid(color, points.length - 1, 2, (_, v, i) => {
        const s = points[i]!;
        return side(
          s,
          Math.min(0.85, (v * 0.027) / Math.max(0.03, deck(s, 0.95)[1] - f.arch(s))),
          sign,
          0.004 + 0.01 * Math.sin(Math.PI * v),
        );
      });
    }
    // On a spider, leave a real aperture for the seats and dashboard.
    const pieces = d.open
      ? ([
          [0, d.screen, 0],
          [d.screen, d.pillar, 0.705],
          [d.pillar, 1, 0],
        ] as const)
      : ([[0, 1, 0]] as const);
    for (const [start, end, inside] of pieces) {
      const segment = stations.filter((s) => s >= start && s <= end);
      paint.grid(color, segment.length - 1, inside ? 3 : 12, (_, v, i) =>
        deck(segment[i]!, sign * mix(inside, 0.95, v)),
      );
    }
    // Joint between hood and fender.
    metal.grid(ink, 12, 1, (u, v) => {
      const s = mix(0.029, d.screen, u);
      const p = deck(s, sign * (0.54 + 0.19 * u + 0.006 * v));
      p[1] += 0.003;
      return p;
    });
    const start = d.front + (d.radius + 0.095) / d.length;
    const end = d.rear - (d.radius + 0.095) / d.length;
    metal.grid(rubber, 12, 3, (u, v) => {
      const s = mix(start, end, u);
      return [
        sign * span(s) * (0.87 + 0.128 * Math.sin(Math.PI * v)),
        sill - 0.044 + v * 0.079,
        z(s, 0.95),
      ];
    });
    if (d.flank === "chrome" || d.flank === "blade" || d.flank === "slash") {
      metal.grid(d.accent, 12, 1, (u, v) => {
        const s = mix(start, end, u);
        return [sign * span(s) * 0.998, sill - 0.014 + v * 0.019, z(s, 0.95)];
      });
    }
    // Match the side and deck grid spacing to avoid cracks in the highlights.
    paint.grid(color, 24, 12, (u, v) => {
      const a = u * 2 - 1;
      return face(sign, a, mix(sill, deck(sign > 0 ? 1 : 0, a * 0.95)[1], v));
    });
    metal.grid(rubber, 24, 4, (u, v) =>
      face(sign, u * 2 - 1, sill - 0.04 + v * 0.066, 0.012 + 0.073 * Math.sin(Math.PI * v)),
    );
    metal.grid(ink, 24, 1, (u, v) => {
      const a = u * 2 - 1;
      const end = face(sign, a, sill - 0.04, 0.012);
      return blend(end, [a * d.width * 0.25, sill - 0.035, 0], v);
    });
  }
}

export function sideTrim(f: Section, { metal, paint, glass, lights }: Panels) {
  const { d, side, color, deck, z, span } = f;
  const front = d.front + (d.radius + 0.091) / d.length;
  const rear = d.rear - (d.radius + 0.091) / d.length;
  for (const sign of sides) {
    const at = (s: number, v: number, lift = 0.007) => side(s, v, sign, lift);
    const jamb = (s: number, lean: number) => {
      metal.grid(ink, 1, 10, (u, v) => at(s + lean * (1 - v) + u * 0.0016, 0.039 + 0.961 * v));
    };
    const a = Math.max(front + 0.011, d.screen + 0.01),
      b = Math.min(d.pillar + 0.025, rear - 0.008);
    jamb(a, -0.009);
    jamb(b, -0.018);
    if (d.four) jamb((a + b) * 0.5, -0.004);
    for (const s of d.four ? [(a + b) * 0.5 - 0.032, b - 0.032] : [b - 0.04]) {
      metal.grid(ink, 4, 1, (u, v) => at(s + (u - 0.5) * 0.042, 0.735 + 0.05 * v));
      metal.grid(d.four ? steel : rubber, 4, 1, (u, v) =>
        at(s + (u - 0.5) * 0.036, 0.753 + 0.022 * v, 0.012),
      );
    }
    if (d.flank === "gill" || d.flank === "fin") {
      const fin = d.flank === "fin";
      metal.grid(ink, 5, 5, (u, v) =>
        at(front + 0.006 + u * (fin ? 0.126 : 0.065) + 0.011 * v, 0.42 + 0.268 * v),
      );
      const count = fin ? 2 : 3;
      for (let i = 0; i < count; i++) {
        metal.grid(d.accent, 4, 1, (u, v) =>
          at(
            front + 0.009 + u * (fin ? 0.12 : 0.062) + 0.003 * i,
            0.449 + i * (fin ? 0.133 : 0.082) + v * 0.024,
            0.015,
          ),
        );
      }
    } else if (d.flank === "chrome") {
      metal.grid(steel, 22, 1, (u, v) => at(mix(front, rear, u), 0.825 + 0.014 * v + 0.038 * u));
    } else {
      const tall = d.flank === "scoop";
      const start = rear - (tall ? 0.139 : 0.107);
      metal.grid(ink, 6, 6, (u, v) =>
        at(
          mix(start + 0.062 * v, rear - 0.007, u),
          0.13 + v * (tall ? 0.64 : 0.4) * (0.35 + 0.65 * u),
        ),
      );
      metal.grid(d.accent, 6, 1, (u, v) =>
        at(
          mix(start + 0.062, rear - 0.007, u),
          0.13 + (tall ? 0.64 : 0.4) * (0.35 + 0.65 * u) + v * 0.039,
          0.015,
        ),
      );
    }
    const m = d.screen + 0.047,
      base = deck(m, sign * 0.881);
    const x = sign * (span(m) + 0.105),
      y = base[1] + 0.103,
      depth = z(m, 0.94);
    metal.beam(rubber, base, [x, y, depth], 0.041, 0.044);
    paint.oval(color, [x, y, depth], 0.114, 0.057, 0.092);
    glass.oval(0x486078, [x, y, depth + 0.055], 0.092, 0.043, 0.044);
    lights.beam(
      0xffdb9c,
      [x - sign * 0.062, y - 0.015, depth - 0.078],
      [x + sign * 0.064, y - 0.015, depth - 0.078],
      0.011,
      0.009,
    );
  }
}
