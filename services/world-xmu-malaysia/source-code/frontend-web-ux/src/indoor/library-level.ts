import { Layout, halfTurn as H, quarterTurn as Q, rad, range } from "./layout";
import { bands, leafDoor } from "./elements";
import { glass, windowWall, ceiling } from "./room";
import { stack, bookWall } from "./stacks";
import { meetingBay, sharedTables, studyFront } from "./library-seating";
import { readingEnd } from "./library-end";
import { chair, desk } from "./furniture";
import { study } from "./study";

// In this local frame +X is the west reading corridor, +Z the reserves.
// The main opening and opposite gallery thresholds are shared with 071.
// Distances are estimates. The last stair ends on the next landing, without
// guessing how the next storey registers against this one.
const X = 27.181,
  Z = 28.414,
  high = 7.348;
function facade(r: Layout, w: number, h: number) {
  const n = Math.max(1, Math.round(w / 4.337)),
    step = w / n;
  range(n, step, (u, i) => {
    r.at(u, 0, 0, () => {
      windowWall(r, step, h, 0.832, false);
      r.box("chalk", -step * 0.5, (h + 0.12) * 0.5, 0.037, 0.396, h, 0.302);
      r.box("chalk", 0, h - 0.218, 0.044, step, 0.445, 0.266);
      // Windows of the buildings opposite, seen through the glazing.
      const gap = step / 4;
      for (let level = 0; level < 3; level++) {
        const v = 0.831 + level * 1.465;
        r.box("haze", 0, v + 0.641, -0.046, step, 1.495, 0.009);
        range(4, gap, (x, j) => {
          r.box(i % 3 === 0 ? "far" : "base", x, v + 0.634, -0.035, gap * 0.519, 0.906, 0.006);
          r.box("far", x, v + 0.622, -0.028, gap * 0.424, 0.837, 0.006);
          if ((j + i) % 3 === 2) r.box("ivory", x, v + 0.582, -0.021, gap * 0.461, 0.026, 0.005);
        });
      }
      r.box("terracotta", 0, 5.298, -0.044, step, 0.142, 0.012);
      for (const s of [-1, 1])
        r.box(
          "terracotta",
          s * step * 0.25,
          5.582,
          -0.041,
          step * 0.529,
          0.086,
          0.013,
          0,
          0,
          s * -0.485,
        );
      r.box("iron", 0, 2.632, 0, step, 0.055, 0.091);
      r.box("iron", 0, 5.527, 0, step, 0.064, 0.091);
    });
  });
  r.box("chalk", w / 2, (h + 0.12) * 0.5, 0.037, 0.396, h, 0.302);
}
function grand(r: Layout, s: number) {
  const x = r.width / 2;
  r.floor("tile", (s * (X + x)) / 2, 0, X - x, 42);
  r.at((s * (X + x)) / 2, 0, 0, () => ceiling(r, X - x, 42, high, "plain"));
  r.at(s * X, 0, -s * Q, () => facade(r, 42, high));
  // VT029 and VT030 both show a light door facing the window, under
  // the south end of the shelf lintel. The timber return beside the
  // books faces the passage, at right angles to the light door.
  const south = -4.463,
    north = 3.908;
  r.at(
    s * (x + 0.237),
    (north + south) / 2,
    s * Q,
    () => bookWall(r, north - south, high - 3.665, 0.443, 8),
    3.665,
  );
  r.box("oak", s * (x + 0.256), 3.613, (north + south) / 2, 0.61, 0.105, north - south);
  r.at(s * 18.262, -3.793, s * Q, () => {
    r.solid("chalk", 0, 1.792, -0.138, 1.34, 3.584, 0.271);
    leafDoor(r, 0, 0.021, 0, "putty", 0.879, true);
    r.box("oak", s * 0.649, 1.798, -0.066, 0.055, 3.596, 0.313);
  });
  for (const t of [-1, 1]) {
    const edge = t === 1 ? north : south;
    const z = (t * 10.784 + edge) / 2;
    const width = 10.784 - Math.abs(edge);
    r.solid("veneer", s * (x - 0.026), high / 2, z, 0.122, high, width);
    r.at(s * (x + 0.223), z, s * Q, () => bookWall(r, width, high, 0.438, 16));
    if (t === 1) {
      r.at(s * 18.218, 3.956, H, () => {
        r.solid("veneer", 0, 1.791, -0.134, 0.888, 3.582, 0.205);
        r.box("walnut", 0, 1.162, -0.018, 0.838, 2.324, 0.027);
        for (const u of [-0.423, 0.423]) r.solid("veneer", u, 1.179, 0.114, 0.065, 2.358, 0.322);
        r.solid("oak", 0, 2.943, 0.108, 0.916, 1.278, 0.322);
        r.sign("KELUAR", 0, 2.527, 0.278, 0.526, 0.158, 0, "teal");
      });
    } else {
      r.solid("veneer", s * 17.918, 1.794, -3.554, 0.218, 3.588, 0.875);
      if (s === 1) r.sign("KELUAR", s * 17.942, 2.516, -3.107, 0.414, 0.163, 0, "teal");
    }
    // 23 risers around a fan of double-height seat blocks.
    const n = 23,
      rise = 4.002 / n,
      tread = 0.287;
    for (let j = 0; j < n; j++) {
      const lift = rise * (j + 1),
        zp = t * (4.163 + (j + 0.5) * tread);
      r.floor("slate", s * 21.812, zp, 1.362, tread + 0.0002, lift);
      r.box("porcelain", s * 21.812, lift * 0.5 - 0.055, zp, 1.353, lift - 0.108, tread);
      r.box("silver", s * 21.812, lift + 0.002, zp - t * 0.111, 1.328, 0.004, 0.021);
      r.solid("ivory", s * 22.56, (lift + 0.785) * 0.5, zp, 0.149, lift + 0.785, tread);
      if (j % 3 === 0) {
        const count = Math.min(3, n - j),
          h = rise * (j + count),
          depth = count * tread;
        const centre = zp + t * (depth - tread) * 0.5;
        r.solid("tile", s * 19.755, h * 0.5, centre, 2.714, h, depth);
        const tint = t > 0 ? "azure" : "moss";
        r.box(tint, s * (j % 2 ? 20.124 : 19.304), h + 0.026, centre, 1.473, 0.052, depth - 0.021);
        r.box(
          tint,
          s * (j % 2 ? 20.124 : 19.304),
          h - 0.213,
          centre - t * (depth + 0.021) * 0.5,
          1.472,
          0.446,
          0.027,
        );
      }
    }
    // Follow the actual rake of the rail, including the lowest tread.
    const angle = Math.atan(rise / tread);
    r.box("chrome", s * 22.402, 2.975, t * 7.453, 0.059, 0.063, 7.793, 0, -t * angle);
    range(6, 1.203, (u) =>
      r.round("silver", s * 22.403, 2.577 + (u * rise) / tread, t * (7.453 + u), 0.033, 0.865),
    );
    r.floor("tile", s * 20.468, t * 11.456, 4.089, 1.408, 4.002);
    r.solid("chalk", s * 20.196, high * 0.5, t * 12.223, 4.721, high, 0.152);
    r.solid("chalk", s * 20.157, 1.951, t * 11.468, 4.632, 3.902, 1.433);
    r.solid("chalk", s * 18.247, high * 0.5, t * 11.534, 0.201, high, 1.597);
    // Fixed divider separates the raised landing from the lower aisle.
    r.solid("ivory", s * 22.589, 2.564, t * 11.569, 0.143, 5.128, 1.405);
    r.box("chalk", s * 19.503, 5.763, t * 16.643, 3.813, 3.184, 8.713);
    desk(r, s * 26.539, t * 5.347, 10.317, 0.678, "maple", s < 0 ? Q : -Q, true);
    range(10, 0.995, (v) => chair(r, s * 25.864, t * 5.347 + v, s < 0 ? Q : -Q, "putty"));
    // Linear lighting and outlets running over the window seats.
    range(6, 1.622, (v) => {
      r.box("silver", s * 26.811, 0.767, t * 5.347 + v, 0.093, 0.013, 0.163);
      r.round("lamp", s * 24.27, high - 0.069, t * 5.347 + v, 0.115, 0.084);
    });
  }
}
function readingTable(r: Layout, x: number, z: number, yaw = 0, divider = false) {
  r.at(x, z, yaw, () => {
    for (const side of [-1, 1]) {
      desk(r, 0, side * 0.439, 2.646, 0.872, "ash", side === 1 ? 0 : H);
      range(3, 0.796, (v, i) =>
        chair(
          r,
          v,
          side * (1.147 + 0.059 * (i % 2)),
          (side === 1 ? 0 : H) + rad((i - 1) * 5),
          "putty",
          "silver",
        ),
      );
    }
    if (divider) {
      r.box("oak", 0, 1.137, 0, 2.715, 0.046, 0.377);
      for (const u of [-1.301, 0, 1.301]) r.box("oak", u, 0.934, 0, 0.06, 0.35, 0.347);
      r.box("putty", 0, 0.927, 0, 2.615, 0.319, 0.038);
      for (const s of [-1, 1]) r.box("ivory", s * 1.137, 0.82, 0, 0.178, 0.085, 0.124);
    }
  });
}
function discussion(r: Layout, s: number, t: number) {
  const z = t * 16.652;
  // Four corners differ in doorway, table orientation, openings and end walls.
  r.solid("chalk", s * 17.956, r.height * 0.5, z, 0.196, r.height, 8.722);
  r.solid("chalk", s * 19.592, 4.034, t * 20.898, 3.447, 3.107, 0.206);
  // On the narrow end of the meeting rooms the full-height black
  // frame has one wide light and a narrower leaf (VT031, 033, 035, 037).
  // The opposite shelves stop short of its reveal.
  r.at(s * 19.972, t * 20.949, t > 0 ? 0 : H, () => {
    const h = 2.475,
      w = 2.203,
      split = s * t * 0.224;
    r.solid("glass", 0, h / 2, 0, w, h, 0.022);
    for (const u of [-w / 2, split, w / 2]) r.box("iron", u, h / 2, 0, 0.073, h, 0.092);
    for (const y of [0.034, h - 0.032]) r.box("iron", 0, y, 0, w, 0.068, 0.096);
    r.at(split + s * t * 0.074, 0, 0, () => {
      for (const dir of [-1, 1]) {
        r.round("chrome", 0, 1.174, dir * 0.084, 0.031, 0.799);
        for (const y of [0.81, 1.538]) r.box("steel", 0, y, dir * 0.054, 0.028, 0.031, 0.108);
      }
    });
    r.solid("chalk", -s * t * 1.589, 1.25, 0, 0.955, 2.5, 0.214);
    r.solid("chalk", s * t * 1.231, 1.25, 0, 0.218, 2.5, 0.209);
    range(11, 0.183, (u, j) => {
      r.box("frost", u, 1.213, 0.016, 0.134, 0.134, 0.004, 0, 0, H / 4);
      if (j % 2) r.box("frost", u, 1.401, 0.016, 0.123, 0.123, 0.004, 0, 0, H / 4);
    });
  });
  r.solid("chalk", s * 21.269, 3.447, z, 0.241, 1.336, 8.722);
  for (let k = 0; k < 3; k++) {
    const u = t * (13.711 + k * 2.859);
    r.at(s * 21.261, u, s * Q, () => {
      glass(r, 0, 0, 2.833, 2.816, 0, true);
      r.box("iron", 0.412, 1.16, 0.029, 0.054, 2.317, 0.042);
      r.round("chrome", 0.493, 1.144, 0.109, 0.037, 0.815);
      for (const y of [0.795, 1.492]) r.box("steel", 0.493, y, 0.066, 0.032, 0.027, 0.105);
      r.box("chalk", -1.41, 1.441, 0.078, 0.148, 2.881, 0.203);
      if (k === 0 || s * t < 0) r.box("brick", 0.647, 1.766, 0.043, 0.127, 0.204, 0.009);
    });
    if (k < 2) r.solid("chalk", s * 19.588, 1.876, u + t * 1.413, 3.436, 3.751, 0.097);
    meetingBay(r, s, t, k, u);
  }
  r.box("slate", s * 21.405, 3.459, z, 0.02, 0.081, 7.324);
  r.box("ivory", s * 21.337, 2.863, z, 0.232, 0.091, 8.634);
  for (const q of [-1, 0])
    readingTable(r, s * (s * t > 0 ? 25.243 : 25.059), z + t * q * 2.752 - 0.159 * t, Q);
  sharedTables(r, s, t);
  r.solid("chalk", s * 21.398, high / 2, t * 20.968, 0.381, high, 0.429);
  readingEnd(r, s, t, X, Z, high);
}

function reserve(r: Layout, s: number) {
  const x = s * 8.364;
  // Course reserves between the glass overlook and the pale folding wall.
  r.at(x, 14.991, 0, () => {
    glass(r, 0, 0, 8.714, 3.322, 0, false, "walnut");
    r.box("walnut", 0, 3.415, 0, 8.771, 0.227, 0.374);
    r.box("warm", 0, 3.268, 0.181, 8.704, 0.044, 0.072);
    r.box("oak", -s * 4.186, 1.756, 0.101, 0.282, 3.51, 0.272);
    r.box("oak", s * 4.196, 1.756, 0.101, 0.28, 3.51, 0.272);
  });
  r.solid("chalk", x, 1.729, 20.29, 8.828, 3.458, 0.184);
  range(6, 1.429, (u) => r.box("steel", x + u, 1.715, 20.194, 0.014, 3.371, 0.011));
  r.solid("oak", s * 12.769, 1.726, 17.683, 0.185, 3.453, 5.451);
  const w = 7.092;
  for (let j = 0; j < 3; j++) {
    const z = 15.928 + j * 1.742;
    const label = j === 1 ? (s === 1 ? "TQ – Z    TP" : "F – H    I – O") : "";
    stack(r, s * 9.094, z, w, 1.713, -s * Q, true, label, j + (s > 0 ? 3 : 7));
    if (j === 1) r.sign("Course\nReserve Zone", s * 5.607, 1.838, z, 0.471, 0.251, -s * Q, "ivory");
  }
  for (const t of [-1, 1]) {
    r.solid("veneer", s * 3.858, 1.774, 17.663 + 2.129 * t, 0.492, 3.548, 1.051);
    r.at(s * 4.102, 17.663 + t * 1.792, s * Q, () => {
      r.box("iron", 0, 2.145, 0.037, 0.029, 0.839, 0.043);
      r.box("iron", 0, 2.548, 0.147, 0.034, 0.032, 0.263);
      r.round("iron", 0, 2.386, 0.269, 0.134, 0.184);
      r.round("warm", 0, 2.296, 0.269, 0.107, 0.026);
    });
  }
  r.box("veneer", s * 3.839, 3.296, 17.677, 0.453, 0.539, 4.989);
  // The open entrance has a deep, lit timber grille on either
  // side (VT027, VT028, VT040). Keep its clear central passage.
  r.at(s * 3.645, 17.663, -s * Q, () => {
    r.box("warm", 0, 2.998, 0.204, 3.233, 0.102, 0.141);
    r.box("#e8a260", 0, 3.114, 0.273, 3.288, 0.131, 0.033);
    r.box("oak", 0, 3.128, 0.134, 3.427, 0.179, 0.267);
    for (const side of [-1, 1]) {
      const u = side * 1.294;
      r.barrier(u, 0, 0.598, 0.292, 0, false, 2.992);
      for (const dx of [-0.278, 0.0, 0.278])
        r.box("walnut", u + dx, 1.484, 0.015, 0.051, 2.968, 0.331);
      for (const y of [0.297, 1.053, 1.851, 2.527]) r.box("oak", u, y, 0.019, 0.607, 0.051, 0.321);
    }
  });
  // The bay visible from the central atrium has open timber dividers.
  const extent = s > 0 ? 7.815 : 2.123;
  const count = s > 0 ? 9 : 3;
  r.at(s * (4.039 + extent / 2), 14.816, 0, () => {
    range(count, extent / count, (u) => {
      r.box("veneer", u, 1.719, 0, 0.112, 3.438, 0.323);
      r.box("warm", u, 2.819, -0.173, 0.079, 0.087, 0.028);
    });
    for (const y of [0.258, 1.126, 1.919, 2.663]) r.box("oak", 0, y, 0, extent, 0.05, 0.304);
    r.barrier(0, 0, extent, 0.322, 0, false, 3.428);
  });
  // Revealed perimeter of the indirect light trough.
  r.box("chalk", s * 8.441, 3.487, 17.587, 8.913, 0.128, 5.128);
  for (const t of [-1, 1]) {
    r.box("lamp", s * 8.433, 3.399, 17.587 + 2.168 * t, 7.341, 0.028, 0.119);
    r.box("lamp", s * 8.433 + 3.923 * t, 3.399, 17.587, 0.117, 0.029, 3.798);
    for (const q of [-1, 1]) {
      const a = t > 0 ? (q > 0 ? 0 : Q) : q > 0 ? -Q : -H;
      bands(
        r,
        "lamp",
        s * 8.433 + 3.656 * t,
        3.399,
        17.587 + 1.901 * q,
        0.267,
        0.123,
        0.029,
        a,
        a + Q,
        9,
      );
    }
    range(5, 1.446, (v) => r.round("lamp", x + v, 3.381, 17.587 + 1.738 * t, 0.103, 0.026));
  }
}
function transverse(r: Layout, t: number) {
  const d = r.depth / 2;
  r.floor("parquet", 0, t * (d + 21) * 0.5, r.width, 21 - d);
  r.floor("tile", 0, t * (Z + 21) * 0.5, X * 2, Z - 21);
  r.at(0, (t * (21 + d)) / 2, 0, () => ceiling(r, r.width, 21 - d, r.height, "plain"));
  r.at(0, (t * (Z + 21)) / 2, 0, () => ceiling(r, X * 2, Z - 21, high, "plain"));
  r.at(0, t * Z, t > 0 ? H : 0, () => facade(r, 43.289, high));
  studyFront(r, t);
  // Desks at the end of the cross aisle.
  r.at(0, t * (Z - 0.582), t > 0 ? H : 0, () => {
    desk(r, 0, 0, 6.981, 0.694, "maple", 0, true);
    range(7, 0.966, (x) => chair(r, x, 0.698, 0, t > 0 ? "charcoal" : "putty"));
  });
  for (const s of [-1, 1]) {
    const x = s * 11.954;
    r.at(x, t * 22.779, 0, () => ceiling(r, 17.502, 3.493, r.height, "oak"));
    // Three aisles end at the tall windows. Keep the two end bays clear.
    range(8, 2.186, (u, i) => {
      const px = x + u;
      const w = 2.342;
      stack(r, px, t * (24.486 - w / 2), w, 2.162, t === 1 ? 0 : H, false, "", i + 10, true);
    });
    // From the shared tables the three longer banks reach the line of
    // the meeting-room glass (VT034, 036, 038). VT032 ends further in.
    // The number of hidden aisles and their spacing remain estimates.
    // The western return leaves the glass leaf visible from VT035.
    const byDoor = s === 1 && t === 1;
    const extension = byDoor ? 1.361 : s === 1 || t === -1 ? 1.566 : 0;
    if (extension) {
      stack(
        r,
        s * (19.605 + extension),
        t * (byDoor ? 23.832 : 23.315),
        byDoor ? 1.308 : 2.342,
        2.162,
        t === 1 ? 0 : H,
        false,
        "",
        18,
        true,
      );
    }
    r.box(
      "chalk",
      s * (11.511 + extension / 2),
      2.838,
      t * 24.541,
      16.515 + extension,
      1.375,
      0.173,
    );
    r.box("chalk", s * 12.16, 5.392, t * 21.269, 17.814, 3.913, 0.197);
    r.solid("chalk", s * 9.794, 1.775, t * 22.774, 0.291, 3.55, 3.663);
    // The double line of shelving labels sits under a pair of air
    // grilles and further back than the shelf end. The north class
    // range is indistinct, so leave it off both ends.
    const returnFace = byDoor ? 20.954 : 19.797 + extension;
    r.box("chalk", s * (returnFace - 0.375), 2.87, t * 22.756, 0.735, 1.383, 3.611);
    r.at(s * returnFace, t * 23.591, s * Q, () => {
      const label =
        t > 0
          ? "WESTERN BOOKS\n西文图书"
          : s < 0
            ? "CHINESE BOOKS (CLASS A-K)\n中文图书A-K类"
            : "WESTERN BOOKS (CLASS K)\n西文图书K类";
      if (byDoor) r.sign(label, -0.489, 2.318, 0, 0.904, 0.204, 0, "chalk");
      else r.sign(label, 0, 2.459, 0, 1.642, 0.335, 0, "chalk");
      for (const v of [-0.461, 0.461]) {
        r.box("steel", v, 2.817, 0, 0.744, 0.126, 0.023);
        range(4, 0.028, (dy) => r.box("iron", v, 2.817 + dy, 0.014, 0.723, 0.012, 0.013));
      }
    });
    r.at(x, t * 26.706, 0, () =>
      // The low shelf continues to the end of the south-west row (VT037).
      // The shared desks in front of the discussion rooms remain undivided.
      range(5, 3.252, (u) => readingTable(r, u, 0, 0, true)),
    );
    r.solid("veneer", s * 3.397, 1.788, t * 20.378, 0.434, 3.576, 1.138);
    if (t < 0) r.box("veneer", s * 3.389, 3.105, t * 18.572, 0.31, 0.925, 4.828);
    if (t === 1) reserve(r, s);
    else if (s < 0) study(r);
    else {
      r.solid("oak", s * 9.143, 1.812, -20.524, 11.087, 3.624, 0.206);
      r.solid("veneer", s * 4.023, 1.792, -16.811, 0.528, 3.584, 6.524);
      r.at(s * 3.698, -16.791, -s * Q, () => {
        glass(r, 0, 0, 4.293, 3.165);
        r.box("printSepia", 0, 1.407, -0.052, 3.881, 1.926, 0.038);
      });
    }
  }
  for (const x of [-2.605, 0.399, 2.908]) {
    const z = t * (x === 0.399 ? 18.582 : x < 0 && t < 0 ? 17.479 : 16.032);
    r.round("denim", x, 0.217, z, 1.168, 0.434);
    r.barrier(x, z, 1.168, 1.168, 0, true, 0.442);
  }
}
export function galleries(r: Layout) {
  for (const s of [-1, 1]) {
    grand(r, s);
    transverse(r, s);
    for (const t of [-1, 1]) discussion(r, s, t);
  }
}
// The official panorama-to-panorama links locate these sight lines in the
// four wings. Different IDs enter the same level with distinct sight lines.
export function floorTwoStation(r: Layout) {
  switch (r.id) {
    case "087":
      return;
    case "071":
      r.station("VT020", 0.033, 9.212, -Q);
      r.station("VT021", -9.518, 0.051, Q - rad(44));
      r.station("VT022", 9.468, 0.005, -Q);
      r.station("VT023", -0.034, -9.256, -Q - rad(4));
      return;
    case "075":
      return r.station("VT027", 4.837, 17.389, Q - rad(48));
    case "076":
      return r.station("VT028", -4.724, 17.981, -Q - rad(41));
    case "077":
      return r.station("VT029", 23.716, -1.374, H - rad(19));
    case "078":
      return r.station("VT030", -23.633, -1.71, -H + rad(26));
    case "079":
      r.station("VT031", -22.772, 25.125, -Q + rad(4));
      return r.station("VT032", -23.716, 21.188, -Q + rad(36));
    case "080":
      r.station("VT033", -23.024, -25.182, -Q - rad(3));
      return r.station("VT034", -23.864, -21.206, -Q - rad(49));
    case "081":
      r.station("VT035", 22.705, 25.039, rad(14));
      return r.station("VT036", 24.012, 21.347, rad(21));
    case "082":
      r.station("VT037", 22.983, -25.126, Q + rad(4));
      return r.station("VT038", 24.133, -21.478, H - rad(33));
    case "083":
      return r.station("VT039", 0.145, -23.187, -Q - rad(6));
    case "084":
      return r.station("VT040", 0.813, 23.662, rad(32));
    case "085":
      return r.station("VT041", -14.218, 0.821, -rad(19));
    case "086":
      return r.station("VT042", 15.963, -0.798, H - rad(18));
  }
  throw Error(r.id);
}
