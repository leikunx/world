import { Layout, rad, halfTurn as H, quarterTurn as Q, range } from "./layout";
import { glass, pull } from "./room";
import { chair, table } from "./furniture";

// Local estimates from A3 ground-floor photographs. The entrance and
// rear glazing are closed boundaries. Their other sides can be observed
// from independent starts without inventing permissions or a through-route.
export function cafe() {
  const r = new Layout("211", 6.3, 9.84, 3.96, 1.548);
  r.entry(-0.718, 1.59, rad(-8.1), rad(-6.8));
  r.alternateEntries = [
    { name: "外侧铺地", x: -1.71, z: -11.54, yaw: rad(-172.1), pitch: rad(-3.5), floor: 0 },
    { name: "公共厅一侧", x: 0.314, z: 7.34, yaw: 0, pitch: rad(-3.7), floor: 0 },
  ];
  r.floor("tile", 0, 0, 6.3, 9.84);
  r.floor("tile", 0, -9.21, 12.7, 8.58);
  r.floor("porcelain", 0, 6.525, 10.542, 3.21);
  for (const x of [-3.215, 3.215]) r.solid("chalk", x, 1.98, 0, 0.13, 3.96, 9.84);
  r.box("chalk", 0, 4.019, 0, 6.483, 0.118, 9.84);
  r.box("chalk", 0, 4.073, -9.21, 12.7, 0.118, 8.58);
  r.box("chalk", 0, 3.963, 6.525, 10.543, 0.109, 3.21);
  // Front and rear are separately operable in the viewer, never open by walking into glass.
  shopfront(r);
  glass(r, 0, 4.92, 6.3, 3.96, H, false, "silver");
  for (const sign of [-1, 1]) {
    r.solid("marble", sign * 3.492, 1.96, 4.734, 0.669, 3.92, 0.684);
    r.box("base", sign * 3.492, 0.081, 5.077, 0.676, 0.162, 0.044);
  }
  // The spandrel and baffles are seen from the public hall, beyond
  // the low seat. The two gloss bands keep a visible lower glass edge.
  for (const y of [0.149, 0.194]) r.box("frost", 0, y, 4.935, 6.283, 0.024, 0.008);
  range(48, 0.212, (x) => r.box("steel", x, 3.807, 6.537, 0.063, 0.212, 3.218));
  rearLobby(r);
  // The track heads sit below a dropped ceiling, separate from
  // both the public hall baffles and the upper storefront frame.
  r.box("chalk", 0, 3.711, 0, 6.274, 0.536, 9.798);
  r.at(0, 0, 0, () => ceilingTracks(r), -0.518);
  featureWall(r);
  r.solid("ivory", 0.285, 0.507, -0.4, 0.827, 1.014, 4.64);
  r.solid("ivory", 0.204, 0.507, 2.393, 1.012, 1.014, 0.952);
  r.solid("iron", 2.773, 0.466, 0.026, 0.728, 0.932, 5.764);
  r.solid("porcelain", 1.494, 0.643, 3.068, 3.28, 1.286, 0.411);
  r.solid("chalk", 1.494, 0.196, 3.623, 3.28, 0.392, 0.683);
  range(5, 0.649, (x) => {
    r.box("denim", 1.494 + x, 0.424, 3.634, 0.64, 0.095, 0.69);
    r.oval("denim", 1.494 + x, 0.451, 3.635, 0.628, 0.061, 0.673);
  });
  counter(r);
  for (const x of [0.531, 1.745]) table(r, x, 4.337, 0.514, "ivory", 0.734);
  for (const z of [-3.876, -2.003, -0.13, 1.743]) {
    table(r, -2.312, z, 0.755, "ivory");
    for (const sign of [-1, 1])
      chair(r, -2.33, z + 0.59 * sign, sign === 1 ? 0 : H, "black", "iron");
  }
  return r;
}

function shopfront(r: Layout) {
  // Four large bays fill the stone opening. A pair of leaves share
  // the left-of-centre bay when seen from the counter.
  r.solid("glass", 0, 1.98, -4.92, 6.3, 3.96, 0.022);
  range(5, 1.566, (x) => r.box("iron", x, 1.98, -4.92, 0.068, 3.96, 0.111));
  for (const y of [0.06, 2.293, 3.117, 3.922]) r.box("iron", 0, y, -4.92, 6.31, 0.074, 0.121);
  for (const s of [-1, 1]) {
    r.box("charcoal", -0.783 + s * 0.036, 1.144, -4.92, 0.052, 2.288, 0.111);
    pull(r, -0.783 + s * 0.119, -4.92);
    r.box("steel", -0.783 + s * 0.418, 2.204, -4.846, 0.622, 0.029, 0.043);
  }
  r.sign("ZUS COFFEE", 1.548, 2.591, -4.998, 3.042, 0.746, H, "blueLetters");
  r.sign("KAFE", 2.868, 2.985, -4.992, 0.431, 0.163, H, "blueLetters");
  r.sign("KELUAR", -0.792, 2.592, -4.851, 0.673, 0.192, 0, "teal");
  r.box("slate", 0, -0.007, -5.039, 6.692, 0.026, 0.343);
  // The photograph shows just the foot of a flight beyond the
  // right pier. The landing and the floor it serves remain unknown.
  r.solid("marble", 3.93, 2.015, -5.089, 1.566, 4.03, 0.585);
  r.solid("marble", -3.343, 2.015, -5.089, 0.393, 4.03, 0.585);
  for (const x of [-3.338, -0.279, 3.657]) r.box("slate", x, 0.003, -9.393, 0.294, 0.012, 8.289);
  for (const z of [-5.742, -9.271, -12.8]) r.box("porcelain", 0, 0.002, z, 12.682, 0.007, 0.146);
  // The recessed approach has an open side towards a bright colonnade.
  for (const x of [-6.17, 5.785]) {
    r.round("ivory", x, 1.979, -5.32, 0.727, 3.958);
    r.round("putty", x, 0.147, -5.32, 0.792, 0.294);
    r.barrier(x, -5.32, 0.793, 0.793, 0, true);
  }
  r.box("chalk", 0, 4.151, -5.1, 12.745, 0.374, 0.665);
  // Continuous return floor and soffit prevent a sky gap when viewing
  // the shop obliquely from the public forecourt.
  for (const side of [-1, 1]) {
    r.box("porcelain", 7.65 * side, -0.068, -8.831, 2.72, 0.105, 9.397);
    r.box("linen", 7.65 * side, 4.124, -8.831, 2.72, 0.22, 9.397);
    r.box("tile", 4.79 * side, -0.079, -0.39, 3.562, 0.128, 9.38);
    r.box("chalk", 4.79 * side, 4.094, -0.39, 3.578, 0.173, 9.31);
    r.box("marble", 7.281 * side, 1.952, -0.49, 0.109, 4.102, 9.86);
    r.box("base", 5.137 * side, 1.95, 3.357, 3.891, 3.969, 0.142);
  }
  // Ground-floor A3 return. The reach of this detached scene stops
  // at the edge of the apron. Nothing behind the pier is a shortcut.
  for (const x of [-6.372, 5.65]) {
    r.round("chalk", x, 1.968, -0.721, 0.693, 3.935);
    r.round("putty", x, 0.113, -0.721, 0.733, 0.226);
  }
  for (const sign of [-1, 1]) {
    r.box("marble", sign * 7.626, 1.99, -5.367, 0.757, 3.987, 0.136);
    r.box("base", sign * 7.244, 2.012, -1.418, 0.103, 4.027, 6.939);
    r.box("slate", sign * 7.16, 0.108, -1.405, 0.087, 0.216, 6.928);
    r.box("porcelain", sign * 7.007, -0.06, -2.397, 1.45, 0.101, 5.71);
    r.box("chalk", sign * 7.01, 4.124, -2.397, 1.468, 0.194, 5.728);
  }
  // Estimate the visible lower treads from the slope of the glazed rail.
  r.box("base", -3.489, 1.961, -2.46, 0.357, 3.927, 3.893);
  for (let i = 0; i < 9; i++) {
    const x = -5.881 + i * 0.277,
      h = (i + 1) * 0.177;
    r.box("putty", x, h * 0.5, -2.772, 0.278, h, 1.632);
    r.box("slate", x - 0.141, h - 0.016, -2.772, 0.014, 0.032, 1.634);
    if (i % 4 === 0) r.box("iron", x, h + 0.467, -3.59, 0.032, 0.935, 0.041);
  }
  const slope = Math.atan2(0.177, 0.277);
  r.box("glass", -4.772, 1.265, -3.584, 2.891, 0.842, 0.026, 0, 0, slope);
  r.box("iron", -4.774, 1.811, -3.591, 2.909, 0.052, 0.054, 0, 0, slope);
  r.box("silver", -4.774, 1.795, -3.626, 2.902, 0.012, 0.032, 0, 0, slope);
  r.box("putty", 4.926, 1.98, -3.741, 1.003, 3.962, 2.304);
  r.round("base", 2.821, 0.171, -4.343, 0.391, 0.342);
  r.barrier(2.821, -4.343, 0.391, 0.391, 0, true, 0.342);
  for (let i = 0; i < 9; i++) {
    const t = i * 2.42;
    r.oval(
      i % 2 ? "sprout" : "leaf",
      2.821 + 0.131 * Math.cos(t),
      0.492 + 0.112 * (i % 3),
      -4.343 + 0.131 * Math.sin(t),
      0.14,
      0.568,
      0.072,
      t,
      0.526,
    );
  }
  r.box("day", 0, 3.887, -25, 73, 18, 0.169);
  r.box("tile", 0, -0.083, -15.91, 45, 0.133, 15.846);
  r.box("leaf", 0, -0.138, -22.611, 64, 0.216, 5.838);
  for (const x of [-15.3, -11.68, -7.01, -3.22, 3.389, 8.676, 12.293]) {
    const z = -19.988 + Math.sin(x);
    r.round("walnut", x, 1.58, z, 0.175, 3.173);
    range(5, 1.322, (t) =>
      r.oval(
        "canopyLeaf",
        x + Math.sin(t) * 0.822,
        3.58 + 0.55 * Math.cos(t * 5.4),
        z + Math.cos(t) * 0.761,
        2.52,
        2.85,
        2.57,
        t,
      ),
    );
  }
}
function ceilingTracks(r: Layout) {
  for (const x of [-1.69, 1.229]) {
    r.box("charcoal", x, 3.855, 0, 0.067, 0.096, 8.961);
    range(8, 1.172, (z, j) => {
      const tilt = x < 0 ? -0.28 : 0.338;
      r.round("black", x, 3.769, z, 0.042, 0.103);
      r.round("charcoal", x + 0.07 * tilt, 3.713, z, 0.106, 0.176, 0, tilt);
      r.round("lamp", x + 0.161 * tilt, 3.631, z, 0.091, 0.014, 0, tilt);
      if (j % 3 === 0) r.round("steel", x, 3.918, z, 0.023, 0.098);
    });
  }
  r.box("linenGrey", -0.231, 3.94, 0.307, 0.26, 0.048, 8.731);
  for (const x of [-0.325, -0.137]) r.box("iron", x, 3.91, 0.307, 0.019, 0.011, 8.731);
  r.box("putty", 2.153, 3.933, -1.919, 0.893, 0.055, 0.908);
  r.box("chalk", 2.153, 3.888, -1.919, 0.61, 0.07, 0.645);
}
function featureWall(r: Layout) {
  for (const z of [-3.806, -1.915, -0.024, 1.867, 3.758]) {
    r.box("cobalt", -3.119, 2.311, z, 0.068, 3.12, 0.201);
    r.box("chrome", -3.067, 1.727, z, 0.074, 0.527, 0.106);
    r.box("lamp", -3.021, 1.727, z, 0.055, 0.447, 0.072);
  }
  for (const y of [0.097, 0.893, 1.061]) r.box("base", -3.131, y, 0, 0.046, 0.047, 9.831);
  r.box("porcelain", 3.113, 1.326, 0.022, 0.067, 0.931, 6.176);
  r.box("linen", 3.108, 2.819, 0.026, 0.075, 2.018, 6.134);
  range(68, 0.09, (z) => r.box("putty", 3.061, 2.819, 0.022 + z, 0.015, 2.016, 0.009));
  r.sign("ZUS\nCOFFEE", 3.029, 2.421, 1.912, 1.641, 1.187, -Q, "blueLetters");
  // A projecting circular marker without copying the brand artwork.
  r.box("iron", 2.879, 2.71, 2.817, 0.487, 0.065, 0.049);
  r.round("#142a99", 2.595, 2.71, 2.819, 0.662, 0.109, Q);
  r.round("lamp", 2.595, 2.71, 2.819, 0.701, 0.047, Q);
  range(3, 0.998, (z, j) => {
    r.at(3.017, z - 1.19, -Q, () => {
      r.box("black", 0, 2.484, 0, 0.982, 0.652, 0.083);
      r.box(j % 2 ? "cobalt" : "blueDisplay", 0, 2.484, 0.045, 0.952, 0.612, 0.009);
      range(6, 0.066, (y, k) =>
        r.box("ivory", -0.168, y + 2.519, 0.051, 0.409 - 0.047 * (k % 3), 0.015, 0.005),
      );
      r.oval(j === 1 ? "sun" : "mint", 0.211, 2.46, 0.054, 0.264, 0.403, 0.021);
    });
  });
}
function counter(r: Layout) {
  r.box("slate", 0.285, 0.095, -0.4, 0.832, 0.179, 4.64);
  r.box("porcelainWhite", 0.285, 1.057, -0.4, 0.923, 0.079, 4.656);
  r.box("porcelainWhite", 0.204, 1.057, 2.393, 1.107, 0.079, 0.976);
  r.box("warm", -0.161, 0.996, -0.4, 0.036, 0.046, 4.649);
  r.box("warm", -0.337, 0.996, 2.389, 0.035, 0.046, 0.947);
  r.box("warm", -0.23, 0.996, 1.93, 0.19, 0.046, 0.037);
  for (const z of [-2.688, -0.903, 0.865, 1.897, 2.815])
    r.box("base", z > 1.93 ? -0.305 : -0.132, 0.578, z, 0.013, 0.83, 0.007);
  for (const z of [-2.68, 1.899, 2.83])
    r.box("warm", z > 1.929 ? -0.337 : -0.161, 0.548, z, 0.033, 0.879, 0.039);
  r.box("chrome", 2.765, 0.956, 0.01, 0.784, 0.058, 5.816);
  range(6, 0.946, (z) => {
    r.box("steel", 2.39, 0.461, z, 0.057, 0.838, 0.91);
    r.box("iron", 2.348, 0.781, z, 0.048, 0.062, 0.39);
  });
  // Opaque equipment, ticket display, coffee machine and metal worktop.
  r.box("iron", 0.324, 1.328, -0.777, 0.607, 0.465, 1.693);
  r.box("charcoal", 0.337, 1.571, -0.828, 0.645, 0.351, 1.257);
  r.oval("iron", 0.332, 1.643, -0.814, 0.648, 0.298, 1.219);
  // Exposed equipment controls and a row of pick-up cards.
  range(3, 0.314, (z) => {
    r.box("chrome", 0.039, 1.464, -0.784 + z, 0.038, 0.277, 0.265);
    r.box("black", 0.014, 1.531, -0.784 + z, 0.018, 0.059, 0.21);
    r.round("chrome", 0.007, 1.432, -0.784 + z, 0.065, 0.047, 0, Q);
  });
  // Small illustrated cards with neutral cup silhouettes. No copied
  // menus or claims about prices, products or opening hours.
  for (const [j, z] of [0.163, 0.522, 0.881].entries()) {
    const paper = ["#e0bc8a", "ivory", "cobalt"][j]!;
    const ink = j === 2 ? "ivory" : "#5a3a29";
    r.box("charcoal", -0.078, 1.307, z, 0.032, 0.406, 0.332, 0, 0, -0.07);
    r.box(paper, -0.097, 1.307, z, 0.009, 0.37, 0.301, 0, 0, -0.07);
    r.box(ink, -0.096, 1.429, z, 0.006, 0.03, 0.177, 0, 0, -0.07);
    r.box(ink, -0.103, 1.385, z, 0.006, 0.009, 0.118, 0, 0, -0.07);
    r.box(
      j === 1 ? "walnut" : "porcelainWhite",
      -0.108,
      1.287,
      z,
      0.005,
      0.116,
      0.085,
      0,
      0,
      -0.07,
    );
    r.box(j === 1 ? "ochre" : "bronzeOak", -0.106, 1.348, z, 0.008, 0.019, 0.104);
    for (const y of [1.181, 1.203]) r.box(ink, -0.115, y, z, 0.005, 0.006, y < 1.2 ? 0.12 : 0.195);
  }
  r.box("screen", 0.044, 1.46, -0.799, 0.053, 0.445, 0.748);
  r.box("silver", 0.031, 1.716, -0.81, 0.061, 0.029, 0.738);
  for (const z of [-1.912, 0.575]) {
    r.box("black", 0.289, 1.305, z, 0.475, 0.416, 0.374);
    r.round("frost", 0.289, 1.642, z, 0.268, 0.277);
    r.round("black", 0.289, 1.801, z, 0.278, 0.044);
  }
  r.box("black", 0.265, 1.127, 2.308, 0.309, 0.061, 0.287);
  r.box("iron", 0.32, 1.298, 2.306, 0.06, 0.337, 0.084);
  r.box("charcoal", 0.301, 1.434, 2.311, 0.057, 0.354, 0.421, 0, 0, -0.193);
  r.box("screen", 0.273, 1.43, 2.31, 0.016, 0.319, 0.388, 0, 0, -0.193);
  r.box("frost", 1.508, 1.393, 3.071, 3.126, 0.343, 0.029);
  range(7, 0.154, (z, j) => {
    const f = j % 2 ? "walnut" : "ochre";
    r.round(f, 2.549, 1.132, z + 0.321, 0.113, 0.296);
    r.round(f, 2.549, 1.314, z + 0.321, 0.047, 0.075);
    r.round("steel", 2.549, 1.384, z + 0.321, 0.017, 0.082);
    r.box("chrome", 2.522, 1.43, z + 0.321, 0.114, 0.016, 0.018);
  });
  for (const z of [1.446, 1.864, 2.282]) {
    for (const y of [1.081, 1.291]) {
      r.box("base", 2.651, y, z, 0.456, 0.178, 0.367);
      r.box("frost", 2.651, y + 0.094, z, 0.469, 0.026, 0.379);
    }
  }
  range(6, 0.283, (z) => r.box("ivory", 3.071, 1.608, 1.699 + z, 0.014, 0.316, 0.23));
}
function rearLobby(r: Layout) {
  r.box("porcelain", 0, -0.072, 11.394, 28, 0.107, 7.249);
  r.box("chalk", 0, 4.062, 11.394, 28, 0.191, 7.249);
  r.box("day", 0, 2.119, 15.436, 33, 4.774, 0.111);
  for (const x of [-6.756, -1.08, 4.338, 10.355]) {
    r.round("linen", x, 1.978, 11.643, 0.606, 3.956);
    r.round("slate", x, 0.079, 11.643, 0.639, 0.158);
    for (const z of [8.988, 11.647, 14.306]) r.round("lamp", x, 3.951, z, 0.165, 0.037);
  }
  for (const x of [-3.189, 0.719, 4.751]) {
    r.box("base", x, 1.969, 14.887, 3.859, 3.938, 0.218);
    r.box("steel", x, 2.969, 14.706, 3.859, 0.061, 0.146);
  }
  r.box("walnut", 2.898, 1.219, 14.607, 2.496, 2.438, 0.103);
  for (const x of [-5.756, 5.756]) {
    r.box("linen", x, 1.951, 7.911, 0.113, 3.939, 6.88);
    r.box("slate", x - Math.sign(x) * 0.061, 0.112, 7.911, 0.033, 0.224, 6.88);
  }
  for (const x of [-8.016, 8.016]) {
    r.box("marble", x, 2.033, -8.713, 0.163, 4.106, 10.727);
    r.box("base", x - Math.sign(x) * 0.094, 0.089, -8.713, 0.045, 0.178, 10.727);
    for (const z of [-6.92, -9.89, -12.86]) {
      r.box("silver", x - Math.sign(x) * 0.108, 1.97, z, 0.063, 0.594, 0.228);
      r.box("warm", x - Math.sign(x) * 0.164, 1.97, z, 0.07, 0.534, 0.182);
    }
  }
}
