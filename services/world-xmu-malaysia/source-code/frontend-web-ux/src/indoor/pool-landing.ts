import { type Layout, quarterTurn as Q, range } from "./layout";
import { glass } from "./room";

// VT142, looking across the starting blocks. The university marks a prayer
// room here. Only the public face and approach are visible. Do not infer any
// arrangement, furnishings or access beyond the double doors.
export function prayerLanding(r: Layout) {
  // The last stretch between the gallery and the small round pavilion is a
  // roofed link. The barred end faces the edge of the upper deck.
  // In VT142 the nearer post is on the rail side. The slimmer
  // support at the other end falls against the glass return. Neither
  // projects onto the handles when viewed from the starting line.
  r.box("slate", -14.926, 3.037, 27.146, 6.48, 0.087, 5.48);
  r.box("iron", -14.926, 2.979, 29.879, 6.48, 0.119, 0.072);
  range(5, 1.461, (v) => r.box("iron", -14.926 + v, 2.979, 27.146, 0.064, 0.094, 5.454));
  r.pillar("chalk", -12.55, 26.309, 0.33, 3.023);
  r.pillar("chalk", -16.342, 29.703, 0.185, 3.023);
  r.box("iron", -14.926, 2.931, 26.309, 6.48, 0.087, 0.052);
  r.solid("iron", -14.765, 1.132, 24.945, 4.478, 0.062, 0.081);
  r.barrier(-14.765, 24.945, 4.478, 0.077, 0, false, 1.14);
  range(5, 1.086, (u) => r.box("iron", -14.765 + u, 0.55, 24.945, 0.054, 1.123, 0.059));
  range(36, 0.12, (u) => r.box("iron", -14.765 + u, 0.612, 24.945, 0.017, 0.968, 0.027));
  r.box("iron", -14.765, 0.109, 24.945, 4.478, 0.053, 0.044);
  r.at(-16.978, 28.021, Q, () => {
    // The shallow cap and its projecting eave share the same axis.
    r.round("chalk", 0, 3.084, -3.138, 8.552, 0.391);
    r.round("silver", 0, 2.881, -3.138, 8.594, 0.045);
    r.round("base", 0, 3.311, -3.138, 8.037, 0.088);
    r.oval("chalk", 0, 3.278, -3.138, 7.993, 2.654, 7.993);
    r.round("putty", 0, 1.483, -3.338, 6.26, 2.964);
    r.solid("chalk", -0.096, 1.438, -0.117, 4.106, 2.876, 0.218);
    r.box("slate", -0.096, 0.054, 0.009, 4.099, 0.108, 0.052);
    for (const s of [-1, 1]) {
      r.solid("base", s * 0.38, 1.116, 0.038, 0.754, 2.223, 0.078);
      r.box("silver", s * 0.765, 1.128, 0.055, 0.048, 2.256, 0.118);
      r.box("steel", s * 0.31, 2.182, 0.111, 0.219, 0.046, 0.055);
      r.box("steel", s * 0.071, 1.024, 0.084, 0.059, 0.248, 0.014);
      r.box("chrome", s * 0.134, 1.055, 0.117, 0.156, 0.033, 0.05);
    }
    r.box("silver", 0, 2.243, 0.055, 1.564, 0.056, 0.118);
    // Only the university's room name is used. The number and secondary
    // notice are too small in this view to transcribe.
    r.sign("PRAYER ROOM", -0.389, 1.684, 0.081, 0.631, 0.114, 0, "silver");
    r.box("ivory", 0.423, 1.676, 0.081, 0.192, 0.259, 0.007);
    range(4, 0.028, (y) => r.box("base", 0.423, 1.663 + y, 0.086, 0.143, 0.009, 0.004));
    for (const side of [-1, 1]) {
      r.at(side < 0 ? -2.142 : 1.95, 0, side * 0.804, () => {
        const cx = side * 1.399;
        if (side < 0) {
          glass(r, cx, 0, 2.794, 2.564);
          r.box("iron", cx, 1.146, 0.035, 2.794, 0.052, 0.067);
          range(41, 0.068, (v) =>
            r.box("moss", cx + v, 1.241, -0.083, 0.094, 2.469, 0.082, v * 37),
          );
          r.box("chalk", cx, 2.743, -0.054, 2.796, 0.363, 0.16);
        } else {
          r.solid("chalk", cx, 1.442, -0.059, 2.794, 2.884, 0.112);
          // Only the leaf and its notice are legible past the rail.
          const door = 0.758;
          r.box("steel", door, 1.138, 0.01, 0.927, 2.276, 0.046);
          r.box("base", door, 1.125, 0.039, 0.863, 2.25, 0.037);
          r.box("silver", door, 1.693, 0.063, 0.193, 0.291, 0.019);
          r.box("chrome", door - 0.268, 1.014, 0.091, 0.152, 0.033, 0.076);
        }
      });
    }
  });
}

// At the opposite end of the line of blocks a narrow leaf and a bench
// face the deck. VT142 does not identify this room.
function returnWall(r: Layout) {
  r.solid("chalk", 15.328, 1.846, 27.934, 3.314, 3.692, 6.054);
  r.box("chalk", 14.611, 3.728, 27.991, 4.855, 0.212, 6.822);
  r.box("base", 13.657, 0.067, 27.858, 0.041, 0.134, 5.932);
  r.box("brick", 13.699, 1.846, 30.664, 0.476, 3.692, 0.499);
  r.at(13.643, 29.43, -Q, () => {
    r.box("steel", 0, 1.146, 0, 0.981, 2.292, 0.073);
    r.box("base", 0, 1.113, 0.041, 0.894, 2.21, 0.033);
    r.box("silver", 0.221, 1.67, 0.065, 0.173, 0.385, 0.022);
    r.box("graphiteBlue", 0.221, 1.67, 0.081, 0.122, 0.314, 0.013);
    r.box("silver", 0, 0.925, 0.112, 0.861, 0.087, 0.092);
    r.box("ivory", 0, 1.043, 0.069, 0.758, 0.092, 0.017);
    r.box("steel", 0, 2.438, 0.009, 0.545, 0.141, 0.039);
  });
  r.at(13.38, 26.301, -Q, () => {
    r.barrier(0, 0, 1.91, 0.454, 0, false, 0.477);
    r.box("walnut", 0, 0.441, 0, 1.91, 0.081, 0.453);
    for (const s of [-1, 1])
      for (const t of [-1, 1]) r.box("iron", s * 0.908, 0.213, t * 0.185, 0.046, 0.426, 0.044);
  });
}
function grabRail(r: Layout, x: number, z: number) {
  // Two U-shaped rails with separate footings; the steps descend into
  // non-traversable water. No extra horizontal walking surface is added.
  r.at(x, z, x < 0 ? 0 : Math.PI, () => {
    for (const s of [-1, 1]) {
      const u = s * 0.304;
      r.round("steel", -0.327, 0.028, u, 0.126, 0.056);
      r.round("chrome", -0.327, 0.246, u, 0.038, 0.486);
      r.round("chrome", 0.234, 0.011, u, 0.038, 0.952);
      for (let j = 0; j < 16; j++) {
        const t = Math.PI * ((j + 0.5) / 16);
        r.round(
          "chrome",
          -0.0465 - 0.2805 * Math.cos(t),
          0.487 + 0.2805 * Math.sin(t),
          u,
          0.038,
          0.063,
          0,
          -t,
        );
      }
    }
    for (let j = 0; j < 3; j++) r.box("silver", 0.216, -0.095 - j * 0.219, 0, 0.11, 0.024, 0.615);
    r.barrier(-0.157, 0, 0.424, 0.683, 0, false, 0.782);
  });
}

export function startingDeck(r: Layout) {
  returnWall(r);
  for (const s of [-1, 1]) grabRail(r, s * 10, 22.752);
  const x = -1.68,
    z = 30.897,
    w = 30.46;
  r.solid("earth", x, 0.043, z, w, 0.086, 0.185);
  r.barrier(x, z, w, 0.119, 0, false, 1.127);
  r.box("chrome", x, 1.119, z, w, 0.039, 0.047);
  r.box("iron", x, 0.144, z, w, 0.043, 0.039);
  range(24, w / 23, (v) => r.box("iron", x + v, 0.596, z, 0.062, 1.034, 0.064));
  range(230, w / 230, (v) => r.box("iron", x + v, 0.62, z, 0.013, 0.951, 0.02));
  // A planted strip screens the immediate drop. All the vegetation and
  // silhouettes below are outside the walk, without surveyed coordinates.
  range(68, 0.444, (u, i) => {
    const a = i * 7.113,
      dx = x + u,
      h = 0.609 + 0.284 * Math.sin(a);
    r.oval(i % 2 ? "leaf" : "sprout", dx, h, 31.571 + 0.29 * Math.cos(i), 0.96, 0.995, 0.833);
    r.oval("moss", dx + 0.087, h - 0.141, 31.387, 0.546, 0.717, 0.549);
    if (i % 6 === 0) {
      r.round("walnut", dx, 0.73, 31.912, 0.056, 1.461);
      range(5, 1.256, (v, j) => {
        const y = 1.628 + 0.351 * Math.sin(a) + 0.17 * j;
        r.oval(
          j % 2 ? "sprout" : "leaf",
          dx + 0.193 * Math.cos(v),
          y,
          31.912 + 0.193 * Math.sin(v),
          0.666,
          0.466,
          0.558,
        );
      });
    } else
      r.oval(
        "leaf",
        dx + 0.092,
        h + 0.368,
        31.422,
        0.283,
        0.929,
        0.314,
        0,
        a * 0.02,
        Math.sin(a) * 0.474,
      );
  });
  // Low dense greenery between the outer rail and the distant trees.
  range(59, 0.523, (u, i) => {
    const t = i * 2.361;
    r.oval(
      i % 2 ? "leaf" : "sprout",
      x + u,
      0.581 + 0.052 * Math.sin(t),
      31.778 + 0.143 * Math.cos(t),
      1.003,
      1.271,
      0.874,
    );
  });
  r.box("day", 0, 3.38, 87, 154, 62, 0.1);
  r.oval("sprout", 1, -2.671, 53, 31.112, 14.226, 10.715);
  range(31, 0.908, (u, i) => {
    const a = u / 15,
      y = 4.249 - 3.219 * a * a + 0.669 * Math.cos(i * 1.6);
    r.oval(i % 2 ? "leaf" : "sprout", u + 1, y, 52, 2.5, 1.779, 1.916);
  });
  // Red roof ridges and the stepped pale distant facades seen above the rail.
  for (const [cx, n, d, tall] of [
    [-26, 5, 67, true],
    [-18, 3, 73, true],
    [21, 5, 56, false],
    [32, 4, 61, false],
  ] as const) {
    const top = tall ? 11.05 : 7.479;
    r.at(cx, d, cx > 0 ? -0.21 : 0.31, () => {
      const span = n * 2.216;
      r.box("ivory", 0, top / 2 - 2, 0, span, top + 4, 4.89);
      range(n, 2.196, (u, i) => {
        const plane = -2.49 - (i % 2) * 0.228;
        r.box("chalk", u, top / 2 - 2, plane + 0.156, 2.187, top + 4, 0.32);
        for (let j = 0; j < (tall ? 8 : 6); j++) {
          const y = top - 1.136 - j * 1.579;
          r.box("far", u, y, plane - 0.044, 1.019, 0.969, 0.079);
          r.box("base", u, y - 0.527, plane - 0.169, 1.329, 0.114, 0.314);
          r.box("ivory", u, y, plane - 0.091, 0.061, 0.984, 0.06);
        }
      });
      r.box("ivory", 0, top + 0.091, 0, span + 0.41, 0.201, 5.746);
      for (const side of [-1, 1]) {
        r.box(
          "terracotta",
          (side * span) / 4,
          top + 0.17 + span * 0.086,
          0,
          span * 0.59,
          0.219,
          5.806,
          0,
          0,
          -side * 0.341,
        );
      }
    });
  }
}
