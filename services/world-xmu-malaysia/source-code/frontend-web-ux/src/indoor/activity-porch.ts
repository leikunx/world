// VT213. The buggy is a stationary landmark on the photographed apron,
// not a vehicle route. The open bay ends at the edge of this local study.
import { courtyardDay } from "./courtyard-day";
import { Layout, range, quarterTurn as Q, halfTurn as H } from "./layout";
import { leafDoor } from "./elements";
import { edge, wall } from "./room";
import { downlights } from "./exchange";
import { desk, chair } from "./furniture";

function cart(r: Layout, x: number, z: number) {
  r.at(x, z, 0, () => {
    r.barrier(0, 0, 4.506, 1.332, 0, false, 2.006);
    r.box("graphite", 0, 0.337, 0, 4.448, 0.134, 1.199);
    r.box("azure", 0, 0.426, 0, 4.447, 0.174, 1.228);
    for (const s of [-1, 1]) {
      for (const u of [-1, 1]) {
        const a = 1.607 * s,
          b = 0.592 * u;
        r.round("black", a, 0.269, b, 0.535, 0.177, Q);
        r.round("silver", a, 0.269, b + 0.087 * u, 0.323, 0.029, Q);
        r.round("iron", a, 0.269, b + 0.108 * u, 0.147, 0.029, Q);
        range(6, H / 3, (t) =>
          r.round(
            "black",
            a + 0.114 * Math.cos(t),
            0.269 + 0.114 * Math.sin(t),
            b + 0.109 * u,
            0.049,
            0.014,
            Q,
          ),
        );
        r.box("iron", s * 1.861, 1.219, b, 0.046, 1.393, 0.046, 0, 0, s * 0.071);
      }
      r.box("black", 0.103, 1.212, s * 0.591, 0.041, 1.39, 0.043);
      r.box("silver", -0.042, 1.921, s * 0.6, 4.307, 0.081, 0.044);
      r.box("black", s * 2.209, 0.408, 0, 0.149, 0.122, 1.366);
      r.box("warm", -2.231, 0.621, s * 0.377, 0.061, 0.12, 0.221);
      r.box("scarlet", 2.171, 0.621, s * 0.451, 0.062, 0.128, 0.13);
    }
    r.box("azure", -2.03, 0.705, 0, 0.399, 0.451, 1.188, 0, 0, -0.244);
    r.oval("azure", -1.978, 0.923, 0, 0.561, 0.228, 1.219);
    r.box("glass", -1.925, 1.397, 0, 0.034, 1.009, 1.143, 0, 0, -0.071);
    r.box("graphite", -1.803, 1.019, 0, 0.532, 0.074, 1.164);
    r.round("iron", -1.533, 1.099, -0.213, 0.217, 0.028, 0, -0.432);
    for (const a of [-1.021, 0.059, 1.146, 1.858]) {
      const sign = a > 1.7 ? -1 : 1;
      r.box("azure", a, 0.586, 0, 0.429, 0.211, 1.121);
      r.box("graphite", a, 0.764, 0, 0.452, 0.153, 1.164);
      r.box("iron", a + sign * 0.186, 0.977, 0, 0.071, 0.501, 1.116, 0, 0, -0.14 * sign);
      r.oval("black", a + sign * 0.176, 1.065, 0, 0.132, 0.361, 1.162, 0, 0, -0.144 * sign);
      for (const u of [-1, 1]) r.box("iron", a, 0.918, 0.557 * u, 0.411, 0.042, 0.041);
    }
    r.box("linen", -0.027, 1.983, 0, 4.495, 0.086, 1.438);
    r.oval("silver", -0.047, 2.028, 0, 4.559, 0.093, 1.412);
  });
}
function slatted(r: Layout, x: number, z: number) {
  r.at(x, z, 0, () => {
    r.barrier(0, 0, 1.833, 1.496, 0, false, 0.765);
    for (const u of [-1, 1]) {
      r.box("iron", u * 0.789, 0.088, 0, 0.066, 0.081, 1.477);
      for (const v of [-1, 1]) {
        r.box("iron", u * 0.789, 0.256, v * 0.589, 0.062, 0.416, 0.059);
        r.box("iron", u * 0.789, 0.388, v * 0.282, 0.061, 0.728, 0.061);
        r.box("merbau", u * 0.423, 0.413, v * 0.282, 0.911, 0.053, 0.057, 0, 0, -u * 0.548);
        r.box("walnut", 0, 0.46, v * 0.616, 1.836, 0.062, 0.267);
      }
    }
    range(6, 0.119, (t) => r.box("walnut", 0, 0.742, t, 1.857, 0.043, 0.108));
  });
}
function trees(r: Layout) {
  r.box("day", 18.67, 4.687, 0, 0.362, 11.174, 45.936);
  r.box("sprout", 14.807, -0.119, 0, 8.305, 0.155, 28.044);
  r.box("slate", 10.056, -0.097, 0, 2.183, 0.086, 27.31);
  range(9, 3.122, (z, j) => {
    const x = 13.134 + 0.82 * Math.sin(j);
    r.round("walnut", x, 1.379, z, 0.231, 2.845);
    for (let k = 0; k < 13; k++) {
      const a = k * 2.47 + j;
      r.oval(
        "canopyLeaf",
        x + Math.cos(a),
        2.361 + 0.736 * Math.sin(a * 3),
        z + Math.sin(a),
        1.627,
        1.331,
        1.548,
      );
    }
  });
}
export function activityPorch(id: string) {
  const r = new Layout(id, 18.33, 25.2, 3.88, 1.394);
  r.stoneShader = courtyardDay;
  edge(r, "left", (w) => wall(r, w, "linen"));
  for (const s of [-1, 1]) {
    r.box("day", 0, 4.97, s * 15.1, 38.3, 11.97, 0.271);
    r.box("marble", 0, -0.094, s * 14.034, 19.244, 0.12, 3.133);
    r.barrier(0, s * 12.6, 18.33, 0.047);
    r.solid("clayBrick", 6.947, 1.943, s * 8.493, 1.244, 3.886, 1.329);
    r.box("ivory", 6.947, 0.467, s * 8.493, 1.264, 0.934, 1.35);
    // In VT213 the left-hand door has three rows of lettering. The
    // other leaf is unmarked. A visible sign does not establish access.
    const door = s === 1 ? 6.203 : -6.609;
    leafDoor(r, -9.078, door, Q, "putty", s === 1 ? 1.067 : 1.26);
    if (s === 1) r.sign("FILE &\nRECORDS\nOFFICE", -9.037, 1.573, door, 0.844, 0.723, Q, "silver");
  }
  r.barrier(9.164, 0, 0.032, 25.2);
  trees(r);
  // Receding columns and the back of the cloister beyond the test perimeter.
  r.box("slate", -3.704, 1.762, -14.824, 11.998, 3.667, 0.192);
  range(4, 2.97, (x) => {
    r.round("base", x - 3.681, 1.913, -13.423, 0.651, 3.826);
    r.box("linen", x - 3.681, 3.669, -13.646, 3.069, 0.446, 2.369);
    r.box("iron", x - 3.681, 1.436, -14.696, 2.094, 2.872, 0.09);
  });
  for (const z of [-1, 1]) r.box("putty", 9.969, 0.063, z * 7.915, 0.155, 0.152, 10.213);
  range(9, 1.68, (z) => r.box("slate", 10.951, 0.024, z, 0.057, 0.041, 1.433));
  // Alternating flush courses. All four finishes share one support height.
  r.floor("porcelainWhite", 0, 0, 18.33, 25.2);
  range(8, 3.15, (z) => {
    r.box("#765c50", 0, 0.004, z, 18.329, 0.008, 1.546);
    r.box("#ab8364", 0, 0.003, z + 0.929, 18.33, 0.006, 0.315);
    range(26, 0.714, (x) => r.box("slate", x, 0.009, z, 0.004, 0.003, 3.148));
  });
  r.box("chalk", -1.043, 3.939, 0, 16.309, 0.121, 25.217);
  r.box("ivory", -0.359, 3.729, 0, 0.34, 0.299, 25.178);
  downlights(r, -1.593, 0, 5, 9, 3.014, 2.921);
  for (const z of [-9.59, -3.061, 3.468, 9.998]) {
    r.pillar("chalk", -0.359, z, 0.864);
    r.round("base", -0.359, 0.087, z, 0.879, 0.174);
  }
  r.pillar("chalk", 6.947, -2.457, 0.769);
  r.pillar("chalk", 6.947, 3.892, 0.769);
  r.sign("KELUAR", 6.488, 3.49, -2.371, 0.66, 0.213, 0, "teal");
  range(4, 2.068, (z) => slatted(r, -5.193, z));
  range(2, 0.851, (x) =>
    range(8, 1.133, (z) => chair(r, x - 7.821, z + 1.339, -Q, "walnut", "iron")),
  );
  for (const z of [-9.076, 9.684]) {
    desk(r, -6.227, z, 3.679, 0.837, "walnut", Q);
    range(4, 0.821, (u) => chair(r, -5.491, z + u, Q, "walnut", "iron"));
  }
  cart(r, 3.721, -5.324);
  r.station("VT213", 0.804, 3.149, -0.071);
  return r;
}
