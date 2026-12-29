import type { Section } from "./garage-shell";
import {
  ink,
  mix,
  rubber,
  sides,
  steel,
  type Panels,
  type Point3,
  type Surface,
} from "./garage-panels";

const white = 0xe2faff,
  red = 0xf62826;
type Face = (x: number, y: number, depth: number) => Point3;

// Lenses follow the plan curvature of their bumper. Keep the rubber
// gasket, reflector and lit edge on separate depths, including at the corners.
function lenses(at: Face) {
  function strip(
    mat: Surface,
    color: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    thick: number,
    depth = 0.017,
  ) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const steps = Math.max(4, Math.ceil(14 * Math.abs(x2 - x1) + 22 * Math.abs(y2 - y1)));
    mat.grid(color, steps, thick > 0.065 ? 4 : 1, (u, v) =>
      at(
        mix(x1, x2, u) - Math.sin(a) * (v - 0.5) * thick,
        mix(y1, y2, u) + Math.cos(a) * (v - 0.5) * thick,
        depth,
      ),
    );
  }
  function oval(
    mat: Surface,
    color: number,
    x: number,
    y: number,
    rx: number,
    ry: number,
    inner: number,
    depth: number,
  ) {
    mat.grid(color, 22, 1, (u, v) => {
      const a = u * Math.PI * 2,
        r = mix(inner, 1, v);
      return at(x + rx * r * Math.cos(a), y + ry * r * Math.sin(a), depth);
    });
  }
  return { strip, oval };
}

function nose(f: Section, { metal, glass, lights }: Panels) {
  const { d, sill, face, deck } = f;
  const top = d.nose - 0.035,
    base = sill + 0.031;
  const at: Face = (x, y, depth) => face(-1, x, y, depth);
  const { strip, oval } = lenses(at);
  const wide = d.grille === "bridge",
    split = d.grille === "split",
    shield = d.grille === "shield";
  const height = top - base - (d.grille === "slot" ? 0.179 : 0.086);
  const width = shield ? 0.444 : wide ? 0.81 : split ? 0.604 : 0.572;
  if (d.grille === "oval") {
    oval(metal, d.accent, 0, base + height * 0.54, width, height * 0.54, 0, 0.011);
    oval(metal, ink, 0, base + height * 0.54, width - 0.024, height * 0.49, 0, 0.017);
    for (let i = -2; i <= 2; i++) {
      const x = width * Math.sqrt(1 - (i * 0.293) ** 2) * 0.92,
        y = base + height * (0.54 + i * 0.145);
      strip(metal, 0x4a5562, -x, y, x, y, 0.009, 0.021);
    }
  } else {
    function inlet(v: number) {
      const flare = shield
        ? v * 0.33 - 0.23
        : d.grille === "scoop" || split
          ? 0.26 - 0.46 * v
          : 0.205 * v;
      return width * (0.913 + flare - 0.084 * (2 * v - 1) ** 6);
    }
    const surround = d.four || shield ? d.accent : rubber;
    metal.grid(surround, 16, 6, (u, v) =>
      at((u * 2 - 1) * (inlet(v) + 0.015), base - 0.011 + (height + 0.025) * v, 0.009),
    );
    metal.grid(ink, 16, 6, (u, v) => at((u * 2 - 1) * inlet(v), base + height * v, 0.014));
    if (shield || split) {
      for (let i = -6; i <= 6; i++) {
        metal.grid(shield ? steel : 0x394353, 1, 6, (u, v) =>
          at(i * inlet(v) * 0.145 + (u - 0.5) * 0.012, base + height * v, 0.019),
        );
      }
      if (split)
        metal.grid(f.color, 2, 3, (u, v) =>
          at((u - 0.5) * (0.053 + 0.128 * v), base + height * v, 0.024),
        );
    } else {
      for (let i = 1; i <= 3; i++) {
        const x = inlet(i / 4) * 0.975;
        strip(
          metal,
          wide ? 0x657380 : 0x394353,
          -x,
          base + (height * i) / 4,
          x,
          base + (height * i) / 4,
          0.011,
          0.019,
        );
      }
    }
  }
  if (d.electric) strip(lights, 0xc6ebff, -0.61, top - 0.025, 0.61, top - 0.025, 0.019);
  for (const side of sides) {
    const front: Face = (x, y, depth) => at(x * side, y, depth);
    const { strip: line, oval: disc } = lenses(front);
    // Corner ducts below the headlamps.
    if (!wide) {
      const maxY = Math.max(base + 0.083, top - 0.153);
      metal.grid(ink, 5, 3, (u, v) =>
        front(mix(0.656 + 0.068 * v, 0.954 - 0.025 * v, u), mix(base, maxY, v), 0.011),
      );
      for (let i = 1; i <= 2; i++) {
        const y = mix(base, maxY, i / 3);
        line(metal, 0x4b555f, 0.711, y, 0.937, y, 0.011, 0.018);
      }
    }
    const y = top - 0.051;
    const led = (x1: number, y1: number, x2: number, y2: number, w = 0.024) => {
      line(metal, ink, x1, y1, x2, y2, w + 0.048, 0.014);
      line(lights, white, x1, y1, x2, y2, w, 0.025);
    };
    if (d.lights === "halo" || d.lights === "pod") {
      const dual = d.lights === "pod";
      for (const x of dual ? [0.645, 0.858] : [0.761]) {
        const r = dual ? 0.072 : 0.102;
        const h = y - 0.014;
        disc(metal, ink, x, h, r * 1.39, r * 1.098, 0, 0.014);
        disc(metal, steel, x, h, r * 1.245, r, 0.76, 0.017);
        disc(glass, 0x1d4056, x, h, r * 1.048, r * 0.831, 0, 0.022);
        disc(lights, white, x, h, r * 1.035, r * 0.835, 0.771, 0.028);
        disc(lights, 0x91c6f1, x, h, r * 0.47, r * 0.38, 0, 0.031);
      }
    } else if (d.lights === "cascade") {
      for (let i = 0; i < 3; i++)
        led(0.51 + i * 0.151, y - 0.048, 0.643 + i * 0.151, y + 0.021, 0.031);
    } else if (d.lights === "vertical") {
      led(0.795, y + 0.021, 0.834, y - 0.156, 0.041);
      led(0.882, y + 0.009, 0.926, y - 0.123, 0.024);
      led(0.561, y + 0.011, 0.799, y + 0.021, 0.019);
    } else if (d.lights === "fork") {
      led(0.502, y - 0.041, 0.737, y - 0.018);
      led(0.727, y - 0.018, 0.958, y + 0.043);
      led(0.727, y - 0.018, 0.924, y - 0.091, 0.021);
    } else if (d.lights === "sabre") {
      led(0.433, y - 0.065, 0.948, y + 0.018, 0.035);
      led(0.942, y + 0.023, 0.828, y - 0.112, 0.018);
    } else {
      led(0.488, y, 0.939, y + 0.014, d.lights === "blade" ? 0.046 : 0.02);
      if (d.lights === "brow") led(0.6, y - 0.056, 0.911, y - 0.054, 0.022);
    }
    // The top of the lamp wraps onto the wing. The inset beside it is a
    // separate stamped bonnet vent on the low, mid-engine cars.
    if (!d.four && d.lights !== "halo") {
      for (const lit of [false, true])
        (lit ? lights : glass).grid(lit ? white : 0x111e2a, 5, 5, (u, v) => {
          const reach = d.lights === "sabre" ? 0.147 : d.lights === "fork" ? 0.113 : 0.066;
          const p = deck(
            0.006 + reach * v,
            side * (0.876 - 0.062 * v - u * (lit ? 0.018 : 0.218) * (1 - 0.894 * v)),
          );
          p[1] += lit ? 0.012 : 0.006;
          return p;
        });
    }
    if (d.cabin === "canopy" || d.aero === "plane") {
      metal.grid(ink, 4, 6, (u, v) => {
        const p = deck(0.104 + 0.106 * v, side * (0.24 + 0.085 * v + u * (0.211 - 0.135 * v)));
        p[1] += 0.007;
        return p;
      });
    }
    if (d.model === "kestrel" || d.model === "rift") {
      metal.grid(d.accent, 2, 14, (u, v) => {
        const p = deck(mix(0.004, d.screen, v), side * (0.034 + 0.096 * u));
        p[1] += 0.005;
        return p;
      });
    }
  }
  // A small diamond between the grilles.
  metal.grid(steel, 2, 2, (u, v) =>
    at((u - 0.5) * (0.081 - 0.075 * Math.abs(2 * v - 1)), top - 0.042 + v * 0.053, 0.027),
  );
}

function stern(f: Section, { lights, stop, metal }: Panels) {
  const { d, sill, face } = f;
  const y = d.stern - 0.127;
  const at: Face = (x, h, depth) => face(1, x, h, depth);
  const { strip } = lenses(at);
  const full = d.tail === "ribbon" || d.tail === "arrow" || d.tail === "bars";
  if (full) {
    strip(metal, ink, -0.973, y, 0.973, y, 0.13, 0.011);
    strip(lights, red, -0.955, y + 0.027, 0.955, y + 0.027, 0.018, 0.021);
  }
  // Lower diffuser is independent of the stop lamps. Keep space between
  // its fins, the plate and each pair of exhaust finishers.
  const pipes = d.aero === "plane" || d.aero === "keel";
  const sport = d.cabin === "canopy" || d.cabin === "barchetta" || pipes;
  const diffuser = (u: number, v: number, depth = 0) => {
    const x = (2 * u - 1) * (0.96 - (sport ? 0.136 : 0.19) * v ** 2);
    const lip = sport ? 0.203 : 0.129;
    const height = lip * (0.716 + 0.284 * Math.min(1, x * x * 3.38));
    return at(x, sill - 0.029 + v * height, 0.011 + depth + 0.019 * (1 - v));
  };
  metal.grid(ink, 24, 5, (u, v) => diffuser(u, v));
  metal.grid(d.four ? steel : rubber, 24, 2, (u, v) => diffuser(u, 0.93 + 0.1 * v, 0.007));
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.154;
    const u = x * 0.5 + 0.5;
    for (const sign of sides)
      metal.grid(sign === 1 ? rubber : 0x38414b, 1, 4, (a, b) => {
        const p = diffuser(u + sign * 0.004, b * 0.916, 0.006);
        p[2] += a * (1 - b * 0.67) * 0.052;
        return p;
      });
  }
  for (const sign of sides) {
    const side: Face = (x, h, depth) => at(x * sign, h, depth);
    const { strip: line, oval } = lenses(side);
    function brake(a: number, b: number, c: number, e: number, w = 0.034) {
      line(metal, ink, a, b, c, e, w + 0.047, 0.015);
      line(lights, 0x9f111c, a, b, c, e, w + 0.016, 0.023);
      line(stop, 0xffffff, a, b, c, e, w, 0.029);
    }
    if (d.tail === "rings" || d.tail === "ellipse") {
      const ring = d.tail === "rings";
      for (const x of ring ? [0.517, 0.816] : [0.68]) {
        const rx = ring ? 0.14 : 0.278,
          ry = ring ? 0.095 : 0.082;
        oval(metal, ink, x, y, rx, ry, 0, 0.014);
        oval(lights, red, x, y, rx * 0.85, ry * 0.849, 0.87, 0.018);
        oval(stop, 0xffffff, x, y, rx * 0.722, ry * 0.722, 0.546, 0.025);
      }
    } else if (d.tail === "ladder" || d.tail === "slash") {
      for (let j = 0; j < 3; j++) {
        if (d.tail === "ladder")
          brake(0.676 + j * 0.054, y + 0.034 - j * 0.065, 0.953, y + 0.034 - j * 0.065, 0.026);
        else brake(0.437 + j * 0.166, y - 0.08, 0.597 + j * 0.166, y + 0.049, 0.046);
      }
    } else if (d.tail === "arrow") {
      brake(0.436, y, 0.878, y + 0.057);
      brake(0.436, y, 0.95, y - 0.066, 0.024);
    } else if (d.tail === "bars" || d.tail === "twin") {
      brake(0.421, y + 0.034, 0.942, y + 0.037);
      brake(d.tail === "bars" ? 0.267 : 0.541, y - 0.04, 0.942, y - 0.043, 0.028);
      if (d.tail === "twin") brake(0.938, y + 0.044, 0.938, y - 0.046);
    } else {
      brake(0.523, y - 0.02, 0.936, y - 0.01, 0.034);
    }
    // A shallow return below the lamps and a separate reflector in the
    // bumper keep the rear legible in a straight following view.
    const crease = d.stern - 0.241;
    line(metal, rubber, 0.329, crease - 0.015, 0.89, crease, 0.008, 0.008);
    line(metal, rubber, 0.89, crease, 0.957, crease + 0.024, 0.009, 0.008);
    if (sport) {
      metal.grid(ink, 6, 4, (u, v) =>
        side(
          mix(0.637 + 0.1 * v, 0.947 - 0.042 * v, u),
          mix(sill + 0.18, crease - 0.017, v),
          0.007,
        ),
      );
      for (let i = 0; i < 3; i++) {
        const v = (i + 0.5) / 3,
          h = mix(sill + 0.18, crease - 0.017, v);
        line(metal, 0x444d55, 0.653 + 0.1 * v, h, 0.924 - 0.04 * v, h + 0.005, 0.014, 0.018);
      }
    }
    line(lights, 0xe62b2c, sport ? 0.63 : 0.75, sill + 0.173, 0.942, sill + 0.193, 0.021, 0.026);
    if (!d.electric) {
      for (const x of pipes ? [0.578, 0.764] : [0.694]) {
        const cx = side(x, sill + 0.072, 0.02)[0],
          rx = pipes ? 0.055 : 0.081,
          ry = pipes ? 0.049 : 0.056;
        const lip = side(x, sill + 0.134, 0.048)[2];
        const point = (r: number, u: number, z: number): Point3 => [
          cx + rx * r * Math.cos(Math.PI * 2 * u),
          sill + 0.066 + ry * r * Math.sin(Math.PI * 2 * u),
          z,
        ];
        metal.grid(0x606871, 16, 1, (u, v) => point(1, u, lip - 0.117 * (1 - v)));
        metal.grid(steel, 16, 1, (u, v) => point(0.768 + 0.232 * v, u, lip));
        metal.grid(0x0a0e14, 16, 1, (u, v) => point(0.77 * v, u, lip - 0.027 * (1 - v)));
      }
    }
  }
}

function spoilers(f: Section, { metal, paint, stop }: Panels) {
  const { d, deck, z, color } = f;
  if (d.aero === "plane" || d.aero === "foil") {
    const high = d.aero === "plane",
      level = Math.min(d.height - 0.071, d.stern + (high ? 0.316 : 0.197));
    const w = d.width * (high ? 0.488 : 0.405),
      tail = z(0.947);
    // Closed, cambered wing section. Both skins meet along the trailing
    // edge and return to a rounded leading edge.
    const wing = (u: number, v: number, sign: number): Point3 => [
      (2 * u - 1) * w,
      level + 0.041 * v + (u - 0.5) ** 2 * 0.074 + sign * 0.017 * Math.sin(Math.PI * Math.sqrt(v)),
      tail + (v - 0.5) * 0.221 + (u - 0.5) ** 2 * 0.052,
    ];
    for (const edge of sides) metal.grid(rubber, 16, 6, (u, v) => wing(u, v, edge));
    metal.grid(
      high ? color : d.accent,
      16,
      1,
      (u, v) => wing(u, 0.861 + 0.114 * v, 1).map((x, i) => (i === 1 ? x + 0.003 : x)) as Point3,
    );
    for (const sign of sides) {
      const base = deck(0.901, sign * 0.438);
      metal.beam(ink, base, [sign * 0.401, level + 0.03, tail], 0.044, 0.103);
      (high ? paint : metal).beam(
        high ? color : d.accent,
        [sign * w, level + 0.003, tail - 0.116],
        [sign * w, level + 0.044, tail + 0.115],
        0.02,
        high ? 0.147 : 0.074,
      );
    }
    stop.beam(
      0xffffff,
      [-0.22, level + 0.03, tail + 0.107],
      [0.22, level + 0.03, tail + 0.107],
      0.018,
      0.016,
    );
  } else if (d.aero === "lip" || d.aero === "keel") {
    const lip = d.aero === "lip";
    (lip ? paint : metal).grid(lip ? color : rubber, 16, 4, (u, v) => {
      const p = deck(0.958 + 0.041 * v, (u - 0.5) * 1.783);
      p[1] += 0.005 + 0.051 * v;
      return p;
    });
    (lip ? paint : metal).grid(lip ? color : rubber, 16, 2, (u, v) => {
      const p = deck(0.999, (u - 0.5) * 1.783);
      p[1] += 0.056 * v;
      return p;
    });
  }
  if (d.cabin === "canopy" || d.aero === "plane") {
    for (let j = 0; j < 4; j++)
      metal.grid(ink, 12, 1, (u, v) => {
        const p = deck(mix(d.back + 0.012, 0.924, (j + 0.64 * v) / 4), (u - 0.5) * 1.014);
        p[1] += 0.006 + 0.013 * v;
        return p;
      });
  }
}

// A flat licence plate on a curved nose needs a solid plinth. Return
// the four edges to the same contour used by the inlets and stop lights.
function registration(f: Section, { metal, paint, lights }: Panels) {
  for (const end of sides) {
    const { y, z, width, height } = f.plateSeat(end);
    const w = width / 2 + 0.012,
      h = height / 2 + 0.012;
    const point = (a: number, b: number): Point3 => [a * w, y + h * b, z - end * 0.004];
    const back = (a: number, b: number): Point3 => {
      const base = f.face(end, 1, y + b * h)[0];
      return f.face(end, (a * (w + 0.028)) / base, y + b * (h + 0.022), -0.009);
    };
    metal.quad(ink, point(-1, -1), point(1, -1), point(1, 1), point(-1, 1));
    for (const sign of sides) {
      const skin = end === 1 ? paint : metal,
        color = end === 1 ? f.color : rubber;
      skin.grid(color, 8, 1, (u, v) => (v ? back(u * 2 - 1, sign) : point(u * 2 - 1, sign)));
      skin.grid(color, 1, 4, (u, v) => (u ? back(sign, v * 2 - 1) : point(sign, v * 2 - 1)));
    }
    if (end === 1) {
      const bright = f.d.four ? steel : rubber;
      metal.beam(
        bright,
        [-w - 0.052, y + h + 0.008, z],
        [w + 0.052, y + h + 0.008, z],
        0.023,
        0.021,
      );
      for (const sign of sides) {
        const x = sign * 0.17;
        lights.beam(
          0xfff4d3,
          [x - 0.023, y + h + 0.002, z + 0.012],
          [x + 0.023, y + h + 0.002, z + 0.012],
          0.006,
          0.007,
        );
      }
    }
  }
}
export function trim(f: Section, panels: Panels) {
  registration(f, panels);
  nose(f, panels);
  stern(f, panels);
  spoilers(f, panels);
}
