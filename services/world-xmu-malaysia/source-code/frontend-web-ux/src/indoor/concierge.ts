import { halfTurn as H, quarterTurn as Q, Layout, range, rad } from "./layout";
import { chamber, armchair, fins, curtainWindow, downlights, lampPair } from "./exchange";
import { edge, windowWall } from "./room";
import { plant, lounge } from "./furniture";
import { leafDoor } from "./elements";

// VT185 and VT186 face different parts of the lobby. The opening between the two
// groups and the span of the stone counter are estimates, not surveyed lengths.
function counter(r: Layout) {
  r.solid("bronzeOak", 0, 0.471, -3.72, 8.85, 0.942, 1.231);
  r.box("warm", 0, 0.087, -3.095, 8.68, 0.073, 0.039);
  r.box("carrara", 0, 0.601, -3.151, 8.865, 0.938, 0.117);
  r.box("carrara", 0, 1.061, -3.487, 8.868, 0.068, 0.797);
  for (const s of [-1, 1]) {
    r.box("carrara", 4.36 * s, 0.564, -3.77, 0.142, 1.03, 1.161);
    r.box("slat", s * 3.794, 1.106, -3.505, 0.277, 0.021, 0.241);
    r.oval("brass", s * 3.794, 1.256, -3.505, 0.33, 0.271, 0.33);
    r.round("black", s * 3.794, 1.514, -3.505, 0.486, 0.271);
    r.round("warm", s * 3.794, 1.389, -3.505, 0.477, 0.04);
    range(14, 0.164, (u) =>
      r.box("iron", s * 4.78, r.height / 2, -5.171 + u, 0.142, r.height, 0.069),
    );
    r.barrier(s * 4.78, -5.27, 0.155, 2.353, 0);
    r.solid("travertine", s * 3.635, 1.88, -5.99, 0.868, 3.76, 0.571);
    range(3, 0.18, (v) => r.box("bronzeOak", s * 3 + v, 1.88, -5.767, 0.025, 3.76, 0.04));
    range(9, 0.436, (v) => r.box("bronzeOak", s * 3, 1.88 + v, -5.764, 0.424, 0.029, 0.044));
  }
  for (const u of [-2.41, -0.72, 0.79, 2.315]) {
    r.box("charcoal", u, 0.952, -4.06, 0.522, 0.439, 0.071, 0, -0.18);
    r.round("steel", u, 0.763, -4.06, 0.102, 0.245);
    r.box("bronzeOak", u, 0.711, -4.109, 1.581, 0.064, 0.365);
  }
  edge(r, "front", (w) => windowWall(r, w, r.height, 0.12, false));
  range(26, 0.35, (x, i) => {
    r.oval(
      i % 3 ? "#b6d78c" : "#98c57c",
      x,
      2.831 + Math.cos(i) * 0.37,
      -6.413,
      0.726,
      2.058,
      0.191,
    );
    r.box("far", x, 0.722, -6.316, 0.35, 1.442, 0.021);
  });
  range(5, 1.08, (x) => r.box("haze", x, 0.812, -6.235, 1.033, 0.54, 0.069));
}
function pair(r: Layout, x: number, z: number) {
  r.at(x, z, 0, () => {
    lounge(r, 0, -1.253, 2.49, "eggshell");
    for (const side of [-1, 1]) {
      armchair(r, 1.533 * side, -0.09, -Q * side - 0.179);
      armchair(r, 0.79 * side, 1.309, H + side * 0.219);
      r.oval("sandWeave", 1.479 * side, 0.654, -0.074, 0.18, 0.308, 0.438);
    }
    for (const [x, z, w, h] of [
      [0.27, -0.18, 0.832, 0.463],
      [-0.435, 0.188, 0.729, 0.366],
    ] as const) {
      r.barrier(x, z, w, w, 0, true, h);
      r.round("bronzeOak", x, h - 0.029, z, w, 0.058);
      r.round("slat", x, h / 2, z, w * 0.34, h - 0.033);
      r.round("slat", x, 0.054, z, w * 0.668, 0.09);
    }
  });
}
export function reception(id: string) {
  const r = chamber(id, 23, 12.6, 3.76, "smokingMarble", ["front", "right", "back"]);
  counter(r);
  edge(r, "right", (w) => {
    curtainWindow(r, w);
    range(3, w / 3, (u) => r.solid("travertine", u, 1.88, 0.133, 1.042, 3.76, 0.516));
  });
  edge(r, "back", (w) => windowWall(r, w, r.height, 0.07, false));
  for (const s of [-1, 1]) {
    const x = s * 5.117;
    for (const z of [-0.149, 4.161]) {
      r.solid("bronzeOak", x, 1.878, z, 1.002, 3.756, 1.437);
      for (const a of [-1, 1])
        range(8, 0.153, (u) => r.box("slat", x + a * 0.51, 1.839, z + u, 0.042, 3.668, 0.018));
      r.box("warm", x, 3.66, z, 1.093, 0.15, 1.52);
      lampPair(r, x, z - 0.73, 0.561, 1.771);
      plant(r, x - s * 0.749, z + 0.163, 1.349);
    }
    r.at(x, 2.021, -Q * s, () => lounge(r, 0, 0, 2.54, "bronzeOak"));
    r.at(x - 1.7 * s, 2.021, 0, () => {
      r.solid("slat", 0, 0.176, 0, 0.791, 0.351, 1.481);
      r.box("travertine", 0, 0.371, 0, 0.843, 0.038, 1.531);
    });
    range(3, 2.42, (z) => r.box("iron", s * 2.021, 3.748, z - 2.97, 0.068, 0.029, 1.347));
  }
  // Recessed pair of leaves and a panelled return behind the waiting group.
  r.solid("travertine", 7.98, 1.88, -2.661, 7.027, 3.76, 0.311);
  for (const x of [5.299, 6.758]) {
    leafDoor(r, x, -2.407, 0, "bronzeOak", 1.073);
    range(12, 0.086, (u) => r.box("bronzeOak", x + u, 2.556, -2.431, 0.07, 0.73, 0.056));
    r.box("scarlet", x, 1.445, -2.361, 0.296, 0.112, 0.023);
  }
  pair(r, 9.005, -0.391);
  pair(r, 9.005, 3.939);
  fins(r, 8.103, 1.816, 6.751, 8.872);
  downlights(r, 0, -0.21, 7, 4, 3.14, 2.846, 0.13);
  r.station("VT185", 0.025, 0.316);
  r.station("VT186", 6.63, 1.84, rad(-35));
  return r;
}
