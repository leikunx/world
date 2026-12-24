import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { room, edge, glass, wall, windowWall, ceiling } from "./room";
import { chair, desk, table, plant, shelf, lowCupboard, lounge, monitor } from "./furniture";
import {
  bands,
  hall,
  partition,
  arcade,
  drapes,
  printer,
  leafDoor,
  barstool,
  bucket,
} from "./elements";

function office() {
  const r = new Layout("062", 7.8, 10.5, 3.09, 1.36);
  room(r, "tile", "plain", ["front", "right"]);
  edge(r, "front", (w) => partition(r, w, 0, 1.91, true, r.height, true));
  hall(r, 0, -7.61, 7.8, 4.72);
  plant(r, -1.93, -8.834, 1.85);
  r.pillar("chalk", 2.45, -7.84, 0.634);
  edge(r, "right", (w) => arcade(r, w, r.height, 4));
  for (const z of [-1.804, 1.15, 4.311]) drapes(r, 3.659, z, 1.42, r.height, -Q);
  shelf(r, -1.963, -5.061, 1.896, 1.46, 4, 4, "maple", false, 0, 0.39);
  r.solid("chalk", -2.432, 2.304, -5.063, 2.896, 1.569, 0.404);
  for (const [x, y] of [
    [-2.62, 0.468],
    [-1.69, 0.816],
    [-1.24, 0.12],
  ] as const)
    range(3, 0.028, (v, i) =>
      r.box(i === 1 ? "putty" : "ivory", x, y + v, -4.902, 0.315, 0.026, 0.269),
    );
  r.box("carpet", 0, 0.009, -4.665, 1.65, 0.015, 0.889);
  lounge(r, 2.279, -4.72, 2.563, "linenGrey", H, false);
  r.oval("brick", 2.275, 0.681, -4.975, 2.518, 0.528, 0.199);
  r.solid("walnut", 2.449, 0.216, -3.691, 1.41, 0.421, 0.552);
  table(r, 3.619, -4.08, 0.484, "putty", 0.62);
  printer(r, 3.438, -2.402, -Q);
  lowCupboard(r, 0.246, 4.945, 2.98, 1.829, 0.559, "oak", H);
  range(6, 0.48, (u) => r.box("screen", u + 0.246, 1.292, 4.65, 0.389, 0.762, 0.021));
  edge(r, "left", () => leafDoor(r, -3.891, 0.049, 0, "ivory", 1.054, true));
  for (const s of [-1, 1]) {
    const x = s * 2.362;
    range(3, 1.64, (z) => {
      const centre = z + 1.224;
      desk(r, x, centre, 2.331, 0.762, "birch", 0, true);
      r.solid("mint", x, 0.671, centre - 0.382, 2.281, 0.993, 0.047);
      r.box("lime", x, 0.986, centre - 0.397, 2.269, 0.365, 0.056);
      r.box("birch", x, 0.768, centre - 0.402, 2.33, 0.061, 0.124);
      for (const sign of [-1, 1])
        r.box("silver", x + sign * 1.12, 0.61, centre - 0.38, 0.046, 1.22, 0.071);
      r.box("silver", x, 1.195, centre - 0.38, 2.309, 0.047, 0.07);
      monitor(r, x - s * 0.443, centre);
      chair(r, x - s * 0.49, centre + 0.716, rad(s * 6), "graphite", "iron", true);
      r.box("oak", x + s * 0.67, 0.863, centre, 0.197, 0.193, 0.268);
      r.box("chalk", x + s * 0.67, 0.989, centre - 0.01, 0.168, 0.105, 0.163);
    });
  }
  bands(r, "lamp", 0.55, 3.016, -2.722, 4.93, 0.066, 0.021, -1.034, 1.008, 47);
  r.station("VT011", -0.156, -3.756, rad(4));
  return r;
}
function makers() {
  const r = new Layout("065", 12.24, 10.16, 3.43, 1.38);
  room(r, "tile", "plain", ["back", "right"]);
  edge(r, "back", (w) => arcade(r, w, r.height, 5));
  edge(r, "right", (w) => arcade(r, w, r.height, 4));
  for (const x of [-2.25, 2.25]) {
    lowCupboard(r, x, -4.806, 4.15, 0.84, 0.525, "veneer");
    r.at(x, -4.878, 0, () => shelf(r, 0, 0, 4.15, 2.447, 9, 5, "oak", false), 0.861);
    for (let row = 0; row < 5; row++)
      range(9, 0.458, (u, i) => {
        if ((i + row * 3) % 4 === 0) return;
        const y = 1.053 + row * 0.482;
        if (i % 3 === 1) r.round("brass", x + u, y, -4.819, 0.151, 0.293);
        else
          r.box(
            ["teal", "ivory", "birch", "brick", "navy", "putty"][(i + row) % 6]!,
            x + u,
            y,
            -4.803,
            0.302,
            0.281,
            0.215,
          );
      });
  }
  r.solid("chalk", 0, 1.704, -4.706, 0.388, 3.408, 0.683);
  for (const s of [-1, 1]) {
    const u = s === 1 ? -0.484 : -2.92;
    desk(r, u, -1.812, 2.396, 1.201, "birch");
    for (const sign of [-1, 1])
      range(3, 0.737, (x) =>
        chair(r, u + x, -1.812 + sign * 0.927, sign > 0 ? 0 : H, "azure", "iron", true),
      );
  }
  monitor(r, 0.179, -1.615);
  r.pillar("chalk", 5.42, 0.497, 0.56);
  // Open-through divider made of square modules with scattered coloured doors.
  r.at(1.851, -1.56, -Q, () => {
    r.barrier(0, 0, 3.98, 0.45, 0, false, 1.434);
    range(9, 0.493, (v) => r.box("ivory", v, 0.708, 0, 0.039, 1.416, 0.443));
    range(4, 0.46, (v) => r.box("ivory", 0, v + 0.718, 0, 3.98, 0.036, 0.451));
    for (const [k, level, f] of [
      [1, 1, "mint"],
      [3, 0, "cobalt"],
      [4, 2, "lime"],
      [6, 1, "mint"],
    ] as const)
      r.box(f, (k - 3.5) * 0.493, 0.258 + level * 0.46, 0.215, 0.448, 0.416, 0.032);
    range(7, 0.491, (v, i) => {
      if (i % 2) r.round("scarlet", v - 0.25, 0.165, 0.037, 0.273, 0.239);
      else r.box("birch", v - 0.25, 1.109, 0, 0.295, 0.257, 0.252);
    });
  });
  for (const [x, z] of [
    [3.96, -2.435],
    [3.859, 2.523],
  ] as const) {
    table(r, x, z, 1.595, "ash");
    range(4, Q, (a) =>
      chair(r, x + Math.sin(a) * 1.031, z + Math.cos(a) * 1.031, a, "graphite", "chrome", true),
    );
  }
  desk(r, 0.931, 3.993, 2.352, 0.818, "ash", H, true);
  monitor(r, 0.931, 3.993, H);
  chair(r, 0.931, 3.263, H, "graphite", "iron", true);
  glass(r, -4.58, 1.837, 6.17, 3.42, Q);
  shelf(r, -3.531, 1.923, 1.87, 1.344, 4, 3, "ivory", false, Q);
  plant(r, -3.95, 2.011, 2.72);
  r.solid("chalk", -3.928, 0.066, -0.649, 1.184, 0.119, 0.488, Q);
  r.box("silver", -3.928, 1.406, -0.649, 1.52, 0.982, 0.052, Q);
  r.box("ivory", -3.896, 1.406, -0.649, 1.477, 0.931, 0.01, Q);
  r.round("silver", -3.93, 0.531, -0.649, 0.055, 0.95);
  r.station("VT014", 0.372, 1.692, rad(-1.7));
  return r;
}
function printing() {
  const r = new Layout("066", 12.4, 11.8, 3.591, 1.45);
  room(r, "porcelain", "fins", ["front", "right", "left"]);
  edge(r, "front", (w) => windowWall(r, w, r.height, 0.148));
  edge(r, "right", (w) => arcade(r, w, r.height, 4));
  edge(r, "left", (w) => wall(r, w, "chalk"));
  // Projecting corner bay, a dark-glazed return and a line of appliances.
  glass(r, -0.953, -3.22, 4.442, 3.564, 0);
  glass(r, 1.264, -4.558, 2.682, 3.564, Q);
  glass(r, -3.169, -4.554, 2.679, 3.564, Q);
  r.at(1.26, -3.22, 0, () => {
    r.at(1.335, 0, 0, () => glass(r, 0, 0, 2.657, 3.565));
    glass(r, 2.68, -1.373, 3.38, 3.568, Q);
  });
  r.pillar("chalk", -3.601, -3.441, 1.315);
  desk(r, 0.73, -2.792, 2.98, 0.644, "walnut");
  range(3, 0.895, (x) => {
    r.box("iron", x + 0.73, 0.987, -2.812, 0.785, 0.44, 0.101);
    r.box("putty", x + 0.73, 0.981, -2.752, 0.736, 0.4, 0.019);
    range(4, 0.058, (v) => r.box("silver", x + 0.73, 1.001 + v, -2.737, 0.582, 0.014, 0.008));
  });
  // The separate enclosed service room is on the right of the waiting seats.
  glass(r, 4.335, 1.036, 4.638, r.height, Q, true);
  glass(r, 5.27, 3.355, 1.873);
  r.pillar("chalk", 4.329, -1.285, 0.215);
  desk(r, 4.88, -2.24, 1.473, 0.646, "maple", -Q);
  for (const dz of [-0.333, 0.333]) chair(r, 4.202, -2.241 + dz, -Q, "graphite");
  edge(r, "back", () => {
    leafDoor(r, -3.892, 0.046);
    leafDoor(r, 3.852, 0.045, 0, "putty", 1.07, true);
  });
  range(3, 0.961, (u) => printer(r, u + 1.577, 5.456, H));
  lounge(r, -1.537, 5.423, 3.452, "maple", 0, false);
  r.box("carpet", -1.537, 0.501, 5.39, 3.409, 0.127, 0.636);
  for (const [x, z, a] of [
    [-2.75, 3.08, H],
    [-3.998, 1.867, Q],
    [-3.97, -0.47, Q],
    [-2.675, -1.532, 0],
  ] as const)
    lounge(r, x, z, 1.842, "linenGrey", a, false);
  table(r, -2.942, 1.048, 0.748, "ivory", 0.547);
  plant(r, -4.778, -2.841, 2.208);
  r.station("VT015", 1.476, 0.132, rad(25));
  return r;
}
function robot() {
  const r = new Layout("070", 11.48, 9.02, 3.301, 1.383);
  room(r, "tile", "plain", ["front", "right", "back"]);
  hall(r, 0, -6.534, r.width, 4.048);
  for (const s of [-1, 1]) {
    const x = s * 2.955;
    glass(r, x, -4.488, 5.431, 3.286);
    pullAt(x);
    r.solid("veneer", 0, 1.65, s * 4.273, 0.851, 3.3, 0.427);
  }
  function pullAt(x: number) {
    for (const s of [-1, 1]) r.round("chrome", x + s * 0.121, 1.117, -4.414, 0.029, 0.593);
  }
  edge(r, "right", (w) => arcade(r, w, r.height, 4));
  edge(r, "back", (w) => arcade(r, w, r.height, 5));
  edge(r, "left", () => leafDoor(r, -3.513, 0.074, 0, "ivory", 0.98, true));
  r.solid("chalk", -5.275, 1.65, 0.834, 0.922, 3.3, 0.746);
  for (const s of [-1, 1]) {
    desk(r, 3.519, s * 1.324, 2.594, 1.17, "ash", Q, true);
    range(3, 0.841, (v) => {
      chair(r, 2.619, v + s * 1.324, -Q, "graphite", "chrome", true);
      chair(r, 4.416, v + s * 1.324, Q, "graphite", "chrome", true);
    });
  }
  bands(r, "lamp", -3.82, 3.237, -8.17, 11.352, 0.059, 0.025, -0.068, 0.843, 30);
  for (const u of [-3.31, -0.64, 1.641])
    range(3, 2.716, (v) => r.box("putty", u, 0.005, v, 0.139, 0.009, 0.128));
  r.station("VT019", -1.024, 0.227, rad(-5));
  return r;
}

function tea() {
  const r = new Layout("069", 11.7, 7.34, 3.17, 1.362);
  room(r, "tile", "plain", ["right", "back"]);
  edge(r, "right", (w) => arcade(r, w, r.height, 3));
  edge(r, "back", (w) => arcade(r, w, r.height, 5));
  const cx = 1.014;
  lowCupboard(r, cx, -3.315, 7.02, 0.932, 0.642, "veneer");
  r.at(cx, -3.444, 0, () => shelf(r, 0, 0, 7.024, 2.102, 12, 5, "oak", false), 0.975);
  r.solid("chalk", -3.964, 1.579, -3.201, 3.767, 3.158, 0.924);
  lowCupboard(r, 1.352, -1.825, 5.644, 0.933, 1.073, "birch");
  r.round("steel", -0.901, 0.968, -1.851, 0.417, 0.024);
  r.round("chrome", -0.901, 1.128, -2.058, 0.021, 0.345);
  r.box("chrome", -0.901, 1.29, -1.982, 0.023, 0.023, 0.19);
  r.box("chalk", -0.212, 1.213, -1.921, 0.556, 0.521, 0.445);
  r.box("black", -0.212, 1.219, -1.689, 0.389, 0.312, 0.048);
  range(2, 1.632, (x, i) => {
    const u = x + 1.596;
    r.solid("charcoal", u, 1.035, 1.539, 1.435, 2.063, 0.86);
    r.box("lamp", u, 1.904, 1.092, 1.336, 0.23, 0.042);
    r.box("screen", u - 0.161, 1.198, 1.102, 0.954, 1.077, 0.031);
    range(4, 0.244, (v, j) => {
      range(6, 0.143, (dx, k) => {
        r.round(
          ["sun", "teal", "ivory", "azure", "scarlet"][(i + j * 3 + k) % 5]!,
          u + dx - 0.163,
          1.178 + v,
          1.06,
          0.099,
          0.181,
        );
      });
      r.box("silver", u - 0.17, 1.067 + v, 1.063, 0.906, 0.02, 0.086);
    });
    r.box("glass", u - 0.162, 1.136, 1.001, 0.967, 1.076, 0.02);
    r.box("rubber", u, 0.432, 1.097, 0.896, 0.199, 0.024);
    r.box("steel", u + 0.505, 1.144, 1.077, 0.116, 0.438, 0.048);
  });
  for (const [x, z] of [
    [-2.068, 1.74],
    [-4.521, 1.74],
  ] as const) {
    table(r, x, z, 0.82, "putty", 0.641);
    bucket(r, x - 0.741, z, -Q, "brick");
    bucket(r, x + 0.757, z, Q);
  }
  r.pillar("chalk", -5.313, -1.93, 0.77);
  r.station("VT018", -1.861, -0.637, rad(-2));
  return r;
}

function digital() {
  const r = new Layout("064", 19.2, 14.5, 3.631, 1.355);
  r.floor("porcelain", 0, 0, r.width, r.depth);
  edge(r, "right", (w) => arcade(r, w, r.height, 6));
  edge(r, "back", (w) => windowWall(r, w, r.height, 0.181));
  edge(r, "front", (w) => wall(r, w));
  edge(r, "left", (w) => wall(r, w));
  r.at(3.241, 0, 0, () => ceiling(r, 12.713, r.depth, r.height, "fins"));
  for (const s of [-1, 1])
    r.at(-6.341, s * 5.415, 0, () => ceiling(r, 6.573, 3.69, r.height, "plain"));
  r.box("day", -6.45, 7.7, 0, 6.66, 0.126, 7.77);
  for (const s of [-1, 1]) {
    r.box("chalk", -6.45, 5.509, s * 3.527, 6.421, 4.005, 0.21);
    r.pillar("chalk", -3.031, s * 3.184, 0.742);
  }
  r.box("chalk", -9.615, 5.531, 0, 0.243, 4.14, 7.271);
  r.pillar("chalk", -0.823, -2.86, 1.246);
  table(r, -0.823, -2.86, 2.251, "walnut", 0.367);
  for (const z of [-3.65, 0.092, 3.825]) {
    r.solid("birch", 6.73, 1.096, z, 0.662, 0.1, 3.716);
    r.barrier(6.73, z, 0.662, 3.716, 0, false, 1.146);
    for (const step of [-1, 1]) r.box("ivory", 6.73, 0.555, z + step * 1.539, 0.619, 1.054, 0.059);
    range(4, 0.889, (v) => barstool(r, 6.019, z + v, -Q));
    desk(r, -3.79, z, 3.653, 0.777, "ivory", -Q, true);
    range(3, 1.139, (v) => {
      monitor(r, -3.79, z + v, -Q);
      chair(r, -4.56, z + v, -Q, "putty");
    });
  }
  for (const z of [0.263, 3.767]) {
    table(r, 1.548, z, 0.618, "ivory", 0.59);
    bucket(r, 1.548, z + 0.761, 0, "denim");
    bucket(r, 2.248, z - 0.29, Q, "scarlet");
    bucket(r, 1.066, z - 0.733, H, "graphite");
  }
  lounge(r, -1.891, -5.13, 2.462, "linenGrey", 0, false);
  edge(r, "front", () => leafDoor(r, 0, 0.043, 0, "ivory", 1.48, true));
  r.station("VT013", 2.228, 2.151, rad(11));
  return r;
}
export function innovation(id: string) {
  switch (id) {
    case "062":
      return office();
    case "064":
      return digital();
    case "065":
      return makers();
    case "066":
      return printing();
    case "069":
      return tea();
    case "070":
      return robot();
    default:
      throw Error(id);
  }
}
