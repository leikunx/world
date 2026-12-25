import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { chair, desk, lowCupboard, plant } from "./furniture";
import { edge, wall, room, windowWall } from "./room";
import { leafDoor, speaker } from "./elements";
import {
  bench,
  board,
  brightWindows,
  display,
  glazedDoor,
  lectern,
  pinLights,
  pleats,
  portableBoard,
  sideExit,
} from "./teaching";
import { vault } from "./lecture";

function lightGrid(r: Layout) {
  r.box("chalk", 0, r.height + 0.05, 0, r.width + 0.07, 0.1, r.depth + 0.07);
  range(6, r.depth / 6, (z) => pinLights(r, z, 4, r.width / 4));
  range(2, r.depth * 0.42, (z) => {
    r.box("putty", 0, r.height - 0.012, z, 0.953, 0.068, 0.897);
    range(11, 0.059, (u) => r.box("steel", 0, r.height - 0.05, z + u, 0.694, 0.015, 0.023));
  });
}
function dualTable(
  r: Layout,
  x: number,
  z: number,
  style: "seminar" | "lecture" | "blue",
  angle = 0,
) {
  r.at(x, z, angle, () => {
    const fixed = style === "seminar";
    const f = fixed ? "birch" : style === "lecture" ? "beech" : "ash";
    const color = fixed ? "graphite" : "azure";
    r.barrier(0, 0, 1.437, 0.521, 0, false, 0.766);
    r.box(f, 0, 0.746, 0, 1.412, 0.043, 0.519);
    r.box("steel", 0, 0.701, 0.014, 1.336, 0.045, 0.079);
    r.box(fixed ? "graphite" : "steel", 0, 0.501, -0.201, 1.282, 0.321, 0.031);
    if (fixed) {
      r.box("iron", 0, 0.769, -0.143, 0.312, 0.012, 0.076);
      r.box("silver", 0, 0.777, -0.139, 0.292, 0.005, 0.059);
    }
    for (const s of [-1, 1]) {
      const u = s * 0.631;
      r.box("iron", u, 0.38, -0.026, 0.048, 0.695, 0.076, 0, -0.125);
      r.box("silver", u, 0.064, 0.016, 0.057, 0.066, 0.468);
      for (const t of [-1, 1]) r.round("rubber", u, 0.032, 0.188 * t, 0.059, 0.051, 0, Q);
      chair(r, s * 0.363, 0.542, rad(-s * 3), color, "iron");
      if (!fixed) r.box("graphiteBlue", s * 0.363, 0.853, 0.797, 0.139, 0.027, 0.012);
    }
  });
}
function smart(id: string) {
  const green = id === "103";
  const r = new Layout(id, 8.483, green ? 10.918 : 12.727, 3.386, 1.298);
  const w = r.width / 2,
    d = r.depth / 2;
  r.floor("porcelainWhite", 0, 0, r.width, r.depth);
  lightGrid(r);
  for (const e of ["front", "left", "right", "back"] as const)
    edge(r, e, (span) => {
      if (green && e === "right") brightWindows(r, span, 4, true);
      else if (!green && e !== "front") {
        const gap = e === "right" ? 2.415 : 0;
        windowWall(r, span);
        const n = e === "back" ? 5 : 7;
        range(n, (span - gap) / n, (u) =>
          pleats(r, u + gap * 0.5, 0.159, (span - gap) / n + 0.011, "tanCurtain"),
        );
      } else wall(r, span);
    });
  if (green) {
    glazedDoor(r, -3.108, -d + 0.038);
    r.solid("chalk", 0, 1.619, -d + 0.047, 5.246, 3.238, 0.106);
    r.box("brick", 2.723, 1.645, -d + 0.019, 0.213, 3.29, 0.042);
    r.solid("sage", 0, 1.503, d - 0.068, r.width, 3.006, 0.069);
    range(7, 1.385, (x) => r.box("iron", x, 1.555, d - 0.111, 0.049, 3.11, 0.06));
    r.box("iron", 0, 2.429, d - 0.103, r.width, 0.053, 0.059);
    glazedDoor(r, -w + 0.047, d - 1.002, Q);
    plant(r, 3.392, -d + 0.511, 1.347);
  } else {
    glazedDoor(r, w - 0.063, -d + 1.126, -Q);
    r.box("brick", 3.536, 2.191, -d + 0.042, 0.06, 2.307, 0.065);
  }
  const pz = green ? 1.792 : 1.937;
  const columnSide = green ? 1 : -1;
  r.solid("chalk", 2.106 * columnSide, r.height / 2, pz, 0.668, r.height, 0.617);
  display(r, 2.106 * columnSide, 2.493, pz + 0.388, 1.482);
  board(r, 0.097, -d + 0.184, 4.67, 1.501, 1.647);
  display(r, 0.097, 1.671, -d + 0.291, 2.369);
  lectern(r, green ? 3.083 : -3.138, -d + (green ? 1.458 : 1.163), "silver", "putty", 0.827);
  const first = green ? -2.979 : -3.691,
    space = green ? 1.234 : 1.32;
  for (let i = 0; i < (green ? 6 : 7); i++) {
    const z = first + i * space;
    for (const s of [-1, 1])
      for (const u of [1.302, 2.749]) {
        if (s === columnSide && Math.abs(z - pz) < 1.01) continue;
        dualTable(r, s * u, z, green ? "seminar" : "blue");
      }
  }
  if (green) {
    r.station("VT071", 0.176, -2.432, 0);
    r.station("VT072", -1.399, 4.542, -rad(11));
  } else {
    r.station("VT069", 0.046, -3.169, 0);
    r.station("VT070", 0, 4.773, 0);
  }
  return r;
}

function generic() {
  const r = new Layout("104", 9.953, 11.434, 3.456, 1.348);
  room(r, "tile", "grid", ["left", "back"]);
  edge(r, "left", (w) => brightWindows(r, w, 4));
  edge(r, "back", (w) => wall(r, w));
  board(r, 0, -5.663, 4.369);
  lectern(r, 0, -4.518, "walnut", "merbau");
  r.solid("chalk", -3.843, 1.731, -0.559, 0.517, 3.462, 0.502);
  r.solid("chalk", 4.638, 1.731, 0.061, 0.535, 3.462, 0.589);
  sideExit(r, 1, -4.441);
  for (const s of [-1, 1]) {
    speaker(r, 3.811 * s, 2.376, -5.592);
    range(6, 1.239, (z) => {
      for (const u of [1.326, 2.769]) dualTable(r, u * s, z + 1.106, "lecture");
    });
  }
  r.station("VT073", 0, 0.052, H);
  return r;
}
function fixed() {
  const r = new Layout("105", 10.513, 11.81, 3.511, 1.356);
  room(r, "marble", "grid", ["right"]);
  edge(r, "right", (w) => {
    wall(r, w);
    range(4, 2.468, (u) => {
      r.box("iron", u, 1.973, 0.043, 1.326, 1.542, 0.085);
      r.box("day", u, 1.973, 0.095, 1.184, 1.413, 0.036);
      r.box("iron", u, 1.777, 0.123, 1.216, 0.061, 0.034);
      pleats(r, u, 0.233, 1.656, "#a49180", 0, true, 2.989);
      r.box("walnut", u, 0.916, 0.243, 0.467, 0.079, 0.171);
    });
  });
  range(6, 1.206, (z) => {
    for (const s of [-1, 1]) bench(r, s * 2.361, 1.211 + z, 6, "walnut", true);
  });
  sideExit(r, -1, -4.726);
  r.solid("chalk", -5.051, r.height / 2, -1.772, 0.447, r.height, 0.474);
  board(r, 0, -5.841, 4.263, 1.278, 1.731);
  lectern(r, 0, -4.317, "base", "putty");
  r.station("VT074", 0, -2.246, 0);
  return r;
}
function business() {
  const r = new Layout("106", 9.811, 10.965, 3.451, 1.324);
  r.floor("broadloom", 0, 0, r.width, r.depth);
  vault(r, 3, 0.351, 0.214);
  for (const side of ["front", "left", "back", "right"] as const)
    edge(r, side, (w) => wall(r, w, side === "right" ? "putty" : "oak"));
  range(13, 0.754, (x) => r.box("walnut", x, 1.678, -5.474, 0.017, 3.356, 0.044));
  range(3, 2.858, (u) => {
    r.box("linenGrey", u, 1.748, 5.46, 2.061, 2.741, 0.055);
    r.box("walnut", u - 1.049, 1.745, 5.413, 0.047, 2.825, 0.103);
  });
  r.box("iron", 0, 3.103, -5.381, 3.843, 0.081, 0.143);
  r.box("chalk", 0, 2.071, -5.359, 3.609, 1.674, 0.034);
  r.box("silver", 0, 1.211, -5.357, 3.66, 0.033, 0.061);
  leafDoor(r, -3.557, -5.391, 0, "walnut", 1.221, true);
  portableBoard(r, -4.372, -3.723, Q - 0.227);
  lectern(r, 0, -4.189, "silver", "graphiteBlue", 1.194);
  // The narrow wooden desk beside the blue lectern is a separate piece.
  desk(r, -1.194, -4.395, 1.029, 0.573, "beech", 0, true);
  chair(r, -1.198, -4.989, H, "graphite", "chrome");
  range(5, 1.439, (u, i) => {
    const z = 0.469 + u;
    desk(r, 0, z, 6.871, 0.667, "oak", 0, true);
    r.box("walnut", 0, 0.448, z - 0.316, 6.836, 0.533, 0.044);
    r.box("birch", 0, 0.609, z - 0.337, 6.809, 0.039, 0.014);
    for (const s of [-1, 1]) r.box("walnut", s * 3.371, 0.361, z, 0.12, 0.714, 0.624);
    range(7, 0.912, (x, j) =>
      chair(r, x, z + 0.629, rad(((j * 17 + i * 7) % 13) - 6), "graphite", "chrome", true),
    );
  });
  r.station("VT075", -3.872, -1.741, -rad(43));
  return r;
}

function writingSeat(r: Layout, x: number, z: number, a: number) {
  r.at(x, z, a, () => {
    r.barrier(0.048, -0.036, 0.716, 0.833, 0, false, 0.929);
    r.round("steel", 0, 0.11, 0, 0.449, 0.144);
    range(4, H / 2, (theta) =>
      r.at(0, 0, theta, () => {
        r.box("iron", 0, 0.078, 0.217, 0.087, 0.073, 0.223);
        r.round("rubber", 0, 0.042, 0.276, 0.08, 0.065, 0, Q);
      }),
    );
    r.round("silver", 0, 0.318, 0, 0.083, 0.298);
    r.oval("limeSeat", 0, 0.481, 0, 0.584, 0.089, 0.525);
    for (const s of [-1, 1])
      r.box("limeSeat", 0.23 * s, 0.72, 0.199, 0.061, 0.427, 0.081, 0, 0.116);
    r.oval("limeSeat", 0, 0.934, 0.231, 0.537, 0.072, 0.067);
    range(10, 0.044, (u) => r.box("limeSeat", u, 0.806, 0.207, 0.024, 0.238, 0.025, 0, 0.127));
    range(5, 0.052, (u) => r.box("limeSeat", 0, 0.805 + u, 0.205 + u * 0.127, 0.477, 0.023, 0.032));
    r.round("silver", 0.304, 0.572, 0.031, 0.043, 0.344);
    r.box("chrome", 0.303, 0.705, -0.113, 0.047, 0.043, 0.337);
    r.box("chalk", 0.176, 0.734, -0.266, 0.466, 0.036, 0.337);
  });
}
function traditional() {
  const r = new Layout("107", 8.242, 9.647, 3.791, 1.338);
  room(r, "honeyOak", "plain", ["left", "back", "right"]);
  edge(r, "left", (w) => {
    wall(r, w, "slat");
    r.box("day", 0, 3.444, 0.013, w, 0.444, 0.017);
    range(7, w / 7, (x) => r.box("iron", x, 3.478, 0.024, 0.046, 0.465, 0.034));
    lowCupboard(r, 0, 0.283, 8.765, 0.858, 0.553, "birch");
    range(5, 1.604, (x, i) => {
      r.box(i % 2 ? "ivory" : "putty", x, 1.689 + 0.163 * Math.sin(i), 0.02, 0.349, 0.538, 0.027);
      r.box("chalk", x, 0.949, 0.28, 0.411, 0.114, 0.384);
    });
  });
  edge(r, "back", (w) => {
    wall(r, w, "slat");
    const length = 3.492;
    const turn = -w / 2 + length / 2 + 0.163;
    r.box("day", 0, 3.494, 0.02, w, 0.479, 0.034);
    range(6, w / 6, (x) => r.box("iron", x, 3.497, 0.042, 0.062, 0.491, 0.045));
    pleats(r, turn, 0.132, length, "greenCurtain");
    lowCupboard(r, turn, 0.522, 2.369, 0.925, 0.538, "birch");
    lowCupboard(r, 1.807, 0.296, 4.39, 0.839, 0.568, "ash");
    for (const u of [0.581, 2.633]) {
      r.box("ivory", u, 1.661, 0.055, 0.342, 0.55, 0.014);
      r.box("chalk", u, 0.93, 0.271, 0.421, 0.179, 0.416);
    }
  });
  edge(r, "right", (w) => {
    windowWall(r, w, r.height, 0.022);
    glazedDoor(r, 0, 0.079, 0, 2.193);
    for (const s of [-1, 1]) pleats(r, s * 2.953, 0.161, 3.369, "greenCurtain");
  });
  board(r, 0.614, -4.717, 3.138);
  lectern(r, 1.741, -3.809, "maple", "birch");
  range(4, 1.364, (z, i) => {
    for (const s of [-1, 1])
      for (const x of [1.026, 2.144])
        writingSeat(
          r,
          s * x + Math.sin(i * 3) * 0.151,
          z + 0.871,
          rad(7 * s + Math.sin(z * x) * 12),
        );
  });
  r.station("VT076", 0, -0.524, rad(181));
  return r;
}

function tutorial() {
  const r = new Layout("108", 10.616, 10.739, 3.486, 1.379);
  room(r, "porcelainWhite", "grid", ["left"]);
  edge(r, "left", (w) => brightWindows(r, w, 4));
  glazedDoor(r, -5.162, 3.811, Q);
  board(r, 0, -5.297, 3.171, 1.257);
  lectern(r, 0, -4.285, "walnut", "merbau");
  for (const x of [-2.524, 2.524])
    for (const z of [-1.23, 2.481]) {
      r.at(x, z, 0, () => {
        // Six independent wedge desks form a single rounded island.
        // The sector strips share a common edge and stop at the circular rim.
        const radius = 0.867;
        r.barrier(0, 0, 2 * radius, 2 * radius, 0, true, 0.766);
        const colors = ["#a9ced4", "#e6b9c9", "#b9d475", "#efca5f", "#b7bdc6", "#ca9390"];
        for (const [k, finish] of colors.entries()) {
          r.at(0, 0, ((k + 0.5) * H) / 3, () => {
            const step = radius / 17;
            for (let l = 0; l < 17; l++) {
              const v = (l + 0.5) * step;
              const half = Math.min(v / Math.sqrt(3), Math.sqrt(radius * radius - v * v));
              r.box(finish, 0, 0.741, v, 2 * half - 0.003, 0.043, step + 0.0001);
            }
            for (const x of [-0.266, 0.266]) {
              r.box("steel", x, 0.36, 0.633, 0.034, 0.719, 0.037);
              r.round("iron", x, 0.016, 0.633, 0.052, 0.032);
            }
            r.box("steel", 0, 0.36, 0.117, 0.034, 0.719, 0.037);
            chair(r, 0, 1.17, 0, "graphite", "iron");
          });
        }
      });
    }
  r.solid("chalk", 4.938, 1.741, -0.204, 0.746, 3.482, 0.709);
  r.station("VT077", 0, -2.594, H);
  return r;
}

export function classroom(id: string) {
  switch (id) {
    case "102":
    case "103":
      return smart(id);
    case "104":
      return generic();
    case "105":
      return fixed();
    case "106":
      return business();
    case "107":
      return traditional();
    case "108":
      return tutorial();
    default:
      throw Error(id);
  }
}
