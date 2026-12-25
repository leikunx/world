import { waiting } from "./waiting";
import { Layout, quarterTurn as Q, halfTurn as H, range, rad } from "./layout";
import { leafDoor } from "./elements";
import { desk, chair, monitor } from "./furniture";
import { glass, wall, windowWall, pull } from "./room";
import { pinLights, pleats } from "./teaching";

// VT115–117. A matching row of seats and the open door opposite the illuminated
// cases are the common anchors. No link to a specific floor in the outdoor world.
function caseRow(r: Layout, x: number, z: number, count: number, yaw: number) {
  r.at(x, z, yaw, () => {
    const step = 1.068,
      w = step * count;
    r.barrier(0, 0, w, 0.487, 0, false, 2.744);
    r.box("merbau", 0, 1.353, -0.236, w, 2.706, 0.045);
    r.box("merbau", 0, 0.31, 0, w, 0.62, 0.481);
    r.box("walnut", 0, 2.567, 0, w, 0.252, 0.497);
    r.box("warm", 0, 2.551, 0.252, w - 0.063, 0.167, 0.011);
    range(count + 1, step, (u) => {
      r.box("merbau", u, 1.326, 0, 0.054, 2.651, 0.504);
      r.box("lamp", u, 1.544, 0.262, 0.021, 1.773, 0.024);
    });
    range(count, step, (u, i) => {
      r.box("glass", u, 1.541, 0.228, 1.019, 1.791, 0.017);
      r.box("silver", u + 0.418, 0.442, 0.249, 0.112, 0.018, 0.034);
      range(4, 0.438, (v, j) => {
        const y = 1.329 + v;
        r.box("glass", u, y, 0, step - 0.026, 0.018, 0.453);
        r.box("chrome", u, y, 0.218, step, 0.016, 0.013);
        r.box("lamp", u, y + 0.388, -0.189, step - 0.046, 0.011, 0.012);
        range(5, 0.192, (t, k) => {
          const h = 0.128 + 0.024 * ((i * 9 + j * 7 + k * 11) % 4);
          r.round("glass", u + t, y + h / 2 + 0.019, -0.017, 0.126, h);
          r.round(
            ["ochre", "merbau", "olive", "cream", "walnut"][(i + j + k) % 5]!,
            u + t,
            y + 0.058,
            -0.017,
            0.114,
            0.082,
          );
          r.round("steel", u + t, y + h + 0.027, -0.017, 0.102, 0.024);
          r.box("ivory", u + t, y + 0.064, 0.137, 0.112, 0.083, 0.031, 0, 0.291);
        });
      });
    });
  });
}

function alcove(r: Layout) {
  const dark = "slat";
  r.at(6.904, -4.03, -Q, () => wall(r, 12.94, dark));
  r.at(4.602, 2.44, H, () => wall(r, 4.604, "chalk"));
  r.at(4.602, -10.5, 0, () => wall(r, 4.604, dark));
  leafDoor(r, 4.862, 2.365, H, "birch", 1.078);
  for (const s of [-1, 1]) r.box("navy", 4.862 + s * 0.185, 1.492, 2.317, 0.235, 0.642, 0.043);
  for (const z of [-4.431, -2.577, -0.723, 1.131]) {
    const x = 3.553;
    r.barrier(x, z, 2.002, 0.798, 0, false, 0.724);
    r.box("iron", x, 0.501, z, 1.924, 0.091, 0.736);
    r.box("slat", x, 0.584, z, 2.004, 0.113, 0.795);
    r.oval("leather", x - 0.778, 0.665, z, 0.418, 0.096, 0.643);
    r.box("graphite", x, 0.641, z, 1.968, 0.027, 0.756);
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        r.box("iron", x + s * 0.846, 0.261, z + t * 0.293, 0.049, 0.522, 0.047);
        r.round("rubber", x + s * 0.846, 0.022, z + t * 0.293, 0.066, 0.044);
      }
    // A separate lamp is clamped by the head of each examination couch.
    r.round("steel", x - 0.286, 1.136, z + 0.344, 0.033, 0.926);
    r.round("steel", x - 0.447, 1.587, z + 0.344, 0.027, 0.337, 0, Q);
    r.round("silver", x - 0.615, 1.501, z + 0.339, 0.231, 0.178, -0.124);
    r.round("ivory", x - 0.615, 1.414, z + 0.35, 0.224, 0.037, -0.124);
    r.box("putty", x - 0.288, 1.07, z + 0.358, 0.112, 0.193, 0.083);
    r.box("leather", x, 0.661, z, 1.942, 0.06, 0.773);
    r.box("silver", 2.489, 0.958, z, 0.029, 0.091, 0.159);
  }
  desk(r, 3.416, -5.845, 1.391, 0.706, "oak", 0, true);
  chair(r, 3.337, -5.194, 0, "black");
  monitor(r, 3.437, -5.928);
  chair(r, 6.217, -0.956, -Q, "graphite", "chrome", true);
  r.solid("iron", 6.572, 0.281, 0.158, 0.567, 0.562, 0.574);
  r.round("sun", 6.572, 0.592, 0.158, 0.493, 0.061);
  for (const z of [-7.058, -5.866, -1.236]) r.box("ivory", 6.824, 1.788, z, 0.019, 0.709, 0.516);
  r.box("vent", 4.706, 3.062, 0.297, 0.766, 0.057, 0.739);
}
export function clinic(id: string) {
  const r = new Layout(id, 11.704, 21, 3.078, 1.445);
  const dark = "slat";
  r.floor("lacqueredWood", 0, 0, 4.6, 21);
  r.floor("lacqueredWood", -3.55, -7.25, 2.5, 6.5);
  r.floor("lacqueredWood", 4.602, -4.03, 4.604, 12.94);
  r.box("ivory", 1.052, 3.129, 0, 11.837, 0.102, 21.156);
  range(10, 2.094, (z) => pinLights(r, z, 2, 2.817));
  for (const z of [-8.061, -4.914, -1.763, 1.119])
    r.at(4.613, z, 0, () => pinLights(r, 0, 2, 2.497));
  r.at(-2.3, 3.25, Q, () => wall(r, 14.5, dark));
  r.at(-4.8, -7.25, Q, () => wall(r, 6.5, "chalk"));
  r.at(-3.55, -4, H, () => wall(r, 2.5, "chalk"));
  r.at(-1.25, -10.5, 0, () => wall(r, 7.1, "chalk"));
  // Two narrow leaves share one exit sign on the far wall.
  r.at(-0.544, -10.43, 0, () => {
    for (const side of [-1, 1]) {
      r.solid("putty", side * 0.342, 1.107, 0, 0.679, 2.214, 0.086);
      r.box("base", side * 0.702, 1.12, 0.016, 0.048, 2.24, 0.119);
      r.box("chrome", side * 0.084, 1.008, 0.066, 0.034, 0.148, 0.034);
    }
    r.box("base", 0, 2.235, 0, 1.45, 0.048, 0.094);
    r.sign("KELUAR", 0, 2.425, 0.056, 0.616, 0.174, 0, "teal");
  });
  r.at(0, 10.5, H, () => windowWall(r, 4.6, r.height, 0.041));
  glass(r, 0.147, 10.388, 1.674, r.height, H);
  for (const s of [-1, 1]) pull(r, 0.147 + 0.091 * s, 10.302, H);
  pleats(r, 1.622, 10.303, 0.75, "greenCurtain", H, true);
  leafDoor(r, -2.217, 5.387, Q, "oak", 1.026);
  leafDoor(r, -2.217, 4.312, Q, "oak", 1.026);
  r.at(-2.171, 5.387, Q, () => {
    r.box("walnut", 0, 1.536, 0, 0.769, 1.084, 0.044);
    r.box("iron", 0, 1.536, 0.028, 0.708, 1.012, 0.034);
    r.box("glass", 0, 1.536, 0.056, 0.705, 1.008, 0.021);
    r.box("ivory", 0.072, 1.539, 0.079, 0.216, 0.274, 0.018);
    r.box("merbau", 0.072, 1.573, 0.092, 0.103, 0.082, 0.014);
  });
  // Alternating edge tape under the left partition. No guessed second row of chairs.
  for (let i = 0; i < 42; i++)
    r.box(i % 2 ? "sun" : "iron", -2.262, 0.011, -3.913 + i * 0.176, 0.071, 0.014, 0.176);
  r.at(-2.27, 2.441, Q, () => {
    range(3, 0.414, (x, i) =>
      r.box(i === 1 ? "printBlue" : "printSepia", x, 1.801, 0.018, 0.381, 0.589, 0.022),
    );
  });
  r.box("cream", -2.272, 1.804, 2.441, 0.024, 0.762, 1.437);
  leafDoor(r, -2.217, -0.957, Q, "veneer", 0.985);
  r.box("merbau", -2.206, 1.455, 7.611, 0.202, 1.213, 2.133);
  r.box("greenCurtain", -2.091, 1.455, 7.611, 0.041, 1.037, 1.974);
  r.box("glass", -2.059, 1.455, 7.611, 0.017, 1.096, 2.038);
  // Shared partition with an unobstructed opening and clerestory.
  for (const [a, b] of [
    [-10.5, -7.819],
    [-6.546, 10.5],
  ] as const) {
    const z = (a + b) * 0.5;
    r.solid(dark, 2.3, 1.316, z, 0.151, 2.632, b - a);
    r.solid("frost", 2.3, 2.847, z, 0.051, 0.434, b - a);
    range(Math.ceil((b - a) / 1.376), (b - a) / Math.ceil((b - a) / 1.376), (u) =>
      r.box("iron", 2.3, 2.861, z + u, 0.075, 0.455, 0.041),
    );
  }
  r.solid(dark, 2.3, 2.672, -7.1825, 0.162, 0.812, 1.273);
  for (const z of [-7.816, -6.549]) r.solid("oak", 2.3, 1.117, z, 0.185, 2.235, 0.079);
  leafDoor(r, 2.881, -7.807, rad(-4), "oak", 1.113);
  leafDoor(r, 2.162, -5.018, -Q, "oak", 1.027);
  waiting(r, 1.821, 5.162, 6, false);
  waiting(r, 1.821, 1.409, 6, false);
  waiting(r, 1.821, -2.163, 4, true);
  r.box("ivory", 2.181, 1.716, -3.427, 0.053, 0.767, 0.656);
  r.box("printBlue", 2.15, 1.703, -3.427, 0.033, 0.696, 0.593);
  for (const z of [1.423, 5.205, -2.163, -8.922]) {
    r.box("ivory", 2.201, 1.684, z, 0.029, 0.778, 1.924);
    range(4, 0.409, (v, i) =>
      r.box(i === 2 ? "printBlue" : "printSun", 2.18, 1.715, z + v, 0.011, 0.575, 0.367),
    );
  }
  caseRow(r, -4.461, -7.233, 5, Q);
  // The return projects past the end of the partition. Leave the cross-aisle
  // to the cases open opposite the teaching room and the desk.
  caseRow(r, -1.781, -5.042, 1, Q);
  r.box("merbau", -1.781, 1.328, -4.486, 0.492, 2.657, 0.041);
  r.box("lamp", -1.535, 1.517, -4.473, 0.034, 2.163, 0.025);
  r.box("warm", -1.781, 2.567, -4.458, 0.462, 0.179, 0.019);
  // Thin illuminated mullions and warm display strips on the public side.
  for (const x of [-1.979, -1.583]) {
    for (let j = 0; j < 12; j++) {
      const y = 0.689 + j * 0.14;
      r.box("lamp", x, y, -4.462, 0.012, 0.107, 0.014);
      r.box("warm", x + 0.014, y + 0.047, -4.462, 0.032, 0.012, 0.013);
    }
  }
  // The edge is stepped, with four illuminated shelves just visible
  // to the left of the dark end panel when viewed along the corridor.
  r.at(-2.076, -4.423, 0, () => {
    r.barrier(0, 0.105, 0.302, 0.211, 0, false, 2.666);
    r.box("merbau", 0, 1.372, 0.006, 0.302, 2.634, 0.033);
    r.box("merbau", 0, 0.307, 0.097, 0.303, 0.614, 0.219);
    r.box("warm", 0, 2.551, 0.208, 0.302, 0.17, 0.021);
    for (const side of [-1, 1]) {
      r.box("merbau", 0.151 * side, 1.357, 0.109, 0.025, 2.65, 0.231);
      r.box("lamp", 0.151 * side, 1.562, 0.227, 0.022, 1.777, 0.02);
    }
    range(4, 0.443, (v, j) => {
      const y = 1.343 + v;
      r.box("silver", 0, y, 0.1, 0.302, 0.032, 0.221);
      r.box("glass", 0, y + 0.223, 0.213, 0.28, 0.404, 0.02);
      r.box("lamp", 0, y + 0.411, 0.166, 0.268, 0.022, 0.023);
      r.round("glass", 0, y + 0.129, 0.105, 0.12, 0.205);
      r.round(j % 2 ? "ochre" : "merbau", 0, y + 0.098, 0.105, 0.106, 0.094);
      r.round("steel", 0, y + 0.243, 0.105, 0.101, 0.028);
      r.box("maple", 0, y + 0.075, 0.181, 0.11, 0.071, 0.015, 0, 0.27);
    });
  });
  range(72, 0.073, (u, i) =>
    r.box("greenCurtain", -4.668 + Math.sin(i) * 0.022, 2.882, -7.233 + u, 0.083, 0.388, 0.089),
  );
  r.box("steel", -4.615, 3.036, -7.233, 0.061, 0.054, 5.352);
  caseRow(r, -3.346, -4.321, 2, H);
  pleats(r, -3.494, -4.096, 2.419, "greenCurtain", H);
  alcove(r);
  // Register both positions to the same exit (51° at VT115 and −12° at VT117).
  // The original walk starts remain independent of the optical centre.
  if (id === "134") {
    // Keep the walking start. Fit the survey lens simultaneously to the
    // service window, timber leaf and grey exit (-76°, +14°, +51°).
    r.entry(-0.831, 7.612, rad(7));
    r.station("VT115", -0.5762, 6.49805, rad(7.771));
  }
  if (id === "135") {
    // Register the reverse view using the existing door jambs and the
    // lit shelves below the green pelmet. Preserve every walking leg.
    r.entry(5.137, -4.813, H + 0.172);
    r.station("VT116", 5.137, -6.426, -H + 0.261);
  }
  if (id === "136") r.station("VT117", -0.542, -4.517, rad(-12));
  return r;
}
