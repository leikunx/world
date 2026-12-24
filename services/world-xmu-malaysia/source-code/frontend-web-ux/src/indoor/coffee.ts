import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { chamber, curtainWindow, armchair, cafeChair, downlights, fins } from "./exchange";
import { edge } from "./room";
import { table, shelf } from "./furniture";

function menus(r: Layout, x: number, z: number, w: number, h: number, kind: number) {
  r.barrier(x, z, w, 0.24, 0, false, h);
  r.box("iron", x, 0.011, z, w * 0.683, 0.022, 0.247);
  r.box("iron", x, h * 0.37, z, 0.048, h * 0.72, 0.029);
  const tall = kind > 2;
  const height = h * (tall ? 0.919 : 0.545);
  r.box("ivory", x, h - height / 2, z, w, height, 0.042);
  r.box("scarlet", x, h - 0.034, z + 0.024, w, 0.047, 0.01);
  r.sign(tall ? "COFFEE" : "MENU", x, h - 0.116, z + 0.033, w * 0.913, 0.109, 0, "ivory");
  range(tall ? 3 : 2, w / (tall ? 3 : 2), (u, i) => {
    for (let k = 0; k < (tall ? 4 : 3); k++) {
      const y = h - 0.267 - ((height - 0.206) * (k + 0.139)) / (tall ? 4 : 3);
      r.box(
        ["oak", "bronzeOak", "firVelvet"][(i + kind + k) % 3]!,
        x + u - 0.03,
        y,
        z + 0.029,
        0.043,
        0.069,
        0.008,
        0,
        0,
        0.09,
      );
      range(3, 0.014, (v) =>
        r.box("charcoal", x + u + 0.027, y + v, z + 0.029, 0.049, 0.004, 0.007),
      );
    }
  });
}
function display(r: Layout) {
  // Hollow, two-sided shelving between the tables and the public corridor.
  r.at(0.502, 1.154, Q, () => {
    r.barrier(0, 0, 5.621, 0.428, 0, false, 1.822);
    r.box("slat", 0, 0.041, 0, 5.637, 0.082, 0.427);
    range(4, 0.573, (y) => r.box("birch", 0, y + 0.947, 0, 5.62, 0.043, 0.414));
    range(8, 0.788, (u) => r.box("birch", u, 0.95, 0, 0.033, 1.716, 0.412));
    for (let row = 0; row < 3; row++)
      range(7, 0.788, (u, j) => {
        const side = (j + row) % 2 ? 1 : -1;
        const y = 0.114 + row * 0.573;
        if ((j * 3 + row) % 7 === 2) return;
        if ((j + row) % 4 === 3) {
          r.oval("ivory", u, y + 0.155, 0, 0.253, 0.326, 0.236);
          r.round("ivory", u, y + 0.32, 0, 0.131, 0.081);
          return;
        }
        range(4, 0.074, (v, k) =>
          r.box(
            ["ivory", "slat", "denim", "scarlet", "maple"][(j + k + row) % 5]!,
            u + v + 0.156 * side,
            y + 0.173,
            0,
            0.067,
            0.345,
            0.204,
            0,
            0,
            k === 0 ? 0.095 : 0,
          ),
        );
        r.box("printBlue", u - 0.147 * side, y + 0.144, 0, 0.249, 0.281, 0.051, 0, -0.135 * side);
      });
  });
}
function coffeeKiosk(r: Layout) {
  for (const s of [-1, 1]) {
    r.solid("travertine", s * 3.6, 1.88, 0, 1.18, 3.76, 1.04);
    r.round("charcoal", s * 3.6, 0.071, 0.237, 0.86, 0.132);
    r.box("charcoal", s * 3.6, 0.052, 0.53, 1.17, 0.105, 0.082);
  }
  // The counter, the soffit and sign panels use the same arc.
  range(28, 0.035, (a, i) => {
    r.at(6.34 * Math.sin(a), 6.34 * (Math.cos(a) - 1) + 0.647, a, () => {
      r.solid("naturalStone", 0, 0.501, 0, 0.236, 1.002, 0.593);
      r.box("travertine", 0, 1.01, 0, 0.257, 0.051, 0.683);
      r.box("iron", 0, 0.051, 0.29, 0.246, 0.102, 0.064);
      r.box("bronzeOak", 0, 3.024, 0, 0.253, 1.431, 0.791);
      r.box("warm", 0, 2.905, 0.402, 0.248, 0.596, 0.026);
      r.box("slat", 0, 2.582, 0.415, 0.249, 0.042, 0.032);
      if (i % 3 === 0) r.box("oak", 0, 2.417, 0.403, 0.225, 0.254, 0.02);
      if (i > 14 && i < 24) {
        r.round(i % 2 ? "silver" : "black", 0, 1.177, 0.065, 0.101, 0.291);
        r.round("steel", 0, 1.347, 0.065, 0.05, 0.064);
      }
    });
  });
  // Plain type identifies the kiosk. No logo, prices or fictitious offers.
  r.sign("COTTI  COFFEE", 0, 2.872, 1.088, 4.412, 0.442, 0, "#a6694c");
  for (const x of [-2.41, -0.538, 2.512]) r.solid("steel", x, 0.581, -2.048, 0.82, 1.162, 0.688);
  shelf(r, 0, -2.92, 5.722, 2.315, 8, 5, "bronzeOak");
  range(12, 0.412, (x) => r.round("ivory", x, 1.069, -2.946, 0.166, 0.24));
  for (const x of [-1.961, -1.326]) {
    r.box("black", x, 1.263, 0.353, 0.46, 0.401, 0.316);
    r.box("steel", x, 1.483, 0.322, 0.455, 0.058, 0.291);
  }
  range(3, 0.559, (u, i) => menus(r, 0.151 + u, 1.394, 0.504, 1.55, i));
  menus(r, 1.378, 1.336, 0.703, 2.041, 3);
  menus(r, 2.216, 1.032, 0.514, 0.927, 4);
}
function seats(r: Layout, x: number, z: number) {
  table(r, x, z, 0.973, "bronzeOak", 0.731);
  for (const a of [0, Q, H, -Q]) r.at(x, z, a, () => cafeChair(r, 0, -0.807, 0));
}
export function coffee(id: string) {
  const r = chamber(id, 20, 14, 3.76, "smokingMarble", ["front"]);
  edge(r, "front", (w) => curtainWindow(r, w));
  r.at(-5.144, -3.37, 0, () => coffeeKiosk(r));
  // A thin timber floor strip runs to the front windows past the display.
  r.floor("parquet", 5.113, 0, 9.764, 13.99, 0.014);
  display(r);
  // The kiosk backs onto stone, with a return into the public lobby.
  r.solid("travertine", -5.186, 1.88, -6.716, 7.732, 3.76, 0.13);
  r.solid("travertine", -8.725, 1.88, -5.312, 1.113, 3.76, 2.691);
  r.solid("travertine", -1.581, 1.88, -5.312, 1.113, 3.76, 2.691);
  for (const x of [-7.438, -4.618]) {
    r.pillar("travertine", x, 5.677, 1.019);
    r.round("slat", x, 0.085, 5.677, 1.035, 0.158);
  }
  r.box("day", -6.132, 1.624, 6.952, 6.891, 3.243, 0.062);
  range(7, 1.1, (u) => r.box("iron", u - 6.132, 1.652, 6.88, 0.059, 3.304, 0.112));
  r.barrier(-6.132, 6.873, 6.869, 0.114);
  for (const h of [0.294, 1.946, 2.517, 3.22]) r.box("iron", -6.132, h, 6.874, 6.864, 0.057, 0.078);
  range(5, 1.13, (u) => r.box("warm", u + 2.86, 3.615, -5.398, 0.073, 0.028, 1.075));
  fins(r, 5.164, 0, 9.559, 13.982);
  downlights(r, 5.136, 0, 4, 6, 2.431, 2.257, 0.13);
  downlights(r, -4.79, 0.88, 4, 5, 2.338, 2.719);
  r.solid("travertine", 5.461, 1.88, -6.501, 1.671, 3.76, 0.871);
  r.solid("travertine", 0.567, 1.88, -6.201, 1.167, 3.76, 1.279);
  r.pillar("travertine", -0.597, 5.825, 1.568);
  shelf(r, 9.721, 3.128, 7.429, 3.135, 10, 6, "birch", false, -Q);
  shelf(r, 2.02, 6.726, 3.188, 2.716, 5, 5, "ash", false, H);
  for (const x of [2.481, 5.536]) for (const z of [-3.624, 0.133, 3.839]) seats(r, x, z);
  for (const x of [7.171, 9.238]) {
    armchair(r, x, -5.942, 0, "peach");
    table(r, x, -4.995, 0.614, "bronzeOak", 0.536);
  }
  for (const z of [0.833, 3.701]) {
    table(r, 8.09, z, 0.793, "bronzeOak", 0.513);
    for (const s of [-1, 1]) armchair(r, 8.09, z + 0.973 * s, s < 0 ? 0 : H, "curtain");
  }
  if (id === "177") r.station("VT187", 3.988, -1.595, rad(-9), rad(-4), 0.014);
  else r.station("VT201", -4.35, 0.904, rad(-32));
  return r;
}
