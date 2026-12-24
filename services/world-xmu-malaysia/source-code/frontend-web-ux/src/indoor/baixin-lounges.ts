// VT209 and VT210 are two independent panoramic positions in Baixin.
// The window spacing and return walls are estimates, not a floor survey.
import { type Layout, range, quarterTurn as Q } from "./layout";
import { chamber, curtainWindow, downlights, cove } from "./exchange";
import { edge, glass, pull } from "./room";
import { vipSeat, sideTable } from "./meeting-fixtures";
import { basin, fridge, cooler, pullHandle } from "./pantry";

function teaPoint(r: Layout) {
  r.at(0.591, -3.341, 0, () => {
    fridge(r, 0, 0, 0.847, "screen");
    for (const [x, width] of [
      [-0.486, 0.086],
      [0.498, 0.099],
    ] as const)
      r.solid("birch", x, 1.502, 0, width, 3.003, 0.679);
    r.box("slat", 0.003, 2.117, 0, 0.897, 0.059, 0.626);
    r.solid("oak", 1.004, 1.503, -0.004, 0.959, 3.006, 0.619);
    for (const s of [-1, 1]) {
      for (const [y, h] of [
        [0.432, 0.737],
        [1.587, 1.55],
        [2.703, 0.662],
      ] as const) {
        r.box("birch", 1.004 + s * 0.239, y, 0.309, 0.466, h, 0.031);
        pullHandle(r, 1.004 + s * 0.051, y, 0.324);
      }
      r.box("birch", s * 0.238, 2.558, 0.316, 0.47, 0.846, 0.036);
      pullHandle(r, s * 0.057, 2.32, 0.335);
    }
    const x = -2.164;
    r.solid("birch", x, 0.444, -0.025, 3.291, 0.884, 0.631);
    r.box("walnut", x, 0.094, 0.296, 3.284, 0.089, 0.017);
    r.box("carrara", x, 0.873, 0.012, 3.323, 0.049, 0.774);
    r.box("carrara", x, 1.254, -0.339, 3.281, 0.716, 0.044);
    r.box("iron", x, 1.934, -0.131, 3.288, 0.663, 0.346);
    r.box("graphite", x, 2.233, -0.037, 3.29, 0.044, 0.304);
    r.box("putty", x, 1.581, -0.077, 3.293, 0.048, 0.517);
    range(7, 0.471, (u) => {
      r.box("maple", x + u, 2.623, -0.138, 0.463, 0.709, 0.389);
      pullHandle(r, x + u + 0.176, 2.425, 0.06);
      r.box("birch", x + u, 0.49, 0.298, 0.461, 0.688, 0.029);
      if (u < 1.18) pullHandle(r, x + u + 0.176, 0.735, 0.314);
    });
    range(5, 0.815, (u) => r.box("silver", x + u, 1.917, -0.05, 0.023, 0.612, 0.421));
    range(4, 0.815, (u) => r.round("warm", x + u, 2.193, 0.023, 0.064, 0.021));
    range(7, 0.098, (u) => r.round("glass", -0.935 + u, 1.683, 0.011, 0.081, 0.161));
    for (const v of [-2.206, -1.932]) r.oval("linen", v, 1.643, 0.018, 0.189, 0.095, 0.174);
    range(3, 0.233, (y) => {
      r.box("oak", -0.755, 0.488 + y, 0.329, 0.445, 0.224, 0.027);
      pullHandle(r, -0.755, 0.55 + y, 0.341, true);
    });
    basin(r, -1.274, 0.105, 0.897);
    cooler(r, -0.68, 0.004, 0.897);
    r.box("chalk", -2.211, 1.147, -0.018, 0.421, 0.499, 0.429);
    r.box("silver", -2.211, 1.255, 0.204, 0.239, 0.036, 0.047);
    for (const s of [-1, 1]) r.round("steel", -2.211 + s * 0.06, 1.205, 0.233, 0.027, 0.056);
    r.box("steel", -2.211, 0.94, 0.224, 0.32, 0.035, 0.142);
    r.box("graphite", -3.208, 1.044, -0.023, 0.506, 0.298, 0.332);
    r.box("screen", -3.24, 1.049, 0.151, 0.371, 0.206, 0.013);
  });
}
function roundGroup(r: Layout, x: number, z: number) {
  r.barrier(x, z, 0.808, 0.808, 0, true, 0.75);
  r.round("chrome", x, 0.029, z, 0.526, 0.057);
  r.round("linen", x, 0.38, z, 0.074, 0.712);
  r.round("carrara", x, 0.726, z, 0.808, 0.048);
  for (const s of [-1, 1]) {
    r.at(x + s * 0.712, z, -s * Q, () => {
      r.barrier(0, 0, 0.697, 0.641, 0, true, 0.855);
      for (const a of [0, Q]) r.box("silver", 0, 0.043, 0, 0.637, 0.044, 0.042, a);
      r.round("steel", 0, 0.216, 0, 0.081, 0.346);
      const f = s < 0 ? "firVelvet" : "marineEnamel";
      r.round(f, 0, 0.39, 0, 0.583, 0.154);
      r.oval(f, 0, 0.458, 0, 0.61, 0.154, 0.574);
      range(17, 0.211, (a) => {
        const h = 0.393 - 0.143 * Math.abs(a);
        r.oval(
          f,
          0.31 * Math.sin(a),
          0.43 + h * 0.5,
          -0.286 * Math.cos(a),
          0.126,
          h + 0.099,
          0.111,
          -a,
          -0.127,
        );
      });
    });
  }
}
function staff(id: string) {
  const r = chamber(id, 10.414, 7.506, 3.18, "#999864", ["left", "right", "back"], "linen", 1.123);
  edge(r, "left", (w) => curtainWindow(r, w));
  edge(r, "back", (w) => curtainWindow(r, w));
  edge(r, "right", (w) => {
    glass(r, 0, 0, w, r.height, 0, true, "black");
    pull(r, 0, 0.028);
    r.box("ivory", 0, 1.599, -1.679, w, 3.2, 0.1);
    r.sign("KELUAR", 0, 2.623, 0.072, 0.648, 0.182, 0, "teal");
  });
  teaPoint(r);
  r.pillar("walnut", -4.053, -1.448, 0.878);
  r.box("#298bac", 3.594, 1.553, -3.651, 3.116, 3.106, 0.102);
  r.solid("redCloth", 3.55, 0.398, -3.32, 2.8, 0.73, 0.499);
  r.box("merbau", 3.55, 0.769, -3.324, 2.85, 0.052, 0.554);
  r.sign("XIAMEN UNIVERSITY MALAYSIA", 3.55, 0.394, -3.058, 1.498, 0.104, 0, "redCloth");
  r.box("slat", 0, 3.151, 0.956, 10.37, 0.057, 5.101);
  range(44, 0.117, (z) => r.box("bronzeOak", 0, 3.084, z + 0.956, 10.391, 0.108, 0.053));
  range(3, 1.487, (z) =>
    range(2, 4.917, (x) => r.box("lamp", x, 3.006, z + 0.954, 2.604, 0.05, 0.074)),
  );
  downlights(r, 0, -2.538, 6, 1, 1.63, 1);
  for (const x of [-3.342, 0.022, 3.441]) roundGroup(r, x, 2.482);
  roundGroup(r, 3.441, -0.34);
  r.station("VT209", 0.632, -1.241);
  return r;
}

function seat(r: Layout, x: number, z: number, yaw: number) {
  vipSeat(r, x, z, yaw, "saddle", "bronzeOak");
  r.at(x, z, yaw, () => {
    r.box("firVelvet", 0, 0.641, 0.017, 0.567, 0.226, 0.121, 0, -0.262);
    r.oval("firVelvet", 0, 0.652, 0.055, 0.592, 0.227, 0.144, 0, -0.237);
  });
}
function stand(r: Layout, x: number, z: number, yaw: number) {
  sideTable(r, x, z, yaw, 0.651);
  r.at(x, z, yaw, () => {
    for (const u of [-0.196, 0.196]) {
      r.round("glass", u, 0.664, -0.107, 0.064, 0.167);
      r.round("silver", u, 0.753, -0.107, 0.04, 0.039);
      r.round("linen", u, 0.646, -0.107, 0.065, 0.036);
    }
  });
}
function vip(id: string) {
  const r = chamber(id, 5.349, 9.78, 3.092, "sandWeave", ["left", "right"], "bronzeOak", 1.232);
  edge(r, "left", (w) => curtainWindow(r, w, false));
  edge(r, "right", (w) => {
    glass(r, 0, 0, w, r.height, 0, false, "black");
    pull(r, 3.734, 0.023);
    r.box("ivory", 0, 1.519, -1.751, w, 3.035, 0.067);
    r.box("warm", 0, 2.922, -0.87, w, 0.048, 0.112);
    range(41, 0.224, (x, i) =>
      range(5, 0.193, (y, j) => {
        const v = x + 0.112 * (j % 2);
        const f = (i * 7 + j * 11) % 23 === 1 ? "brass" : "frost";
        const cy = 1.261 + y;
        // Flat-topped privacy decals on the black-framed glass wall.
        for (const a of [0, Math.PI / 3, -Math.PI / 3])
          r.box(f, v, cy, 0.017, 0.107, 0.182, 0.003, 0, 0, a);
      }),
    );
  });
  r.box("firVelvet", 0, 1.481, -4.819, 3.471, 2.889, 0.101);
  for (const s of [-1, 1]) {
    r.box("warm", s * 1.776, 1.391, -4.761, 0.048, 2.776, 0.023);
    seat(r, s * 0.934, -4.07, 0);
    r.at(s * 1.94, 0, -s * Q, () => {
      range(4, 1.893, (u) => seat(r, u, 0, 0));
      range(3, 1.893, (u) => stand(r, u, 0, 0));
    });
  }
  range(19, 0.086, (x) => r.box("iron", x, 1.478, -4.71, 0.046, 2.848, 0.086));
  stand(r, 0, -4.061, 0);
  r.solid("walnut", 0, 0.329, 4.653, 3.276, 0.658, 0.466);
  r.box("teal", 0, 1.825, 4.794, 3.52, 2.265, 0.108);
  r.box("black", 0, 1.611, 4.654, 1.683, 1.017, 0.089);
  r.box("screen", 0, 1.611, 4.602, 1.603, 0.937, 0.027);
  for (let j = 0; j < 3; j++)
    cove(r, 0, 0, 5.338 - j * 0.649, 9.765 - j * 0.649, true, 0.317 - 0.096 * j);
  r.box("warm", 0, 3.06, 0, 3.418, 0.029, 7.829);
  downlights(r, 0, 0, 2, 6, 4.96, 1.701, 0.33);
  r.station("VT210", 0.058, 0.532);
  return r;
}
export function baixinLounge(id: string) {
  return id === "192" ? staff(id) : vip(id);
}
