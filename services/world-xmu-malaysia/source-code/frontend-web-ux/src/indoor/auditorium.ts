import { Layout, range, halfTurn as H, quarterTurn as Q, rad } from "./layout";
import { edge, wall } from "./room";
import { leafDoor } from "./elements";
const blue = "#245488",
  wood = "#ac6b3e";
function seat(r: Layout, x: number, z: number, h: number) {
  r.at(
    x,
    z,
    0,
    () => {
      r.box("iron", 0, 0.268, 0.078, 0.081, 0.535, 0.163);
      r.box("walnut", 0, 0.429, -0.016, 0.512, 0.073, 0.464);
      r.oval(blue, 0, 0.527, -0.041, 0.521, 0.182, 0.545);
      r.box(wood, 0, 0.719, 0.228, 0.538, 0.697, 0.079, 0, 0.156);
      r.box(blue, 0, 0.779, 0.158, 0.492, 0.522, 0.132, 0, 0.148);
      r.oval(blue, 0, 1.022, 0.199, 0.489, 0.128, 0.137);
      r.box("navy", 0, 0.722, 0.075, 0.441, 0.006, 0.02, 0, 0.149);
      r.box("iron", -0.286, 0.431, 0, 0.041, 0.547, 0.327);
      r.box("oak", -0.286, 0.697, -0.039, 0.064, 0.065, 0.432, 0, -0.083);
    },
    h,
  );
}
function seating(r: Layout) {
  // The stage and the two flights share actual horizontal treads. Each
  // transverse landing runs through both side aisles and the centre lane.
  r.floor("honeyOak", 0, -9.69, r.width, 11.62);
  range(5, 0.338, (v, i) => {
    const top = (i + 1) * 0.166,
      z = -3.035 + v;
    r.floor("oak", 0, z, r.width, 0.339, top);
    r.box("walnut", 0, top - 0.082, z - 0.164, r.width, 0.164, 0.011);
    r.box("maple", 0, top + 0.002, z - 0.142, r.width, 0.005, 0.036);
    for (const x of [-9.72, -0.462, 0.462, 9.72])
      r.box("warm", x, top - 0.095, z - 0.174, 0.064, 0.026, 0.01);
  });
  r.floor("oak", 0, -1.575, r.width, 1.23, 0.83);
  const rows = 16;
  const start = -0.96;
  for (let j = 0; j < rows; j++) {
    const y = 0.83 + 0.171 * j;
    const z = start + 0.46 + j * 0.92;
    r.floor("walnut", 0, z, r.width, 0.922, y);
    if (j) r.box("oak", 0, y - 0.083, z - 0.451, r.width, 0.172, 0.018);
    for (const side of [-1, 1]) {
      const u = 4.864 * side;
      r.barrier(u, z, 8.21, 0.622, 0, false, y + 1.053, y);
      range(14, 0.582, (t) => seat(r, u + t, z, y));
      r.box("maple", u + 4.071, y + 0.666, z, 0.059, 0.063, 0.425);
      for (const x of [0.725, 9.027]) {
        r.box("warm", x * side, y + 0.082, z - 0.213, 0.012, 0.037, 0.113);
        r.box("iron", x * side, y + 0.014, z - 0.214, 0.017, 0.024, 0.123);
      }
    }
  }
  r.floor("walnut", 0, 14.63, r.width, 1.74, 0.83 + 0.171 * 15);
}
function shell(r: Layout) {
  edge(r, "front", (w) => wall(r, w, "chalk"));
  r.barrier(0, -15.216, r.width, 0.446, 0, false, 10.16);
  edge(r, "back", (w) => wall(r, w, "merbau"));
  range(14, 1.496, (x, i) => {
    r.box(
      i % 2 ? "ivory" : "chalk",
      x,
      5.117,
      -15.331,
      1.477,
      10.199,
      0.335,
      0,
      0,
      i % 2 ? 0.027 : -0.027,
    );
    r.box("oak", x, 0.451, -15.083, 1.502, 0.902, 0.191);
    range(8, 0.847, (u) => r.box("putty", x, 5.229 + u, -15.138, 1.359, 0.032, 0.046, 0, 0, 0.418));
    r.box("warm", x, 9.348, -15.002, 1.149, 0.047, 0.225);
  });
  // Booth glazing at the back of the ascending stalls.
  for (const x of [-6.67, 0, 6.67]) {
    r.box("walnut", x, 6.31, 15.274, 5.84, 2.828, 0.43);
    r.box("screen", x, 6.32, 15.043, 5.418, 2.364, 0.045);
    range(5, 1.094, (u) => r.box("steel", x + u, 6.31, 14.982, 0.031, 2.421, 0.095));
    r.box("glass", x, 6.308, 14.986, 5.411, 2.33, 0.019);
    r.box("oak", x, 5.113, 14.919, 5.682, 0.154, 0.281);
  }
  for (const side of [-1, 1]) {
    r.at((side * r.width) / 2, 0, -side * Q, () => {
      wall(r, r.depth, "veneer");
      r.barrier(0, 0.118, r.depth, 0.244, 0, false, 10.75);
      range(11, 2.66, (x, i) => {
        r.box(
          i % 2 ? "oak" : "walnut",
          x,
          5.413,
          0.089,
          2.601,
          10.876,
          0.174,
          0,
          0,
          i % 2 ? 0.024 : -0.024,
        );
        r.box("birch", x, 5.435, 0.169, 2.156, 10.912, 0.097);
        r.box("warm", x + 1.2, 6.218, 0.233, 0.207, 6.449, 0.061);
        r.box("lamp", x + 1.17, 9.614, 0.221, 0.64, 0.215, 0.095);
        for (const s of [-1, 1])
          r.box("merbau", x + 1.209 + s * 0.172, 6.214, 0.292, 0.079, 6.526, 0.146);
      });
    });
    leafDoor(r, side * 9.894, -13.546, -side * Q, "walnut", 1.489, true);
    r.solid("black", side * 8.377, 0.335, -10.994, 1.413, 0.669, 0.681);
    r.round("iron", side * 8.377, 1.219, -10.994, 0.064, 1.328);
    r.box("black", side * 8.377, 2.266, -10.994, 0.733, 0.942, 0.536);
    for (const x of [2.693, 7.11]) {
      r.solid("black", x * side, 0.179, -4.495, 0.784, 0.358, 0.548);
      r.box("mesh", x * side, 0.307, -4.594, 0.732, 0.409, 0.038, 0, -0.721);
    }
  }
}
function overhead(r: Layout) {
  r.box("chalk", 0, 11.451, 0, 21.297, 0.108, r.depth);
  // Lighting bridges and shallow barrel-shaped acoustic clouds.
  range(12, 2.583, (z) => {
    range(16, 1.322, (x) => {
      const a = Math.atan(-0.026 * x);
      const y = 9.907 - 0.013 * x * x;
      r.box("ivory", x, y, z, 1.344 / Math.cos(a), 0.146, 2.414, 0, 0, a);
      r.box("putty", x, y - 0.138, z + 1.184, 1.344 / Math.cos(a), 0.174, 0.068, 0, 0, a);
      r.round("iron", x, y - 0.111, z, 0.239, 0.085);
      r.round(z < 0 ? "lamp" : "warm", x, y - 0.164, z, 0.194, 0.026);
    });
    if (z < 0)
      range(9, 2.135, (x) => r.round("lamp", x, 9.781 - 0.013 * x * x, z - 0.917, 0.118, 0.083));
  });
}
export function auditorium(id: string) {
  const r = new Layout(id, 21.16, 31, 11.45, 1.442);
  seating(r);
  shell(r);
  overhead(r);
  r.station("VT177", 0.021, -5.896, rad(54.1));
  r.station("VT178", 0.116, 4.687, H - 0.168, rad(-4), 0.83 + 6 * 0.171);
  return r;
}
