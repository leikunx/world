import { blend, ink, mix, rubber, steel, sides, type Panels, type Point3 } from "./garage-panels";
import type { Section } from "./garage-shell";

const tint = 0x102337;

export function greenhouse(f: Section, panels: Panels) {
  const { d, color, z, deck } = f;
  const { paint, glass, metal } = panels;
  const { screen, header, pillar, back } = d;
  const wagon = d.cabin === "estate";
  const bubble = d.cabin === "canopy";
  const panorama = d.model === "pulsar" || d.model === "solis" || d.model === "coralle";
  const mid = (header + pillar) * 0.5;
  const half = d.four ? 0.719 : bubble ? 0.572 : 0.656;
  function rise(s: number) {
    if (s < header)
      return 1 - Math.max(0, (header - s) / (header - screen)) ** (d.open ? 1.05 : 1.38);
    if (s > pillar) return 1 - Math.max(0, (s - pillar) / (back - pillar)) ** (wagon ? 1.04 : 1.35);
    return 1;
  }
  function top(s: number, u: number): Point3 {
    const v = rise(s);
    const h = (mid - s) / (mid - header);
    const arch = (bubble ? 0.056 : wagon ? 0.012 : 0.029) * Math.min(1, h * h);
    const radius = mix(0.876, half, v);
    const p = deck(s, radius * u);
    const inset = (0.037 * u * u + 0.016 * u ** 6) * v;
    p[1] = mix(p[1] + 0.003, d.height - arch, v) - inset;
    // Curved leading and trailing edges follow the same bow as the deck.
    const corner = Math.max(0, Math.min(1, (s - header) / (pillar - header)));
    p[2] += v * mix(0.047, -0.035, corner) * u * u;
    return p;
  }
  function flank(s: number, v: number, sign: number, inset = 0): Point3 {
    const p = blend(deck(s, sign * 0.876), top(s, sign), v);
    p[0] += sign * (inset + 0.025 * 4 * v * (1 - v) * rise(s));
    return p;
  }
  function screenPanel(start: number, end: number, windscreen: boolean) {
    glass.grid(tint, 16, 8, (u, v) => top(mix(start, end, v), u * 2 - 1));
    for (const sign of sides) {
      const width = windscreen ? 0.063 : wagon ? 0.106 : 0.198;
      paint.grid(color, 2, 8, (u, v) => {
        const p = top(mix(start, end, v), sign * (1 - width * u));
        p[1] += 0.007;
        return p;
      });
      metal.grid(ink, 1, 8, (u, v) => {
        const p = top(mix(start, end, v), sign * (1 - width - u * 0.024));
        p[1] += 0.006;
        return p;
      });
    }
  }
  screenPanel(screen, header, true);
  if (d.open) {
    paint.grid(color, 14, 1, (u, v) => {
      const p = top(mix(header - 0.006, header, v), u * 2 - 1);
      p[1] += 0.009;
      return p;
    });
    for (const sign of sides) {
      paint.grid(color, 8, 1, (u, v) => {
        const p = top(mix(screen, header, u), sign);
        p[0] += sign * 0.015 * v;
        p[1] -= 0.03 * v;
        return p;
      });
    }
    cockpit(f, panels);
    return;
  }
  screenPanel(pillar, back, false);
  (panorama ? glass : paint).grid(panorama ? tint : color, 16, 8, (u, v) =>
    top(mix(header, pillar, v), 2 * u - 1),
  );
  const stations = [screen, header, pillar, back];
  for (const sign of sides) {
    // A pillar, door glass, rear quarter and C pillar meet on shared rails.
    for (let i = 0; i < 3; i++) {
      const start = stations[i]!,
        end = stations[i + 1]!;
      const edge = i === 2 && !wagon ? (bubble ? 0.57 : 0.34) : 0.105;
      const width = (v: number) =>
        i === 0 ? v * 0.14 + 0.024 : i === 1 ? 0.053 : edge * (0.13 + v * 0.87);
      const skin = (u: number, v: number, w: number, inset = 0) => {
        const s = mix(start, end, u);
        return flank(s, v * (1 - width(u)) + w * width(u), sign, inset);
      };
      glass.grid(tint, 8, 5, (u, v) => skin(u, v, 0));
      paint.grid(color, 8, 2, (u, v) => skin(u, 1, v));
      metal.grid(d.four ? steel : ink, 8, 1, (u, v) => skin(u, 0.963 + 0.037 * v, 0, 0.005));
      metal.grid(d.four ? steel : ink, 8, 1, (u, v) =>
        flank(mix(start, end, u), v * 0.036, sign, 0.006),
      );
      if (panorama && i === 1) {
        paint.grid(color, 1, 8, (u, v) => {
          const p = top(mix(header, pillar, v), sign * (1 - u * 0.076));
          p[1] += 0.005;
          return p;
        });
      }
    }
    if (d.four || d.cabin === "coupe") {
      const post = d.four
        ? (Math.max(d.front + (d.radius + 0.091) / d.length + 0.011, screen + 0.01) +
            Math.min(d.rear - (d.radius + 0.091) / d.length - 0.008, pillar + 0.025)) *
          0.5
        : pillar - 0.03;
      metal.grid(ink, 2, 6, (u, v) => flank(post + 0.012 * v + 0.014 * u, v, sign, 0.008));
    }
    if (wagon) {
      metal.grid(ink, 1, 6, (u, v) => flank(pillar - 0.058 + 0.014 * u + 0.019 * v, v, sign, 0.01));
      for (let i = 0; i < 6; i++) {
        const rail = (j: number): Point3 => {
          const p = top(mix(header + 0.034, pillar - 0.018, j / 6), sign * 0.837);
          p[1] += 0.026;
          return p;
        };
        metal.beam(d.model === "cedar" ? rubber : steel, rail(i), rail(i + 1), 0.031, 0.04);
      }
    }
  }
  if (d.aero === "visor") {
    paint.beam(
      color,
      [-half * 0.95, d.height - 0.023, z(pillar) + 0.077],
      [half * 0.95, d.height - 0.023, z(pillar) + 0.077],
      0.196,
      0.034,
    );
  }
  // Close the visible window sill above the shoulder on each side.
  for (const sign of sides) {
    metal.grid(ink, 18, 1, (u, v) => {
      const p = deck(mix(screen, back, u), sign * (0.874 + 0.014 * v));
      p[1] += 0.005;
      return p;
    });
  }
  if (d.cabin === "saloon") {
    glass.grid(tint, 8, 4, (u, v) => {
      const p = top(mix(header + 0.023, pillar - 0.023, v), 1.54 * u - 0.77);
      p[1] += 0.004;
      return p;
    });
  }
  if (d.model === "kestrel" || d.model === "rift") {
    for (const sign of sides)
      metal.grid(d.accent, 2, 8, (u, v) => {
        const p = top(mix(header, pillar, v), sign * (0.038 + 0.125 * u));
        p[1] += 0.006;
        return p;
      });
  }
}

function cockpit(f: Section, { paint, metal, glass }: Panels) {
  const { d, color, deck, span, z } = f;
  const { screen, header, pillar, back } = d;
  const seat = z(pillar) - 0.232;
  const leather =
    d.model === "alba" || d.model === "swift" ? 0x923e26 : d.model === "mist" ? 0xe7d8be : 0x28252d;
  const cowl = f.crown(screen);
  metal.grid(ink, 2, 2, (u, v) => [(u - 0.5) * 1.51, 0.422, z(mix(screen, pillar, v))]);
  for (const sign of sides) {
    // Interior returns, rear bulkhead and dashboard.
    metal.grid(rubber, 16, 2, (u, v) => {
      const p = deck(mix(screen, pillar, u), sign * 0.705);
      return [p[0], mix(0.405, p[1], v), p[2]];
    });
    const bulkhead = sign > 0 ? pillar : screen;
    metal.grid(ink, 14, 2, (u, v) => {
      const p = deck(bulkhead, (u - 0.5) * 1.41);
      return [p[0], mix(0.399, p[1], v), p[2]];
    });
    const x = sign * span(pillar) * 0.361;
    // Seat cushion, side bolsters, adjustable headrest and a visible stitch.
    metal.oval(leather, [x, 0.548, seat - 0.16], 0.244, 0.077, 0.25);
    metal.oval(leather, [x, 0.767, seat], 0.242, 0.287, 0.084);
    for (const edge of sides) {
      metal.oval(leather, [x + edge * 0.185, 0.728, seat - 0.052], 0.06, 0.215, 0.089);
      metal.beam(
        0xb7a698,
        [x + edge * 0.14, 0.61, seat - 0.113],
        [x + edge * 0.14, 0.931, seat - 0.084],
        0.008,
        0.008,
      );
    }
    metal.oval(leather, [x, 1.006, seat + 0.028], 0.139, 0.139, 0.086);
    metal.beam(steel, [x, 0.916, seat + 0.019], [x, 1.001, seat + 0.019], 0.059, 0.025);
    if (d.cabin === "barchetta") {
      paint.grid(color, 12, 12, (u, v) => {
        const width = 0.228 * (1 - v ** 1.3);
        const p = deck(
          mix(pillar, back, v),
          (x + width * Math.sin((u - 0.5) * Math.PI)) / span(mix(pillar, back, v)),
        );
        p[1] += (d.height - 0.053 - f.crown(pillar)) * Math.sqrt(1 - v) * Math.sin(u * Math.PI);
        return p;
      });
      paint.oval(color, [x, f.crown(pillar) + 0.087, z(pillar)], 0.224, 0.181, 0.06);
    } else {
      metal.grid(d.model === "sunbay" ? rubber : steel, 16, 6, (u, v) => {
        const a = Math.PI * u,
          b = Math.PI * 2 * v,
          r = 0.163 + 0.026 * Math.cos(b);
        return [
          x + r * Math.cos(a),
          d.height - 0.198 + r * Math.sin(a),
          z(pillar) + 0.041 + 0.026 * Math.sin(b),
        ];
      });
      for (const edge of sides)
        metal.beam(
          rubber,
          [x + edge * 0.163, f.crown(pillar) - 0.013, z(pillar) + 0.041],
          [x + edge * 0.163, d.height - 0.187, z(pillar) + 0.041],
          0.046,
          0.049,
        );
    }
  }
  metal.oval(rubber, [0, cowl - 0.036, z(screen) + 0.106], 0.681, 0.079, 0.211);
  metal.beam(ink, [0, 0.596, z(header)], [0, 0.596, z(pillar)], 0.177, 0.149);
  metal.grid(ink, 20, 6, (u, v) => {
    const a = Math.PI * 2 * u,
      b = Math.PI * 2 * v,
      r = 0.145 + 0.015 * Math.sin(b);
    return [
      -0.312 + r * Math.cos(a),
      cowl - 0.036 + r * Math.sin(a),
      z(header) + 0.08 + 0.018 * Math.cos(b) - 0.04 * Math.sin(a),
    ];
  });
  metal.beam(
    steel,
    [-0.456, cowl - 0.035, z(header) + 0.081],
    [-0.167, cowl - 0.035, z(header) + 0.081],
    0.018,
    0.035,
  );
  glass.beam(
    0x175677,
    [-0.086, cowl, z(screen) + 0.26],
    [0.086, cowl, z(screen) + 0.26],
    0.021,
    0.123,
  );
}
