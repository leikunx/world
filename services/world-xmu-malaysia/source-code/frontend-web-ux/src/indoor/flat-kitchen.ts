// VT220. Only the corridor-facing opening continues into the sample flat.
import { type Layout, range, quarterTurn as Q } from "./layout";
import { downlights } from "./exchange";
import { fridge } from "./pantry";
import { leafDoor } from "./elements";
function cabinets(r: Layout, x: number, z: number, w: number, n: number, yaw = 0) {
  r.at(x, z, yaw, () => {
    r.solid("putty", 0, 0.409, 0, w, 0.817, 0.573);
    r.box("carrara", 0, 0.84, 0.018, w + 0.014, 0.059, 0.651);
    range(n, w / n, (u) => {
      r.box("porcelainWhite", u, 0.443, 0.297, w / n - 0.008, 0.727, 0.021);
      r.box("silver", u, 0.803, 0.31, w / n - 0.022, 0.014, 0.019);
    });
  });
}
export function kitchen(r: Layout) {
  r.floor("porcelainWhite", 0, 0, 3.744, 3.33);
  r.box("linen", 0, 2.818, 0, 3.744, 0.116, 3.33);
  for (const s of [-1, 1]) r.solid("porcelainWhite", s * 1.922, 1.38, 0, 0.1, 2.76, 3.456);
  r.solid("porcelainWhite", 0, 1.38, -1.72, 3.75, 2.76, 0.11);
  r.solid("porcelainWhite", -0.6735, 1.38, 1.665, 2.397, 2.76, 0.107);
  r.solid("porcelainWhite", 1.7295, 1.38, 1.665, 0.285, 2.76, 0.107);
  r.solid("ivory", 1.056, 2.502, 1.665, 1.062, 0.516, 0.107);
  for (const x of [0.525, 1.587]) r.box("base", x, 1.117, 1.665, 0.046, 2.234, 0.176);
  r.box("base", 1.056, 2.238, 1.665, 1.101, 0.059, 0.176);
  cabinets(r, -0.551, -1.3, 2.622, 5);
  cabinets(r, -1.561, -0.377, 1.211, 2, Q);
  // The tap sits on the sill in front of the glazing. The pipe
  // rises clear of the basin rim before it bends over the bowl.
  r.box("steel", -1.52, 0.874, -0.404, 0.442, 0.021, 0.762);
  r.box("silver", -1.52, 0.886, -0.404, 0.404, 0.013, 0.711);
  r.box("iron", -1.52, 0.892, -0.404, 0.367, 0.011, 0.673);
  r.box("graphite", -1.516, 0.897, -0.404, 0.318, 0.008, 0.605);
  r.round("silver", -1.541, 0.903, -0.449, 0.078, 0.008);
  r.round("iron", -1.701, 0.987, -0.287, 0.027, 0.211);
  r.box("silver", -1.701, 0.976, -0.222, 0.022, 0.018, 0.145);
  for (let j = 0; j < 16; j++) {
    const angle = ((j + 0.5) * Math.PI) / 16;
    r.box(
      "iron",
      -1.59 - 0.111 * Math.cos(angle),
      1.09 + 0.111 * Math.sin(angle),
      -0.287,
      0.025,
      0.021,
      0.021,
      0,
      0,
      Q - angle,
    );
  }
  r.round("silver", -1.479, 1.075, -0.287, 0.027, 0.047);
  r.box("iron", -1.813, 1.562, -0.404, 0.093, 1.229, 0.903);
  r.box("day", -1.754, 1.562, -0.404, 0.038, 1.112, 0.813);
  r.box("iron", -1.731, 1.896, -0.404, 0.016, 0.046, 0.815);
  range(5, 0.517, (u, i) => {
    r.box("oak", u - 0.547, 2.039, -1.381, 0.517, 1.248, 0.49);
    r.box("birch", u - 0.547, 2.073, -1.123, 0.509, 1.177, 0.039);
    if (i < 4) r.box("slat", u - 0.547, 1.496, -1.091, 0.064, 0.013, 0.015);
  });
  r.box("black", -0.427, 1.459, -1.271, 0.957, 0.116, 0.663);
  r.box("vent", -0.427, 1.392, -1.265, 0.733, 0.038, 0.477);
  r.box("black", -0.294, 0.884, -1.321, 0.799, 0.029, 0.534);
  for (const s of [-1, 1]) r.round("charcoal", -0.289 + s * 0.19, 0.901, -1.291, 0.261, 0.006);
  r.box("charcoal", 0.378, 1.044, -1.309, 0.612, 0.314, 0.421);
  r.box("screen", 0.336, 1.037, -1.086, 0.476, 0.222, 0.026);
  for (const y of [0.971, 1.097]) r.round("silver", 0.623, y, -1.076, 0.078, 0.042, Q);
  r.round("black", -0.89, 0.998, -1.37, 0.189, 0.253);
  r.round("silver", -0.89, 1.029, -1.37, 0.204, 0.174);
  r.box("iron", -0.783, 1.026, -1.37, 0.071, 0.164, 0.033);
  r.round("iron", -0.89, 1.139, -1.37, 0.153, 0.03);
  for (const x of [-0.617, -0.409]) {
    r.box("ivory", x, 1.244, -1.593, 0.159, 0.125, 0.061);
    r.round("graphite", x, 1.242, -1.56, 0.058, 0.058, Q);
    const bend = x < -0.5 ? -0.239 : 0.46;
    for (let j = 0; j < 14; j++) {
      const u = j / 14,
        v = (j + 1) / 14;
      const a = bend * u * u,
        b = bend * v * v;
      r.box(
        "rubber",
        x + (a + b) * 0.5,
        1.233 - 0.339 * (u + v) * 0.5,
        -1.528,
        Math.hypot(b - a, 0.339 / 14) + 0.001,
        0.011,
        0.011,
        0,
        0,
        Math.atan2(-0.339 / 14, b - a),
      );
    }
  }
  fridge(r, 1.273, -1.237, 0.86, "steel");
  r.solid("walnut", 0.793, 1.329, -1.271, 0.057, 2.658, 0.732);
  r.box("oak", 1.296, 2.381, -1.233, 0.972, 0.523, 0.792);
  leafDoor(r, 1.641, 1.095, -Q, "putty", 1.063);
  leafDoor(r, -1.805, 1.047, Q, "base", 0.986);
  r.round("scarlet", 1.706, 0.152, -0.196, 0.289, 0.304);
  r.round("slat", 1.706, 0.308, -0.196, 0.244, 0.011);
  r.barrier(1.706, -0.196, 0.289, 0.289, 0, true, 0.312);
  downlights(r, 0, 0, 2, 2, 1.686, 1.663);
  if (r.id === "202") r.station("VT220", -0.214, 0.128, 0.552);
}
