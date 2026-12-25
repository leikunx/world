import { washer } from "./washers";
import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { room, wall, windowWall, ceiling, edge } from "./room";
import { chair, lowCupboard } from "./furniture";
import { leafDoor } from "./elements";

const green = "#94cd73",
  light = "#d5edba",
  pale = "#ecebdc";
export function sleepingFrame(
  r: Layout,
  x: number,
  z: number,
  length: number,
  end: number,
  finish = green,
  sheet = "sage",
) {
  r.at(x, z, end, () => {
    r.barrier(0, 0, 0.986, length + 0.062, 0, false, 0.893);
    r.box(finish, 0, 0.351, 0, 0.965, 0.142, length);
    r.box("putty", 0, 0.195, 0, 0.918, 0.274, length - 0.036);
    range(2, 0.879, (u) => {
      r.box(finish, u, 0.255, 0, 0.057, 0.465, length);
      r.box(light, u, 0.216, 0, 0.059, 0.319, length - 0.09);
    });
    r.box(sheet, 0, 0.52, 0, 0.936, 0.214, length - 0.081);
    for (const s of [-1, 1]) {
      const v = (s * length) / 2;
      r.box(finish, 0, 0.334, v, 0.995, 0.662, 0.068);
      r.box(finish, 0, 0.986, v, 0.935, 0.123, 0.068);
      for (const u of [-0.431, 0.431]) {
        r.box(finish, u, 0.812, v, 0.138, 0.371, 0.067);
        r.round(finish, u, 0.982, v, 0.131, 0.069, Q);
      }
      range(4, 0.195, (u) => r.box(finish, u, 0.791, v, 0.144, 0.346, 0.064));
      r.box(finish, 0, 0.758, v, 0.92, 0.335, 0.016);
      for (const t of [-1, 1])
        r.box(sheet, 0, 0.569, t * (length / 2 - 0.059), 0.932, 0.083, 0.028);
    }
    // Lightly quilted, unoccupied mattresses.
    range(13, length / 14, (v) =>
      range(6, 0.137, (u) => {
        r.oval("base", u, 0.627, v, 0.013, 0.004, 0.016);
        for (const s of [-1, 1]) r.box("linen", u, 0.627, v, 0.132, 0.002, 0.002, s * 0.752);
      }),
    );
  });
}
function closet(r: Layout, z: number, front: boolean) {
  r.at(-1.499, z, Q, () => {
    r.solid(pale, 0, 1.091, 0, 1.032, 2.182, 0.611);
    for (const side of [-1, 1]) {
      const x = side * 0.249;
      r.box(front ? light : green, x, 1.318, 0.308, 0.494, 1.591, 0.025);
      r.box("steel", side * 0.041, 1.244, 0.345, 0.021, 0.229, 0.024);
    }
    for (const y of [0.163, 0.387]) {
      r.box(light, 0, y, 0.318, 0.994, 0.213, 0.04);
      r.box("silver", 0, y + 0.022, 0.36, 0.218, 0.027, 0.036);
    }
  });
}
function studyDesk(r: Layout) {
  r.at(-1.496, 0.219, Q, () => {
    r.solid(green, 0, 0.748, 0, 2.364, 0.052, 0.683);
    r.box(light, 0, 1.144, -0.272, 2.364, 0.801, 0.04);
    r.box(green, 0, 1.79, -0.17, 2.381, 0.059, 0.331);
    r.box(pale, 0, 1.429, -0.17, 2.374, 0.038, 0.33);
    for (const x of [-1.163, 0, 1.163]) {
      r.box(pale, x, 0.382, 0, 0.038, 0.749, 0.637);
      r.box(light, x, 1.249, -0.169, 0.041, 1.034, 0.332);
    }
    for (const s of [-1, 1]) {
      r.box(light, s * 0.366, 1.269, -0.168, 0.032, 1.008, 0.331);
      r.box(pale, s * 0.187, 1.111, -0.168, 0.342, 0.039, 0.331);
      r.box("ivory", s * 0.665, 0.928, -0.241, 0.188, 0.092, 0.038);
      r.box(green, s * 0.58, 0.623, 0.009, 1.101, 0.162, 0.539);
      r.box("steel", s * 0.58, 0.627, 0.301, 0.149, 0.018, 0.039);
      chair(r, s * 0.574, 0.531, 0, "black", "iron");
    }
  });
}
export function basin(r: Layout, x: number, z: number, width = 1.192) {
  r.at(x, z, 0, () => {
    r.solid("black", 0, 0.795, 0, width, 0.156, 0.598);
    r.box("graphite", 0, 0.874, 0, width, 0.018, 0.601);
    r.oval("chalk", 0, 0.89, 0.018, 0.684, 0.071, 0.432);
    r.oval("putty", 0, 0.919, 0.03, 0.514, 0.021, 0.303);
    r.round("iron", 0, 0.932, 0.026, 0.041, 0.005);
    r.round("chrome", 0, 0.972, -0.21, 0.047, 0.187);
    r.box("chrome", 0, 1.042, -0.137, 0.053, 0.046, 0.162);
    r.round("chrome", 0, 0.558, 0, 0.032, 0.348);
    r.round("steel", 0, 0.391, -0.149, 0.035, 0.322, Q);
    r.box("mirrorWall", 0, 1.56, -0.243, width, 1.284, 0.027);
    for (const side of [-1, 1])
      r.box("steel", (side * width) / 2, 1.554, -0.231, 0.022, 1.31, 0.031);
  });
}
export function cubicle(r: Layout, x: number, z: number, yaw: number) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 0.461, 0.75, 0, false, 0.837);
    r.oval("ivory", 0, 0.242, 0.056, 0.406, 0.459, 0.579);
    r.oval("chalk", 0, 0.451, 0.092, 0.438, 0.062, 0.553);
    r.oval("base", 0, 0.484, 0.103, 0.309, 0.018, 0.388);
    r.box("ivory", 0, 0.586, -0.231, 0.43, 0.509, 0.166);
    r.round("chrome", 0, 0.842, -0.21, 0.057, 0.009);
    r.oval("chalk", 0, 0.716, -0.12, 0.423, 0.516, 0.049, 0, -0.11);
    r.oval("base", 0, 0.741, -0.085, 0.323, 0.328, 0.034, 0, -0.118);
  });
}
export function shower(r: Layout, x: number, z: number, yaw = 0) {
  r.at(x, z, yaw, () => {
    r.box("ivory", 0.19, 1.816, 0.072, 0.322, 0.443, 0.133);
    r.round("silver", 0.171, 1.73, 0.146, 0.079, 0.061, Q);
    r.round("steel", -0.221, 1.78, 0.054, 0.022, 0.688);
    r.round("chrome", -0.22, 2.049, 0.153, 0.032, 0.247, Q);
    r.round("steel", -0.22, 2.034, 0.234, 0.121, 0.068, -0.57);
    r.round("putty", -0.22, 2.003, 0.256, 0.098, 0.022, -0.57);
    range(18, 0.042, (_y, i) => {
      const a = (H * (i + 0.5)) / 18;
      r.box(
        "silver",
        -0.036 + 0.184 * Math.cos(a),
        1.514 - 0.429 * Math.sin(a),
        0.113,
        0.017,
        0.084,
        0.018,
        0,
        0,
        Math.atan2(-0.184 * Math.sin(a), 0.429 * Math.cos(a)),
      );
    });
    r.box("vent", 0.091, 0.006, 0.292, 0.159, 0.011, 0.159);
  });
}
function washroom(r: Layout, d: boolean) {
  r.floor("porcelainWhite", 0, -3.104, 3.631, 2.392);
  r.at(0, -3.104, 0, () => ceiling(r, 3.631, 2.392, 2.71, "plain"));
  for (const s of [-1, 1]) {
    r.at(s * 1.815, -3.104, -s * Q, () => {
      if (s === -1 && d) {
        const opening = 1.432;
        const pier = 2.392 - opening;
        r.at(pier / 2, 0, 0, () => {
          r.solid("porcelain", 0, 0.478, 0, opening, 0.956, 0.099);
          r.solid("glass", 0, 1.693, 0, opening, 1.49, 0.028);
          r.solid("linen", 0, 2.567, 0, opening, 0.281, 0.112);
          r.box("day", 0, 1.656, -0.416, 3.15, 2.694, 0.044);
          // The two dark leaves and the narrow bright break continue
          // into the mirror, independently of the LY window.
          for (const x of [-0.342, 0.342]) {
            r.box("frost", x, 1.685, -0.018, 0.545, 1.328, 0.018);
            for (const edge of [-0.296, 0.296])
              r.box("iron", x + edge, 1.693, 0.032, 0.049, 1.416, 0.094);
            for (const y of [1.012, 2.37]) r.box("iron", x, y, 0.042, 0.639, 0.065, 0.106);
          }
          r.box("brick", 0, 1.671, -0.246, 0.284, 2.627, 0.074);
          for (const y of [1.122, 1.402, 1.682, 1.962, 2.242])
            r.box("steel", 0, y, -0.148, 1.534, 0.029, 0.031);
          r.box("base", 0, 2.414, 0.013, 1.421, 0.046, 0.042);
        });
        r.at(-opening / 2, 0, 0, () => wall(r, pier, "porcelain", 2.71));
        r.box("putty", pier / 2, 0.958, 0.047, opening, 0.042, 0.161);
      } else wall(r, 2.392, "porcelain", 2.71);
    });
    r.solid("porcelain", s * 1.172, 1.356, -1.906, 1.286, 2.712, 0.122);
    r.box("iron", s * 0.549, 1.137, -1.902, 0.056, 2.274, 0.157);
  }
  r.solid("putty", 0, 2.494, -1.904, 1.065, 0.451, 0.128);
  if (d) r.at(0, -4.3, 0, () => wall(r, 3.631, "porcelain", 2.71));
  else {
    // VT159 shows the narrow window straight through the passage.
    // VT160 puts a black basin and mirror beside it, opposite the door.
    r.at(1.052, -4.3, 0, () => wall(r, 1.526, "porcelain", 2.71));
    r.solid("chalk", -0.763, 0.491, -4.332, 2.108, 0.982, 0.102);
    r.solid("glass", -0.763, 1.763, -4.3, 2.108, 1.585, 0.022);
    r.solid("linen", -0.763, 2.628, -4.3, 2.116, 0.164, 0.09);
    r.box("ivory", -0.762, 1.014, -4.24, 2.107, 0.067, 0.181);
    for (const x of [-1.785, -1.08, -0.4, 0.266])
      r.box("charcoal", x, 1.803, -4.259, 0.059, 1.534, 0.087);
    for (const y of [1.066, 2.527]) r.box("charcoal", -0.762, y, -4.26, 2.113, 0.061, 0.088);
    for (const z of [-4.513, -4.483]) r.box("steel", -0.763, 1.237, z, 2.097, 0.049, 0.046);
    r.box("chalk", -0.759, 2.425, -4.195, 2.078, 0.182, 0.064);
    r.box("silver", 0.18, 1.86, -4.136, 0.009, 0.979, 0.011);
    r.round("base", 0.18, 1.372, -4.136, 0.035, 0.079);
    r.box("linen", -0.092, 2.513, -1.991, 0.947, 0.276, 0.162);
    r.box("steel", -0.092, 2.441, -2.075, 0.744, 0.051, 0.027);
    r.box("day", -0.751, 2.347, -7.854, 16.207, 7.82, 0.038);
    // Only a red roofline and window rhythm are distinguishable in
    // the distance. No assignment to a particular residence is made.
    // A low background plane closes the view when looking down from the
    // sill. These estimates have no walkable support or campus coordinates.
    const ground = -0.663;
    r.box("putty", -0.751, ground - 0.055, -6.101, 16.205, 0.11, 3.59);
    r.box("leaf", -0.751, ground + 0.013, -5.878, 16.198, 0.03, 0.476);
    r.box("putty", -0.751, ground + 0.018, -5.643, 16.193, 0.041, 0.048);
    for (const x of [-2.756, -1.31, 0.356, 1.837]) {
      const top = 1.438 + 0.061 * Math.cos(3 * x);
      r.box("linen", x, (top + ground - 0.01) / 2, -6.876, 1.239, top - ground + 0.01, 0.622);
      r.box("base", x, ground + 0.081, -6.549, 1.243, 0.162, 0.041);
      r.box("brick", x, top, -6.876, 1.41, 0.122, 0.75);
      range(3, 0.303, (u) =>
        range(7, 0.237, (y) => r.box("slate", x + u, top - 0.922 + y, -6.552, 0.117, 0.109, 0.023)),
      );
    }
  }
  r.solid("porcelain", 0.351, 1.351, -3.926, 0.104, 2.702, 0.741);
  r.solid("porcelain", 0.351, 1.351, -2.117, 0.104, 2.702, 0.421);
  r.solid("porcelain", 0.351, 2.478, -2.924, 0.114, 0.452, 1.264);
  for (const v of [-3.561, -2.344]) r.box("iron", 0.351, 1.154, v, 0.146, 2.308, 0.066);
  r.solid("ivory", 0.914, 1.138, -2.341, 1.112, 2.276, 0.058);
  r.round("chrome", 1.373, 1.065, -2.381, 0.087, 0.076, Q);
  // The room in VT160 is a shared wet area. A second glass divider
  // between shower and WC is not visible in the complete panorama.
  if (d) {
    basin(r, -0.791, -3.973, 1.933);
    r.box("porcelain", -0.794, 0.926, -4.191, 1.941, 0.084, 0.036);
    r.box("silver", -1.018, 0.724, -4.131, 0.139, 0.023, 0.178);
  } else r.at(-1.512, -3.315, Q, () => basin(r, 0, 0, 1.626));
  cubicle(r, 1.11, -3.927, 0);
  shower(r, 1.787, -2.796, -Q);
  if (!d) {
    // The cupboard end and wall return rise above the polished counter.
    r.box("chalk", -1.532, 0.813, -2.493, 0.562, 1.626, 0.047);
    r.barrier(-1.532, -2.493, 0.562, 0.047, 0, false, 1.626);
    r.box("ivory", -1.749, 1.446, -2.547, 0.042, 0.148, 0.129);
    r.box("steel", 1.473, 0.002, -2.598, 0.123, 0.008, 0.123);
    for (const offset of [-0.036, 0, 0.036])
      r.box("charcoal", 1.473 + offset, 0.006, -2.598, 0.008, 0.002, 0.08);
    // Rack visible above the WC on the end wall.
    for (const side of [-1, 1])
      r.round("silver", 1.108 + side * 0.372, 1.828, -4.148, 0.027, 0.307, Q);
    for (const dz of [0, 0.089, 0.178, 0.267])
      r.round("chrome", 1.108, 1.829, -4.279 + dz, 0.022, 0.798, 0, Q);
    return;
  }
  // Rack seen on the window side. Leave the space below it clear.
  for (const dz of [-0.15, 0.15]) r.round("silver", -1.469, 1.921, -2.745 + dz, 0.017, 0.539, 0, Q);
  for (const t of [-1, 1]) r.box("chrome", -1.45, 1.918, -2.745 + t * 0.164, 0.625, 0.018, 0.025);
}
function twin(id: string) {
  const d = id === "157";
  const r = new Layout(id, 3.63, 8.6, 2.91, 1.333);
  r.floor("porcelainWhite", 0, 1.196, 3.63, 6.208);
  r.at(0, 1.196, 0, () => ceiling(r, 3.63, 6.208, 2.91, "plain"));
  for (const s of [-1, 1]) r.at(s * 1.815, 1.196, -s * Q, () => wall(r, 6.208, pale));
  edge(r, "back", (w) => wall(r, w, pale));
  leafDoor(r, -0.162, 4.206, H, d ? "#887656" : "putty", 0.986);
  range(6, 0.124, (x) => {
    r.round("chrome", x - 0.162, 1.804, 4.125, 0.014, 0.067, Q);
    r.round("chrome", x - 0.162, 1.821, 4.093, 0.016, 0.044);
  });
  for (const z of [-0.791, d ? 2.332 : 1.262]) sleepingFrame(r, 1.271, z, 1.984, 0);
  lowCupboard(r, 1.281, d ? 0.77 : 2.729, d ? 1.047 : 0.767, 0.817, 0.926, green, -Q);
  // The flat end of the paired beds carries a tall panel, with storage beside it.
  closet(r, -1.391, false);
  closet(r, 1.997, false);
  studyDesk(r);
  lowCupboard(r, -1.514, 3.243, 1.244, 0.781, 0.512, green, Q);
  washroom(r, d);
  if (d) {
    r.station("VT157", 0.015, 2.157, H + 0.34);
    r.station("VT158", 0.647, -2.886, rad(53));
  } else {
    r.station("VT159", 0.11, 0.735, rad(87));
    r.station("VT160", 0.578, -2.956, rad(-98));
  }
  return r;
}
function laundry() {
  const r = new Layout("159", 3.617, 7.469, 2.739, 1.419);
  room(r, "porcelainWhite", "grid", ["front", "right"]);
  edge(r, "front", (w) => windowWall(r, w, r.height, 0.735));
  edge(r, "right", (w) => wall(r, w, "#ce6c8f"));
  for (let j = 0; j < 5; j++) washer(r, 1.328, -2.172 + j * 0.786, -Q);
  leafDoor(r, 1.74, 2.247, -Q, "walnut", 1.173);
  leafDoor(r, -0.394, 3.659, H, "base");
  r.solid("ivory", -1.391, 0.742, -1.161, 0.815, 0.067, 2.923);
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      r.box("iron", -1.391 + s * 0.342, 0.36, -1.161 + t * 1.362, 0.036, 0.717, 0.036);
  for (const x of [0.702, 1.761, 2.789]) {
    r.box("#d65084", -1.797, 1.647, x, 0.051, 0.731, 0.889);
    r.box("linen", -1.763, 1.647, x, 0.015, 0.683, 0.843);
    range(7, 0.065, (v) => r.box("slate", -1.751, 1.653 + v, x, 0.009, 0.013, 0.537));
  }
  r.solid("#db4784", 1.452, 0.626, 3.295, 0.634, 1.252, 0.689);
  r.box("iron", 1.452, 1.079, 2.934, 0.463, 0.264, 0.023);
  r.station("VT161", -0.063, 1.687, rad(-3));
  return r;
}
export function residence(id: string) {
  if (id === "159") return laundry();
  if (id === "157" || id === "158") return twin(id);
  throw Error(id);
}
