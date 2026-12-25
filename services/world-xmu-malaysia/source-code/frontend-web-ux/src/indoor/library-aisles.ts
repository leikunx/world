import { Layout, quarterTurn as Q, range } from "./layout";
import { leafDoor } from "./elements";
import { lowCupboard, shelf } from "./furniture";

const covers = ["printRose", "printSun", "printNight", "printSepia", "printBlue"];

// VT041 looks at the bound periodicals. The lower bays are visibly
// empty; the upper three tiers change colour once along the run.
export function periodicals(r: Layout) {
  const width = 5.668,
    step = (width - 0.024) / 13,
    dy = 0.409;
  r.barrier(0, 0, width, 0.51, 0, false, 2.722);
  r.box("walnut", 0, 1.334, -0.232, width, 2.668, 0.036);
  range(14, step, (u) => r.box("ash", u, 1.299, 0.004, 0.024, 2.598, 0.475));
  for (let j = 0; j <= 6; j++) r.box("oak", 0, 0.097 + dy * j, 0, width, 0.032, 0.501);
  r.box("veneer", 0, 2.646, 0, width, 0.152, 0.497);
  r.box("warm", 0, 2.553, 0.221, width - 0.048, 0.033, 0.058);
  range(13, step, (x, i) => {
    for (let j = 0; j < 3; j++) {
      r.box("birch", x, 0.302 + j * dy, 0.01, step - 0.035, 0.417, 0.026, 0, -0.494);
      r.box("veneer", x, 0.151 + j * dy, 0.15, step - 0.033, 0.07, 0.031);
      const ink =
        j === 0
          ? i < 7
            ? "blueCloth"
            : "graphite"
          : j === 1
            ? i < 7
              ? "goldCloth"
              : "redCloth"
            : i < 10
              ? "citron"
              : "redCloth";
      const bottom = 0.116 + (j + 3) * dy;
      range(10, (step - 0.036) / 10, (u, k) => {
        const h = 0.323 + 0.004 * ((k * 3 + i) % 5);
        const v = 0.113 + 0.002 * ((k + j) % 3);
        r.box(ink, x + u, bottom + h * 0.5, v, 0.036, h, 0.201);
        r.box(
          j === 2 ? "ivory" : "putty",
          x + u,
          bottom + (j === 2 ? 0.217 : 0.036),
          v + 0.102,
          0.032,
          j === 2 ? 0.073 : 0.029,
          0.004,
        );
        r.box(
          j === 2 ? "olive" : "maple",
          x + u,
          bottom + h - 0.046,
          v + 0.102,
          0.023,
          0.008,
          0.004,
        );
      });
    }
  });
}

// VT021 and VT023 show the low Art Books cabinets on the south walk.
// Each bank is a pair of shallow, open sections on narrow legs.
export function artCases(r: Layout, side: number) {
  for (const end of [-1, 1]) {
    const yaw = side * (end < 0 ? -0.089 : 0.094);
    r.at(side * (7.184 + 1.455 * end), -11.518, yaw, () => {
      const w = 2.947;
      r.barrier(0, 0, w, 0.747, 0, false, 1.003);
      for (const x of [-1.411, 0, 1.411])
        for (const z of [-0.315, 0.315]) r.box("ivory", x, 0.137, z, 0.042, 0.274, 0.042);
      r.box("base", 0, 0.613, -0.362, w, 0.726, 0.025);
      for (let n = 0; n <= 4; n++) {
        r.box("ivory", 0, 0.256 + n * 0.178, 0, w, 0.028, 0.757);
        if (n === 4) continue;
        range(3, 0.964, (x, j) => {
          if ((n * 7 + j + (end + 1) * 2) % 5 === 1) return;
          const length = 0.425 + 0.077 * ((n * 5 + j * 2 + 4) % 6);
          r.box(n === 2 ? "steel" : "base", x, 0.305 + n * 0.178, 0.006, length, 0.062, 0.615);
          r.box("ivory", x, 0.344 + n * 0.178, 0.013, length + 0.006, 0.013, 0.62);
        });
      }
      range(4, 0.973, (x) => r.box("ivory", x, 0.612, 0, 0.025, 0.741, 0.748));
      r.box("putty", 0, 0.987, 0, w, 0.027, 0.761);
      range(4, 0.677, (x, j) =>
        r.box(covers[(j * 2 + end + 3) % 5]!, x, 1.007, 0.039, 0.457, 0.013, 0.344),
      );
      r.box("glass", 0, 1.031, 0, w, 0.018, 0.76);
    });
  }
  r.solid("veneer", side * 7.171, 1.791, -13.049, 7.529, 3.582, 0.321);
  if (side < 0) {
    // Frames and lit shelving on the wall facing into the atrium.
    for (const sign of [-1, 1]) {
      const u = -7.053 + sign * 2.106;
      shelf(r, u, -12.665, 1.273, 2.94, 2, 6, "oak", false);
      range(2, 0.602, (x) =>
        range(4, 0.461, (y, n) =>
          r.box(n % 2 ? "spinesWarm" : "spinesDark", u + x, 1.57 + y, -12.541, 0.53, 0.318, 0.161),
        ),
      );
      r.box("warm", u, 2.966, -12.593, 1.292, 0.048, 0.186);
    }
    range(2, 1.351, (u, j) => {
      r.box("walnut", -7.053 + u, 1.974, -12.841, 1.306, 1.697, 0.085);
      r.box(j ? "printNight" : "printSepia", -7.053 + u, 1.974, -12.788, 1.194, 1.584, 0.025);
    });
  } else {
    range(5, 1.373, (u) => r.box("walnut", 7.171 + u, 1.557, -12.841, 1.327, 3.114, 0.087));
    shelf(r, 8.553, -12.669, 2.631, 2.851, 4, 5, "oak", false);
  }
}

function displayBay(r: Layout, x: number, w: number, showBooks: boolean, cubbies: boolean) {
  r.at(x, 0.218, 0, () => {
    r.solid("birch", 0, 1.381, 0.014, w, 2.762, 0.048);
    for (const s of [-1, 1]) r.box("ash", s * (w / 2 - 0.028), 1.39, 0.132, 0.056, 2.783, 0.331);
    r.box("warm", 0, 2.698, 0.205, w - 0.06, 0.049, 0.156);
    for (let j = 0; j < 3; j++) {
      const base = 0.864 + j * 0.512;
      r.box("veneer", 0, base, 0.167, w, 0.052, 0.313);
      r.box("oak", 0, base + 0.042, 0.313, w, 0.064, 0.021);
      if (showBooks)
        range(6, (w - 0.21) / 6, (u, k) => {
          const ink = covers[(j * 7 + k * 3) % 5]!;
          r.box(ink, u, base + 0.217, 0.198, 0.238, 0.341, 0.022, 0, -0.184);
          r.box("ivory", u, base + 0.323, 0.195, 0.174, 0.038, 0.008, 0, -0.184);
        });
    }
    if (cubbies) shelf(r, 0, 0.146, w - 0.079, 0.827, 8, 3, "oak", false, 0, 0.34);
    r.barrier(0, 0.147, w, 0.35, 0, false, 2.781);
    if (showBooks) r.box("brick", 0, 2.483, 0.058, 0.448, 0.173, 0.012);
  });
}

function benches(r: Layout) {
  for (const x of [-3.35, -2.071]) {
    r.barrier(x, 0.507, 1.203, 0.478, 0, false, 0.474);
    r.box("linenGrey", x, 0.418, 0.507, 1.203, 0.112, 0.478);
    r.box("ivory", x, 0.336, 0.507, 1.208, 0.058, 0.477);
    for (const leg of [-1, 1]) r.box("ivory", x + 0.549 * leg, 0.158, 0.507, 0.046, 0.316, 0.412);
  }
  lowCupboard(r, -1.022, 0.462, 0.726, 0.654, 0.457, "chalk");
  r.box("walnut", -2.732, 2.26, 0.233, 1.763, 0.628, 0.042);
  r.box("ivory", -2.732, 2.26, 0.259, 1.688, 0.558, 0.019);
  for (const u of [-0.41, 0.082]) r.box("ivory", u - 0.331, 1.571, 0.22, 0.286, 0.379, 0.012);
  // A small slanting leaflet rack just behind the cabinet in the oblique view.
  r.solid("charcoal", -0.497, 0.071, 0.466, 0.393, 0.467 * 0.21, 0.411);
  for (const x of [-0.693, -0.301]) r.box("silver", x, 0.749, 0.467, 0.031, 1.399, 0.032);
  for (let n = 0; n < 4; n++) {
    r.box("steel", -0.497, 0.416 + n * 0.291, 0.477, 0.411, 0.284, 0.028, 0, -0.53);
    if (n > 1) r.box("brick", -0.497, 0.423 + n * 0.291, 0.502, 0.32, 0.219, 0.016, 0, -0.53);
  }
}

// Wall faces toward the court. Only the visible recess and opaque inner
// doors are modelled. No inference about a lift car or restroom interior.
export function publicRecess(r: Layout, side: number) {
  const lift = side > 0;
  const centre = lift ? 0.775 : 0;
  const depth = 1.35,
    reach = 4.1155,
    h = 3.558,
    half = lift ? 0.798 : 0.919;
  r.at(side * 12.137, side * 8.139, -side * Q, () => {
    for (const s of [-1, 1]) {
      const start = centre + s * half;
      const w = reach - start * s;
      r.solid("veneer", start + s * w * 0.5, h * 0.5, 0, w, h, 0.398);
      r.solid("cream", start + s * 0.055, 1.318, -0.581, 0.11, 2.636, 1.521);
      r.box("walnut", start + s * 0.011, 1.323, 0.197, 0.04, 2.646, 0.057);
    }
    r.solid("veneer", centre, 3.101, 0, 2 * half, 0.914, 0.398);
    r.box("cream", centre, 2.69, -0.562, 2 * half, 0.101, 1.479);
    r.box("warm", centre, 2.619, -0.596, 0.477, 0.024, 0.215);
    r.solid("cream", centre, 1.319, -depth, 2 * half, 2.638, 0.097);
    leafDoor(r, centre - (lift ? 0 : 0.207), -1.271, 0, "putty", 0.877);
    r.box("steel", centre - (lift ? 0 : 0.207), 1.595, -1.213, 0.172, 0.212, 0.017);
    r.box("slate", centre, 0.011, 0.16, 2 * half, 0.018, 0.073);
    r.sign("KELUAR", centre, 2.79, 0.209, 0.614, 0.183, 0, "teal");
    if (lift) {
      benches(r);
      displayBay(r, 2.959, 2.211, false, true);
    } else {
      displayBay(r, -2.644, 2.569, true, false);
      displayBay(r, 2.616, 2.577, false, true);
      // Shallow counter and yellow folding sign are visible from VT023.
      r.solid("base", 0.73, 0.391, -0.594, 0.356, 0.782, 1.001);
      r.box("ivory", 0.721, 0.819, -0.596, 0.398, 0.074, 1.014);
      r.oval("chalk", 0.672, 0.888, -0.594, 0.302, 0.125, 0.374);
      r.round("silver", 0.852, 0.952, -0.597, 0.035, 0.291);
      for (const t of [-1, 1])
        r.box("sun", -0.549, 0.287, -0.556 + t * 0.085, 0.28, 0.581, 0.032, 0, -t * 0.314);
      r.box("iron", -0.549, 0.282, -0.452, 0.09, 0.083, 0.008, 0, -0.314);
      r.barrier(-0.549, -0.556, 0.317, 0.372, 0, false, 0.609);
    }
  });
}
