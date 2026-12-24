import { type Layout, halfTurn as H, quarterTurn as Q, range, rad } from "./layout";
import { island, locker } from "./casework";
import { studio, roundSeat, exitDoor, firePoint } from "./studio-fixtures";
import { monitor } from "./furniture";
import { board } from "./teaching";

// The recesses in VT119 carry both the stool and the pull-out shelf. These
// architectural models use generic screen props with no operational controls.
function computerRow(r: Layout, x: number, z: number, n: number, angle: number, wall = false) {
  r.at(x, z, angle, () => {
    const len = 1.449 * n;
    const d = wall ? 0.738 : 1.498;
    r.barrier(0, 0, len, d, 0, false, 0.925);
    r.box("black", 0, 0.883, 0, len, 0.061, d);
    r.box("slate", 0, 0.449, wall ? -0.325 : 0, len - 0.045, 0.864, 0.051);
    range(n + 1, 1.449, (u) => r.box("putty", u, 0.428, 0, 0.049, 0.856, d - 0.079));
    for (const s of wall ? [1] : [1, -1]) {
      r.at(0, 0, s < 0 ? H : 0, () => {
        range(n, 1.449, (u, i) => {
          const f = d * 0.5;
          r.box("steel", u - 0.456, 0.071, f - 0.364, 0.471, 0.142, 0.613);
          r.box("putty", u - 0.456, 0.456, f - 0.359, 0.503, 0.773, 0.659);
          range(3, 0.232, (v) => {
            r.box("base", u - 0.456, 0.477 + v, f - 0.024, 0.467, 0.216, 0.034);
            r.box("chrome", u - 0.456, 0.517 + v, f + 0.003, 0.171, 0.016, 0.025);
          });
          r.box("putty", u + 0.267, 0.745, f - 0.327, 0.794, 0.04, 0.63);
          r.box("black", u + 0.267, 0.777, f - 0.078, 0.428, 0.024, 0.139);
          r.at(u + 0.283, f - 0.412, 0, () => monitor(r, 0, 0), 0.153);
          const v = u - 0.421;
          r.box("ivory", v, 0.951, f - 0.357, 0.28, 0.075, 0.354);
          r.box("chalk", v, 1.135, f - 0.456, 0.163, 0.378, 0.084, 0, -0.121);
          r.round("black", v, 1.318, f - 0.367, 0.124, 0.191, Q);
          roundSeat(r, u + 0.249, f + 0.061 + (i % 3) * 0.036, "cobalt", 0.56);
        });
      });
    }
  });
}
function shelves() {
  const r = studio("137", 8.547, 10.916, { left: 2 });
  island(r, -0.219, 0, 5.771, 0, { shelving: 2, seats: 5, objects: 5 });
  island(r, 0.421, -4.984, 6.558, 0, { ends: 1, upper: "shelf", objects: 4 });
  island(r, -0.726, 5.009, 5.993, H, { ends: 1, objects: 5, screen: true });
  r.box("putty", -0.217, 2.166, -5.237, 4.607, 0.605, 0.34);
  // Continuous strip fixtures running with the central row.
  for (const z of [-2.143, 1.873]) {
    r.box("chrome", 0, 3.432, z, 5.311, 0.073, 0.294);
    r.box("lamp", 0, 3.379, z, 5.24, 0.039, 0.237);
  }
  exitDoor(r, "right", -2.347);
  firePoint(r, 4.134, -1.456, -Q);
  r.station("VT118", 0.012, 2.002, rad(-31));
  return r;
}
function screens() {
  const r = studio("138", 12.454, 11.778, { right: 4 }, "polishedTile");
  for (const z of [-3.541, 0.093, 3.727]) computerRow(r, -0.125, z, 6, 0);
  exitDoor(r, "front", 2.881);
  exitDoor(r, "left", 0.532);
  board(r, -0.164, 5.799, 4.744, 1.262, 1.687, H);
  r.station("VT119", 0.759, -1.703, 0);
  return r;
}
function adjoiningBay() {
  const r = studio("139", 10.651, 10.74, { left: 2 });
  computerRow(r, 0.56, -0.396, 4, 0);
  r.at(0.56, -0.396, 0, () => {
    range(5, 1.423, (u) => r.box("chalk", u, 1.44, 0, 0.047, 1.063, 0.065));
    for (const y of [1.561, 1.909]) r.box("ivory", 0, y, 0, 5.729, 0.052, 0.437);
  });
  for (const s of [-1, 1])
    island(r, 1.01, s * 4.957, 7.413, s > 0 ? H : 0, {
      ends: 1,
      upper: "solid",
      face: "base",
      objects: s > 0 ? 1 : 2,
    });
  island(r, -4.846, -0.717, 7.932, Q, { ends: 1, objects: 2 });
  r.at(-4.721, 1.456, Q, () => {
    r.box("ivory", 0, 1.243, 0, 1.357, 0.634, 0.426);
    r.box("graphite", 0, 1.254, 0.22, 1.16, 0.415, 0.012);
    range(9, 0.125, (u) => r.box("silver", u, 1.268, 0.234, 0.036, 0.325, 0.025));
  });
  r.solid("chalk", -3.183, 1.781, -1.677, 0.12, 3.562, 7.379);
  r.solid("chalk", -3.183, 1.781, 4.316, 0.12, 3.562, 2.11);
  r.solid("chalk", -3.183, 2.969, 2.636, 0.12, 1.197, 1.261);
  r.solid("putty", -2.554, 1.16, 3.247, 1.337, 2.32, 0.054);
  r.box("iron", -2.134, 1.022, 3.181, 0.173, 0.039, 0.065);
  exitDoor(r, "right", -1.251);
  firePoint(r, 5.195, -0.081, -Q);
  r.station("VT120", 1.592, 1.459, rad(2));
  r.station("VT121", -3.843, 1.481, Q);
  return r;
}
function caseAisle() {
  const r = studio("140", 7.039, 12.358, { back: 2 });
  island(r, 0, 0.103, 8.157, Q, { shelving: 2, objects: 6, screen: true });
  for (const s of [-1, 1]) {
    island(r, s * 3.111, -0.153, 10.667, -s * Q, {
      ends: 1,
      upper: "solid",
      face: "base",
      objects: s > 0 ? 4 : 1,
    });
    range(6, 1.451, (u) => r.box("ivory", s * 3.441, 1.197, u, 0.042, 0.114, 0.179));
  }
  exitDoor(r, "front", 0.985, 0.886, true);
  r.station("VT122", -1.832, 1.867, Q);
  r.station("VT123", 1.751, 2.607, rad(-133));
  return r;
}
function tanks() {
  const r = studio("141", 6.677, 13.676, {}, "porcelainWhite", 3.761);
  for (const s of [-1, 1]) {
    r.at(1.518 * s, -0.069, -s * Q, () => {
      r.barrier(0, 0, 8.908, 0.913, 0, false, 2.547);
      range(7, 1.468, (u) => {
        for (const v of [-0.414, 0.414]) {
          r.box("merbau", u, 1.273, v, 0.067, 2.546, 0.067);
          r.box("terracotta", u + 0.026, 1.273, v + 0.016, 0.024, 2.546, 0.046);
          for (const h of [0.456, 1.371, 2.363])
            r.round("silver", u, h, v + 0.042, 0.031, 0.018, Q);
        }
      });
      for (const h of [0.477, 1.394, 2.376]) {
        r.box("merbau", 0, h, 0, 8.889, 0.1, 0.901);
        r.box("lamp", 0, h - 0.095, 0.346, 8.704, 0.056, 0.093);
        if (h > 2) continue;
        range(6, 1.468, (u, i) => {
          r.box("iron", u, h + 0.061, 0, 1.337, 0.043, 0.707);
          for (const t of [-1, 1]) {
            r.box("glass", u, h + 0.429, 0.351 * t, 1.346, 0.713, 0.013);
            r.box("glass", u + 0.668 * t, h + 0.429, 0, 0.014, 0.713, 0.71);
            r.box("graphite", u, h + 0.786, 0.351 * t, 1.36, 0.035, 0.029);
          }
          r.box("glass", u, h + 0.687, 0, 1.294, 0.017, 0.671);
          r.box(i % 2 ? "olive" : "navy", u, h + 0.416, -0.322, 1.31, 0.514, 0.017);
          r.box("frost", u, h + 0.367, 0.323, 1.277, 0.041, 0.008);
          r.box("chrome", u - 0.411, h + 0.717, 0.341, 0.091, 0.075, 0.022);
          r.box(i % 3 ? "olive" : "earth", u, h + 0.128, 0, 1.314, 0.089, 0.674);
          for (let j = 0; j < 5; j++) {
            r.oval(
              j % 2 ? "leaf" : "sprout",
              u + (j - 2) * 0.164,
              h + 0.221 + 0.053 * ((i + j) % 3),
              0.054 * Math.cos(j * 7),
              0.095,
              0.291,
              0.112,
              0,
              0,
              j * 0.217 - 0.497,
            );
          }
        });
      }
    });
  }
  exitDoor(r, "back", 0);
  island(r, -0.132, -6.369, 4.593, 0, { ends: 1, face: "chalk", objects: 6 });
  r.station("VT124", 0.019, -0.14, rad(-84));
  return r;
}
function longHall(id: string) {
  const cross = id === "142";
  const r = studio(
    id,
    14.603,
    cross ? 11.791 : 14.145,
    cross ? { left: 4 } : { right: 5, front: 0 },
  );
  const dx = r.width * 0.5,
    dz = r.depth * 0.5;
  const rows = cross ? 2 : 3;
  range(rows, 3.548, (z) => {
    island(r, -0.014, z, 9.819, 0, { seats: 8, objects: cross ? 2 : 4 });
    r.box("base", 0, 1.031, z, 9.79, 0.271, 0.119);
    r.box("slate", 0, 1.173, z, 9.811, 0.025, 0.154);
    if (cross)
      range(6, 1.493, (u, i) => {
        r.box("blueTape", u, 0.922, z, 0.031, 0.008, 1.435);
        if (i % 3 === 1)
          for (const sign of [-1, 1])
            r.box("scarlet", u + 0.48, 0.921, z + 0.44 + sign * 0.151, 0.462, 0.006, 0.03);
      });
  });
  if (cross) {
    island(r, -6.892, 0, 9.616, Q, { ends: 1, objects: 5 });
    island(r, 6.875, -0.265, 5.837, -Q, { ends: 1, upper: "glass" });
    locker(r, -3.926, -5.532, 4.306, 0, "base", true);
    locker(r, 1.434, -5.532, 3.831, 0, "base", true);
    island(r, -4.035, -5.449, 4.384, 0, { ends: 1, objects: 2 });
    island(r, 2.893, -5.449, 6.437, 0, { ends: 1, objects: 2 });
    exitDoor(r, "front", -1.118);
    board(r, 0, dz - 0.055, 3.878, 1.146, 1.815, H);
    exitDoor(r, "right", 4.308);
    r.station("VT125", -0.587, 0.011, rad(-5));
  } else {
    for (const s of [-1, 1])
      island(r, 0, s * (dz - 0.436), 10.724, s > 0 ? H : 0, {
        ends: 1,
        objects: 3,
        upper: s < 0 ? "shelf" : undefined,
      });
    exitDoor(r, "left", 2.419);
    exitDoor(r, "left", -2.786);
    firePoint(r, -dx + 0.13, 0.771, Q);
    for (const x of [-5.795, -4.34, -2.888, -1.431, 0.031]) {
      r.box("slate", x, 1.291, -6.72, 0.031, 1.079, 0.114);
    }
    board(r, 0, dz - 0.095, 5.073, 1.531, 1.945, H);
    r.station("VT126", 1.77, 1.83, 0);
  }
  return r;
}

export function teachingBay(id: string) {
  switch (id) {
    case "137":
      return shelves();
    case "138":
      return screens();
    case "139":
      return adjoiningBay();
    case "140":
      return caseAisle();
    case "141":
      return tanks();
    case "142":
    case "143":
      return longHall(id);
    default:
      throw Error(id);
  }
}
