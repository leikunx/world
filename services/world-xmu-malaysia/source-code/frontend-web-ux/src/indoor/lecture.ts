import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { edge, wall, ceiling } from "./room";
import { leafDoor, speaker, projector } from "./elements";
import { chair } from "./furniture";
import {
  board,
  portableBoard,
  display,
  stage,
  bench,
  lectern,
  pleats,
  pinLights,
  sideExit,
} from "./teaching";

// Make adjoining, load-bearing strips. There is no second, invisible
// level at the bottom of a flight that could catch a player inside it.
function tiered(
  r: Layout,
  first: number,
  n: number,
  spacing: number,
  step: number,
  f: string,
  install: (i: number, z: number, y: number) => void,
) {
  const half = r.depth / 2;
  const start = first - spacing / 2;
  r.floor(f, 0, (start - half) / 2, r.width, start + half);
  for (let i = 0; i < n; i++) {
    const z = first + i * spacing,
      rise = step * i;
    const lo = z - spacing / 2,
      hi = i === n - 1 ? half : z + spacing / 2;
    r.floor(f, 0, (lo + hi) / 2, r.width, hi - lo, rise);
    if (i) {
      r.box(f, 0, rise - step / 2, lo + 0.018, r.width, step, 0.036);
      r.box("silver", 0, rise - 0.003, lo + 0.019, r.width, 0.012, 0.04);
    }
    r.at(0, z, 0, () => install(i, z, rise), rise);
  }
}

function padded(r: Layout, x: number, cream = false) {
  const cloth = cream ? "cream" : "broadloom";
  r.at(x, 0, 0, () => {
    r.barrier(0, -0.018, 0.577, 0.717, 0, false, 1.027);
    if (cream) {
      r.box("rubber", 0, 0.067, 0, 0.284, 0.133, 0.38);
      r.round("iron", 0, 0.211, 0, 0.137, 0.301);
      r.oval(cloth, 0, 0.465, -0.074, 0.535, 0.152, 0.574);
      r.oval(cloth, 0, 0.736, 0.213, 0.546, 0.496, 0.133, 0, 0.095);
      r.oval(cloth, 0, 0.889, 0.239, 0.558, 0.302, 0.146, 0, 0.159);
      r.box("black", 0.237, 0.51, 0.041, 0.063, 0.298, 0.331);
      r.box("iron", 0.232, 0.685, -0.019, 0.133, 0.061, 0.459);
    } else {
      r.box("rubber", 0, 0.207, 0, 0.131, 0.403, 0.141);
      r.box("iron", 0, 0.036, 0, 0.181, 0.054, 0.471);
      r.box(cloth, 0, 0.401, -0.069, 0.523, 0.162, 0.517);
      r.oval(cloth, 0, 0.481, -0.051, 0.535, 0.09, 0.533);
      r.box(cloth, 0, 0.731, 0.219, 0.547, 0.537, 0.156, 0, 0.119);
      r.oval(cloth, 0, 0.993, 0.247, 0.542, 0.066, 0.161);
      r.oval(cloth, 0, 0.799, 0.163, 0.484, 0.388, 0.136, 0, 0.128);
      r.box(cloth, 0.26, 0.398, -0.042, 0.085, 0.538, 0.548);
      r.box("iron", 0.26, 0.678, -0.052, 0.091, 0.04, 0.534);
    }
  });
}

// Shallow barrel vault. Extrados, battens and warm downlights follow
// the same section, retaining the depth of the transverse recesses.
export function vault(r: Layout, count: number, drop: number, width: number) {
  const n = 24,
    dx = r.width / n;
  const height = (x: number) => r.height - drop * Math.pow(x / (r.width / 2), 2);
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5 - n / 2) * dx;
    const a = height(x - dx / 2),
      b = height(x + dx / 2),
      roll = Math.atan2(b - a, dx);
    const y = (a + b) / 2,
      span = Math.hypot(dx, b - a);
    r.box("ivory", x, y + 0.056, 0, span + 0.012, 0.114, r.depth + 0.098, 0, 0, roll);
    range(count, r.depth / count, (z) => {
      r.box("steel", x, y - 0.037, z, span + 0.004, 0.07, width, 0, 0, roll);
      r.box("warm", x, y - 0.071, z - width * 0.419, span + 0.005, 0.014, 0.028, 0, 0, roll);
      if (i % 2 === 0) {
        r.round("putty", x, y - 0.079, z, 0.168, 0.026, 0, roll);
        r.round("lamp", x, y - 0.095, z, 0.127, 0.017, 0, roll);
      }
    });
  }
}

function auditorium() {
  const r = new Layout("099", 17.62, 18.42, 5.913, 1.417);
  tiered(r, -4.687, 11, 1.073, 0.182, "tile", (i) => {
    range(10, 0.592, (u) => padded(r, u));
    for (const s of [-1, 1]) {
      range(5, 0.592, (u) => padded(r, s * 5.981 + u));
      if (i === 0 || i === 6)
        range(10, 0.136, (u, k) =>
          r.box(k % 2 ? "rubber" : "sun", s * 3.774 + u, 0.003, -0.484, 0.137, 0.007, 0.067),
        );
    }
  });
  vault(r, 7, 0.793, 0.329);
  for (const s of [-1, 1]) {
    edge(r, s === 1 ? "right" : "left", (w) => {
      wall(r, w, "birch");
      range(4, 4.427, (u, i) => {
        r.box("amaranth", u, 1.748 + 0.613 * (i % 3), 0.011, 2.972, 0.285, 0.016);
        r.box("amaranth", u + 0.427, 3.336 + 0.439 * (i % 2), 0.013, 2.607, 0.265, 0.016);
        r.box("oak", u - 1.91, 2.52, 0.078, 0.138, 5.04, 0.166);
        r.box("warm", u - 1.835, 2.514, 0.128, 0.023, 4.833, 0.021);
      });
    });
    r.at(s * 8.255, 0, 0, () => {
      range(10, 1.067, (v, i) => {
        const rise = i * 0.182;
        r.round("chrome", 0, rise + 0.543, 0.589 + v, 0.033, 1.055);
      });
      r.box("iron", 0, 1.883, 0.589, 0.062, 0.054, 10.963, 0, -0.169);
      r.barrier(0, 0.589, 0.053, 10.962, 0, false, 3);
    });
    speaker(r, 7.655 * s, 3.795, -8.94);
    leafDoor(r, 7.511 * s, -9.023, 0, "walnut", 1.702, true);
    portableBoard(r, 6.441 * s, -7.635, -s * 0.212);
    r.box("chalk", s * 4.557, 4.686, -9.083, 5.727, 0.476, 0.136);
    r.box("grille", s * 4.557, 4.672, -8.999, 5.382, 0.253, 0.038);
  }
  edge(r, "front", (w) => wall(r, w, "oak"));
  edge(r, "back", (w) => wall(r, w, "birch"));
  r.box("day", 0, 3.51, 9.165, 2.738, 2.42, 0.038);
  range(4, 0.911, (u) => r.box("iron", u, 3.523, 9.127, 0.048, 2.502, 0.076));
  r.box("ivory", 0, 1.91, -9.134, 5.28, 3.748, 0.185);
  r.box("chalk", 0, 2.047, -9.028, 4.874, 3.184, 0.067);
  r.box("steel", 0, 3.887, -8.953, 5.081, 0.173, 0.156);
  projector(r, 0, -1.828, 0, 5.202);
  const rise = stage(r, 0, -8.104, 6.631, 2.183, "tile");
  r.at(
    0,
    -7.84,
    0,
    () => {
      lectern(r, 0, 0, "oak", "ivory", 1.957);
      r.sign(
        "XIAMEN UNIVERSITY MALAYSIA\n厦门大学马来西亚分校",
        0,
        0.694,
        0.268,
        1.202,
        0.311,
        0,
        "ivory",
      );
    },
    rise,
  );
  r.station("VT063", 1.731, -6.269, H - rad(8));
  r.station("VT064", 3.769, 0.663, H - 0.471, rad(-4), 5 * 0.182);
  return r;
}
function smart() {
  const r = new Layout("100", 15.328, 15.347, 4.633, 1.418);
  tiered(r, -3.754, 9, 1.189, 0.147, "porcelainWhite", () => {
    for (const s of [-1, 1]) {
      bench(r, s * 2.035, 0, 5, "lemon");
      bench(r, s * 5.946, 0, 4, "lemon");
    }
  });
  for (const side of ["left", "front", "back", "right"] as const) edge(r, side, (w) => wall(r, w));
  r.box("grille", 0, r.height + 0.05, 0, r.width + 0.12, 0.1, r.depth + 0.12);
  // Recessed rectangular light panels in the open grid (VT065, VT066).
  range(103, 0.147, (x) => r.box("base", x, 4.542, 0, 0.019, 0.064, r.depth));
  range(103, 0.147, (z) => r.box("base", 0, 4.542, z, r.width, 0.064, 0.019));
  range(5, 2.94, (x) =>
    range(5, 2.793, (z) => {
      r.box("silver", x, 4.521, z, 0.636, 0.054, 1.229);
      r.box("lamp", x, 4.489, z, 0.579, 0.015, 1.164);
      for (const u of [-0.143, 0.143]) r.box("ivory", x + u, 4.478, z, 0.012, 0.009, 1.165);
    }),
  );
  for (const s of [-1, 1]) {
    display(r, 4.519 * s, 2.082, -7.528, 2.176);
    speaker(r, 6.589 * s, 2.737, -7.442);
    display(r, 7.422 * s, 3.007, 0.993, 1.803, -Q * s, true);
  }
  r.solid("oak", 0, 1.818, -7.593, 5.262, 3.636, 0.154);
  board(r, 0, -7.472, 4.374, 1.327, 2.031);
  pinLights(r, -7.039, 4, 1.116, 3.479);
  r.box("birch", 0, 3.531, -7.091, 5.249, 0.086, 1.032);
  const rise = stage(r, 0, -6.552, 5.111, 1.919, "honeyOak");
  r.at(0, -6.172, 0, () => lectern(r, 0, 0, "silver", "denim", 1.012), rise);
  pleats(r, -7.431, 0, 14.863, "greenCurtain", Q);
  sideExit(r, 1, -5.947);
  r.pillar("chalk", 0, 0.997, 0.849);
  display(r, 0, 2.968, 1.48, 1.641);
  display(r, 0, 3.037, 0.502, 1.639, H);
  r.station("VT065", 0, -2.994, 0, rad(-4), 0.147);
  r.station("VT066", 0, 4.528, 0, rad(-4), 7 * 0.147);
  return r;
}
function seminar() {
  const r = new Layout("101", 13.739, 12.619, 4.533, 1.384);
  tiered(r, -0.986, 6, 1.145, 0.201, "broadloom", (i) => {
    const len = 4 + 2 * Math.floor(i / 2);
    range(len, 0.611, (u) => padded(r, u, true));
    for (const s of [-1, 1]) {
      const count = 5 - Math.floor(i / 2);
      range(count, 0.604, (u) => padded(r, (5.874 - (count - 1) * 0.302) * s + u, true));
    }
  });
  for (const side of ["front", "left", "right", "back"] as const) edge(r, side, (w) => wall(r, w));
  ceiling(r, r.width, r.depth, r.height, "grid");
  for (const s of [-1, 1]) {
    leafDoor(r, 5.597 * s, -6.227, 0, "putty", 1.114, true);
    r.solid("chalk", s * 3.923, r.height / 2, 3.612, 0.564, r.height, 0.602);
    r.box("walnut", s * 3.923, 1.06, 3.612, 0.6, 0.107, 0.631);
    r.box("ivory", s * 1.38, 3.617, -5.715, 0.291, 0.296, 0.466, 0, 0.587);
    r.round("lamp", s * 1.38, 3.536, -5.489, 0.211, 0.067, Q + 0.587);
  }
  board(r, 0, -6.219, 3.518, 1.196, 1.788);
  lectern(r, 0, -5.042, "putty", "base");
  for (const s of [-1, 1]) chair(r, 0.974 * s, -5.321, H, "graphite", "iron");
  projector(r, 0, -1.998, 0, 3.905);
  pleats(r, -6.762, 1.842, 6.087, "tanCurtain", Q, false, 4.495);
  r.station("VT067", -3.027, 4.717, -rad(18), rad(-4), 5 * 0.201);
  r.station("VT068", 1.026, -2.353, rad(19));
  return r;
}
export function lecture(id: string) {
  switch (id) {
    case "099":
      return auditorium();
    case "100":
      return smart();
    case "101":
      return seminar();
    default:
      throw Error(id);
  }
}
