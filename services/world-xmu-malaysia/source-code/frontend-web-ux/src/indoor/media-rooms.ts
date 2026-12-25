import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { chair, desk, monitor } from "./furniture";
import { board, lectern, pleats } from "./teaching";
import { exitDoor, firePoint, studio } from "./studio-fixtures";
import { room } from "./room";
import { leafDoor, speaker } from "./elements";

function allInOne(r: Layout, x: number, z: number, a = 0, h = 0.762) {
  r.at(
    x,
    z,
    a,
    () => {
      r.box("silver", 0, 0.014, 0, 0.193, 0.024, 0.144);
      r.box("silver", 0, 0.104, -0.064, 0.114, 0.194, 0.026, 0, -0.263);
      r.box("chrome", 0, 0.267, -0.015, 0.549, 0.366, 0.041, 0, -0.06);
      r.box("black", 0, 0.286, 0.009, 0.545, 0.311, 0.024, 0, -0.06);
      r.box("screen", 0, 0.286, 0.024, 0.522, 0.288, 0.012, 0, -0.06);
      r.box("chalk", 0, 0.019, 0.223, 0.387, 0.02, 0.13);
      r.oval("ivory", 0.253, 0.024, 0.205, 0.058, 0.045, 0.109);
    },
    h,
  );
}
function clock(r: Layout, x: number, y: number, z: number) {
  r.round("iron", x, y, z, 0.43, 0.061, Q);
  r.round("chalk", x, y, z + 0.039, 0.371, 0.019, Q);
  for (let i = 0; i < 12; i++) {
    const a = (i * H) / 6;
    r.box(
      "iron",
      x + 0.157 * Math.sin(a),
      y + 0.157 * Math.cos(a),
      z + 0.053,
      0.014,
      0.039,
      0.011,
      0,
      0,
      -a,
    );
  }
  r.box("black", x + 0.033, y + 0.021, z + 0.06, 0.099, 0.014, 0.008, 0, 0, 0.524);
  r.box("black", x - 0.04, y + 0.046, z + 0.065, 0.137, 0.009, 0.009, 0, 0, -0.865);
}
function pc() {
  const r = studio("123", 10.816, 12.324, { right: 4 }, "porcelainWhite");
  range(4, r.depth / 4, (u) => pleats(r, 5.155, u, 2.056, "tanCurtain", -Q));
  board(r, -1.471, -6.091, 3.188, 1.383, 1.716);
  clock(r, 1.048, 2.672, -6.097);
  lectern(r, 0.984, -5.157, "putty", "base");
  speaker(r, 2.911, 2.637, 6.023, H);
  exitDoor(r, "left", 3.476);
  r.solid("chalk", -0.473, r.height / 2, 5.831, 0.512, r.height, 0.668);
  for (const s of [-1, 1]) {
    range(3, 1.227, (u) => {
      const x = s * 2.582 + u;
      desk(r, x, -3.522, 1.218, 0.747, "beech");
      monitor(r, x, -3.647);
      chair(r, x, -2.856, 0, "putty", "iron");
      r.box("beech", x + 0.412, 0.383, -3.529, 0.237, 0.704, 0.664);
      r.box("rubber", x + 0.427, 0.281, -3.174, 0.177, 0.439, 0.046);
      r.box("beech", x - 0.578, 0.384, -3.527, 0.059, 0.751, 0.707);
    });
    for (const z of [-0.247, 1.702, 3.651]) {
      desk(r, s * 2.578, z, 3.751, 0.827, "putty", 0, true);
      range(4, 0.929, (u) => {
        const x = s * 2.578 + u;
        r.box("base", x, 0.356, z - 0.326, 0.917, 0.657, 0.045);
        monitor(r, x, z - 0.092);
        chair(r, x, z + 0.745, 0, "graphite", "iron");
      });
    }
  }
  r.station("VT097", 0.293, -1.334, 0);
  return r;
}
function partitioned() {
  const r = studio("124", 10.83, 12.105, { back: 4 }, "porcelainWhite");
  range(4, r.width / 4, (x) => {
    for (const side of [-1, 1]) pleats(r, x + side * 0.587, 5.851, 1.044, "#d0c6b9", H);
  });
  for (const s of [-1, 1]) {
    exitDoor(r, s > 0 ? "right" : "left", s * -3.966);
    r.solid("chalk", 5.143 * s, 1.776, -2.814, 0.562, 3.552, 0.651);
    for (const z of [-0.641, 2.745]) {
      const x = 3.837 * s;
      for (const u of [-1, 1])
        r.at(x, z, -s * Q, () => {
          const k = u * 0.693;
          desk(r, k, 0, 1.375, 0.72, "birch", 0, true);
          r.solid("base", k, 0.661, -0.389, 1.376, 1.322, 0.048);
          r.box("silver", k, 1.32, -0.389, 1.382, 0.031, 0.061);
          allInOne(r, k, -0.089);
          chair(r, k, 0.688, 0, "mesh", "chrome", true);
        });
    }
  }
  for (const s of [-1, 1])
    r.at(s * 0.712, 1.269, s * H + rad(-s * 14), () => {
      desk(r, 0, 0, 1.447, 0.821, "birch", 0, true);
      r.solid("birch", 0, 0.647, -0.447, 1.457, 1.293, 0.042);
      r.box("base", 0, 1.348, -0.447, 1.475, 0.211, 0.052);
      allInOne(r, 0.047, -0.091);
      chair(r, 0, 0.747, 0, "graphite", "chrome", true);
    });
  // The low dividers return towards the window, where a second pair
  // of workstations is visible above them. Do not close the teaching aisle.
  r.solid("base", 2.091, 0.556, 1.419, 1.243, 1.112, 0.053);
  r.box("silver", 2.091, 1.121, 1.419, 1.258, 0.026, 0.058);
  for (const x of [0.653, 2.021]) {
    desk(r, x, 4.269, 1.365, 0.73, "birch", H, true);
    allInOne(r, x, 4.36, H);
    r.box("silver", x, 0.877, 4.328, 0.549, 0.05, 0.026);
    chair(r, x, 3.606, H, "mesh", "chrome", true);
    r.solid("base", x, 0.592, 4.659, 1.369, 1.184, 0.049);
    r.box("silver", x, 1.188, 4.659, 1.369, 0.023, 0.062);
  }
  board(r, -0.287, -5.991, 3.978, 1.45, 1.734);
  r.box("putty", -0.278, 2.945, -5.939, 4.47, 0.157, 0.231);
  r.box("iron", -0.278, 2.865, -5.867, 4.318, 0.032, 0.062);
  r.at(
    -2.083,
    -4.624,
    0,
    () => {
      lectern(r, 0, 0, "putty", "graphiteBlue", 1.137);
      allInOne(r, -0.12, 0.071, H, 1.132);
    },
    0.067,
  );
  for (const side of [-1, 1])
    for (const end of [-1, 1])
      r.round("rubber", -2.083 + side * 0.41, 0.046, -4.624 + end * 0.217, 0.093, 0.061, 0, Q);
  firePoint(r, -2.812, -5.953);
  r.station("VT098", -0.263, -3.293, rad(4));
  return r;
}
function stand(r: Layout, x: number, z: number, height: number, yaw: number, spread = 0.428) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, spread * 1.65, spread * 1.65, 0, true, height + 0.183);
    r.round("black", 0, height * 0.5 + 0.077, 0, 0.03, height - 0.101);
    r.round("rubber", 0, height * 0.564, 0, 0.05, 0.084);
    for (let j = 0; j < 3; j++) {
      r.at(0, 0, (j * 2 * H) / 3, () => {
        r.box(
          "iron",
          0,
          0.228,
          spread * 0.5,
          0.025,
          0.029,
          Math.hypot(0.398, spread),
          0,
          Math.atan2(0.398, spread),
        );
        r.round("rubber", 0, 0.028, spread, 0.051, 0.056);
      });
    }
  });
}
function cyc(r: Layout, x: number, z: number, width: number, height: number, extend: number) {
  // A continuous quarter-circle section between the hanging paper and floor.
  const R = 0.574;
  r.box("chalk", x, (height + R) / 2, z, width, height - R, 0.023);
  r.barrier(x, z + 0.19, width, 0.448, 0, false, height);
  const n = 18;
  range(n, 1, (_, i) => {
    const a = ((i + 0.5) * Q) / n;
    r.box(
      "chalk",
      x,
      R - R * Math.sin(a),
      z + R - R * Math.cos(a),
      width,
      2 * R * Math.tan(Q / n / 2) + 0.001,
      0.023,
      0,
      -a,
    );
  });
  r.box("chalk", x, 0.007, z + R + extend * 0.5, width, 0.012, extend);
  r.round("ivory", x, height, z, 0.117, width + 0.12, 0, Q);
}
function photo() {
  const r = studio("125", 6.989, 10.155, { back: 1 }, "broadloom", 3.088);
  cyc(r, 0, -4.683, 2.964, 2.806, 3.312);
  r.round("iron", 0, 2.893, -4.677, 0.07, 3.476, 0, Q);
  for (const s of [-1, 1]) {
    r.round("black", 1.638 * s, 1.462, -4.677, 0.054, 2.881);
    r.barrier(1.638 * s, -4.677, 0.106, 0.153);
  }
  stand(r, -1.861, -3.939, 2.269, 0);
  // The far corner holds the folded stands visible beside the sweep.
  for (const x of [2.523, 2.746]) {
    r.barrier(x, -4.819, 0.181, 0.196, 0, false, 1.209);
    r.round("black", x, 0.676, -4.819, 0.041, 1.293, -0.142);
    for (const s of [-1, 1])
      r.round("iron", x + 0.045 * s, 0.462, -4.789, 0.026, 0.934, -0.142, -s * 0.091);
    r.round("silver", x, 1.055, -4.87, 0.051, 0.068);
  }
  r.round("black", -1.861, 2.257, -3.876, 0.209, 0.38, Q);
  r.round("iron", -1.861, 2.249, -3.682, 0.36, 0.102, Q);
  for (const s of [-1, 1]) {
    r.at(2.429 * s, -0.283, -s * Q + rad(s * 21), () => {
      stand(r, 0, 0, 1.893, 0);
      r.box("graphite", 0, 1.878, 0.217, 0.822, 1.091, 0.31, 0, 0.193);
      r.box("chalk", 0, 1.847, 0.376, 0.765, 1.042, 0.019, 0, 0.193);
      r.round("black", 0, 1.885, -0.048, 0.221, 0.458, Q);
    });
  }
  stand(r, 0, 1.937, 1.542, 0, 0.552);
  r.box("black", 0, 1.597, 1.937, 0.294, 0.223, 0.157);
  r.round("iron", 0, 1.589, 1.782, 0.122, 0.219, Q);
  desk(r, 1.519, 2.667, 1.634, 0.731, "beech", H);
  allInOne(r, 1.543, 2.71, H);
  exitDoor(r, "back", 1.96);
  desk(r, -2.988, 2.88, 1.917, 0.85, "putty", Q);
  r.station("VT099", 0.146, -1.862, 0);
  return r;
}
function musicDesk(r: Layout, x: number, z: number, a: number) {
  r.at(x, z, a, () => {
    stand(r, 0, 0, 1.123, 0, 0.281);
    for (let j = 0; j < 7; j++) {
      const y = (j - 3) * 0.051;
      r.box("iron", 0, 1.143 + y, -y * 0.611, 0.521, 0.031, 0.016, 0, -0.548);
    }
    range(12, 0.046, (u) => r.box("iron", u, 1.143, 0, 0.024, 0.389, 0.018, 0, -0.548));
    r.box("black", 0, 0.992, 0.129, 0.554, 0.019, 0.079, 0, -0.548);
    stand(r, 0.061, -0.312, 1.757, 0, 0.224);
    r.box("iron", 0.078, 1.731, -0.221, 0.031, 0.025, 0.351, 0, 0.268);
    r.round("graphite", 0.079, 1.701, -0.084, 0.093, 0.185);
    r.round("iron", 0.079, 1.667, -0.015, 0.182, 0.011, Q);
    for (const s of [-1, 1])
      r.round("rubber", 0.071 + s * 0.104, 1.408, -0.191, 0.144, 0.064, 0, Q);
    range(10, H / 10, (t) =>
      r.box(
        "iron",
        0.071 + 0.122 * Math.sin(t),
        1.413 + 0.167 * Math.cos(t),
        -0.19,
        0.049,
        0.021,
        0.02,
        0,
        0,
        -t,
      ),
    );
  });
}
function sound() {
  const r = new Layout("126", 4.672, 8.269, 2.881, 1.369);
  room(r, "carpet", "grid", [], "slat");
  for (const s of [-1, 1]) {
    range(10, 0.817, (u) => r.box("oak", 2.293 * s, 1.437, u, 0.096, 2.832, 0.805));
  }
  r.barrier(-0.702, 0.021, 3.23, 0.169, 0, false, 2.878);
  r.solid("broadloom", 2.153, 1.441, 0.021, 0.377, 2.882, 0.166);
  r.solid("graphite", 1.42, 2.591, 0, 1.107, 0.578, 0.163);
  // Window, sill and lintel in the common wall. Recessed on both sides.
  r.box("broadloom", -0.702, 0.472, 0.017, 3.23, 0.944, 0.169);
  r.box("broadloom", -0.702, 2.578, 0.017, 3.23, 0.612, 0.169);
  for (const x of [-2.136, 0.642]) r.box("oak", x, 1.612, 0.019, 0.436, 1.371, 0.187);
  r.box("glass", -0.742, 1.624, 0.016, 2.369, 1.368, 0.022);
  r.box("birch", -0.714, 0.941, 0.017, 2.404, 0.052, 0.264);
  r.box("birch", -0.714, 2.296, 0.017, 2.404, 0.052, 0.254);
  leafDoor(r, 1.42, 0.117, 0, "birch", 1.02);
  desk(r, -0.663, -0.591, 2.091, 0.75, "putty", H);
  r.at(-0.636, -0.578, H, () => {
    monitor(r, 0, -0.039);
    r.box("exhibit", 0, 1.065, 0, 0.505, 0.285, 0.016, 0, -0.077);
    for (const s of [-1, 1]) speaker(r, s * 0.791, 1.026, 0);
  });
  for (const s of [-1, 1]) chair(r, -0.666 + s * 0.487, -1.314, H, "mesh", "chrome", true);
  r.solid("black", -2.178, 1.733, 1.647, 0.081, 0.729, 1.224);
  musicDesk(r, -1.062, 1.136, 0.129);
  musicDesk(r, -0.087, 1.231, -0.079);
  for (const s of [-1, 1]) {
    const back = s === 1;
    r.at(0, s * 3.961, back ? H : 0, () => {
      r.solid("graphite", 0, 1.396, 0, 3.851, 2.731, 0.103);
      range(16, 0.168, (u, i) =>
        range(back ? 6 : 11, 0.168, (v, j) => {
          const d = 0.041 + (0.156 * ((i * i + j * j * 3 + 13 * j) % 11)) / 11;
          r.box(
            back ? ((i + j * 5) % 9 === 7 ? "oak" : "base") : "putty",
            u,
            (back ? 0.771 : 1.498) + v,
            d * 0.5 + 0.059,
            0.157,
            0.157,
            d,
          );
        }),
      );
    });
  }
  leafDoor(r, 2.147, -3.012, -Q, "birch", 1.07);
  r.station("VT100", -0.441, 2.514, rad(7));
  r.station("VT101", -0.438, -2.341, -rad(14));
  return r;
}
export function mediaRoom(id: string) {
  switch (id) {
    case "123":
      return pc();
    case "124":
      return partitioned();
    case "125":
      return photo();
    case "126":
      return sound();
    default:
      throw Error(id);
  }
}
