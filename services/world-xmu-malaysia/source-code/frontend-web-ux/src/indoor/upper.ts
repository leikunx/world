import { medicineEntrance } from "./library-entrances";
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
  study = false,
  readingDisplay = false,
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
          study,
          readingDisplay,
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
      // VT057 faces empty lower cubbies with a solid timber back.
      // The open tiers above them hold short runs of books on both faces.
      if (study) {
        r.box("walnut", u, lift, 0, step - t, 2 * lift - t, 0.027);
        for (let j = 2; j < m; j++) {
          const code = ((i + offset) * 7 + j * 5) % 11;
          if (code < 3) continue;
          const height = lift * (0.62 + 0.03 * (code % 6));
          const span = (step - t) * (0.48 + 0.071 * (code % 7));
          r.box(
            code % 2 ? "spinesWarm" : "spinesDark",
            u + (step - t - span) * (code % 2 ? 0.5 : -0.5),
            j * lift + t + height / 2,
            0,
            span,
            height,
            0.252,
          );
        }
        return;
      }
      if (low && readingDisplay) {
        r.box("walnut", u, h / 2, -0.185, step - t, h - 0.042, 0.021);
        // Paired sloping leaves form a small free-standing card.
        for (const side of [-1, 1])
          r.box("veneer", u, h + 0.136, 0.062 * side, 0.242, 0.283, 0.018, 0, -side * 0.391);
        r.box("maple", u, h + 0.018, 0, 0.246, 0.036, 0.261);
        return;
      }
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
      if (s === -1 && t === -1) {
        // VT047: the shaft inclines toward the recess. A stack of short
        // cylinders protects the actual footprint at each player height.
        const pitch = -0.142,
          x = -12.386,
          z = -7.935;
        r.round("chalk", x, h / 2, z, 0.871, h / Math.cos(pitch) + 0.123, pitch);
        r.round("base", x, 0.042, z - (h / 2 - 0.042) * Math.tan(pitch), 0.945, 0.084);
        const dz = h / 10;
        for (let n = 0; n < 10; n++) {
          const offset = ((n + 0.5) * dz - h / 2) * Math.tan(pitch);
          r.barrier(x, z + offset, 0.935, 0.935, 0, true, (n + 1) * dz, n * dz);
        }
      } else r.pillar("chalk", s * 12.386, t * 8.012, 0.871);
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
  // The two separate flags are seen from opposite ends of the third floor.
  // VT054 looks back across the west seat. VT050 and VT053 face the east
  // one through the facing medicine stacks, away from the round court.
  for (const side of [-1, 1]) {
    readingFlag(r, side);
    r.at(side * (X - 0.557), 0, -side * Q, () => {
      const w = 4.318;
      r.barrier(0, -0.012, w, 0.731, 0, false, 0.823);
      r.box("walnut", 0, 0.051, 0, w - 0.056, 0.102, 0.659);
      r.box("veneer", 0, 0.24, 0, w, 0.302, 0.71);
      r.box("veneer", 0, 0.414, -0.314, w, 0.816, 0.112);
      r.box("oak", 0, 0.812, -0.314, w, 0.023, 0.12);
      r.box("black", 0, 0.425, 0.048, w - 0.021, 0.075, 0.607);
      r.oval("black", 0, 0.461, 0.05, w - 0.032, 0.042, 0.601);
    });
  }
}

function readingFlag(r: Layout, side: number) {
  // The two fabrics hang at different heights. At the east window
  // the blue field is visible over the rail from both medical aisles.
  const east = side < 0;
  const w = east ? 3.136 : 4.421,
    h = east ? 1.568 : 2.232;
  const top = east ? 1.978 : 1.818;
  const scale = w / 4.421;
  r.at(side * (X + 1.545), east ? 1.448 : 0, -side * Q, () => {
    r.box("iron", 0, top + 0.019, 0, w + 0.282, 0.036, 0.04);
    for (const sign of [-1, 1]) {
      r.round(
        "silver",
        sign * 0.435 * w,
        (top + 0.034 + r.height) * 0.5,
        0,
        0.012,
        r.height - top - 0.034,
      );
    }
    range(14, h / 14, (y, i) =>
      r.box(i % 2 ? "redCloth" : "ivory", 0, y + top - h * 0.5, 0, w, h / 14 + 0.001, 0.012),
    );
    const centre = top - (4 * h) / 14;
    r.box("blueCloth", w / 4, centre, 0.019, w / 2, (h * 8) / 14, 0.018);
    r.round("goldCloth", 1.244 * scale, centre, 0.037, 0.942 * scale, 0.011, Q);
    r.round("blueCloth", 1.106 * scale, centre, 0.046, 0.844 * scale, 0.011, Q);
    const core = 0.739 * scale;
    range(14, (2 * H) / 14, (a) =>
      r.box(
        "goldCloth",
        core + Math.sin(a) * 0.193 * scale,
        centre + Math.cos(a) * 0.193 * scale,
        0.065,
        0.031 * scale,
        0.376 * scale,
        0.011,
        0,
        0,
        -a,
      ),
    );
    r.round("goldCloth", core, centre, 0.071, 0.352 * scale, 0.014, Q);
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
  // South end of the technology aisle, seen in reverse from VT048.
  // Stop the shorter outer case before the column by the window.
  stack(r, -0.078, -16.624, 4.082, 2.162, H, false, "", 17);
  for (let i = 0; i < 6; i++) {
    const x = 1.862 + 1.94 * i;
    // The centre case ends behind the nearest reading bay. The
    // continuous aisle beyond the table still connects to VT052.
    const length = i === 0 ? 4.882 : i === 1 ? 3.284 : 5.458;
    stack(r, x, -19.465 + length / 2, length, 2.162, H, false, "", i + 18);
  }
  for (const [x, tint] of [
    [2.453, "chartreuse"],
    [3.347, "cherry"],
    [6.067, "chartreuse"],
    [6.969, "chartreuse"],
    [11.505, "cherry"],
    [12.444, "cherry"],
    [13.387, "chartreuse"],
    [14.291, "chartreuse"],
    [16.688, "cherry"],
    [17.592, "cherry"],
  ] as const) {
    wingSeat(r, x, -20.679, H, tint);
    r.box("silver", x, 0.004, -21.701, 0.207, 0.008, 0.163);
  }
  // VT056: this pier is just behind the pair of red armchairs.
  // Keep it in the gap between bookcase ends, away from the chair legs.
  r.pillar("chalk", 10.65, -19.59, 0.912);
  r.box("ivory", 10.65, 3.397, -19.39, 0.478, 0.65, 0.92);
  r.pillar("chalk", -0.078, -19.136, 0.916);
  r.box("ivory", 6.015, 3.397, -19.181, 12.374, 0.65, 0.349);
  // In VT052 and VT056 the tables stop short of the glass rail.
  // Keep the route along the windows open behind both groups.
  for (const x of [-0.856, 9.113]) {
    r.at(x, -21.153, Q, () => {
      for (const side of [-1, 1]) {
        desk(r, 0, side * 0.321, 2.462, 0.641, "ivory");
        range(4, 0.61, (u) =>
          chair(r, u, side * 0.951, side === 1 ? 0 : H, "graphite", "chrome", true),
        );
      }
    });
  }
  // The ochre ends are separate shelf rows. The existing display belongs
  // on the rear plane, behind the rows, clear of the two reading aisles.
  r.box("porcelain", 15.767, 0.003, -17.924, 6.796, 0.006, 3.814);
  r.solid("chalk", 15.629, 1.849, -16.621, 6.542, 3.698, 0.127);
  for (const [j, x] of [12.931, 14.547, 16.487, 18.426].entries()) {
    stack(r, x, -18.236, 2.584, 2.022, H, false, "", j + 68);
  }
  r.box("ivory", 15.746, 3.455, -19.757, 6.78, 0.486, 0.238);
  r.pillar("chalk", 19.001, -19.637, 0.712);
  r.box("walnut", 15.629, 1.507, -16.752, 4.825, 2.29, 0.111);
  r.box("printSepia", 15.629, 1.476, -16.832, 2.211, 1.347, 0.021);
  for (const z of [-17.738, -18.954]) {
    range(5, 1.243, (v, i) => pendant(r, 15.43 + v, z, 0.601 + (i % 2) * 0.251));
  }
  // In the reverse view from VT048, a separate group of dark chairs
  // is visible between two technology stacks.
  circleTable(r, 3.83, -14.705, 1.318);
  // Reading nook with two open tables at the end of the curved wood cases.
  for (const s of [-1, 1]) circleTable(r, -5.393 + s * 2.514, -13.826);
  r.pillar("chalk", -9.579, -13.482, 0.964);
  bands(r, "lamp", -6.31, r.height - 0.058, -14.937, 4.737, 0.047, 0.026, -1.29, 1.281, 36);
  // The tall cases stop short of the lower curved row. VT048 sees the
  // entrance through that opening, with the near end still in the way.
  cubbies(r, -3.148, -11.109, rad(8), 5.44, 2.593, 8, 6, false, rad(39), 0, true);
  cubbies(r, 3.542, -11.041, 0, 6.107, 2.666, 9, 6);
  cubbies(r, 8.797, -11.32, rad(11), 3.933, 2.571, 6, 5);
  cubbies(r, -8.984, -12.138, rad(-21), 2.261, 2.179, 3, 5, false, rad(14), 3, true);
  lounge(r, -10.991, -6.879, 0.72, "cherry", 0, false);
  lounge(r, -10.991, -7.612, 0.72, "cherry", 0, false);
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
    // VT055: the door lettering is read from the corridor, not through
    // the glass from inside. Leave the number off the unconfirmed leaf.
    r.sign("STUDENT SUCCESS", -0.695, 1.914, 0.045, 1.312, 0.145, 0, "frost");
    r.sign("ROOM", -0.695, 1.747, 0.045, 0.556, 0.129, 0, "frost");
    r.box("ivory", 1.137, 1.811, 0.042, 0.196, 0.283, 0.009);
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
  r.at(18.614, t * 10.279, Q, () => {
    bookWall(r, 6.082, 2.658, 0.437, 7, true);
    r.box("chalk", 0, 3.178, -0.016, 6.187, 1.046, 0.461);
    r.box("warm", 0, 2.612, 0.236, 6.059, 0.048, 0.083);
  });
}
function sciences(r: Layout) {
  // From the medicine cross aisle, VT053 looks back through four
  // short freestanding shelves towards the bench around the light well.
  // Keep both axes open, including the sight line from VT050.
  for (let i = 0; i < 4; i++) {
    stack(r, -7.918, (i - 1) * 1.94, 1.883, 2.037, Q, false, "", 80 + i);
  }
  // Medicine has horizontal, through-sighted bays with a curved light slot.
  for (let i = 0; i < 7; i++) {
    const z = (i - 3) * 1.94;
    // From the outside of the stacks (VT050), two separate pairs of
    // timber ends are visible on the way to the flag at the window.
    for (const sign of [-1, 1]) {
      stack(
        r,
        -15.064 + sign * 2.039,
        z,
        2.959,
        2.037,
        Q,
        false,
        sign > 0 && i === 4 ? "Medicine" : "",
        i + 3 + (sign > 0 ? 0 : 41),
      );
    }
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
  // The cross-aisle is visible in both directions in VT059 and VT060.
  // Keep an open throat on the north side, before the two long runs.
  for (let n = 0; n < 2; n++) {
    const x = -8.177 + 1.923 * n;
    stack(r, x, 17.329, 3.564, 2.078, H, false, "", 26 + n);
    r.box("lamp", x, 3.64, 17.329, 0.073, 0.071, 3.392);
  }
  for (const [n, z] of [12.012, 16.264, 18.378].entries()) {
    const length = n === 0 ? 3.539 : 3.982;
    const x = -5.641 + length / 2;
    stack(r, x, z, length, 2.078, Q, false, "", 52 + n);
    r.box("lamp", x, 3.64, z, length - 0.105, 0.071, 0.073);
  }
  // A recessed dark panel and the solid return frame the passage.
  // Keep the fittings on a common plane with the white jambs.
  function display(span: number) {
    r.solid("slate", 0, 1.722, 0, span, 3.444, 0.279);
    const count = Math.ceil(span / 0.244);
    range(count, span / count, (u, i) => {
      r.box(
        i % 4 === 0 ? "graphiteBlue" : "graphite",
        u,
        1.633,
        0.147,
        span / count - 0.002,
        3.091,
        0.017,
      );
      for (let j = 0; j < 3; j++) {
        const stroke = (i * 71 + j * 47) % 53;
        r.box(
          "slate",
          u + ((stroke % 9) - 4) * 0.017,
          0.6 + 0.982 * j,
          0.159,
          0.026,
          0.317 + stroke * 0.011,
          0.004,
        );
      }
    });
    r.box("warm", 0, 3.311, 0.175, span, 0.036, 0.066);
    for (const side of [-1, 1]) {
      r.solid("chalk", side * (span * 0.5 - 0.067), r.height / 2, 0.014, 0.397, r.height, 0.476);
      r.box("ivory", side * span * 0.31, 0.537, 0.167, 0.184, 0.115, 0.037);
    }
  }
  r.at(-12.051, 16.266, Q, () => display(4.841));
  r.at(-9.943, 11.37, 0, () => display(5.32));
  r.solid("chalk", -8.191, 1.831, 20.018, 0.706, 3.662, 1.195);
  // Southeast Asia corner. An end-to-end reading desk along the double
  // height windows keeps the circulation strip free of chairs and poufs.
  for (let i = 0; i < 4; i++) {
    // End the run at the outside face of the pier. The aisle on the
    // other side continues north past the books to the high windows.
    stack(r, -16.037, 11.081 + 2.049 * i, 5.28, 2.036, Q, false, "", i + 33, true);
  }
  // The white shelving has a thin timber fascia, seen from both
  // ends of the shared reading table. Two piers support its head beam.
  r.pillar("chalk", -19.246, 18.19, 0.908);
  r.pillar("chalk", -12.224, 18.35, 0.934);
  r.box("chalk", -14.767, 3.465, 18.35, 5.57, 0.489, 0.496);
  r.box("oak", -16.037, 2.037, 17.552, 5.329, 0.095, 0.122);
  for (const u of [-1, 1]) r.box("oak", -16.037 + u * 2.646, 1.019, 17.549, 0.061, 2.039, 0.087);
  for (const x of [-12.184, -11.456])
    lounge(r, x, 20.032, 0.704, x < -11.9 ? "cherry" : "sun", 0, false);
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
  cubbies(r, -3.471, 10.61, H, 6.784, 2.443, 9, 5);
  cubbies(r, 5.451, 11.304, rad(17), 2.601, 2.443, 4, 5, false, rad(22));
  cubbies(r, 10.864, 0, -Q, 3.624, 1.094, 5, 2, true, rad(31));
  cubbies(r, 7.841, 9.746, rad(51), 3.327, 2.433, 5, 5, false, rad(45));
  // The low bays turn around the light well. From VT060 the left end
  // and its display cards are seen obliquely through the stack aisle.
  cubbies(r, 2.031, 11.488, rad(-13.6), 4.309, 1.125, 8, 2, true, rad(53), 0, false, true);
  // The window-side table and loose chairs continue beyond the
  // round central shelves in VT059; leave the cross path open.
  r.pillar("chalk", 10.539, 16.92, 0.91);
  r.box("chalk", 10.456, 3.457, 16.92, 5.783, 0.482, 0.514);
  desk(r, 9.834, 13.284, 2.963, 1.162, "ivory");
  for (const t of [-1, 1])
    range(3, 0.869, (u) =>
      chair(r, 9.834 + u, 13.284 + 0.967 * t, t === 1 ? 0 : H, "graphite", "chrome", true),
    );
  for (const side of [-1, 1])
    chair(r, 9.834 + 1.909 * side, 13.284, side * Q, "graphite", "chrome", true);
  for (const x of [11.918, 12.662])
    lounge(r, x, 16.826, 0.734, x < 12.3 ? "cherry" : "sun", 0, false);
  for (const u of [14.707, 16.584]) stack(r, 15.724, u, 3.504, 2.054, Q, false, "", 65, true);
  desk(r, 10.301, 23.177, 17.317, 0.677, "birch", H);
  range(14, 1.187, (u) => chair(r, 10.301 + u, 22.549, H, "graphite", "chrome", true));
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
  medicineEntrance(r);
  switch (id) {
    case "088":
      r.station("VT047", 1.896, -8.729, -Q - rad(12));
      r.station("VT048", 0.689, -12.961, H - rad(34));
      r.station("VT049", -0.885, 9.069, Q - rad(4));
      // Looking out from beside the light well, not from VT053. The
      // medical aisle and flag also register from this second position.
      r.station("VT050", -7.942, 0.744, rad(129.6));
      r.station("VT051", 8.611, 0.057, -Q);
      break;
    case "089":
      r.station("VT052", 4.772, -22.837, H);
      break;
    case "090":
      r.entry(-10.145, 0.822, H - rad(3));
      r.station("VT053", -10.145, 0.822, rad(167));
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
      // Locate the tripod from both the medical and southern markers.
      // The walk-in view stays in the original aisle between the tables.
      r.entry(-5.416, -15.708, H - rad(8));
      r.station("VT057", -2.395, -15.6, rad(122));
      break;
    case "095":
      r.station("VT058", -5.193, -20.469, H - rad(32));
      break;
    case "096":
      r.entry(3.906, 15.726, -rad(17));
      r.station("VT059", 4.883, 13.706, -rad(15));
      break;
    case "097":
      r.entry(-9.978, 14.346, Q + rad(52));
      r.station("VT060", -7.215, 14.97, rad(22));
      break;
    case "098":
      r.station("VT061", -13.841, 19.366, rad(42));
      r.station("VT062", -17.891, 19.703, rad(13));
      break;
    default:
      throw Error(id);
  }
  return r;
}
