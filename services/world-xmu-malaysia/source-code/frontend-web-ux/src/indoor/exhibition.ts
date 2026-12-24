import { opening, well } from "./lightwell";
import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { wall, edge, windowWall, ceiling } from "./room";
import { lounge, desk, monitor, chair, plant, table } from "./furniture";
import { bands, leafDoor } from "./elements";

// Keep both studies on the same drawing. The relative registration between
// scenes is provisional; the photo source gives no surveyed building datum.
const pitch = 4.211;
function hanging(r: Layout, x: number, z: number, yaw: number, i: number) {
  const tint = ["printSun", "printBlue", "printRose", "printSepia", "printNight"][
    (i * 27 + Math.floor(i / 3)) % 5
  ]!;
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 1.391, 0.633, 0, false, 1.827);
    r.box("chalk", 0, 1.279, 0, 1.39, 0.988, 0.042, 0, -0.114);
    r.box(tint, 0, 1.362, 0.016, 1.382, 0.793, 0.012, 0, -0.114);
    r.box("slate", -0.431, 0.885, 0.079, 0.389, 0.016, 0.006, 0, -0.114);
    r.box("steel", -0.279, 0.849, 0.082, 0.694, 0.009, 0.006, 0, -0.114);
    r.box("rubber", 0, 0.788, 0.037, 0.934, 0.033, 0.134);
    r.box("steel", 0, 1.714, -0.069, 0.104, 0.175, 0.075);
    for (const s of [-1, 1]) {
      r.round("silver", s * 0.372, 0.457, 0.129, 0.022, 0.991, 0.266, -s * 0.411);
      r.round("black", s * 0.415, 0.348, 0.154, 0.028, 0.051, 0.266, -s * 0.411);
      r.round("black", s * 0.55, 0.028, 0.242, 0.035, 0.049);
    }
    r.round("silver", 0, 0.619, -0.211, 0.025, 1.282, 0, 0.241);
    r.round("black", 0, 0.04, -0.367, 0.037, 0.079);
  });
}

function flight(r: Layout, hand: number) {
  // Two rising arcs. Treads overlap at the narrow inner end. A secondary
  // soffit collider closes only the part without standing headroom below it.
  const n = 25,
    start = rad(149),
    step = rad(129) / n;
  const height = pitch / n,
    centre = 5.222,
    depth = 1.78;
  const slope = -hand * Math.atan(height / (step * centre));
  {
    for (let i = 0; i < n; i++) {
      const angle = hand * (start - (i + 0.5) * step),
        y = height * (i + 1);
      r.at(0, 0, angle, () => {
        r.floor("putty", 0, centre, 0.559, depth, y);
        r.box("silver", hand * 0.223, y + 0.003, centre, 0.014, 0.006, depth - 0.014);
        r.box("chalk", 0, y - 0.176, centre, 0.568, 0.18, depth + 0.026, 0, 0, slope);
        if (y > 0.376) r.barrier(0, centre, 0.553, depth, 0, false, y - 0.197, y - 0.264);
        for (const radius of [centre - depth / 2, centre + depth / 2]) {
          const len = radius * step;
          const tilt = -hand * Math.atan(height / len);
          r.box(
            "chalk",
            0,
            y + 0.422,
            radius,
            Math.hypot(len, height) + 0.039,
            1.3,
            0.142,
            0,
            0,
            tilt,
          );
          r.box(
            "putty",
            0,
            y + 1.102,
            radius,
            Math.hypot(len, height) + 0.039,
            0.045,
            0.145,
            0,
            0,
            tilt,
          );
          r.barrier(0, radius, len + 0.06, 0.141, 0, false, y + 1.114, y - 0.256);
        }
      });
    }
    r.at(0, 0, hand === 1 ? 0 : H, () => {
      r.solid("chrome", 5.423, 0.837, 0, 0.681, 1.674, 0.722);
      bands(r, "chrome", 0, 0.112, 0, 6.653, 0.038, 0.044, rad(72), rad(122), 18);
      range(8, 0.113, (v) => {
        const a = v + rad(97);
        r.round("chrome", 6.653 * Math.sin(a), 0.054, 6.653 * Math.cos(a), 0.03, 0.108);
      });
      range(9, 0.102, (v) => {
        const a = v + rad(97);
        // This short rail is visible underneath the flight, below the stairs.
        r.barrier(6.653 * Math.sin(a), 6.653 * Math.cos(a), 0.75, 0.047, a, false, 0.149);
      });
    });
  }
}
function post(r: Layout, x: number, z: number, s: number) {
  r.round("chalk", x, pitch * 0.5, z, 1.221, pitch + 0.16, 0, s * 0.194);
  r.round("ivory", x + s * 0.397, 0.119, z, 1.387, 0.238);
  // Stepped cylindrical envelope follows the lean through eye height.
  for (let i = 0; i < 4; i++)
    r.barrier(x + s * (0.377 - i * 0.101), z, 1.288, 1.288, 0, true, (i + 1) * 0.506, i * 0.506);
}

export function gallery(id: string) {
  const r = new Layout(id, 29.16, 31.848, pitch, 1.414);
  r.floor("tile", 0, 0, r.width, r.depth);
  for (const s of ["front", "back"] as const) edge(r, s, (w) => windowWall(r, w, pitch, 0.201));
  for (const s of ["right", "left"] as const) edge(r, s, (w) => wall(r, w));
  opening(r, 6.46, 25.21, 21.011, pitch, false);
  well(r, 6.51, pitch, 11.917);
  for (const s of [-1, 1]) {
    r.at(0, s * 13.22, 0, () => ceiling(r, r.width, 5.411, pitch, "fins"));
    r.at(s * 13.588, 0, 0, () => ceiling(r, 1.978, 21.012, pitch, "plain"));
    range(7, 2.829, (z) => r.box("lamp", s * 10.185, pitch - 0.117, z, 6.838, 0.14, 2.434));
    range(3, 2.318, (x) => r.box("lamp", x, pitch - 0.113, s * 8.588, 2.096, 0.126, 3.357));
    post(r, s * 7.119, -4.187, s);
    r.pillar("chalk", -s * 7.492, 4.619, 1.31);
    r.solid("charcoal", s * 8.094, 0.5 * pitch, 4.421, 0.313, pitch, 2.047);
    leafDoor(r, s * 8.29, 4.426, s * Q, "putty", 1.141);
    plant(r, s * 9.177, s * 5.949, 2.022);
    lounge(r, -s * 5.8, s * 10.228, 2.993, "linenGrey", 0, false);
    lounge(r, -s * 8.89, s * 10.229, 2.993, "linenGrey", 0, false);
    table(r, s * 8.164, s * 10.417, 0.862, "ivory", 0.727);
    desk(r, s * 4.689, s * 13.728, 5.641, 0.727, "ivory", s === 1 ? 0 : H, true);
    range(4, 1.222, (u) => {
      monitor(r, s * 4.689 + u, s * 13.728, s === 1 ? 0 : H);
      chair(r, s * 4.689 + u, s * 14.443, s === 1 ? 0 : H, "putty");
    });
  }
  flight(r, 1);
  flight(r, -1);
  r.floor("putty", 0, 4.994, 4.09, 1.71, pitch);
  for (const s of [-1, 1]) {
    r.solid("chalk", 0, pitch + 0.411, 4.999 + s * 0.838, 4.141, 1.351, 0.153);
    r.box("putty", 0, pitch + 1.099, 4.999 + s * 0.838, 4.141, 0.059, 0.169);
  }
  r.box("ivory", 0, pitch - 0.193, 4.994, 4.11, 0.186, 1.731);
  // The upper leaf meets the rim of the light well. The inner parapet
  // stands on the projecting slab, clear of the two rising flights.
  bands(r, "ivory", 0, pitch - 0.153, 0, 5.412, 2.218, 0.426, rad(109), rad(251), 76);
  bands(r, "chalk", 0, pitch + 0.288, 0, 4.356, 0.211, 1.344, rad(109), rad(251), 76);
  bands(r, "walnut", 0, pitch + 1.102, 0, 4.446, 0.174, 0.317, rad(109), rad(251), 76);
  for (const s of [-1, 1])
    r.at(0, 0, s * rad(109), () => {
      r.box("chalk", 0, pitch + 0.35, 5.414, 0.164, 1.24, 2.244);
      r.box("walnut", 0, pitch + 1.103, 5.414, 0.172, 0.316, 2.251);
    });
  bands(r, "ivory", 0, pitch * 2 - 0.272, 0, 6.138, 0.814, 0.576, 0, H * 2, 104);
  bands(r, "glass", 0, pitch * 2 + 0.543, 0, 5.817, 0.028, 1.109, 0, H * 2, 104);
  bands(r, "silver", 0, pitch * 2 + 1.097, 0, 5.817, 0.092, 0.059, 0, H * 2, 104);
  for (const x of [-0.56, 0.56]) {
    r.box("navy", x, 6.038, -4.221, 0.356, 1.137, 0.037);
    range(8, 0.107, (v) => r.box("brick", x, 5.916 + v, -4.197, 0.349, 0.048, 0.012));
  }
  // Circular walk-on glass disk, with mullions cropped to its chord length.
  r.round("lagoon", 0, 0.004, 0, 6.456, 0.013);
  bands(r, "chrome", 0, 0.007, 0, 3.213, 0.047, 0.022, 0, H * 2, 96);
  range(5, 1.101, (x) =>
    r.box("steel", x, 0.014, 0, 0.022, 0.009, 2 * Math.sqrt(3.208 ** 2 - x ** 2)),
  );
  for (const s of [-1, 1]) {
    // The lowest part of each flight crosses the corner of a straight
    // row. Follow the glass rim with two angled easels at the ends.
    range(2, 1.535, (v, i) => hanging(r, s * 3.746, v, -s * Q, i + (s > 0 ? 3 : 6)));
    for (const t of [-1, 1]) {
      const a = s * (Q - t * 0.638);
      hanging(r, 3.684 * Math.sin(a), 3.684 * Math.cos(a), a + H, t === 1 ? 4 : 7);
    }
    range(2, 1.52, (v, i) => hanging(r, s * (7.34 + v), 2.874, H, i + 9));
    if (s > 0) range(8, 1.558, (v, i) => hanging(r, s * 13.834, v, -s * Q, i + 1));
    else {
      r.at(-12.647, 0, Q, () => {
        for (let n = 0; n < 6; n++) {
          const rise = 0.181 * (n + 1),
            z = 0.842 - 0.464 * n;
          r.floor("chalk", 0, z, 10.684, 0.464, rise);
          r.box("ivory", 0, (rise - 0.092) / 2, z, 10.684, rise - 0.092, 0.461);
        }
        r.at(0, -1.475, 0, () => range(6, 1.581, (v, i) => hanging(r, v, 0, 0, i + 1)), 1.086);
        range(6, 1.606, (v, i) =>
          r.box(i % 2 ? "printBlue" : "printSun", v, 0.646, -0.039, 1.563, 0.463, 0.036, 0, -0.116),
        );
        r.barrier(0, -0.037, 9.696, 0.172, 0, false, 0.906, 0.332);
      });
    }
  }
  if (id === "061") {
    r.station("VT008", 0, 6.966);
    r.station("VT009", -9.781, 0.131, -Q - rad(27));
    r.station("VT010", 0.023, 0.177, Q);
  } else r.station("VT012", 9.688, 0.06, Q);
  return r;
}
