import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { bands, leafDoor } from "./elements";
import { edge, wall } from "./room";
import { vaultedRoof } from "./sports-roof";

function bucket(r: Layout, x: number, z: number, y: number, colour: string) {
  r.box("iron", x, y + 0.123, z, 0.088, 0.238, 0.251);
  r.box(colour, x, y + 0.247, z + 0.065, 0.475, 0.076, 0.428, 0, 0.064);
  r.box(colour, x, y + 0.532, z - 0.178, 0.478, 0.507, 0.074, 0, -0.154);
  r.box(colour, x, y + 0.765, z - 0.216, 0.442, 0.085, 0.074, 0, -0.154);
  r.box("black", x, y + 0.222, z - 0.153, 0.488, 0.131, 0.108);
}
// VT147 has a flat central passage between the blue banks. The two
// staircases are set further out. Each step has its own support.
function audience(r: Layout) {
  const blue = "#1f68db",
    red = "#e13632";
  for (const s of [-1, 1]) {
    const aisle = s * 6.62;
    for (let i = 0; i < 10; i++) {
      const height = (i + 1) * 0.165,
        z = -6.56 - i * 0.32;
      r.floor("slate", aisle, z, 1.24, 0.32, height);
      r.box("steel", aisle, height - 0.0825, z + 0.153, 1.24, 0.165, 0.015);
      r.box("chalk", aisle, height + 0.003, z + 0.137, 1.24, 0.007, 0.041);
    }
    for (const [centre, n] of [
      [3.28, 10],
      [10.25, 11],
    ] as const) {
      const x = s * centre,
        w = n * 0.532;
      r.barrier(x, -8, w, 3.2, 0, false, 2.27);
      range(4, 0.8, (u, i) => {
        const z = -8 - u,
          y = 0.164 + i * 0.283;
        r.box("graphite", x, y / 2, z, w, y, 0.8);
        r.box("silver", x, y - 0.025, z + 0.394, w, 0.045, 0.02);
        range(n, 0.532, (v) => bucket(r, x + v, z, y, blue));
      });
    }
    // Where the chair rows step away from the stairs, the cheek of the
    // platform remains solid. Keep the top landing clear.
    for (const t of [-1, 1]) r.solid("iron", aisle + t * 0.646, 0.598, -8, 0.073, 1.196, 3.2);
  }
  r.solid("chalk", 0, 0.825, -9.654, 26.644, 1.65, 0.102);
  r.box("base", 0, 0.591, -9.608, 1.115, 1.18, 0.023);
  r.floor("porcelainWhite", 0, -11.425, 26.6, 3.65, 1.65);
  for (const s of [-1, 1]) {
    r.solid("chalk", s * 13.311, 0.825, -11.426, 0.11, 1.65, 3.65);
  }
  range(131, 0.202, (x) => {
    if (Math.abs(Math.abs(x) - 6.62) < 0.624) return;
    r.round("ivory", x, 2.001, -9.65, 0.022, 0.714);
  });
  for (const [x, w] of [
    [0, 11.99],
    [-10.23, 5.944],
    [10.23, 5.944],
  ] as const) {
    r.barrier(x, -9.654, w, 0.041, 0, false, 2.361, 1.661);
    r.box("silver", x, 2.365, -9.654, w, 0.046, 0.047);
    r.box("ivory", x, 2.189, -9.654, w, 0.033, 0.036);
  }
  range(3, 0.839, (v, i) => {
    const y = 1.65 + 0.365 * (i + 1),
      z = -11.934 - v;
    r.solid("ivory", 0, (1.65 + y) * 0.5, z, 26.597, y - 1.65, 0.839);
    for (const x of [-9.123, 0, 9.123]) range(15, 0.53, (u) => bucket(r, x + u, z, y, red));
  });
}
function paintCourt(r: Layout) {
  const paint = "#ecead9",
    gold = "#e8ae2e";
  // Painted strokes at distinct offsets avoid flicker at line crossings.
  for (const s of [-1, 1]) {
    r.box(gold, 0, 0.004, 3.479 + s * 7.103, 27.92, 0.004, 0.061);
    r.box(gold, s * 13.935, 0.004, 3.479, 0.061, 0.004, 14.264);
    r.box(gold, s * 11.351, 0.004, 3.479, 5.18, 0.004, 0.061);
    bands(
      r,
      gold,
      s * 8.896,
      0.005,
      3.479,
      1.71,
      0.052,
      0.004,
      s < 0 ? 0 : H,
      s < 0 ? H : 2 * H,
      36,
    );
  }
  bands(r, gold, 0, 0.005, 3.479, 1.722, 0.053, 0.004, 0, 2 * H, 68);
  r.box(gold, 0, 0.005, 3.479, 0.061, 0.004, 18.98);
  for (const z of [-0.35, 7.246]) {
    for (const s of [-1, 1]) {
      for (const distance of [3.034, 2.597])
        r.box(paint, 0, 0.01, z + distance * s, 13.421, 0.005, 0.04);
      for (const distance of [6.689, 5.943, 1.981])
        r.box(paint, distance * s, 0.011, z, 0.042, 0.005, 6.106);
      r.box(paint, 4.336 * s, 0.011, z, 4.726, 0.005, 0.037);
    }
  }
}
function highWindows(r: Layout, w: number, h: number, z: number, count: number, base: number) {
  range(count, (w - 1.356) / count, (u) => {
    const span = (w - 1.356) / count - 0.377,
      y = base + h / 2;
    r.box("iron", u, y, z, span + 0.104, h + 0.137, 0.107);
    r.box(h > 2.3 && w < 30 ? "haze" : "day", u, y, z + 0.066, span, h, 0.042);
    range(6, span / 6, (v) => r.box("steel", u + v, y, z + 0.104, 0.053, h, 0.055));
    if (h > 2.3 && w < 30) {
      r.box("navy", u, y + 0.741, z + 0.091, span, 1.661, 0.011);
      r.box("sage", u, y - 0.643, z + 0.09, span, 0.446, 0.011);
    }
    if (h > 2.3) r.box("steel", u, y + 0.515, z + 0.102, span, 0.064, 0.061);
  });
}
function hoop(r: Layout, side: number) {
  r.at(17.559 * side, 3.556, -Q * side, () => {
    r.solid("blueCloth", 0, 1.063, 0, 2.133, 2.126, 0.298);
    for (const s of [-1, 1]) {
      r.box("steel", s * 0.762, 3.885, 0.852, 0.071, 0.091, 1.974, 0, 0.361);
      r.box("iron", s * 0.761, 3.233, 0.872, 0.092, 0.068, 1.935);
      r.box("chalk", s * 0.898, 3.522, 1.812, 0.054, 1.22, 0.078);
      r.box("chalk", 0, 3.522 + s * 0.586, 1.81, 1.804, 0.056, 0.071);
    }
    r.box("glass", 0, 3.522, 1.808, 1.823, 1.21, 0.041);
    r.box("brick", 0, 3.059, 1.932, 0.211, 0.068, 0.203);
    bands(r, "brick", 0, 3.05, 2.248, 0.238, 0.028, 0.026);
    range(14, H / 7, (a) =>
      r.box(
        "ivory",
        0.202 * Math.sin(a),
        2.82,
        2.248 + 0.202 * Math.cos(a),
        0.007,
        0.451,
        0.007,
        a,
        0.179,
      ),
    );
  });
}
function poles(r: Layout) {
  for (const z of [-3.482, 2.79, 4.091, 10.351]) {
    r.barrier(-5.831, z, 0.874, 0.32, 0, false, 1.585);
    r.box("brick", -5.883, 0.123, z, 0.863, 0.063, 0.057);
    r.round("brick", -5.513, 0.817, z, 0.048, 1.503);
    for (const s of [-1, 1]) r.round("putty", -6.21, 0.122, z + s * 0.089, 0.242, 0.065, Q);
    r.round("black", -5.514, 1.563, z, 0.068, 0.047);
  }
}
export function arena(id: string) {
  const r = new Layout(id, 36, 26.5, 12.4, 1.512);
  r.floor("lacqueredWood", 0, 3.425, 36, 19.65);
  r.floor("lacqueredWood", 0, -8, 1.269, 3.2);
  for (const s of [-1, 1]) r.floor("lacqueredWood", s * 15.65, -9.825, 4.7, 6.85);
  for (const side of ["front", "back", "right", "left"] as const)
    edge(r, side, (w) => {
      wall(r, w, "ivory", 10.086);
      if (side === "front") return;
      highWindows(r, w, 1.944, 0.114, side === "back" ? 7 : 5, 7.016);
      highWindows(r, w, side === "back" ? 4.266 : 3.62, 0.112, side === "back" ? 7 : 5, 1.916);
      range(6, (w - 1.15) / 5, (x) => r.box("chalk", x, 5.038, 0.144, 0.511, 10.076, 0.325));
    });
  vaultedRoof(r, 36, 26.5, 10.081, 2.32, 7, "steel", true);
  range(9, 3.955, (x) => {
    r.box("chalk", x, 5.09, -13.113, 0.364, 10.18, 0.268);
    r.box("steel", x, 5.429, -12.861, 0.215, 0.238, 0.221);
    range(4, 5.618, (z) => r.round("lamp", x, 9.99, z, 0.324, 0.082));
  });
  for (const s of [-1, 1]) {
    hoop(r, s);
    leafDoor(r, s * 17.617, -6.691, -s * Q, "base", 1.251, true);
  }
  paintCourt(r);
  poles(r);
  // A free-standing umpire chair, clear of the lateral passage.
  r.at(-8.352, -3.676, Q, () => {
    r.barrier(0, 0, 1.035, 1.357, 0, false, 2.655);
    for (const s of [-1, 1]) {
      for (const t of [-1, 1])
        r.box("ivory", s * 0.438, 1.083, t * 0.465, 0.074, 2.25, 0.062, 0, -t * 0.214);
      r.box("ivory", s * 0.439, 2.256, 0, 0.061, 0.071, 0.946);
    }
    range(7, 0.279, (v) => r.box("ivory", 0, 1.03 + v, 0.462 - v * 0.211, 0.916, 0.041, 0.116));
    r.box("blueCloth", 0, 2.094, 0, 0.923, 0.119, 0.606);
    r.box("blueCloth", 0, 2.371, -0.255, 0.883, 0.512, 0.112);
  });
  audience(r);
  r.station("VT146", -0.817, 1.692, rad(36.9));
  r.station("VT147", 0.019, -3.554, 0);
  return r;
}
