// The blue woven carpet and bed linens in the three public showrooms are
// shared. The joinery around each headboard and the glazing are different.
import { Layout, range, quarterTurn as Q, halfTurn as H } from "./layout";

export function bed(r: Layout, x: number, head: number, w: number, inset = false) {
  r.at(x, head, 0, () => {
    r.solid("bronzeOak", 0, 0.167, 1.114, w, 0.334, 2.155);
    r.box("slat", 0, 0.071, 1.122, w - 0.081, 0.144, 2.104);
    r.box("bronzeOak", 0, 0.687, 0.058, w + 0.159, 1.302, 0.116);
    r.box(inset ? "eggshell" : "linen", 0, 0.841, 0.137, w + 0.041, 0.858, 0.088);
    r.box("porcelainWhite", 0, 0.435, 1.179, w + 0.052, 0.245, 2.045);
    // Round the edge of the duvet, and fold the top back over the sheet.
    r.box("linen", 0, 0.538, 1.422, w + 0.061, 0.18, 1.617);
    range(2, w + 0.061, (u) => {
      r.oval("linen", u, 0.466, 1.439, 0.111, 0.351, 1.669);
      r.box("eggshell", u, 0.429, 1.413, 0.069, 0.257, 1.589);
    });
    r.oval("linen", 0, 0.463, 2.214, w + 0.148, 0.322, 0.129);
    r.box("linen", 0, 0.631, 1.398, w + 0.07, 0.049, 1.641);
    range(2, w + 0.039, (u) => r.oval("linen", u, 0.602, 1.405, 0.105, 0.112, 1.612));
    r.oval("porcelainWhite", 0, 0.663, 0.716, w + 0.131, 0.094, 0.332);
    range(w > 1.6 ? 2 : 1, 0.79, (u) => {
      r.oval("chalk", u, 0.865, 0.299, 0.826, 0.527, 0.218, 0, -0.174);
      r.box("porcelainWhite", u, 0.865, 0.307, 0.728, 0.429, 0.173, 0, -0.174);
      r.oval("linen", u, 0.756, 0.435, 0.764, 0.317, 0.291, 0, -0.384);
    });
    if (w > 1.6) {
      r.box("firVelvet", 0, 0.9, 0.577, 0.395, 0.395, 0.182, 0, -0.13, 0.7854);
      r.oval("firVelvet", 0, 0.896, 0.626, 0.416, 0.412, 0.255, 0, -0.13, 0.7854);
    }
  });
}

export function bedside(r: Layout, x: number, z: number, phone = false) {
  r.solid("bronzeOak", x, 0.287, z, 0.511, 0.574, 0.519);
  r.box("travertine", x, 0.579, z, 0.514, 0.036, 0.524);
  r.box("eggshell", x, 0.416, z + 0.257, 0.481, 0.207, 0.023);
  r.box("brass", x, 0.465, z + 0.277, 0.143, 0.016, 0.031);
  r.box("iron", x, 0.806, z - 0.256, 0.241, 0.101, 0.028);
  range(3, 0.071, (v) => r.box("graphite", x + v, 0.806, z - 0.238, 0.056, 0.069, 0.014));
  if (!phone) return;
  r.box("iron", x, 0.631, z, 0.227, 0.065, 0.174);
  r.box("black", x - 0.076, 0.68, z, 0.04, 0.042, 0.216);
  range(3, 0.031, (u) =>
    range(4, 0.025, (w) =>
      r.box("linenGrey", x + 0.038 + u, 0.671, z + 0.016 + w, 0.022, 0.014, 0.018),
    ),
  );
}

// A small diagrammatic welcome screen, with no external downloads.
export function tv(r: Layout, x: number, z: number, width: number, stone: boolean) {
  r.at(x, z, H, () => {
    const trim = stone ? "iron" : "honeyOak";
    r.solid(trim, 0, 0.352, 0.224, width, 0.703, 0.448);
    range(3, (width - 0.042) / 3, (u) =>
      r.box(stone ? "putty" : "birch", u, 0.368, 0.456, (width - 0.064) / 3, 0.633, 0.027),
    );
    r.box(stone ? "carrara" : "oak", 0, 0.726, 0.239, width + 0.018, 0.048, 0.482);
    r.box("black", 0, 1.513, 0.074, 1.544, 0.887, 0.093);
    r.box("blueDisplay", 0, 1.513, 0.129, 1.494, 0.838, 0.018);
    r.box("#527c66", 0, 1.298, 0.144, 1.49, 0.398, 0.014);
    r.box("lagoon", 0.103, 1.192, 0.158, 1.245, 0.162, 0.014);
    r.box("#b5d6f1", 0, 1.677, 0.144, 1.49, 0.486, 0.014);
    range(3, 0.342, (u, i) => {
      const h = i === 1 ? 0.439 : 0.285;
      r.box("ivory", u, 1.369 + h * 0.5, 0.157, 0.325, h, 0.018);
      r.box("terracotta", u, 1.369 + h, 0.166, 0.339, 0.043, 0.014);
      range(5, 0.054, (v) =>
        range(3, 0.069, (y) => r.box("navy", u + v, 1.488 + y, 0.177, 0.036, 0.048, 0.009)),
      );
    });
    r.sign("XIAMEN  UNIVERSITY   MALAYSIA", 0, 1.889, 0.199, 1.083, 0.062);
  });
}

export function vanity(r: Layout, x: number, z: number, w: number, double = false) {
  r.at(x, z, 0, () => {
    r.solid("bronzeOak", 0, 0.617, 0.341, w, 0.277, 0.618);
    r.box("naturalStone", 0, 0.812, 0.361, w + 0.024, 0.122, 0.723);
    r.box("travertine", 0, 0.97, 0.034, w, 0.209, 0.068);
    r.box("slat", 0, 1.695, 0.043, w - 0.014, 1.296, 0.053);
    r.box("mirrorWall", 0, 1.695, 0.082, w - 0.057, 1.241, 0.034);
    range(2, w - 0.161, (u) => r.box("warm", u, 1.695, 0.102, 0.038, 1.217, 0.031));
    range(double ? 2 : 1, w * 0.453, (u) => {
      r.box("porcelainWhite", u, 0.88, 0.397, 0.622, 0.028, 0.434);
      r.oval("chalk", u, 0.901, 0.403, 0.617, 0.033, 0.414);
      r.oval("putty", u, 0.919, 0.397, 0.55, 0.012, 0.331);
      r.round("steel", u, 0.927, 0.348, 0.039, 0.009);
      r.round("chrome", u, 1.019, 0.173, 0.036, 0.286);
      r.box("chrome", u, 1.138, 0.247, 0.041, 0.033, 0.163);
      for (const s of [-1, 1]) r.round("chrome", u + s * 0.096, 0.912, 0.173, 0.038, 0.084);
    });
    r.round("jadeResin", w * 0.5 - 0.132, 0.971, 0.167, 0.077, 0.194);
    r.round("chrome", w * 0.5 - 0.132, 1.082, 0.167, 0.036, 0.061);
    r.box("linen", -w * 0.5 + 0.111, 0.935, 0.365, 0.179, 0.119, 0.231);
  });
}
export function wc(r: Layout, x: number, z: number) {
  r.barrier(x, z + 0.361, 0.436, 0.73, 0, false, 0.796);
  r.box("porcelainWhite", x, 0.417, z + 0.123, 0.425, 0.771, 0.228);
  r.oval("linen", x, 0.29, z + 0.438, 0.409, 0.317, 0.567);
  r.oval("porcelainWhite", x, 0.434, z + 0.458, 0.427, 0.073, 0.546);
  r.oval("chalk", x, 0.451, z + 0.446, 0.391, 0.059, 0.491);
  r.round("chrome", x, 0.807, z + 0.154, 0.057, 0.018);
}
export function showerGlass(r: Layout, x: number, z: number, w: number, d: number, side = 1) {
  r.at(x, z, 0, () => {
    r.solid("glass", side * w * 0.5, 1.137, d * 0.5, 0.021, 2.275, d);
    r.solid("glass", 0, 1.137, d, w, 2.275, 0.021);
    for (const u of [-w * 0.5, w * 0.5]) r.box("chrome", u, 1.135, d, 0.027, 2.27, 0.036);
    for (const y of [0.044, 2.26]) {
      r.box("steel", 0, y, d, w, 0.039, 0.039);
      r.box("steel", side * w * 0.5, y, d * 0.5, 0.026, 0.039, d);
    }
    r.round("chrome", 0, 1.311, 0.099, 0.032, 1.607);
    r.round("chrome", 0, 2.089, 0.253, 0.026, 0.335, Q);
    r.round("steel", 0, 2.07, 0.428, 0.244, 0.042);
    r.box("bronzeOak", 0, 0.92, d + 0.081, w * 0.72, 0.036, 0.043);
    r.box("linen", w * 0.093, 0.677, d + 0.098, w * 0.31, 0.527, 0.048);
    for (const s of [-1, 1]) r.box("chrome", s * w * 0.328, 0.923, d + 0.037, 0.032, 0.051, 0.093);
  });
}
