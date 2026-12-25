import { type Layout, quarterTurn as Q, range } from "./layout";
import { leafDoor } from "./elements";

// A3 plans J and G locate the public openings. VT013 and VT047 show only
// the recesses and door leaves. Keep everything beyond those leaves closed.
function recess(r: Layout, half: number, depth: number, first: boolean) {
  const h = 2.534;
  r.solid("chalk", 0, (r.height + h) / 2, 0, 2 * half, r.height - h, 0.246);
  r.box("cream", 0, h, -depth / 2, 2 * half, 0.056, depth);
  r.box("warm", -0.375, h - 0.033, -depth * 0.5, 0.475, 0.021, 0.125);
  for (const side of [-1, 1]) {
    r.solid(first ? "chalk" : "#d6d0a5", side * (half - 0.057), h / 2, -depth / 2, 0.114, h, depth);
    r.box("base", side * (half - 0.117), 0.05, -depth / 2, 0.015, 0.1, depth);
  }
  r.solid(first ? "cream" : "#b6ae87", 0, h / 2, -depth - 0.06, 2 * half, h, 0.12);
  leafDoor(r, first ? 0.187 : 0.094, -depth + 0.044, 0, first ? "putty" : "#92876c", 0.925);
  r.box("slate", 0, 0.006, 0.023, 2 * half, 0.012, 0.096);
  if (first) leafDoor(r, -half + 0.145, -0.748, Q, "putty", 0.898);
  r.box("graphiteBlue", -half - 0.148, 1.779, 0.143, 0.179, 0.167, 0.019);
  for (const side of [-1, 1]) {
    const x = -half - 0.148 + side * 0.035;
    r.oval("chalk", x, 1.811, 0.154, 0.019, 0.019, 0.006);
    r.box("chalk", x, 1.775, 0.154, 0.027, 0.043, 0.006);
    for (const leg of [-1, 1]) r.box("chalk", x + leg * 0.009, 1.742, 0.154, 0.01, 0.032, 0.006);
  }
  r.box("brick", half + 0.154, 2.396, 0.144, 0.092, 0.115, 0.031);
  r.box("graphite", half + 0.178, 1.44, 0.138, 0.073, 0.081, 0.026);
}

export function digitalEntrance(r: Layout) {
  // The far wall from the digital desks, to the left of the makerspace.
  const cx = -4.58,
    half = 1.21,
    z = -7.25;
  r.at(cx, z, 0, () => {
    r.floor("porcelain", 0, -0.748, 2 * half, 1.496);
    recess(r, half, 1.496, true);
    for (const [a, b] of [
      [-9.6 - cx, -half],
      [half, -0.56 - cx],
    ] as const) {
      r.solid("chalk", (a + b) / 2, r.height / 2, 0, b - a, r.height, 0.242);
      r.box("base", (a + b) / 2, 0.052, 0.129, b - a, 0.104, 0.019);
    }
    // Blue and white display panel. No invented text on the small face.
    r.at(-2.03, 0.415, -0.047, () => {
      r.solid("ivory", 0, 0.812, 0, 0.736, 1.624, 0.062);
      r.box("cobalt", 0, 0.784, 0.035, 0.728, 0.249, 0.009);
      r.box("haze", 0, 1.073, 0.035, 0.727, 0.322, 0.01);
      r.box("graphiteBlue", -0.183, 1.329, 0.039, 0.22, 0.033, 0.007);
      r.box("silver", 0, 0.034, 0, 0.721, 0.068, 0.346);
      r.barrier(0, 0, 0.727, 0.344, 0, false, 0.068);
    });
    r.at(2.667, 0.44, 0, () => {
      r.solid("veneer", 0, 0.236, 0, 2.676, 0.472, 0.613);
      r.box("oak", 0, 0.733, -0.274, 2.676, 0.662, 0.075);
      r.barrier(0, -0.274, 2.676, 0.075, 0, false, 1.064);
      r.box("graphite", 0, 0.494, 0.014, 2.676, 0.046, 0.602);
      r.box("walnut", 0, 0.058, 0.009, 2.642, 0.116, 0.618);
    });
  });
}

function litBookcase(r: Layout, center: number, width: number) {
  const height = 2.61,
    n = Math.round(width / 0.66),
    dx = (width - 0.046) / n;
  r.at(center, 0, 0, () => {
    r.solid("ivory", 0, height / 2, -0.149, width, height, 0.353);
    r.box("putty", 0, 1.287, 0.032, width - 0.064, 2.464, 0.015);
    range(n + 1, dx, (x) => r.box("chalk", x, height / 2, 0.214, 0.038, height, 0.366));
    range(7, 0.409, (u, i) => {
      const y = u + 1.262;
      r.box("chalk", 0, y, 0.214, width, 0.033, 0.37);
      if (i < 2 || i === 6) return;
      range(n, dx, (x, j) => {
        const book = (i * 3 + j * 5) % 7;
        const h = 0.307 + book * 0.009;
        r.box(
          ["spines", "spinesDark", "spinesWarm"][(j + 2 * i) % 3]!,
          x,
          y + 0.017 + h / 2,
          0.192,
          dx - 0.061,
          h,
          0.247,
        );
      });
    });
    r.barrier(0, 0.208, width, 0.373, 0, false, height);
    r.box("warm", 0, 2.558, 0.306, width - 0.054, 0.033, 0.09);
  });
}

export function medicineEntrance(r: Layout) {
  // Beside the outer medical shelving, recessed from the third-floor court.
  r.at(-13.76, -9.19, Q, () => {
    const h = r.height,
      half = 1.018;
    recess(r, half, 1.404, false);
    // Cap the volume on the reading corridor side as well.
    r.solid("chalk", 0.639, h / 2, -3.157, 6.58, h, 3.358);
    for (const [a, b] of [
      [-2.651, -half],
      [half, 3.929],
    ] as const) {
      const w = b - a,
        c = (a + b) / 2;
      r.solid("chalk", c, h / 2, -0.701, w, h, 1.648);
      const edge = a < 0 ? b - 0.376 : a + 0.39;
      const span = w - Math.abs(edge - (a < 0 ? b : a));
      litBookcase(r, edge + ((a < 0 ? -1 : 1) * span) / 2, span);
    }
  });
}
