import { Layout, quarterTurn as Q, halfTurn as H, rad, range } from "./layout";
import { glass, wall, edge, ceiling, windowWall } from "./room";
import { chair, desk, monitor, table } from "./furniture";
import { leafDoor } from "./elements";
import { soffit } from "./studio-fixtures";

// VT088–091. A shared local scene with a glass observation room and a
// walkable mezzanine. Exhibit outlines are intentionally non-operational.
const upper = 3.324,
  landing = -3.28,
  start = -9.14,
  centre = 5.046;
function rail(r: Layout, x: number, z: number, width: number, a = 0) {
  r.at(
    x,
    z,
    a,
    () => {
      const n = Math.ceil(width / 1.841);
      range(n + 1, width / n, (u) => r.box("sun", u, 0.559, 0, 0.057, 1.118, 0.06));
      for (const h of [0.574, 1.127]) r.box("sun", 0, h, 0, width + 0.06, 0.058, 0.058);
      r.box("denim", 0, 0.074, 0, width, 0.148, 0.076);
      r.barrier(0, 0, width, 0.079, 0, false, 1.146);
    },
    upper,
  );
}
function stairs(r: Layout) {
  const count = 19,
    run = landing - start,
    tread = run / count;
  for (let i = 0; i < count; i++) {
    const z = start + (i + 0.5) * tread,
      h = (upper * (i + 1)) / count;
    r.floor("cabinetBlue", centre, z, 1.484, tread + 0.0002, h);
    r.box("chrome", centre, h - 0.004, z - 0.138, 1.477, 0.014, 0.038);
    r.box("denim", centre, h / 2 - 0.055, z, 1.482, h - 0.11, tread);

    for (const s of [-1, 1]) {
      const x = centre + s * 0.793;
      r.barrier(x, z, 0.087, tread, 0, false, h + 1.083);
      r.box("navy", x, h - 0.144, z, 0.101, 0.292, tread);
      if (i % 3 === 0) r.box("sun", x, h + 0.483, z, 0.047, 1.116, 0.049);
    }
  }
  for (const s of [-1, 1]) {
    const x = centre + s * 0.793;
    const incline = -Math.atan(upper / run);
    for (const y of [0.494, 0.984])
      r.box(
        "sun",
        x,
        y + upper * 0.5 + 0.089,
        (start + landing) * 0.5,
        0.046,
        0.047,
        Math.hypot(upper, run),
        0,
        incline,
      );
  }
}
function beam(r: Layout, x: number, z: number, w: number, h: number, deep: number) {
  r.box("chrome", x, h, z, w, 0.118, deep);
  for (const u of [-1, 1]) r.box("silver", x, h + u * 0.067, z, w, 0.023, deep + 0.046);
}
function platform(r: Layout) {
  const width = 7.822,
    length = 13.896,
    mid = landing + length * 0.5,
    end = landing + length;
  r.floor("azureResin", centre, mid, width, length, upper);
  for (const s of [-1, 1]) {
    const x = centre + (s * width) / 2;
    rail(r, x, mid, length, Q);
    rail(r, centre + s * (width * 0.25 + 0.421), landing, width * 0.5 - 0.842);
    r.box("denim", x, upper - 0.187, mid, 0.184, 0.349, length);
    r.box("sun", x + s * 0.095, upper - 0.062, mid, 0.022, 0.12, length);
    range(6, length / 5, (z) => {
      r.solid("navy", x, upper * 0.5, mid + z, 0.192, upper, 0.188);
      r.box("navy", x, 0.067, mid + z, 0.352, 0.134, 0.361);
    });
    // Parallel display silhouettes read as a group from the deck,
    // with exposed blue floor and a clear lengthwise path between banks.
    range(7, 1.605, (z) => {
      const bx = centre + s * 2.264,
        bz = 3.32 + z;
      r.at(
        bx,
        bz,
        s * Q,
        () => {
          // Tubular silver silhouettes, collars and support bars.
          for (const [y, diameter] of [
            [0.66, 0.275],
            [1.236, 0.387],
          ] as const) {
            r.round("chrome", 0, y, 0, diameter, 1.883, Q);
            for (const sign of [-1, 1]) {
              r.round("steel", 0, y, sign * 0.814, diameter + 0.083, 0.072, Q);
              r.oval("silver", 0, y, sign * 0.925, diameter, 0.98 * diameter, 0.224);
              r.box("steel", 0, y - 0.229, sign * 0.579, 0.34, 0.113, 0.119);
            }
          }
          for (const s of [-1, 1]) {
            for (const t of [-1, 1])
              r.box("silver", 0.229 * s, 0.64, t * 0.612, 0.046, 1.28, 0.076);
            r.round("chrome", 0.342 * s, 1.119, -0.738, 0.051, 2.238);
          }
          r.round("silver", 0, 2.206, -0.738, 0.051, 0.689, 0, Q);
          for (const sign of [-1, 1]) {
            r.round("iron", 0, 1.236, sign * 0.826, 0.426, 0.092, Q);
            for (let n = 0; n < 8; n++) {
              const angle = (n * Math.PI) / 4;
              r.round(
                "charcoal",
                0.206 * Math.cos(angle),
                1.236 + 0.206 * Math.sin(angle),
                sign * 0.887,
                0.037,
                0.061,
                Q,
              );
            }
            r.box("steel", sign * 0.227, 0.032, 0, 0.097, 0.064, 1.458);
          }
          // Fixed, non-operational markers and guide colours only.
          r.box("steel", -0.101, 1.682, -0.584, 0.283, 0.074, 0.175);
          r.box("silver", 0, 1.601, -0.639, 0.042, 0.229, 0.264);
          r.round("cabinetBlue", -0.175, 1.682, -0.632, 0.228, 0.039, Q);
          r.round("silver", -0.175, 1.682, -0.659, 0.128, 0.015, Q);
          r.round("steel", 0, 1.616, -0.512, 0.078, 0.418);
          r.box("ivory", 0.047, 1.61, -0.76, 0.177, 0.158, 0.017);
          r.barrier(0, 0, 0.853, 2.145, 0, false, 2.224);
        },
        upper,
      );
      r.at(bx, bz, 0, () => {
        r.round("chrome", 0, 1.412, 0, 0.74, 2.793);
        r.round("steel", 0, 0.093, 0, 0.901, 0.186);
        r.round("steel", 0, 1.849, 0, 0.804, 0.084);
        r.barrier(0, 0, 0.85, 0.85, 0, true, 3.018);
        for (const s of [-1, 1]) r.round("silver", s * 0.532, 1.303, 0.493, 0.086, 2.603);
      });
    });
  }
  range(6, length / 5, (z) => beam(r, centre, mid + z, width, upper - 0.252, 0.149));
  rail(r, centre, end, width);
  stairs(r);
}
function stripWindow(r: Layout, w: number) {
  r.solid("chalk", 0, 0.568, 0, w, 1.136, 0.169);
  r.solid("chalk", 0, 3.031, 0, w, 0.766, 0.169);
  r.at(0, 0, 0, () => glass(r, 0, 0, w, 1.504, 0, false, "iron"), 1.133);
  r.box("iron", 0, 1.121, 0, w, 0.082, 0.214);
  r.box("iron", 0, 2.684, 0, w, 0.079, 0.195);
  r.barrier(0, 0, w, 0.114, 0, false, 2.782);
  for (const s of [-1, 1]) r.box("iron", s * w * 0.5, 1.918, 0, 0.067, 1.607, 0.208);
}
function booth(r: Layout) {
  const x = -6.317,
    z = -8.299;
  r.at(x, z, 0, () => {
    ceiling(r, 8.265, 8.361, 3.408, "grid");
    for (const s of [-1, 1]) r.at(4.119 * s, 0, Q, () => stripWindow(r, 8.319));
    r.at(0, -4.159, 0, () => stripWindow(r, 8.27));
    r.at(-0.862, 4.159, H, () => stripWindow(r, 6.539));
    r.solid("chalk", 3.952, 1.689, 4.159, 0.38, 3.378, 0.18);
    r.solid("chalk", 3.08, 2.872, 4.159, 1.42, 1.043, 0.17);
    for (const u of [2.414, 3.724]) r.box("iron", u, 1.168, 4.156, 0.058, 2.336, 0.179);
    desk(r, 0.286, -3.589, 5.229, 0.791, "merbau", 0, true);
    range(6, 0.802, (u, i) => {
      monitor(r, 0.264 + u, -3.687);
      r.box(
        i % 2 ? "exhibit" : "blueDisplay",
        0.264 + u,
        1.071,
        -3.651,
        0.49,
        0.288,
        0.014,
        0,
        -0.077,
      );
    });
    r.box("iron", 0.19, 1.756, -3.938, 2.193, 1.075, 0.087);
    range(3, 0.701, (u, i) =>
      r.box(i === 1 ? "printBlue" : "exhibit", u + 0.186, 1.754, -3.88, 0.691, 1.01, 0.034),
    );
    range(5, 0.993, (u) => chair(r, 0.194 + u, -2.863, 0.031, "black", "chrome", true));
    for (const u of [-2.329, 0.592]) {
      table(r, u, 1.937, 1.342, "chalk");
      for (const yaw of [0.32, Q, H, 1.55 * H])
        r.at(u, 1.937, yaw, () => chair(r, 0, 0.937, 0, "chalk"));
    }
    desk(r, -3.567, -0.721, 1.621, 0.724, "maple", Q, true);
    monitor(r, -3.65, -0.595, Q);
  });
}
function exhibits(r: Layout) {
  // A second return of the observation window frames the poster corner.
  r.at(-10.211, 0.302, Q, () => stripWindow(r, 8.778));
  r.solid("chalk", -10.211, 5.054, 0.302, 0.166, 3.284, 8.778);
  r.at(-10.091, 0.237, Q, () => {
    for (const s of [-1, 1]) desk(r, 2.721 * s, 0.368, 1.681, 0.619, "putty");
    range(6, 1.231, (u, i) => {
      const h = 1.781 + (i % 2) * 0.264;
      r.box("ivory", u, h, 0.117, 0.608, 0.813, 0.021);
      r.box(i % 2 ? "printSepia" : "printBlue", u, h + 0.108, 0.129, 0.534, 0.407, 0.011);
      range(4, 0.04, (v) => r.box("steel", u, h + v - 0.245, 0.132, 0.468, 0.016, 0.013));
    });
  });
  r.at(-2.183, 5.048, Q, () => stripWindow(r, 9.569));
  range(3, 2.334, (v, i) => {
    r.at(-1.715, 5.226 + v, Q, () => {
      r.barrier(0, 0, 2.162, 0.625, 0, false, 2.103);
      for (const s of [-1, 1]) {
        r.box("chrome", s * 1.057, 1, 0, 0.04, 1.931, 0.052);
        r.box("steel", s * 1.057, 0.064, 0, 0.059, 0.055, 0.602);
        for (const t of [-1, 1]) r.round("rubber", s * 1.057, 0.034, t * 0.249, 0.069, 0.035, 0, Q);
      }
      r.box("putty", 0, 1.42, 0, 2.15, 1.157, 0.051);
      r.box("cabinetBlue", 0, 1.924, 0.032, 2.126, 0.103, 0.018);
      r.box("cabinetBlue", 0, 0.918, 0.032, 2.126, 0.038, 0.015);
      range(8, 0.117, (u, j) => {
        const len = 1.804 - ((j + i) % 4) * 0.147;
        r.box("steel", len * 0.5 - 0.922, 1.416 + u, 0.036, len, 0.023, 0.015);
      });
    });
  });
  range(4, 1.024, (x, i) => {
    r.at(-6.196 + x, -3.528, 0, () => {
      r.barrier(0, 0, 0.838, 0.672, 0, false, 2.042);
      r.box(
        "print" + ["Night", "Rose", "Sun", "Blue"][i],
        0,
        1.161,
        0,
        0.847,
        1.683,
        0.037,
        0,
        -0.109,
      );
      r.box("ivory", 0, 1.932, -0.077, 0.858, 0.11, 0.045);
      for (const s of [-1, 1])
        r.box("iron", 0.177 * s, 0.451, 0, 0.022, 0.93, 0.022, 0, 0.245, s * 0.272);
    });
  });
}
export function galleryDeck(id: string) {
  const r = new Layout(id, 21, 28, 6.713, 1.475);
  // Split the base slab at the foot. The space inside the risers has no
  // support at ground level, so a visitor cannot step into it from behind.
  const lo = centre - 0.742,
    hi = centre + 0.742;
  r.floor("jadeResin", (-10.5 + lo) * 0.5, 0, lo + 10.5, 28);
  r.floor("jadeResin", (10.5 + hi) * 0.5, 0, 10.5 - hi, 28);
  r.floor("jadeResin", centre, (-14 + start) * 0.5, 1.484, 14 + start);
  r.floor("jadeResin", centre, (14 + landing) * 0.5, 1.484, 14 - landing);
  r.barrier(centre, landing - 0.02, 1.484, 0.039, 0, false, upper - 0.211);
  soffit(r, 21, 28, r.height, "open");
  for (const side of ["front", "right", "back"] as const) edge(r, side, (w) => wall(r, w));
  edge(r, "left", (w) => windowWall(r, w, r.height, 0.071));
  leafDoor(r, 0, 13.913, H, "slate", 1.98, true);
  for (const z of [-3.47, 3.922, 11.793]) {
    r.solid("chalk", 0.692, 3.354, z, 0.43, 6.708, 0.47);
    r.solid("chalk", 9.92, 3.354, z, 0.531, 6.708, 0.533);
  }
  platform(r);
  booth(r);
  exhibits(r);
  if (id === "116") {
    r.station("VT088", -1.014, -0.343, rad(52));
    r.station("VT090", -0.144, 5.016, Q - rad(11));
    r.station("VT091", centre, 1.35, -Q - rad(23), rad(-4), upper);
  } else r.station("VT089", -6.148, -9.268);
  return r;
}
