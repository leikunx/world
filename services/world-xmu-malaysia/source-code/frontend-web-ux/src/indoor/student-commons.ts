import { courtyardDay } from "./courtyard-day";
import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { edge, glass, pull, room, wall } from "./room";
import { shelf, lounge, desk, chair, table } from "./furniture";

// The two ground-floor photographs establish separate local axes. No
// invented corridor connects these rooms to the campus or to each other.
function englishLounge() {
  const r = new Layout("216", 6.9, 10.48, 3.16, 1.485);
  r.at(0, -0.82, 0, () => {
    room(r, "broadloom", "plain", ["front", "right", "back"]);
    edge(r, "front", (w) => wall(r, w, "#e6b8a1"));
    edge(r, "right", (w) => wall(r, w, "#e6b8a1"));
  });
  // SFS 85 shows a band of transoms and a bright space beyond the
  // glass. No corridor floor or exterior opening is assumed.
  glass(r, 0, 4.42, 6.9, 3.16, H);
  r.box("day", 0, 1.89, 5.25, 9.034, 4.3, 0.038);
  r.box("grille", 0, 0.612, 4.489, 6.89, 1.229, 0.024);
  for (const side of [-1, 1]) {
    r.at(side * 3.1, 4.242, H, () => {
      range(15, 0.038, (x, j) =>
        r.box(
          "greenCurtain",
          x,
          1.607,
          0.035 * Math.cos(j * 2.56),
          0.063,
          3.098,
          0.064,
          Math.sin(j) * 0.357,
        ),
      );
    });
  }
  // The accessible glass leaf is beside the couch, not behind it.
  pull(r, -0.831, 4.376, H);
  r.box("iron", -1.787, 1.157, 4.394, 0.046, 2.315, 0.064);
  r.box("ivory", -1.277, 1.407, 4.373, 0.241, 0.305, 0.009);
  range(4, 0.039, (y, j) =>
    r.box("steel", -1.274, y + 1.417, 4.367, 0.163 + (j % 2) * 0.03, 0.011, 0.004),
  );
  // Keep the carpet grid in room coordinates. The colour sequence
  // follows the staggered red, amber and purple accents in both stills.
  const rows = [
    "----r---o--",
    "--r-----p--",
    "----o-r----",
    "-o--p---r--",
    "-----r----o",
    "-p-o--p-o--",
    "----r------",
    "--p--o--r--",
    "----o--p---",
    "r----r----o",
    "--o-p---r--",
    "-----o-----",
  ];
  const colours: Record<string, string> = { r: "scarlet", o: "ochre", p: "plum" };
  for (const [j, row] of rows.entries()) {
    for (const [i, key] of [...row].entries()) {
      const swatch = colours[key];
      if (swatch) r.box(swatch, (i - 5) * 0.586, 0.001, (j - 5.5) * 0.586, 0.582, 0.004, 0.582);
    }
  }
  for (const [x, z] of [
    [-2, -4.671],
    [1.172, -4.66],
    [-1.172, -3.993],
  ] as const)
    r.box(x < 0 ? "plum" : "ochre", x, 0.001, z, 0.582, 0.004, 0.582);
  for (const x of [-1.451, 0.113, 1.714]) {
    r.round("steel", x, 3.146, -4.128, 0.151, 0.024);
    r.round("lamp", x, 3.13, -4.128, 0.12, 0.022);
  }
  // The whiteboard and two-sided table are distinct from the shelf return.
  r.at(0, -1.84, 0, () => {
    r.box("silver", -3.418, 1.572, -1.177, 0.063, 1.216, 2.565);
    r.box("ivory", -3.383, 1.572, -1.177, 0.012, 1.154, 2.499);
    r.box("steel", -3.351, 0.964, -1.177, 0.111, 0.027, 2.549);
    r.box("screen", -3.369, 0.996, -0.615, 0.02, 0.02, 0.136);
    r.box("redCloth", -3.365, 0.996, -0.829, 0.02, 0.02, 0.128);
  });
  r.at(0, -1.64, 0, () => {
    shelf(r, -2.084, -4.174, 2.642, 2.18, 4, 6, "bronzeOak", true, 0, 0.412);
    shelf(r, -3.231, -3.462, 1.01, 2.18, 2, 6, "bronzeOak", true, Q, 0.41);
  });
  desk(r, -2.329, -0.56, 2.365, 0.929, "maple", Q);
  for (const z of [-1.19, 0.117]) {
    chair(r, -3.14, z, -Q);
  }
  chair(r, -2.304, 0.978, 0);
  chair(r, -2.319, -2.013, H, "scarlet");
  r.box("plum", -2.335, 0.772, -0.544, 0.27, 0.015, 0.224);
  r.round("redCloth", -2.605, 0.842, -0.267, 0.095, 0.158);
  range(7, 0.009, (x, j) =>
    r.round(
      j % 2 ? "iron" : "sun",
      -2.605 + x,
      0.958,
      -0.26 + 0.02 * Math.sin(j),
      0.007,
      0.165,
      0,
      x * 6,
    ),
  );
  desk(r, 1.78, -5.668, 2.698, 0.639, "bronzeOak");
  shelf(r, 0.002, -5.876, 0.475, 1.032, 1, 3, "ivory", false, 0, 0.291);
  desk(r, 3.064, 2.422, 1.839, 0.664, "bronzeOak", Q);
  for (const z of [1.923, 2.921]) {
    chair(r, 2.38, z, Q, "graphite", "black");
  }
  r.box("black", 3.405, 1.47, 2.047, 0.07, 0.417, 0.582);
  lounge(r, 0.616, 3.918, 2.286, "graphite", H);
  // Two cushions rest against the back. A low pedestal table leaves a
  // clear strip from the carpet to the glass on its western side.
  for (const side of [-1, 1]) {
    r.at(0.616 + side * 0.743, 4.026, side * 0.189, () => {
      r.box("sandWeave", 0, 0.705, 0, 0.476, 0.443, 0.143, 0, -0.23, side * 0.107);
      r.oval("sandWeave", 0, 0.708, -0.048, 0.491, 0.462, 0.157, 0, -0.227, side * 0.107);
      r.oval("walnut", 0, 0.704, -0.128, 0.037, 0.037, 0.014);
    });
  }
  r.box("black", 2.965, 0.836, 2.743, 0.236, 0.147, 0.239);
  r.box("silver", 2.974, 0.949, 2.743, 0.052, 0.292, 0.046);
  r.box("iron", 3.053, 1.122, 2.743, 0.049, 0.396, 0.589);
  r.box("screen", 3.023, 1.122, 2.743, 0.012, 0.363, 0.556);
  r.box("graphite", 2.801, 0.778, 2.743, 0.127, 0.032, 0.391);
  table(r, 0.237, 2.833, 0.808, "walnut", 0.397);
  // Each beanbag has a separate base, compressed pad and rising back.
  for (const [x, z, f, yaw] of [
    [-1.709, 2.747, "#ed6f25", 0.67],
    [2.001, 3.424, "saddle", -0.466],
    [-0.406, -4.72, "#ef7828", 2.406],
  ] as const) {
    r.at(x, z, yaw, () => {
      r.oval(f, 0, 0.229, 0, 1.016, 0.456, 0.944);
      r.oval(f, 0, 0.401, 0.221, 0.931, 0.632, 0.596, 0, -0.295);
      r.oval(f, 0, 0.328, -0.143, 0.824, 0.279, 0.704, 0, -0.158);
      r.oval("leather", 0, 0.064, 0, 0.834, 0.105, 0.727);
      r.barrier(0, 0, 1.016, 1.016, 0, true, 0.717);
    });
  }
  r.entry(0.36, 1.92, rad(12), rad(-9));
  return r;
}

function clinicEntrance() {
  const r = new Layout("219", 7.8, 6.38, 3.555, 1.536);
  r.floor("tile", 0, 1.69, 7.8, 4.15);
  r.floor("tile", -0.213, -0.832, 1.885, 0.894);
  r.solid("chalk", -1.196, 1.77, -0.843, 0.154, 3.54, 0.912);
  r.solid("chalk", 0.777, 1.77, -0.843, 0.161, 3.54, 0.912);
  for (const side of [-1, 1]) {
    r.solid("chalk", -0.213 + side * 0.84, 1.77, -1.288, 0.177, 3.54, 0.142);
    r.solid("chalk", side < 0 ? -2.535 : 2.327, 1.77, -0.514, side < 0 ? 2.844 : 3.26, 3.54, 0.248);
  }
  r.at(-0.213, 0, 0, () => {
    r.solid("chalk", 0, 2.959, -1.29, 1.52, 1.182, 0.144);
    // Floor, two returns and the upper soffit form a shallow recess.
    // The photo yields no evidence for a consultation room behind it.
    r.box("chalk", 0, 3.574, 0.155, 7.873, 0.127, 3.669);
    r.box("putty", -0.654, 3.354, -0.823, 0.515, 0.295, 0.898);
    r.box("base", 0, 0.019, -1.142, 1.582, 0.04, 0.281);
    r.box("screen", 0, 1.183, -1.341, 1.534, 2.371, 0.034);
    for (const s of [-1, 1]) {
      r.solid("glass", s * 0.379, 1.185, -1.248, 0.754, 2.37, 0.031);
      for (const x of [0.033, 0.727]) r.box("charcoal", s * x, 1.179, -1.225, 0.058, 2.36, 0.094);
      r.box("charcoal", s * 0.379, 2.331, -1.226, 0.754, 0.078, 0.081);
      r.box("black", s * 0.379, 0.072, -1.226, 0.754, 0.072, 0.081);
      pull(r, s * 0.102, -1.186);
      r.box("base", s * 0.894, 0.073, -0.835, 0.022, 0.146, 0.898);
      r.box("frost", s * 0.379, 0.498, -1.223, 0.674, 0.909, 0.009);
      r.box("steel", s * 0.379, 1.36, -1.229, 0.399, 0.014, 0.008);
      r.box("steel", s * 0.379, 1.303, -1.229, 0.302, 0.01, 0.008);
    }
    r.sign("G11", -0.579, 2.192, -1.212, 0.204, 0.112, 0, "#46423e");
    r.box("chalk", 0, 2.584, -1.183, 1.773, 0.379, 0.084);
    r.sign("PluxHealth Clinic", 0, 2.586, -1.137, 1.743, 0.313, 0, "#a62936");
  });
  // Brick piers at the mouth are a visible edge. The far ends of the
  // corridor fall outside the photograph and remain unconnected.
  r.box("chalk", 0.75, 1.764, -0.354, 0.125, 3.513, 0.148);
  r.box("chalk", 2.389, 1.764, -0.354, 0.185, 3.513, 0.148);
  r.box("base", -2.535, 0.07, -0.389, 2.844, 0.14, 0.04);
  r.box("base", 2.327, 0.07, -0.285, 3.26, 0.14, 0.04);
  r.solid("clayBrick", 1.554, 1.787, -0.376, 1.484, 3.574, 0.15);
  r.at(-0.191, 0, 0, () => {
    r.solid("cabinetBlue", 0.899, 0.926, -0.161, 0.826, 1.764, 0.067);
    // Only broad bands of the temporary blue notice are legible.
    r.box("steel", 0.899, 0.052, -0.151, 0.853, 0.077, 0.268);
    r.box("chrome", 0.899, 1.812, -0.161, 0.858, 0.028, 0.075);
    r.box("blueDisplay", 0.899, 1.456, -0.123, 0.806, 0.604, 0.012);
    r.box("brick", 0.899, 1.738, -0.112, 0.808, 0.083, 0.015);
    r.box("ivory", 0.899, 0.326, -0.121, 0.568, 0.157, 0.015);
    for (const u of [1.2, 1.275]) r.box("chalk", 1.007, u, -0.111, 0.498, 0.047, 0.013);
    range(4, 0.136, (y, i) => {
      r.oval("teal", 0.622, y + 0.818, -0.124, 0.064, 0.064, 0.02);
      r.box("printBlue", 0.896, y + 0.818, -0.121, 0.385 + (i % 2) * 0.074, 0.028, 0.012);
    });
  });
  coveredWalk(r);
  r.entry(0.13, 2.89, rad(1.6), rad(-3));
  return r;
}
export function studentCommons(id: string) {
  if (id === "216") return englishLounge();
  if (id === "219") return clinicEntrance();
  throw new Error("Unknown student service");
}

// The kerb and paving bands delimit this local study. B1's VT213 shows
// the open apron, white columns and planting. The continuation beside
// G11 is an estimate, not a surveyed link or a second reference photo.
function coveredWalk(r: Layout) {
  r.stoneShader = courtyardDay;
  r.box("linen", 0, 3.574, 3.456, 24.157, 0.13, 3.028);
  r.box("chalk", 0, 3.439, 4.051, 24.073, 0.275, 0.381);
  r.box("porcelainWhite", 0, -0.072, 2.075, 24, 0.114, 5.113);
  for (const s of [-1, 1]) {
    r.box("base", s * 7.937, 1.79, -0.508, 8.12, 3.578, 0.184);
    r.box("chalk", s * 7.937, 3.574, 0.155, 8.12, 0.127, 3.669);
    r.barrier(s * 3.89, 1.584, 0.054, 4.492);
    r.box("day", s * 12.087, 2.914, 1.894, 0.071, 8.224, 11.42);
    for (const x of [3.378, 7.462, 11.397]) {
      r.round("linen", x * s, 1.772, 3.824, 0.488, 3.543);
      r.round("base", x * s, 0.092, 3.824, 0.529, 0.184);
      if (x === 3.378) r.barrier(s * x, 3.824, 0.528, 0.528, 0, true);
      r.box("putty", s * x, 0.004, 1.693, 0.629, 0.011, 4.022);
      for (const k of [-1, 1])
        r.box("walnut", s * x + k * 0.359, 0.002, 1.693, 0.067, 0.012, 4.022);
      r.round("steel", s * x, 3.506, 1.515, 0.208, 0.039);
      r.round("lamp", s * x, 3.485, 1.515, 0.16, 0.018);
    }
  }
  r.solid("base", 0, 0.082, 3.733, 7.846, 0.164, 0.135);
  r.box("slate", 0, 0.154, 3.739, 7.844, 0.048, 0.165);
  r.box("porcelainWhite", 0, -0.058, 5.618, 34.017, 0.085, 3.808);
  r.box("leaf", 0, -0.198, 15.898, 68.882, 0.268, 18.523);
  r.box("day", 0, 4.756, 22.392, 78, 16, 0.274);
  range(15, 2.823, (x, j) => {
    const z = 8.662 + 1.223 * Math.sin(j * 2.051);
    r.round("bronzeOak", x, 1.683, z, 0.181, 3.596);
    for (let k = 0; k < 6; k++) {
      const turn = 0.727 * j + k * 2.16;
      r.oval(
        "canopyLeaf",
        x + 0.812 * Math.cos(turn),
        3.073 + 0.336 * Math.sin(j + k * 4.33),
        z + 0.815 * Math.sin(turn),
        2.065,
        2.215 + (k % 3) * 0.422,
        1.897,
        turn,
      );
    }
    r.oval("sprout", x, 0.388, 7.315, 3.163, 0.696 + 0.164 * Math.cos(j), 0.944);
  });
}
