import * as T from "three";
import { enamel } from "./details";
import { bonnet, bumper, flank, panels, shell, steps, type Finish } from "./gt3-body";
import type { Panels, Point } from "./sport-panels";
export { gt3Wheels as wheels } from "./gt3-body";

const { lerp } = T.MathUtils;
const tau = Math.PI * 2;

function headlight(s: Finish, side: number) {
  // Nest the oval bezels in the raised wings. Each lamp has its own
  // reflector, projector and four small running lights around the lens.
  const lens = (u: number, v: number, h: number) =>
    bonnet(side * 0.667 + u * 0.149, -1.893 + v * 0.185, h);
  function ring(finish: Panels, r1: number, r2: number, h: number, h2 = h, x = 0, y = 0) {
    finish.grid(
      [
        [r1, h],
        [r2, h2],
      ].map(([r, z]) =>
        steps(r1 < 0.2 ? 12 : 40).map((t) =>
          lens(x + r! * Math.cos(tau * t), y + r! * Math.sin(tau * t), z!),
        ),
      ),
    );
  }
  ring(s.liner, 1.08, 1.01, 0.004, 0.013);
  ring(s.alloy, 1.01, 0.964, 0.013, 0.018);
  ring(s.liner, 0.964, 0.877, 0.018, 0.022);
  ring(s.led, 0.877, 0.834, 0.022);
  ring(s.carbon, 0.834, 0.72, 0.022, 0.03);
  ring(s.liner, 0.72, 0.31, 0.03, 0.042);
  ring(s.alloy, 0.31, 0.257, 0.042, 0.045);
  ring(s.glass, 0.257, 0.02, 0.045, 0.056);
  for (const x of [-0.416, 0.416])
    for (const y of [-0.405, 0.405]) ring(s.led, 0.105, 0.001, 0.044, 0.048, x, y);
}

// Bumper mouldings are parameterised on the curve, so even the thin
// daytime lights wrap around both front corners.
function band(
  finish: Panels,
  rear: boolean,
  x1: number,
  x2: number,
  top: number,
  bottom: number,
  lift: number,
  taper = 0,
  slope = 0,
) {
  const n = Math.ceil(Math.abs(x2 - x1) * 24);
  finish.grid(
    [0, 1].map((v) =>
      steps(n).map((t) => {
        const x = lerp(x1 + taper * v, x2 - taper * v, t);
        return bumper(x, lerp(top, bottom, v) + t * slope, rear, lift);
      }),
    ),
    x2 > x1 !== rear,
  );
}

function nose(s: Finish) {
  band(s.carbon, false, -0.829, 0.829, 0.167, 0.098, 0.019, 0.008);
  band(s.liner, false, -0.727, 0.727, 0.356, 0.139, 0.018, -0.059);
  band(s.carbon, false, -0.552, 0.552, 0.29, 0.146, 0.019, 0.026);
  band(s.liner, false, -0.521, 0.521, 0.276, 0.159, 0.023, 0.027);
  for (let i = 0; i < 4; i++) {
    const y = 0.176 + i * 0.026;
    band(s.carbon, false, -0.488 - i * 0.007, 0.488 + i * 0.007, y, y - 0.006, 0.026);
  }
  for (const side of [-1, 1]) {
    headlight(s, side);
    const x = (v: number) => side * v;
    // The front apron wraps around the oil coolers. Recess the slats
    // behind the outer trim without cutting holes in the wheel liners.
    band(s.carbon, false, x(0.534), x(0.756), 0.35, 0.144, 0.024, -side * 0.023);
    band(s.liner, false, x(0.556), x(0.728), 0.335, 0.166, 0.032, -side * 0.018);
    for (const y of [0.204, 0.248, 0.292])
      band(s.carbon, false, x(0.549), x(0.734), y, y - 0.012, 0.039, 0, 0.009);
    band(s.liner, false, x(0.485), x(0.742), 0.387, 0.341, 0.022, 0, 0.012);
    band(s.led, false, x(0.503), x(0.726), 0.378, 0.363, 0.026, 0, 0.011);
    // Twin recessed bonnet outlets and the hood shut line.
    for (const [panel, offset, drop] of [
      [s.carbon, 0.018, 0.006],
      [s.liner, 0, 0.01],
    ] as const)
      panel.grid(
        steps(5).map((v) =>
          steps(9).map((u) =>
            bonnet(
              x(lerp(0.083 - offset, 0.332 + offset, u) + 0.043 * v),
              -2.136 + v * (0.085 + offset) + 0.018 * u,
              drop + v * 0.011,
            ),
          ),
        ),
        side < 0,
      );
    s.carbon.grid(
      steps(27).map((t) =>
        [0, 0.005].map((d) => bonnet(x(lerp(0.397, 0.583, t) + d), lerp(-2.157, -0.956, t), 0.005)),
      ),
      side < 0,
    );
    s.liner.grid(
      steps(8).map((t) =>
        [0, 0.018].map((d) => flank(side, 0.587 + d + 0.028 * t, lerp(-1.862, -1.575, t), 0.005)),
      ),
      side > 0,
    );
  }
}

function wing(s: Finish) {
  // The pylons hook over the top of the aerofoil. The lower face is
  // uninterrupted and has a shallow camber between the two end plates.
  const cross = [
    [1.912, 1.139],
    [1.962, 1.153],
    [2.062, 1.159],
    [2.211, 1.181],
    [2.212, 1.166],
    [2.074, 1.134],
    [1.981, 1.124],
    [1.912, 1.129],
    [1.912, 1.139],
  ] as const;
  const span = steps(28).map((t) => 2 * t - 1);
  const rows = span.map((u) =>
    cross.map(([z, y]): Point => [u * 0.878, y + 0.013 * u * u, z + 0.031 * u * u]),
  );
  s.paint.grid(
    rows.map((row) => row.slice(0, 4)),
    true,
  );
  s.carbon.grid(
    rows.map((row) => row.slice(3)),
    true,
  );
  for (const side of [-1, 1]) {
    const fin = (x: number, path: [number, number][], width: number) =>
      s.carbon.solid(
        path.map(([z, y]): Point => [x * side, y, z]),
        [side * width, 0, 0],
      );
    fin(
      0.417,
      [
        [1.633, 0.932],
        [1.697, 0.922],
        [1.892, 1.139],
        [1.938, 1.159],
        [2.055, 1.168],
        [2.047, 1.194],
        [1.91, 1.193],
        [1.859, 1.177],
      ],
      0.038,
    );
    fin(
      0.417,
      [
        [1.694, 0.932],
        [1.785, 0.908],
        [1.9, 1.077],
        [1.9, 1.155],
        [1.874, 1.143],
        [1.855, 1.106],
        [1.775, 0.987],
      ],
      0.038,
    );
    fin(
      0.872,
      [
        [1.88, 1.146],
        [1.93, 1.196],
        [2.205, 1.206],
        [2.252, 1.188],
        [2.229, 1.096],
        [2.157, 1.073],
        [1.982, 1.084],
      ],
      0.016,
    );
  }
}

function tail(s: Finish) {
  wing(s);
  // Slats below the rear glass and the recessed centre stop lamp.
  for (let i = -12; i <= 12; i++) {
    const x = i * 0.041;
    s.carbon.grid(
      steps(5).map((t) =>
        [x - 0.009, x + 0.009].map((u) => bonnet(u, lerp(1.592, 1.89, t), 0.011)),
      ),
    );
  }
  s.brake.grid([1.642, 1.673].map((z) => steps(10).map((t) => bonnet(0.44 * (t - 0.5), z, 0.021))));
  const span = steps(36).map((t) => t * 2 - 1);
  const lip = span.map(
    (t) =>
      [
        [0.66 * t, 0.842 - 0.023 * t * t, 1.905 - 0.061 * t * t],
        [0.717 * t, 0.903 - 0.034 * t * t, 2.084 - 0.089 * t * t],
        [0.73 * t, 0.91 - 0.033 * t * t, 2.165 - 0.095 * t * t],
        [0.73 * t, 0.888 - 0.035 * t * t, 2.167 - 0.095 * t * t],
        [0.695 * t, 0.796 - 0.023 * t * t, 2.116 - 0.081 * t * t],
      ] as Point[],
  );
  s.paint.grid(lip, true);
  s.paint.face(lip[0]!, [-1, 0, 0]);
  s.paint.face(lip.at(-1)!, [1, 0, 0]);
  s.liner.grid(
    [0, 1].map((v) =>
      span.map(
        (t) =>
          [
            t * (0.464 + v * 0.032),
            0.881 - 0.044 * v - 0.014 * t * t,
            2.172 - v * 0.009 - 0.045 * t * t,
          ] as Point,
      ),
    ),
  );
  for (const side of [-1, 1]) {
    // Red outer segments, smoked lower housings and separate stop lamps.
    const x = (v: number) => side * v;
    band(s.liner, true, x(0.365), x(0.809), 0.745, 0.656, 0.019, side * 0.044, 0.013);
    band(s.brake, true, x(0.396), x(0.766), 0.698, 0.678, 0.027, side * 0.016, 0.011);
    band(s.alloy, true, x(0.462), x(0.724), 0.672, 0.665, 0.025, 0, 0.009);
    band(s.liner, true, x(0.495), x(0.771), 0.385, 0.329, 0.018, side * 0.012);
    band(s.tail, true, x(0.516), x(0.745), 0.374, 0.346, 0.022, side * 0.009);
  }
  band(s.liner, true, -0.796, 0.796, 0.76, 0.704, 0.023, 0.012);
  band(s.tail, true, -0.751, 0.751, 0.745, 0.728, 0.028, 0.006);
  band(s.carbon, true, -0.768, 0.768, 0.331, 0.13, 0.015, 0.035);
  band(s.liner, true, -0.594, 0.594, 0.298, 0.132, 0.021, 0.056);
  for (const side of [-1, 1]) {
    for (const x of [0.239, 0.35, 0.474]) {
      s.carbon.solid(
        [
          [side * x, 0.29, 2.254],
          [side * x, 0.267, 2.287],
          [side * x, 0.121, 2.278],
          [side * x, 0.103, 2.018],
        ],
        [side * 0.017, 0, 0],
      );
    }
    // A visible rim, inner barrel and dark bore on each central exhaust.
    const ring = (radius: number, z: number) =>
      steps(32).map(
        (t): Point => [
          side * 0.093 + Math.cos(t * tau) * radius,
          0.212 + Math.sin(t * tau) * radius,
          z,
        ],
      );
    s.alloy.grid(
      [ring(0.076, 2.259), ring(0.076, 2.303), ring(0.072, 2.31), ring(0.065, 2.31)],
      true,
    );
    s.liner.grid([ring(0.065, 2.31), ring(0.062, 2.277), ring(0.001, 2.277)], true);
  }
}

function sideTrim(s: Finish, side: number) {
  // Rocker, sill stripes, panel gaps and flush handle follow the door skin.
  const stripe = (finish: Panels, y: number, depth: number, z1: number, z2: number, lift: number) =>
    finish.grid(
      steps(Math.ceil((z2 - z1) * 16)).map((t) =>
        [y, y + depth].map((h) => flank(side, h, lerp(z1, z2, t), lift)),
      ),
      side > 0,
    );
  stripe(s.carbon, 0.119, 0.054, -0.863, 0.802, 0.018);
  // Continue the front splitter around the bumper. Behind the rear
  // tire the side outlet and diffuser turn up into the rear valance.
  stripe(s.carbon, 0.105, 0.053, -2.25, -1.637, 0.012);
  stripe(s.carbon, 0.118, 0.071, 1.613, 2.25, 0.01);
  const vent = (panel: Panels, inset: number, lift: number) =>
    panel.grid(
      steps(12).map((t) =>
        [0, 1].map((v) => {
          const bottom = 0.143 + 0.068 * t;
          const top = 0.404 - 0.07 * t;
          return flank(
            side,
            lerp(bottom + inset, top - inset, v),
            lerp(1.679 + inset, 2.218 - inset, t) + 0.028 * (1 - v),
            lift,
          );
        }),
      ),
      side > 0,
    );
  vent(s.carbon, 0, 0.007);
  vent(s.liner, 0.02, 0.015);
  for (let i = 0; i < 3; i++) {
    const y = 0.232 + 0.042 * i;
    stripe(s.carbon, y, 0.012, 1.716, 2.108 - i * 0.065, 0.02);
  }
  stripe(s.alloy, 0.219, 0.037, -0.855, 0.559, 0.006);
  stripe(s.alloy, 0.267, 0.007, -0.855, 0.531, 0.006);
  // A shallow, rounded recess leaves a grip below the flush handle.
  for (const [panel, y, radius, lift] of [
    [s.liner, 0.655, 0.021, 0.005],
    [s.paint, 0.658, 0.012, 0.009],
  ] as const) {
    panel.grid(
      steps(12).map((t) => {
        const angle = Math.PI * t;
        const z = 0.346 - (0.068 + radius) * Math.cos(angle);
        const height = radius * Math.min(1, 0.32 + 1.68 * Math.sin(angle));
        return [y - height, y + height].map((h) => flank(side, h, z, lift));
      }),
      side > 0,
    );
  }
  for (const rear of [true, false]) {
    s.carbon.grid(
      steps(24).map((t) =>
        [0, 0.006].map((offset) => {
          const z = rear ? 0.426 + 0.23 * Math.sqrt(t) : -0.76 - 0.036 * Math.sin(Math.PI * t);
          return flank(side, 0.83 - 0.625 * t, z + offset, 0.005);
        }),
      ),
      side > 0,
    );
  }
  // Streamlined mirror caps on black stalks with a rear-facing lens.
  s.carbon.solid(
    [
      [side * 0.751, 0.785, -0.646],
      [side * 0.837, 0.748, -0.646],
      [side * 0.961, 0.87, -0.574],
      [side * 0.927, 0.883, -0.574],
    ],
    [0, 0.032, 0.036],
  );
  const contour = (radius: number, z: number) =>
    steps(20).map(
      (t): Point => [
        side * (0.937 + 0.123 * radius * Math.cos(t * tau)),
        0.909 + radius * 0.055 * Math.sin(t * tau),
        z - 0.02 * radius * Math.cos(t * tau),
      ],
    );
  s.paint.grid([contour(0.014, -0.67), contour(0.68, -0.627), contour(1, -0.555)], side > 0);
  s.carbon.grid([contour(1, -0.555), contour(1, -0.522), contour(0.854, -0.516)], side > 0);
  s.alloy.grid([contour(0.854, -0.516), contour(0.001, -0.521)], side > 0);
}

// Keep the lettering as local geometry. No font, texture download or badge image.
function lettering(s: Finish) {
  const letters: Record<string, string> = {
    P: "0600404303",
    O: "0006464000",
    R: "0600404303 1346",
    S: "400003434606",
    C: "40000646",
    H: "0006 4046 0343",
    E: "40000646 0333",
    G: "400006464323",
    T: "0040 2026",
    "3": "00404606 1343",
  };
  function line(label: string, y: number, size: number, space: number, italic: number) {
    [...label].forEach((char, i) => {
      const center = (i - (label.length - 1) / 2) * space;
      for (const path of letters[char]!.split(" ")) {
        const points = path
          .match(/../g)!
          .map((pair): [number, number] => [
            center + (Number(pair[0]) - 2 + (3 - Number(pair[1])) * italic) * size,
            y + (3 - Number(pair[1])) * size,
          ]);
        for (let j = 1; j < points.length; j++) {
          const a = points[j - 1]!,
            b = points[j]!;
          const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
          const dx = Math.sin(angle) * size * 0.64,
            dy = Math.cos(angle) * size * 0.64;
          s.liner.grid(
            [a, b].map(([x, h]) => [-1, 1].map((k) => bumper(x + dx * k, h - dy * k, true, 0.011))),
            true,
          );
        }
      }
    });
  }
  line("PORSCHE", 0.675, 0.0047, 0.079, 0);
  line("GT3", 0.607, 0.006, 0.043, 0.28);
}

export function coachwork(body: T.Group) {
  const s = panels();
  shell(s);
  nose(s);
  tail(s);
  for (const side of [-1, 1]) sideTrim(s, side);
  lettering(s);
  const blue = new T.MeshPhongMaterial({ color: 0x076ced });
  const glass = new T.MeshPhongMaterial({ color: 0x0b1b2a });
  enamel(blue, false);
  enamel(glass, true);
  blue.specular.setHex(0x94a9bc);
  glass.specular.setHex(0x425163);
  glass.shininess = 128;
  s.paint.finish(body, "Shark blue body", blue);
  s.glass.finish(body, "GT3 glazing", glass);
  s.liner.finish(
    body,
    "Recesses",
    new T.MeshPhongMaterial({ color: 0x0b0f18, specular: 0x141824, shininess: 12 }),
  );
  s.carbon.finish(
    body,
    "GT3 aero",
    new T.MeshPhongMaterial({ color: 0x282e39, specular: 0x484f5b, shininess: 38 }),
  );
  s.alloy.finish(
    body,
    "Brushed metal",
    new T.MeshPhongMaterial({ color: 0xa5b1bf, specular: 0xffffff, shininess: 64 }),
  );
  const light = (color: number) => new T.MeshBasicMaterial({ color, toneMapped: false });
  s.led.finish(body, "Four-point headlights", light(0xeaf8ff));
  s.tail.finish(body, "Rear light strip", light(0xff2319));
  const brake = light(0x89111a);
  s.brake.finish(body, "Stop lights", brake);
  return (braking: boolean) => brake.color.setHex(braking ? 0xff4631 : 0x89111a);
}
