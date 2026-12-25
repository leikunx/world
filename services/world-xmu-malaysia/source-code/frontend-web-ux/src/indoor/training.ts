import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { edge, room, glass } from "./room";
import { pleats, brightWindows, pinLights, glazedDoor } from "./teaching";
import { poolFromCardio } from "./pool-gallery";
import { leafDoor } from "./elements";

function ceilingLamps(r: Layout) {
  range(Math.round(r.depth / 2.61), 2.54, (z) => pinLights(r, z, Math.round(r.width / 2.56), 2.49));
  r.box("vent", 0.245, r.height - 0.019, 0.707, 0.697, 0.047, 0.722);
}
function mirror(r: Layout) {
  const w = r.width,
    z = -r.depth / 2 + 0.045,
    h = r.height - 0.238;
  r.solid("mirrorWall", 0, 0.127 + h / 2, z, w - 0.05, h, 0.03);
  for (const y of [0.069, h + 0.182]) r.box("iron", 0, y, z + 0.022, w, 0.11, 0.071);
  const n = Math.max(1, Math.round(w / 1.51));
  range(n + 1, w / n, (x) => r.box("steel", x, h / 2 + 0.139, z + 0.021, 0.008, h, 0.01));
}
function padded(r: Layout, x: number, z: number, yaw: number, raised = false) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 0.56, 1.495, 0, false, raised ? 0.95 : 0.463);
    for (const s of [-1, 1]) {
      r.box("iron", 0, 0.049, s * 0.546, 0.55, 0.062, 0.074);
      r.box("steel", 0, 0.205, s * 0.524, 0.078, 0.339, 0.075, 0, s * 0.25);
    }
    r.box("silver", 0, 0.324, 0, 0.099, 0.08, 1.32);
    r.box("black", 0, 0.428, 0.43, 0.359, 0.124, 0.481);
    r.box(
      "graphite",
      0,
      raised ? 0.712 : 0.428,
      raised ? -0.146 : -0.27,
      0.367,
      0.123,
      0.892,
      0,
      raised ? 0.836 : 0,
    );
  });
}
function barbell(r: Layout, x: number, y: number, z: number, wide: boolean) {
  const w = wide ? 2.07 : 0.358;
  r.round("chrome", x, y, z, 0.032, w, 0, Q);
  for (const s of [-1, 1]) {
    const u = x + s * w * 0.387;
    r.round("black", u, y, z, wide ? 0.354 : 0.136, wide ? 0.117 : 0.08, 0, Q);
    r.round("steel", u + s * 0.027, y, z, wide ? 0.18 : 0.09, wide ? 0.086 : 0.043, 0, Q);
    r.round("chrome", u + s * 0.044, y, z, 0.037, wide ? 0.063 : 0.05, 0, Q);
  }
}
function rack(r: Layout, x: number, z: number) {
  r.at(x, z, 0, () => {
    r.barrier(0, 0, 1.786, 1.416, 0, false, 2.427);
    for (const s of [-1, 1]) {
      r.box("steel", s * 0.705, 0.084, 0, 0.123, 0.138, 1.615);
      for (const t of [-1, 1]) {
        r.box("iron", s * 0.705, 1.191, t * 0.579, 0.128, 2.368, 0.128);
        r.box("silver", s * 0.705, 1.12, t * 0.579 + 0.068, 0.066, 2.098, 0.014);
        range(17, 0.114, (y) =>
          r.round("black", s * 0.705, 1.12 + y, t * 0.579 + 0.077, 0.027, 0.008, Q),
        );
      }
      r.box("graphite", s * 0.707, 2.314, 0, 0.147, 0.134, 1.381);
      r.box("black", 0, 2.302, s * 0.579, 1.574, 0.122, 0.076);
      r.box("steel", s * 0.637, 1.127, 0.581, 0.21, 0.069, 0.159);
    }
    barbell(r, 0, 1.215, 0.566, true);
    padded(r, 0, 0.075, 0);
  });
}
function platePress(r: Layout, x: number, z: number) {
  r.at(x, z, H, () => {
    r.barrier(0, 0, 1.547, 2.161, 0, false, 1.767);
    for (const s of [-1, 1]) {
      const a = s * 0.401;
      r.box("silver", a, 0.103, 0, 0.112, 0.137, 2.313);
      r.box("steel", a, 0.918, 0.182, 0.103, 2.134, 0.115, 0, 0.728);
      r.box("silver", a, 0.847, 0.791, 0.109, 1.389, 0.112, 0, -0.339);
      r.round("chrome", a * 1.581, 1.045, 0.322, 0.066, 0.773, 0, Q);
      for (const t of [1.37, 1.58, 1.79])
        r.round("amaranth", a * t, 1.045, 0.322, 0.478, 0.072, 0, Q);
    }
    r.box("black", 0, 1.158, 0.38, 0.717, 0.565, 0.053, 0, 0.791);
    r.box("graphite", 0, 0.423, -0.722, 0.559, 0.821, 0.14, 0, -0.492);
    r.box("black", 0, 0.25, -0.384, 0.56, 0.111, 0.443, 0, 0.15);
  });
}
function strength() {
  const r = new Layout("152", 25.8, 9.82, 3.42, 1.43);
  room(r, "trainingMat", "plain", ["left", "back", "front"]);
  ceilingLamps(r);
  mirror(r);
  edge(r, "back", (w) => brightWindows(r, w, 7, true));
  edge(r, "left", (w) => {
    glass(r, 0, 0, w);
    pleats(r, 0, 0.135, w - 0.1, "greenCurtain");
  });
  glazedDoor(r, 12.801, 3.091, -Q);
  for (const x of [-10.1, -6.78, -3.46, 0.723, 4.047]) rack(r, x, -3.244);
  for (const x of [-9.321, -5.418, -1.72, 2.112, 5.824]) padded(r, x, 1.293, Q, x !== 5.824);
  for (const x of [-8.647, 1.345, 5.144, 8.997]) platePress(r, x, 3.444);
  r.solid("steel", -5.995, 0.333, 3.713, 0.631, 0.666, 1.707);
  range(8, 0.474, (x) => {
    const v = x - 1.929;
    for (const h of [0.397, 0.735]) barbell(r, v, h, 3.879, false);
  });
  r.solid("iron", -1.929, 0.289, 3.879, 3.962, 0.563, 0.484);
  r.box("steel", -1.929, 0.65, 3.879, 3.962, 0.086, 0.398);
  r.pillar("chalk", 7.558, -3.769, 0.49);
  r.station("VT143", 0.076, 0.229, rad(98));
  return r;
}
function cardioMachine(r: Layout, x: number, z: number, yaw: number, bike: boolean) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 0.928, 2.016, 0, false, 1.519);
    if (bike) {
      r.box("steel", 0, 0.132, 0.012, 0.231, 0.141, 1.835);
      r.round("iron", 0, 0.491, -0.434, 0.729, 0.19, 0, Q);
      r.round("steel", 0, 0.482, -0.432, 0.428, 0.219, 0, Q);
      r.box("silver", 0, 0.611, 0.325, 0.133, 1.109, 0.104, 0, 0.17);
      r.oval("black", 0, 1.141, 0.407, 0.454, 0.138, 0.349);
      for (const s of [-1, 1]) {
        r.box("black", s * 0.177, 0.501, 0.073, 0.149, 0.048, 0.791, 0, s * 0.342);
        r.box("graphite", s * 0.207, 1.027, -0.401, 0.07, 1.212, 0.07, 0, s * 0.241);
      }
    } else {
      r.box("rubber", 0, 0.132, 0, 0.856, 0.234, 1.983);
      r.box("graphite", 0, 0.259, 0.091, 0.692, 0.023, 1.744);
      r.box("iron", 0, 0.347, -0.805, 0.898, 0.163, 0.435, 0, 0.221);
    }
    for (const s of [-1, 1]) {
      r.box("steel", s * 0.394, 0.866, -0.638, 0.084, 1.217, 0.114, 0, -0.135);
      r.box("black", s * 0.393, 1.088, -0.353, 0.063, 0.094, 0.751, 0, 0.082);
      r.box("silver", s * 0.425, 0.258, 0.066, 0.054, 0.078, 1.796);
    }
    r.box("graphite", 0, 1.422, -0.669, 0.854, 0.367, 0.196, 0, -0.516);
    r.box("screen", 0, 1.461, -0.577, 0.444, 0.169, 0.021, 0, -0.516);
    for (const s of [-1, 1])
      r.box("blueTape", s * 0.335, 1.43, -0.561, 0.107, 0.16, 0.018, 0, -0.516);
    r.round("redCloth", 0, 1.297, -0.466, 0.064, 0.021, Q - 0.516);
  });
}
// In VT144 the door separates a high stepper from the treadmills.
// These machines are visible through the glazing from VT141 as well.
function stepper(r: Layout, x: number, z: number) {
  r.at(x, z, Q, () => {
    r.barrier(0, 0, 0.991, 1.923, 0, false, 2.044);
    for (const side of [-1, 1]) {
      r.box("graphite", side * 0.408, 0.744, 0, 0.154, 1.21, 1.548, 0, -0.51);
      r.round("black", side * 0.408, 0.516, 0.396, 0.439, 0.191, 0, Q);
      r.box("iron", side * 0.403, 1.254, 0.249, 0.057, 1.266, 0.068, 0, -0.194);
      r.box("rubber", side * 0.403, 1.777, -0.139, 0.069, 0.066, 1.023, 0, 0.15);
    }
    r.box("iron", 0, 1.44, -0.773, 0.136, 1.423, 0.128);
    r.box("graphite", 0, 2.082, -0.758, 0.576, 0.386, 0.121, 0, -0.31);
    r.box("screen", 0, 2.095, -0.687, 0.473, 0.256, 0.031, 0, -0.31);
    for (let k = 0; k < 5; k++)
      r.box("rubber", 0, 0.339 + k * 0.193, 0.601 - k * 0.251, 0.721, 0.173, 0.268);
  });
}
function cardio() {
  const r = new Layout("153", 10.8, 21, 3.611, 1.417);
  r.floor("polishedTile", 0, 0, 10.8, 21);
  range(5, 4.197, (z) => r.box("honeyOak", 0, 0.004, z, 10.8, 0.008, 2.974));
  r.box("chalk", 0, r.height + 0.062, 0, 10.8, 0.124, 21);
  ceilingLamps(r);
  mirror(r);
  for (const s of [-1, 1]) {
    if (s > 0) edge(r, "right", (w) => brightWindows(r, w, 6, true));
    for (const z of s > 0 ? [-5.914, 1.623, 8.327] : [-5.03, 1.623, 8.327])
      r.solid("chalk", 4.866 * s, 1.8, z, 0.84, 3.6, 0.614);
    for (const z of [-8.784, -7.42, -4.625, -3.176, -1.727, -0.278, 2.824, 4.158, 5.492, 6.826]) {
      if (s < 0 && z === -7.42) continue;
      if (s < 0 && z === -8.784) stepper(r, -3.61, z);
      else cardioMachine(r, s * 3.606, z, -s * Q, s < 0 && z > 0);
    }
  }
  edge(r, "back", (w) => brightWindows(r, w, 4, true));
  // The entrance and curtain meet a glazed side screen.
  poolFromCardio(r);
  padded(r, -0.842, -8.603, 0);
  padded(r, 0.734, -8.603, 0);
  r.station("VT144", 0.046, -5.983, rad(6));
  return r;
}
function table(r: Layout, x: number, z: number, yaw = 0) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 1.524, 2.742, 0, false, 0.918);
    for (const sign of [-1, 1]) {
      r.box("#1d345c", 0, 0.747, sign * 0.69, 1.521, 0.039, 1.359);
      r.box("chalk", sign * 0.748, 0.768, 0, 0.018, 0.003, 2.734);
      r.box("chalk", 0, 0.768, sign * 1.352, 1.504, 0.003, 0.019);
      r.box("black", sign * 0.604, 0.528, 0, 0.049, 0.041, 1.99);
      for (const t of [-1, 1]) {
        r.box("iron", sign * 0.604, 0.396, t * 0.789, 0.048, 0.697, 0.045);
        r.round("black", sign * 0.604, 0.073, t * 0.789, 0.114, 0.051, 0, Q);
        r.box("iron", sign * 0.604, 0.319, t * 0.626, 0.043, 0.68, 0.042, 0, -t * 0.625);
      }
      r.round("black", sign * 0.861, 0.828, 0, 0.026, 0.218);
    }
    r.box("chalk", 0, 0.768, 0, 0.007, 0.003, 2.721);
    r.box("mesh", 0, 0.842, 0, 1.721, 0.145, 0.009);
    r.box("ivory", 0, 0.921, 0, 1.73, 0.012, 0.009);
  });
}
function pingPong() {
  const r = new Layout("154", 10.7, 14.2, 3.65, 1.499);
  room(r, "porcelainWhite", "grid", ["back"]);
  edge(r, "back", (w) => {
    glass(r, 0, 0, w, 3.65);
    r.box("denim", 0, 1.518, -2.061, w + 7.35, 3.67, 0.09);
    glazedDoor(r, -1.018, 0.111, 0, 2.263);
    for (const s of [-1, 1]) pleats(r, s * 3.575, 0.171, 2.077, "greenCurtain");
  });
  r.solid("chalk", -2.968, 1.826, -2.689, 4.864, 3.652, 8.856);
  r.box("base", -2.968, 0.083, 1.742, 4.889, 0.153, 0.019);
  pleats(r, 3.836, -0.764, 1.625, "greenCurtain");
  r.box("steel", 2.431, 3.558, -0.764, 5.787, 0.058, 0.086);
  range(5, 2.831, (z) => range(3, 3.072, (x) => r.box("lamp", x, 3.579, z, 0.258, 0.021, 1.114)));
  table(r, 1.901, -3.419);
  table(r, 2.366, 3.679, Q);
  table(r, -2.817, 4.412, Q);
  leafDoor(r, 2.123, -7.009, 0, "base", 1.351, true);
  r.solid("navy", -0.239, 0.781, -5.334, 0.327, 1.511, 1.712);
  r.solid("graphite", 4.976, 0.878, -5.842, 0.439, 1.743, 1.437);
  r.station("VT145", 1.827, 0.865, rad(1.2));
  return r;
}
function yoga() {
  const r = new Layout("156", 15.74, 13.38, 3.09, 1.386);
  r.floor("lacqueredWood", 0, 0, r.width, r.depth);
  r.box("ivory", 0, 3.14, 0, r.width, 0.1, r.depth);
  ceilingLamps(r);
  mirror(r);
  edge(r, "back", (w) => r.solid("chalk", 0, 1.547, -0.053, w, 3.094, 0.11));
  edge(r, "right", (w) => r.solid("chalk", 0, 1.547, -0.053, w, 3.094, 0.11));
  edge(r, "left", (w) => {
    glass(r, 0, 0, w);
    for (const [x, span] of [
      [-4.689, 3.91],
      [3.582, 6.15],
    ] as const)
      pleats(r, x, 0.115, span, "greenCurtain");
    glazedDoor(r, -1.098, 0.113, 0, 2.281);
  });
  for (const x of [-6.794, 3.619]) r.pillar("ivory", x, 2.389, 0.636);
  range(11, 0.494, (x) => {
    r.barrier(x - 3.181, 6.139, 0.469, 0.551, 0, false, 0.843);
    r.box("limeSeat", x - 3.181, 0.457, 6.087, 0.477, 0.05, 0.466);
    r.box("limeSeat", x - 3.181, 0.663, 6.297, 0.477, 0.414, 0.058, 0, 0.125);
    for (const side of [-1, 1])
      r.box("iron", x - 3.181 + side * 0.178, 0.215, 6.149, 0.035, 0.43, 0.036);
  });
  range(5, 0.995, (z) => r.solid("steel", 7.361, 0.72, 3.342 + z, 0.277, 1.44, 0.974));
  r.station("VT148", -3.172, -1.939, rad(31));
  return r;
}
export function trainingRoom(id: string) {
  switch (id) {
    case "152":
      return strength();
    case "153":
      return cardio();
    case "154":
      return pingPong();
    case "156":
      return yoga();
    default:
      throw Error(id);
  }
}
