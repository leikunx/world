import { type Layout, range, rad, quarterTurn as Q, halfTurn as H } from "./layout";
import { chair, desk, monitor } from "./furniture";
import { board, lectern, portableBoard } from "./teaching";
import { glass, pull, windowWall } from "./room";
import {
  border,
  cart,
  cornerCounter,
  exitDoor,
  firePoint,
  metalTable,
  roundSeat,
  studio,
} from "./studio-fixtures";

function fluid() {
  const r = studio("109", 8.846, 8.134, { front: 2 });
  exitDoor(r, "back", -2.268, 0.91, true);
  cornerCounter(r, -2.408, 3.635, 3.041, H);
  firePoint(r, 0.512, 3.706, H);
  r.solid("chalk", 0.509, 1.777, 3.906, 0.682, 3.553, 0.347);
  // VT079 has a broad wall return left of the single high window.
  r.solid("chalk", -2.141, 1.782, -3.973, 4.564, 3.563, 0.051);
  for (const x of [-0.816, 2.173]) {
    cart(r, x, -3.273, 0, "marineEnamel", x < 0 ? 1.914 : 1.613);
    border(r, x, -3.273, 1.519, 1.168);
  }
  for (const z of [-0.68, 1.392]) {
    cart(r, -3.579, z, Q, "slate", 1.561);
    border(r, -3.579, z, 1.497, 1.193, Q);
  }
  r.at(3.837, 0.481, -Q, () => {
    r.solid("cabinetBlue", 0, 1.451, -0.431, 2.965, 1.434, 0.091);
    for (const x of [-1.423, 1.423]) r.box("silver", x, 1.102, -0.399, 0.061, 2.204, 0.058);
    range(5, 0.221, (y) => r.box("iron", 0, 1.42 + y, -0.359, 2.688, 0.027, 0.029));
    cart(r, 0, 0.164, 0, "marineEnamel", 1.229);
    border(r, 0, 0.164, 1.611, 1.224);
  });
  r.station("VT079", 0.562, -1.229, -rad(5));
  return r;
}

// VT080: conventional paired windows next to the desk, then floor-to-ceiling
// glass after the projecting pier. The glass is a closed boundary.
function laboratorySide(r: Layout, span: number) {
  const split = 1.792;
  const run = span / 2 + split;
  const step = run / 3;
  r.at(split - run / 2, 0, 0, () =>
    range(3, step, (u) => {
      r.at(u, 0, 0, () => {
        const width = 1.576;
        windowWall(r, width, r.height, 0.362, false);
        for (const side of [-1, 1]) {
          const filler = (step - width) * 0.5;
          r.solid(
            "chalk",
            (side * (step + width)) / 4,
            r.height / 2,
            -0.04,
            filler,
            r.height,
            0.086,
          );
          r.box("iron", side * 0.752, 1.876, 0.026, 0.09, 3.114, 0.1);
        }
        range(4, 0.133, (dy) => r.box("iron", 0, 3.106 + dy, 0.042, width, 0.04, 0.068));
        r.box("iron", 0, 2.801, 0.024, width, 0.114, 0.074);
      });
    }),
  );
  const pane = span - run;
  r.at(split + pane / 2, 0, 0, () => {
    windowWall(r, pane, r.height, 0.044);
    glass(r, 0, 0.123, pane);
    for (const s of [-1, 1]) pull(r, -pane / 4 + s * 0.071, 0.123);
    r.box("iron", 0, 2.376, 0.159, pane, 0.119, 0.089);
  });
}
function glassBay() {
  const r = studio("110", 10.744, 13.866, { left: laboratorySide, front: 0, back: 3 });
  exitDoor(r, "right", -3.764, 0.839, true);
  glass(r, -1.144, -6.821, 2.212, 2.624);
  pull(r, -1.22, -6.778);
  pull(r, -1.067, -6.778);
  r.box("iron", -1.144, 2.599, -6.813, 2.263, 0.082, 0.138);
  for (const [x, z, a] of [
    [0.035, 2.075, Q],
    [0.027, 0.252, Q],
    [2.479, -5.966, 0],
    [0.708, -5.977, 0],
    [-3.067, 5.893, H],
  ] as const) {
    cart(r, x, z, a, "silver", 2.576, true);
    border(r, x, z, 1.509, 1.057, a);
  }
  r.solid("chalk", -5.112, 1.793, -1.792, 0.472, 3.586, 0.579);
  metalTable(r, -4.795, 1.831, 2.322, Q, true);
  r.at(-4.795, 1.831, Q, () => monitor(r, -0.486, -0.143));
  // Window-side cupboard and the small shared desk beside the central
  // frames. All fittings are visual only. Keep the west aisle clear.
  // A separate framed rack flanks the window on its other side.
  cart(r, -4.713, 3.95, Q, "silver", 2.219, true);
  border(r, -4.713, 3.95, 1.457, 1.038, Q);
  r.solid("steel", -4.738, 1.117, -0.075, 0.986, 2.234, 1.229);
  r.box("charcoal", -4.226, 1.163, -0.075, 0.043, 2.048, 1.091);
  for (const z of [-0.612, -0.069, 0.466]) r.box("silver", -4.19, 1.152, z, 0.032, 2.077, 0.038);
  for (const y of [0.165, 0.842, 1.463, 2.177])
    r.box("steel", -4.19, y, -0.075, 0.035, 0.033, 1.099);
  metalTable(r, 1.175, 1.586, 1.421, 0, false);
  for (const offset of [-0.346, 0.346]) monitor(r, 1.175 + offset, 1.481);
  chair(r, 1.354, 2.248, -0.193, "black", "steel");
  // A recessed dark frame lies behind the original glazed doorway.
  for (const x of [-4.919, -3.207, -2.294, 0.021, 1.739, 3.462, 5.107]) {
    r.box("iron", x, 1.719, -6.743, 0.084, 3.431, 0.129);
  }
  r.box("iron", 0, 2.859, -6.736, 10.685, 0.113, 0.127);
  metalTable(r, -1.083, -3.766, 2.366, 0, false, "black", 2);
  metalTable(r, -0.093, 6.338, 2.685, H, true);
  cornerCounter(r, 4.925, 0.781, 3.971, -Q);
  lectern(r, 4.806, 3.121, "silver", "slate");
  portableBoard(r, -1.516, -1.104, 0.296);
  firePoint(r, 5.289, -2.209, -Q);
  r.station("VT080", -2.743, 3.862, -rad(12));
  r.station("VT081", 0.149, -3.092, -rad(24));
  return r;
}
function boardBay() {
  const r = studio("111", 8.448, 9.176, { left: 2 });
  portableBoard(r, -0.051, -3.887);
  r.sign("FIRST AID", -0.063, 2.49, -4.539, 0.772, 0.232, 0, "teal");
  // The small folding chair has crossed legs and an open tubular back.
  r.at(1.576, -4.064, -0.172, () => {
    r.barrier(0, 0, 0.483, 0.491, 0, false, 0.841);
    r.box("graphite", 0, 0.467, 0, 0.44, 0.039, 0.419);
    r.box("graphite", 0, 0.759, -0.176, 0.457, 0.137, 0.031, 0, -0.106);
    for (const s of [-1, 1]) {
      r.box("iron", s * 0.209, 0.405, 0, 0.023, 0.895, 0.021, 0, -0.467);
      r.box("iron", s * 0.209, 0.249, 0, 0.021, 0.628, 0.019, 0, 0.655);
      r.round("silver", s * 0.217, 0.257, 0.056, 0.042, 0.02, 0, Q);
    }
    r.box("iron", 0, 0.141, -0.11, 0.426, 0.018, 0.018);
  });
  border(r, -0.024, -3.887, 2.291, 0.874, 0, true);
  border(r, 1.579, -4.051, 0.761, 0.701, 0, true);
  exitDoor(r, "right", -2.998);
  r.solid("chalk", 4.025, 1.784, -0.029, 0.432, 3.568, 0.597);
  firePoint(r, 3.755, -0.077, -Q);
  cornerCounter(r, 3.763, 2.611, 3.319, -Q);
  for (const s of [-1, 1]) {
    cart(r, 1.382 * s, 3.661, H, "steel", 1.755);
    metalTable(r, -3.393, s * 1.129, 1.54, Q, s > 0);
  }
  border(r, 0, 3.639, 4.564, 1.226, H);
  border(r, -3.401, 0, 1.338, 4.466, 0, true);
  r.station("VT082", -0.147, -1.339, 0);
  return r;
}
function thermo() {
  const r = studio("112", 11.256, 12.432, { right: 3 });
  exitDoor(r, "front", 0.621);
  exitDoor(r, "left", -3.564);
  // The two freestanding rows sit at right angles to the door wall.
  for (const z of [-1.813, 1.629]) {
    r.at(-2.636, z, Q, () => {
      metalTable(r, 0, 0, 2.239, 0, true, "putty", 2);
      r.solid("cabinetBlue", 0.454, 1.357, -0.282, 0.875, 1.176, 0.202);
      r.box("chrome", 0.461, 1.461, -0.162, 0.569, 0.899, 0.067);
      border(r, 0, 0.103, 2.63, 1.427);
    });
  }
  for (const z of [-2.744, 0.146, 2.966]) {
    metalTable(r, 4.787, z, 2.243, -Q, true, "putty");
    border(r, 4.787, z, 2.524, 1.477, -Q);
    chair(r, 3.921, z, -Q, "azure");
  }
  metalTable(r, -2.899, -5.569, 2.857, 0, true, "putty", 1);
  border(r, -2.899, -5.481, 3.368, 1.38);
  r.solid("slate", 1.692, 0.343, -5.956, 0.336, 0.686, 0.398);
  r.box("terracotta", 1.692, 0.707, -5.956, 0.368, 0.107, 0.412);
  desk(r, 2.917, -5.936, 0.783, 0.476, "graphite");
  metalTable(r, 1.902, 3.408, 1.813, H, false, "black", 2);
  border(r, 1.902, 3.194, 2.099, 1.397, H, true);
  board(r, -1.865, 6.142, 3.243, 1.143, 1.52, H);
  lectern(r, -3.672, 5.291, "putty", "slate");
  r.station("VT083", 0.479, -1.403, -rad(2));
  r.station("VT084", -0.263, 0.031, Q - rad(6));
  return r;
}
function centralBay() {
  const r = studio("113", 11.423, 10.053, { right: 3 });
  exitDoor(r, "back", -2.66, 0.814, true);
  exitDoor(r, "left", 3.08);
  r.solid("chalk", -4.123, 1.784, -4.769, 0.613, 3.568, 0.554);
  firePoint(r, -4.096, -4.481);
  cornerCounter(r, -2.218, -4.628, 2.934);
  board(r, 1.954, -4.973, 3.043, 1.147, 1.55);
  lectern(r, 3.508, -4.291);
  for (const s of [-1, 1]) {
    const x = 1.461 * s;
    metalTable(r, x, -0.611, 1.961, 0, true, "chalk");
    r.solid("cabinetBlue", x - 0.534, 1.362, -0.851, 0.593, 1.187, 0.136);
    border(r, x, -0.618, 2.183, 1.162);
    roundSeat(r, x + 0.383, 0.024);
    metalTable(r, 4.958, s * 1.535, 2.035, -Q, true, "putty");
    chair(r, 4.22, s * 1.535, -Q, s > 0 ? "lime" : "cream");
    cart(r, -4.821, 1.749 * s, Q, "cabinetBlue", 1.801);
  }
  desk(r, -1.616, 0.966, 1.901, 0.635, "slate");
  for (const s of [-1, 1]) chair(r, -1.612 + 0.434 * s, 1.538, 0, "azure");
  border(r, -1.61, 1.192, 2.085, 1.28, 0, true);
  r.station("VT085", -0.762, 2.778, -rad(11));
  return r;
}
function controlBay() {
  const r = studio("114", 10.872, 10.692, { left: 0 });
  exitDoor(r, "right", -4.379);
  exitDoor(r, "right", 2.997);
  range(4, 2.052, (x, i) => {
    const z = -4.32 + (i % 2) * 0.237;
    cart(r, x, z, 0, "chrome", 2.101 + 0.071 * i, true);
    border(r, x, z, 1.558, 1.154);
  });
  for (const s of [-1, 1]) {
    for (const z of [-0.968, 1.136]) {
      cart(r, s * 4.477, z, -s * Q, "chrome", 2.267, true);
      border(r, s * 4.477, z, 1.479, 1.154, Q);
    }
  }
  cornerCounter(r, 3.779, 4.902, 2.306, H);
  desk(r, -0.403, 4.797, 3.671, 0.699, "chalk", H);
  for (const x of [-1.844, 0.947]) chair(r, x, 4.097, H, "lime");
  firePoint(r, 1.923, 5.227, H);
  r.station("VT086", 0.564, -0.352, rad(1));
  return r;
}
function windowBay() {
  const r = studio("115", 10.647, 13.879, { left: 0, front: 0, back: 3 });
  glass(r, 0, -6.874, 10.613, r.height);
  r.box("iron", 0, 2.534, -6.834, 10.621, 0.077, 0.091);
  for (const z of [-4.477, 0.041, 4.487]) {
    r.solid("chalk", -5.032, 1.784, z, 0.573, 3.568, 0.596);
    r.solid("chalk", 5.047, 1.784, z, 0.574, 3.568, 0.597);
  }
  for (const z of [-2.017, 2.087]) {
    desk(r, -4.798, z, 2.681, 0.677, "putty", Q);
    for (const u of [-0.707, 0.707]) {
      monitor(r, -4.949, z + u, Q);
      chair(r, -4.081, z + u, Q, "azure");
    }
    cart(r, 4.564, z, -Q, "cabinetBlue", 1.893);
    border(r, 4.564, z, 1.702, 1.396, Q);
  }
  metalTable(r, 0.083, -1.59, 2.315, 0, false, "black", 2);
  border(r, 0.083, -1.34, 2.593, 1.536, 0, true);
  for (const x of [-0.897, 1.071]) {
    metalTable(r, x, 4.115, 1.869, H, true, "chalk");
    chair(r, x, 3.509, H, "azure");
  }
  exitDoor(r, "right", 0.984);
  firePoint(r, 4.687, 0.038, -Q);
  r.station("VT087", -0.233, 1.632, -rad(7));
  return r;
}
export function engineering(id: string) {
  switch (id) {
    case "109":
      return fluid();
    case "110":
      return glassBay();
    case "111":
      return boardBay();
    case "112":
      return thermo();
    case "113":
      return centralBay();
    case "114":
      return controlBay();
    case "115":
      return windowBay();
    default:
      throw Error(id);
  }
}
