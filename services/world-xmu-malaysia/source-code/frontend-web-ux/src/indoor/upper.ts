import { Layout, quarterTurn as Q, halfTurn as H, rad, range } from "./layout";
import { chair, desk, lounge, table } from "./furniture";
import { glass, windowWall, ceiling } from "./room";
import { bands } from "./elements";
import { court, readingRing } from "./court";
import { bookWall, stack } from "./stacks";
// Freestanding, open-backed stacks. Book blocks and occasional missing
// spines leave actual sight lines into the next reading aisle.
function cubbies(
  r: Layout,
  x: number,
  z: number,
  yaw: number,
  w: number,
  h: number,
  n: number,
  m: number,
  low = false,
  bow = 0,
  offset = 0,
) {
  r.at(x, z, yaw, () => {
    // Each bay follows its own tangent. The boards and the collision
    // boxes bend together, including the junction with the lower bays.
    if (bow) {
      const radius = w / bow;
      range(n, bow / n, (a, i) => {
        const span = Math.abs(2 * radius * Math.tan(bow / (2 * n)));
        cubbies(
          r,
          radius * Math.sin(a),
          radius * (Math.cos(a) - 1),
          a,
          span + 0.012,
          h,
          1,
          m,
          low,
          0,
          offset + i,
        );
      });
      return;
    }
    r.barrier(0, 0, w, 0.408, 0, false, h);
    const t = 0.033,
      step = (w - t) / n,
      lift = (h - t) / m;
    range(n + 1, step, (u) => r.box("oak", u, h / 2, 0, t, h, 0.402));
    range(m + 1, lift, (v) => r.box("oak", 0, v + h / 2, 0, w, t, 0.407));
    range(n, step, (u, i) => {
      for (let j = 0; j < m; j++) {
        if (((i + offset) * 3 + j * 13) % 5 > 1) continue;
        range(Math.floor(step / 0.136), 0.103, (v, k) => {
          const height = lift * (0.61 + ((k * 13 + j) % 5) * 0.058);
          r.box(
            ["walnut", "ivory", "brick", "denim", "putty"][(i + k + j) % 5]!,
            u + v,
            j * lift + t + height / 2,
            0.024,
            0.092,
            height,
            0.251,
          );
        });
      }
      if (low) {
        r.box("ivory", u, h + 0.126, 0, step - 0.022, 0.229, 0.042);
        range(3, 0.037, (v) => r.box("walnut", u, h + 0.121 + v, 0.026, 0.392, 0.012, 0.008));
      }
    });
  });
}

// Third floor balconies. Walkable deck, parapet, void and full-height
// second-floor windows occupy separate depth planes.
const X = 21.845,
  Z = 23.738;
function guard(r: Layout, span: number) {
  r.solid("chalk", 0, 0.021, 0, span, 0.312, 0.197);
  r.solid("glass", 0, 0.651, 0, span, 1.078, 0.029);
  const n = Math.ceil(span / 1.773);
  range(n, span / n, (v) => {
    r.box("chrome", v, 0.674, 0, 0.024, 1.091, 0.037);
    r.box("silver", v, 0.182, 0, 0.14, 0.154, 0.092);
  });
  r.box("oak", 0, 1.192, 0, span, 0.056, 0.079);
  r.box("chrome", 0, 1.147, 0, span, 0.034, 0.036);
}
function balcony(r: Layout) {
  const h = r.height;
  for (const s of [-1, 1]) {
    const dz = Z - r.depth * 0.5,
      dx = X - r.width * 0.5;
    const z = s * (Z - dz * 0.5),
      x = s * (X - dx * 0.5);
    r.floor("honeyOak", 0, z, X * 2, dz);
    r.floor("honeyOak", x, 0, dx, r.depth);
    r.at(0, z, 0, () => ceiling(r, X * 2, dz, h, "plain"));
    r.at(x, 0, 0, () => ceiling(r, dx, r.depth, h, "plain"));
    r.at(0, s * Z, s === 1 ? H : 0, () => guard(r, X * 2));
    r.at(s * X, 0, -s * Q, () => guard(r, Z * 2));
    r.at(s * (X + 3.55), 0, -s * Q, () => windowWall(r, 2 * (Z + 3.665), h + 4.1, 0.676), -4.1);
    r.at(
      0,
      s * (Z + 3.588),
      s === 1 ? H : 0,
      () => windowWall(r, 2 * (X + 3.661), h + 4.1, 0.676),
      -4.1,
    );
    r.box("slate", 0, -4.198, s * (Z + 1.791), 2 * X + 7.124, 0.164, 3.703);
    r.box("ivory", 0, h + 0.068, s * (Z + 1.791), 2 * X + 7.124, 0.146, 3.703);
    r.box("slate", s * (X + 1.798), -4.198, 0, 3.701, 0.164, 2 * Z);
    r.box("chalk", s * (X + 1.798), h + 0.068, 0, 3.701, 0.146, 2 * Z);
    for (const t of [-1, 1]) {
      r.solid("chalk", s * 18.836, h / 2, t * 6.428, 0.519, h, 0.646);
      r.pillar("chalk", s * 12.386, t * 8.012, 0.871);
    }
    r.at(s * (X - 0.565), 0, 0, () => {
      for (const t of [-1, 1]) {
        lowDesk(r, 0, 6.838 * t, 9.339, -s * Q);
        r.box("silver", 0, 1.198, t * 6.838, 0.026, 0.147, 9.18);
        r.box("walnut", -0.142, 1.269, 6.819 * t, 0.492, 0.049, 9.309);
        range(4, 2.564, (u) => r.round("silver", -0.142, 0.994, t * 6.838 + u, 0.027, 0.529));
      }
    });
  }
  // The open stretch of balustrade behind VT054 is facing the flag.
  r.at(X + 1.545, 0, -Q, () => {
    const w = 4.421,
      h = 2.232;
    range(14, h / 14, (y, i) =>
      r.box(i % 2 ? "redCloth" : "ivory", 0, y + 0.702, 0, w, h / 14 + 0.001, 0.012),
    );
    r.box("blueCloth", w / 4, 1.166, 0.019, w / 2, (h * 8) / 14, 0.018);
    r.round("goldCloth", 1.244, 1.16, 0.037, 0.942, 0.011, Q);
    r.round("blueCloth", 1.106, 1.16, 0.046, 0.844, 0.011, Q);
    range(14, (2 * H) / 14, (a) =>
      r.box(
        "goldCloth",
        0.739 + Math.sin(a) * 0.193,
        1.159 + Math.cos(a) * 0.193,
        0.065,
        0.031,
        0.376,
        0.011,
        0,
        0,
        -a,
      ),
    );
    r.round("goldCloth", 0.739, 1.158, 0.071, 0.352, 0.014, Q);
  });
}
function lowDesk(r: Layout, x: number, z: number, width: number, yaw: number) {
  r.at(x, z, yaw, () => {
    desk(r, 0, 0, width, 0.735, "birch", 0, true);
    lounge(r, 0, 0.715, width - 0.142, "graphite", 0, false);
    const count = Math.floor(width / 1.785);
    range(count, width / count, (u) => r.box("silver", u, 0.767, -0.183, 0.182, 0.011, 0.088));
  });
}
function wingSeat(r: Layout, x: number, z: number, yaw: number, f = "cherry") {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 0.849, 0.884, 0, false, 1.291);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1])
        r.round("chrome", side * 0.341, 0.151, end * 0.329, 0.035, 0.295, 0, side * 0.071);
      r.box(f, side * 0.367, 0.511, 0, 0.111, 0.536, 0.822);
      r.oval(f, side * 0.367, 0.761, 0, 0.12, 0.073, 0.811);
    }
    r.box(f, 0, 0.308, 0, 0.696, 0.148, 0.821);
    r.box(f, 0, 0.441, 0.064, 0.626, 0.152, 0.703);
    r.oval(f, 0, 0.499, 0.081, 0.659, 0.071, 0.692);
    r.box(f, 0, 0.846, -0.34, 0.754, 0.935, 0.197, 0, -0.12);
    r.oval(f, 0, 0.943, -0.266, 0.71, 0.673, 0.172, 0, -0.136);
    r.oval(f, 0, 1.067, -0.154, 0.443, 0.117, 0.099, 0, -0.166);
  });
}
function pendant(r: Layout, x: number, z: number, drop: number) {
  const y = r.height - drop;
  r.round("iron", x, r.height - drop * 0.5, z, 0.011, drop);
  r.oval("warm", x, y, z, 0.282, 0.227, 0.286);
  range(14, (2 * H) / 14, (a) => {
    r.at(x, z, a, () => {
      r.box("brass", 0, y, 0.159, 0.014, 0.202, 0.01);
      r.box("brass", 0, y + 0.121, 0.109, 0.014, 0.114, 0.009, 0, -0.847);
    });
  });
  bands(r, "brass", x, y - 0.091, z, 0.154, 0.013, 0.018, 0, H * 2, 16);
}
function circleTable(r: Layout, x: number, z: number, dia = 1.465) {
  table(r, x, z, dia, "maple");
  range(5, (2 * H) / 5, (a) =>
    r.at(x, z, a, () => chair(r, 0, dia / 2 + 0.284, 0, "graphite", "iron", true)),
  );
}
function south(r: Layout) {
  // View from the sofa group gives a continuous sightline down the middle
  // technology stack aisle. A separate pair faces the staircase end.
  for (let i = 0; i < 6; i++) {
    const x = 1.862 + 1.94 * i;
    stack(r, x, -16.736, 5.458, 2.162, H, false, "", i + 18);
  }
  for (const [x, tint] of [
    [2.453, "chartreuse"],
    [3.347, "chartreuse"],
    [6.067, "cherry"],
    [6.969, "chartreuse"],
    [10.115, "cherry"],
    [11.253, "cherry"],
    [13.387, "chartreuse"],
    [14.291, "chartreuse"],
    [16.688, "cherry"],
    [17.592, "cherry"],
  ] as const) {
    wingSeat(r, x, -20.679, H, tint);
    r.box("silver", x, 0.004, -21.701, 0.207, 0.008, 0.163);
  }
  r.pillar("chalk", 12.336, -19.123, 0.912);
  r.pillar("chalk", 0.423, -19.136, 0.916);
  r.box("ivory", 6.263, 3.397, -19.181, 11.878, 0.65, 0.349);
  r.at(15.629, -16.658, 0, () => bookWall(r, 5.065, 2.376, 0.393, 6));
  r.box("walnut", 15.629, 1.507, -16.872, 4.825, 2.29, 0.111);
  r.box("printSepia", 15.629, 1.476, -16.936, 2.211, 1.347, 0.021);
  range(4, 1.311, (v, i) => pendant(r, 15.43 + v, -17.778, 0.692 + (i % 2) * 0.259));
  // Reading nook with two open tables at the end of the curved wood cases.
  for (const s of [-1, 1]) circleTable(r, -5.393 + s * 2.514, -13.826);
  r.pillar("chalk", -9.579, -13.482, 0.964);
  bands(r, "lamp", -6.31, r.height - 0.058, -14.937, 4.737, 0.047, 0.026, -1.29, 1.281, 36);
  cubbies(r, -3.627, -11.143, rad(8), 5.967, 2.593, 9, 6, false, rad(39));
  cubbies(r, 3.542, -11.041, 0, 6.107, 2.666, 9, 6);
  cubbies(r, 8.797, -11.32, rad(11), 3.933, 2.571, 6, 5);
  cubbies(r, -8.297, -11.824, rad(-21), 3.764, 1.293, 5, 3, false, rad(19));
  // The dark tiled inset and its four independent tall seats.
  r.box("porcelain", -5.141, 0.002, -19.762, 9.492, 0.004, 7.711);
  r.solid("chalk", -5.097, 1.828, -16.285, 7.636, 3.656, 0.427);
  r.box("merbau", -5.551, 1.604, -16.559, 3.537, 1.678, 0.153);
  r.box("printSepia", -5.551, 1.604, -16.655, 3.386, 1.532, 0.06, H);
  r.box("walnut", -2.453, 1.716, -16.587, 1.158, 1.435, 0.139);
  r.box("printBlue", -2.453, 1.716, -16.661, 1.013, 1.317, 0.037, H);
  for (const s of [-1, 1]) {
    const x = -5.712 + s * 2.486;
    wingSeat(r, x - 0.819, -18.61, Q + 0.16, "graphite");
    wingSeat(r, x + 0.819, -18.61, -Q - 0.17, "carpet");
    table(r, x, -18.88, 0.607, "ivory", 0.613);
    range(3, 1.417, (u, i) => pendant(r, x + u, -18.602 + (i % 2) * 0.967, 0.61 + i * 0.181));
  }
  r.at(-5.592, -22.894, 0, () => {
    r.at(0, 0, 0, () => desk(r, 0, 0, 6.818, 0.6, "ivory", 0), 0.298);
    for (const s of [-1, 1])
      for (const t of [-1, 1]) r.box("ivory", s * 3.346, 0.159, t * 0.237, 0.048, 0.318, 0.048);
    range(7, 0.97, (u, i) => {
      r.barrier(u, 0.714, 0.472, 0.493, 0, true, 1.092);
      r.round("chrome", u, 0.025, 0.714, 0.46, 0.05);
      r.round("silver", u, 0.385, 0.714, 0.062, 0.712);
      r.round("chrome", u, 0.284, 0.714, 0.384, 0.025);
      r.box(i % 3 === 1 ? "moss" : "cherry", u, 0.76, 0.714, 0.414, 0.094, 0.44);
      r.box(i % 3 === 1 ? "moss" : "cherry", u, 0.942, 0.93, 0.401, 0.339, 0.054);
    });
  });
}

function seminar(r: Layout, t: number) {
  // Looking towards the other meeting room through a pair of glazed walls.
  const z = t * 3.934;
  r.solid("chalk", 15.97, r.height / 2, t * 6.294, 5.659, r.height, 0.114);
  r.solid("chalk", 13.198, r.height / 2, t * 3.927, 0.146, r.height, 4.724);
  r.solid("chalk", 18.733, r.height / 2, t * 3.924, 0.136, r.height, 4.724);
  r.at(15.97, t * 1.618, t === 1 ? H : 0, () => {
    glass(r, 0, 0, 5.638, 2.769, 0, true);
    for (const s of [-1, 1]) {
      r.box("iron", s * 0.64, 1.209, 0.023, 0.034, 2.417, 0.048);
      r.round("chrome", s * 0.128, 1.071, 0.074, 0.032, 0.629);
    }
    r.box("chalk", 0, 3.231, 0, 5.657, 0.94, 0.227);
    r.box("iron", 0, 2.311, 0.027, 5.636, 0.054, 0.038);
  });
  r.at(16.224, t * 4.165, 0, () => {
    for (const s of [-1, 1]) {
      desk(r, 0, s * 0.319, 3.147, 0.633, "ivory");
      r.box("silver", 0, 0.765, s * 0.103, 1.857, 0.009, 0.035);
      range(3, 0.911, (v, i) => {
        const tint = i % 2 === +(s > 0) ? "sun" : "cobalt";
        chair(r, v, s * 0.986, s === 1 ? 0 : H, tint, "iron", true);
      });
    }
    r.box("iron", 0, 0.764, 0, 2.021, 0.006, 0.017);
  });
  r.at(t < 0 ? 14.674 : 17.304, t * 2.348, t < 0 ? H : 0, () => {
    r.barrier(0, 0, 1.652, 0.688, 0, false, 1.987);
    r.box("silver", 0, 1.46, 0, 1.64, 1.052, 0.055);
    r.box("ivory", 0, 1.457, 0.036, 1.612, 1.014, 0.023);
    r.box("silver", 0, 0.939, 0.065, 1.591, 0.023, 0.136);
    r.box("cobalt", -0.334, 0.986, 0.071, 0.123, 0.061, 0.059);
    for (const s of [-1, 1]) {
      r.box("silver", s * 0.661, 0.553, 0, 0.041, 1.008, 0.039);
      r.box("silver", s * 0.661, 0.097, 0, 0.056, 0.048, 0.671);
      for (const k of [-1, 1]) r.round("iron", s * 0.661, 0.039, k * 0.288, 0.074, 0.026, 0, Q);
    }
  });
  r.at(16, t * 3.957, 0, () => ceiling(r, 5.52, 4.499, 3.068, "grid"));
  r.box("brick", 18.651, 1.503, z, 0.008, 0.127, 0.132);
  r.box("ivory", 13.286, 0.378, z, 0.013, 0.119, 0.239);
  r.at(18.614, t * 10.279, Q, () => bookWall(r, 6.082, 2.658, 0.437, 7, true));
}
function sciences(r: Layout) {
  // Medicine has horizontal, through-sighted bays with a curved light slot.
  for (let i = 0; i < 7; i++) {
    const z = (i - 3) * 1.94;
    stack(r, -15.064, z, 7.037, 2.037, Q, false, i === 4 ? "Medicine" : "", i + 3);
    if (i === 4) {
      r.box("oak", -11.742, 2.046, z, 0.047, 0.249, 0.047);
      r.sign("Medicine", -11.681, 2.163, z, 0.41, 0.171, Q, "maple");
    }
    range(4, 1.649, (u) => r.round("lamp", -15.123 + u, 3.666, z + 0.943, 0.099, 0.041));
  }
  bands(r, "lamp", -14.779, 3.656, -17.493, 20.007, 0.088, 0.031, -0.193, 0.264, 26);
  bands(r, "warm", -14.779, 3.667, -17.493, 20.259, 0.128, 0.029, -0.191, 0.26, 26);
  r.solid("chalk", -13.044, 1.851, 6.973, 6.732, 3.702, 0.207);
  r.solid("chalk", -9.767, r.height / 2, 7.661, 0.217, r.height, 1.322);
  r.box("graphiteBlue", -13.129, 2.284, 6.849, 3.839, 0.113, 0.039);
  // Science stacks and the dark textured wall with its pair of white piers.
  for (let i = 0; i < 4; i++) {
    const x = -8.177 + 1.923 * i;
    stack(r, x, 15.842, 6.538, 2.078, H, false, "", i + 26);
    r.box("lamp", x, 3.64, 15.886, 0.073, 0.071, 5.757);
  }
  r.solid("slate", -12.051, 1.722, 13.869, 0.279, 3.444, 9.677);
  r.box("slate", -11.899, 1.633, 13.878, 0.062, 3.095, 9.086);
  range(37, 0.244, (u, i) => {
    r.box(
      i % 4 === 0 ? "graphiteBlue" : "graphite",
      -11.863,
      1.633,
      13.878 + u,
      0.017,
      3.091,
      0.241,
    );
    for (let j = 0; j < 3; j++) {
      const stroke = (i * 71 + j * 47) % 53;
      r.box(
        "slate",
        -11.853,
        0.6 + 0.982 * j,
        13.878 + u + ((stroke % 9) - 4) * 0.017,
        0.004,
        0.317 + stroke * 0.011,
        0.026,
      );
    }
  });
  r.box("warm", -11.838, 3.311, 13.877, 0.066, 0.036, 9.575);
  for (const t of [-1, 1]) {
    r.solid("chalk", -12.073, r.height / 2, 13.842 + 4.779 * t, 0.653, r.height, 0.588);
    r.box("ivory", -11.847, 0.537, 13.939 + 2.367 * t, 0.037, 0.115, 0.184);
  }
  r.solid("chalk", -8.191, 1.831, 20.018, 0.706, 3.662, 1.195);
  // Southeast Asia corner. An end-to-end reading desk along the double
  // height windows keeps the circulation strip free of chairs and poufs.
  for (let i = 0; i < 4; i++) {
    stack(r, -16.473, 11.081 + 2.049 * i, 6.152, 2.036, Q, false, "", i + 33, true);
  }
  r.pillar("chalk", -18.372, 18.53, 0.908);
  r.box("chalk", -18.37, 3.465, 18.53, 6.948, 0.489, 0.496);
  desk(r, -9.884, 23.177, 20.628, 0.677, "birch", H);
  range(18, 1.144, (u, i) => {
    chair(r, -9.884 + u, 22.549, H, "graphite", "chrome", true);
    if (i % 2 === 0) {
      r.round("chrome", -9.916 + u, 0.981, 23.32, 0.026, 0.472);
      r.round("ivory", -9.916 + u, 1.214, 23.32, 0.286, 0.228);
    }
  });
  for (const x of [-17.231, -14.424, -6.833, 4.181, 7.693]) {
    for (const s of [-1, 1])
      lounge(
        r,
        x + s * 0.371,
        20.792,
        0.733,
        s === 1 ? "cherry" : x < 0 ? "sun" : "moss",
        0,
        false,
      );
    r.box("steel", x, 0.004, 21.321, 0.188, 0.008, 0.122);
  }
}
function consultation(r: Layout) {
  for (const s of [-1, 1]) {
    cubbies(r, 10.886, 4.993 * s, -Q, 6.242, 2.772, 9, 6);
  }
  cubbies(r, -3.814, 11.414, H, 6.098, 2.443, 8, 5);
  cubbies(r, 5.451, 11.304, rad(17), 2.601, 2.443, 4, 5, false, rad(22));
  cubbies(r, 10.864, 0, -Q, 3.624, 1.094, 5, 2, true, rad(31));
  cubbies(r, 7.841, 9.746, rad(51), 3.327, 2.433, 5, 5, false, rad(45));
  cubbies(r, 2.726, 11.623, 0, 2.729, 1.125, 5, 2, true, rad(11));
  r.solid("chalk", 0.547, r.height / 2, 17.033, 0.915, r.height, 0.968);
  r.at(0.083, 14.906, Q, () => {
    bands(r, "ivory", 0, 0.547, 0, 1.973, 0.389, 1.094, -1.134, 1.134, 34);
    bands(r, "chalk", 0, 1.108, 0, 1.84, 0.799, 0.061, -1.134, 1.134, 34);
    bands(r, "silver", 0, 0.066, 0, 1.944, 0.372, 0.137, -1.134, 1.134, 34);
    range(16, 0.142, (a) =>
      r.at(0, 0, a, () => r.barrier(0, 1.857, 0.334, 0.793, 0, false, 1.142)),
    );
  });
  chair(r, 0.788, 14.941, -Q, "graphite", "chrome", true);
  for (const x of [-10.161, -9.271, -6.521]) lounge(r, x, 9.821, 0.786, "cherry", 0, false);
  table(r, -7.884, 9.578, 1.121);
  chair(r, -7.884, 8.777, H);
  chair(r, -7.884, 10.367);
  r.at(-9.687, 13.064, 0, () => {
    r.box("chalk", 0, 3.427, 0, 1.381, 0.497, 0.431);
    r.box("lamp", 0, 3.147, 0, 0.754, 0.064, 0.134);
  });
}
export function upper(id: string) {
  const r = new Layout(id, 36.641, 35.698, 3.698, 1.383);
  court(r, true);
  readingRing(r, true);
  balcony(r);
  seminar(r, 1);
  seminar(r, -1);
  consultation(r);
  south(r);
  sciences(r);
  switch (id) {
    case "088":
      r.station("VT047", 1.896, -8.729, -Q - rad(12));
      r.station("VT048", 0.689, -12.961, H - rad(34));
      r.station("VT049", -0.885, 9.069, Q - rad(4));
      r.station("VT050", -9.72, 0.599, Q + rad(7));
      r.station("VT051", 8.611, 0.057, -Q);
      break;
    case "089":
      r.station("VT052", 4.772, -22.837, H);
      break;
    case "090":
      r.station("VT053", -10.145, 0.822, H - rad(3));
      break;
    case "091":
      r.station("VT054", 20.601, -0.015, Q);
      break;
    case "092":
      r.station("VT055", 15.973, -5.868, H);
      break;
    case "093":
      r.station("VT056", 13.912, -22.909, H);
      break;
    case "094":
      r.station("VT057", -5.416, -15.708, H - rad(8));
      break;
    case "095":
      r.station("VT058", -5.193, -20.469, H - rad(32));
      break;
    case "096":
      r.station("VT059", 3.906, 15.726, -rad(17));
      break;
    case "097":
      r.station("VT060", -9.978, 14.346, Q + rad(52));
      break;
    case "098":
      r.station("VT061", -13.841, 19.366, rad(71));
      r.station("VT062", -15.991, 19.197, rad(82));
      break;
    default:
      throw Error(id);
  }
  return r;
}
