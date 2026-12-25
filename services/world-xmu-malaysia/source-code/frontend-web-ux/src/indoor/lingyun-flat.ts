// VT216 sees a writing unit through one opening and a bed through the
// next. These are sample bays. Their widths and relative offsets are estimates.
import { Layout, range, quarterTurn as Q, halfTurn as H } from "./layout";
import { downlights, stoneShader } from "./exchange";
import { chair, lounge, lowCupboard } from "./furniture";
import { leafDoor } from "./elements";
import { kitchen } from "./flat-kitchen";
import { pullHandle } from "./pantry";

export function airUnit(r: Layout, x: number, z: number, yaw: number, y = 2.458) {
  r.at(x, z, yaw, () => {
    r.box("ivory", 0, y, 0, 0.953, 0.299, 0.221);
    r.box("cream", 0, y + 0.045, 0.108, 0.929, 0.181, 0.044);
    r.box("graphite", 0, y - 0.084, 0.114, 0.829, 0.069, 0.014);
    for (const h of [-0.056, -0.084])
      r.box("silver", 0, y + h, 0.135, 0.828, 0.007, 0.048, 0, 0.274);
    r.box("mint", 0.402, y + 0.014, 0.136, 0.019, 0.009, 0.008);
  });
}
function shade(r: Layout, x: number, z: number, yaw: number, w: number, down: boolean) {
  r.at(x, z, yaw, () => {
    r.box("day", 0, 1.557, 0, w, 1.331, 0.047);
    for (const u of [0, 0.492, -0.492]) r.box("iron", w * u, 1.554, 0.058, 0.057, 1.392, 0.105);
    r.box("haze", 0, 0.967, 0.036, w - 0.059, 0.152, 0.021);
    range(14, w / 14, (u, j) =>
      r.oval("far", u, 1.039, 0.045, 0.163, 0.065 + 0.041 * Math.cos(j * 0.749), 0.017),
    );
    for (const y of [0.893, 2.198]) r.box("iron", 0, y, 0.038, w + 0.027, 0.051, 0.086);
    r.box("putty", 0, 0.856, 0.052, w + 0.061, 0.049, 0.184);
    r.round("iron", 0, 2.24, 0.119, 0.06, w + 0.215, 0, Q);
    if (down) {
      r.box("#494951", 0, 1.552, 0.139, w + 0.049, 1.354, 0.026);
      r.box("silver", 0, 0.878, 0.143, w + 0.063, 0.022, 0.036);
      r.round("base", w * 0.5 + 0.047, 1.578, 0.135, 0.007, 1.284);
    }
  });
}
function worktop(r: Layout, x: number, z: number, yaw: number) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 1.593, 0.651, 0, false, 2.011);
    r.box("walnut", 0, 0.778, 0, 1.59, 0.043, 0.651);
    r.box("birch", 0, 0.751, 0, 1.59, 0.015, 0.649);
    r.box("walnut", 0, 1.394, -0.299, 1.58, 1.296, 0.039);
    for (const u of [-0.771, 0.771]) r.box("oak", u, 1.052, -0.11, 0.036, 2.094, 0.415);
    for (const y of [1.367, 1.711, 2.081]) r.box("oak", 0, y, -0.121, 1.568, 0.021, 0.392);
    for (const u of [-0.153, 0.461]) r.box("walnut", u, 1.724, -0.133, 0.026, 0.688, 0.393);
    r.box("oak", -0.539, 0.414, 0.005, 0.452, 0.656, 0.607);
    range(3, 0.207, (v) => {
      r.box("walnut", -0.54, 0.427 + v, 0.32, 0.446, 0.2, 0.025);
      pullHandle(r, -0.54, 0.451 + v, 0.332, true);
    });
    r.box("oak", 0.572, 0.693, 0.029, 0.415, 0.142, 0.578);
    pullHandle(r, 0.591, 0.701, 0.321, true);
    chair(r, 0.049, 0.416, 0, "#353436", "oak");
    r.round("ivory", -0.326, 0.867, -0.019, 0.117, 0.124);
    r.round("putty", -0.326, 0.932, -0.019, 0.047, 0.004);
    r.box("linen", -0.107, 0.824, -0.05, 0.242, 0.055, 0.114);
    r.box("leather", -0.158, 0.818, 0.112, 0.134, 0.043, 0.083, 0.207);
    r.box("marineEnamel", 0.097, 0.812, 0.157, 0.156, 0.026, 0.103, -0.188);
    r.round("glass", 0.262, 0.894, -0.104, 0.082, 0.184);
  });
}
function sample(r: Layout, x: number, side: number, down: boolean) {
  const bed = x + side * 0.649;
  const closet = x - side * 0.883;
  shade(r, bed, -3.046, 0, 1.477, down);
  airUnit(r, bed + 0.107, -2.927, 0);
  r.solid("walnut", bed, 0.252, -1.885, 1.393, 0.267, 2.236);
  r.box("graphiteBlue", bed, 0.486, -1.861, 1.405, 0.226, 2.109);
  r.box("#595965", bed, 0.598, -1.861, 1.407, 0.032, 2.101);
  for (const s of [-1, 1]) {
    r.box("walnut", bed + s * 0.616, 0.208, -0.815, 0.094, 0.416, 0.113);
    r.box("walnut", bed + s * 0.616, 0.208, -2.891, 0.094, 0.416, 0.113);
  }
  range(12, 0.114, (u) => r.box("walnut", bed + u, 0.721, -2.912, 0.111, 0.674, 0.107));
  r.oval("#51525b", bed, 0.707, -2.502, 0.719, 0.189, 0.472, 0.012);
  r.box("linenGrey", bed - 0.09, 0.635, -1.184, 0.946, 0.054, 0.529, 0.032);
  range(8, 0.062, (v) =>
    r.oval("linenGrey", bed - 0.09, 0.661, -1.179 + v, 0.949, 0.023, 0.089, 0.034),
  );
  r.solid("oak", closet, 1.091, -2.64, 1.12, 2.182, 0.701);
  for (const s of [-1, 1]) {
    r.box("veneer", closet + s * 0.281, 1.116, -2.287, 0.55, 2.094, 0.04);
    pullHandle(r, closet + s * 0.046, 1.118, -2.262);
  }
  const night = bed - side * 0.832;
  r.solid("oak", night, 0.253, -2.611, 0.268, 0.507, 0.372);
  r.box("putty", night, 0.126, -2.417, 0.249, 0.197, 0.022);
  r.box("walnut", night, 0.343, -2.414, 0.247, 0.158, 0.021);
  r.box("brass", night, 0.134, -2.395, 0.113, 0.019, 0.016);
  for (const u of [-0.107, 0.107]) r.box("birch", night + u, 0.349, -2.409, 0.024, 0.192, 0.033);
  worktop(r, x - side * 1.181, -0.552, side * Q);
  // The short locker faces the foot of the bed, between the desk and
  // the open leaf. Keep the door swing and the full passage clear.
  const locker = side > 0 ? -1.491 : 3.262;
  r.solid("merbau", locker, 0.554, 0.627, 0.839, 1.038, 0.44);
  r.box("walnut", locker, 0.945, 0.388, 0.803, 0.217, 0.032);
  r.box("oak", locker, 1.094, 0.627, 0.869, 0.042, 0.469);
  for (const s of [-1, 1]) {
    r.box("walnut", locker + s * 0.203, 0.453, 0.388, 0.395, 0.741, 0.032);
    r.box("brass", locker + s * 0.045, 0.596, 0.349, 0.019, 0.139, 0.024);
    r.box("brass", locker + s * 0.225, 0.962, 0.349, 0.132, 0.014, 0.026);
    for (const x of [locker + s * 0.045, locker + s * 0.358])
      r.box("steel", x, 0.042, 0.411, 0.039, 0.084, 0.035);
  }
  r.box("warm", x, 2.716, -0.571, 0.135, 0.041, 1.36);
  r.box("silver", x, 2.75, -0.571, 0.165, 0.026, 1.384);
}
function openFrame(r: Layout, x: number, z: number, left: boolean) {
  const s = left ? -1 : 1;
  for (const t of [-1, 1]) r.box("base", x + t * 0.546, 1.103, z, 0.053, 2.206, 0.168);
  r.box("putty", x, 2.219, z, 1.142, 0.068, 0.165);
  r.solid("linen", x, 2.508, z, 1.109, 0.515, 0.123);
  // Open leaf against a jamb. Keep the panel and its stop in the same frame.
  leafDoor(r, x + s * 0.557, z - 0.539, -s * Q, "putty", 1.064);
}
// The view from the hall (VT216) looks through the far opening at the
// refrigerator. The end of the hall table reappears through the open door
// in VT217. Only these connections are reproduced, with estimated offsets.
// Keep every room in this floor plan on the same continuous ground surface.
export function landing(id: string) {
  const r = new Layout(id, 13.893, 6.449, 2.76, 1.234);
  r.stoneShader = stoneShader;
  r.floor("porcelainWhite", 3.313, 0, 10.538, 6.18);
  r.box("chalk", 3.313, 2.819, 0, 10.538, 0.118, 6.18);
  function span(x1: number, x2: number, z: number) {
    const mid = (x1 + x2) / 2;
    r.solid("ivory", mid, 1.38, z, x2 - x1, 2.76, 0.13);
    r.box("base", mid, 0.048, z, x2 - x1, 0.096, 0.157);
  }
  span(-1.997, 4.424, -3.129);
  span(4.424, 8.582, -3.879);
  r.floor("porcelainWhite", 6.503, -3.448, 4.158, 0.716);
  r.box("chalk", 6.503, 2.819, -3.448, 4.158, 0.118, 0.716);
  span(-0.53, 8.582, 3.151);
  span(-1.997, -0.426, 0.968);
  span(0.666, 1.599, 0.968);
  span(2.691, 5.945, 0.968);
  span(7.037, 8.582, 0.968);
  r.solid("ivory", 4.424, 1.38, -1.434, 0.118, 2.76, 4.876);
  r.solid("ivory", 8.626, 1.38, -2.248, 0.088, 2.76, 3.269);
  r.solid("ivory", 1.207, 1.38, -1.071, 0.097, 2.76, 4.07);
  r.solid("ivory", -1.981, 1.38, -1.071, 0.097, 2.76, 4.07);
  // The dark-framed door returns at right angles to the two bedrooms. Its
  // interior has a separate inspection entry until its orientation is known.
  r.solid("ivory", -0.536, 1.38, 2.043, 0.13, 2.76, 2.199);
  r.at(-0.455, 1.646, Q, () => {
    leafDoor(r, 0, 0, 0, "#a89883", 0.937);
    for (const t of [-1, 1]) r.box("black", t * 0.485, 1.12, 0.101, 0.071, 2.24, 0.078);
    r.box("black", 0, 2.248, 0.101, 1.028, 0.068, 0.078);
    r.round("iron", -0.369, 0.906, 0.094, 0.104, 0.057, Q);
    r.box("putty", -0.632, 1.304, 0.028, 0.198, 0.087, 0.013);
  });
  // Facing the door from the living space, the handle is on the left.
  r.solid("base", 0.405, 1.105, 3.025, 1.062, 2.21, 0.072);
  for (const x of [-0.126, 0.936]) r.box("putty", x, 1.119, 3.002, 0.059, 2.24, 0.127);
  r.box("putty", 0.405, 2.24, 3.002, 1.122, 0.077, 0.129);
  r.box("steel", 0.832, 1.012, 2.976, 0.061, 0.229, 0.023);
  r.box("chrome", 0.769, 1.03, 2.943, 0.173, 0.028, 0.043);
  r.round("iron", 0.835, 0.868, 2.96, 0.059, 0.041, Q);
  r.box("steel", 0.13, 2.083, 2.956, 0.316, 0.082, 0.059);
  r.box("iron", 0.308, 2.129, 2.852, 0.358, 0.034, 0.039, 0.49);
  r.box("steel", 0.59, 2.149, 2.858, 0.281, 0.027, 0.039, -0.47);
  r.box("base", 0.419, 1.99, 2.973, 0.514, 0.031, 0.024);
  for (let n = 0; n < 5; n++) r.box("silver", 0.213 + n * 0.108, 1.953, 2.957, 0.018, 0.065, 0.018);
  openFrame(r, 0.12, 0.968, false);
  openFrame(r, 2.145, 0.968, true);
  sample(r, -0.392, 1, false);
  sample(r, 2.829, -1, true);
  // The pale top and the deeper timber apron are both visible from VT217.
  r.at(4.968, 2.658, 0, () => {
    r.barrier(0, 0, 2.171, 0.764, 0, false, 0.777);
    r.box("maple", 0, 0.745, 0, 2.171, 0.043, 0.764);
    r.box("ivory", 0, 0.772, 0, 2.187, 0.018, 0.785);
    for (const side of [-1, 1]) {
      r.box("maple", 0, 0.673, side * 0.335, 2.064, 0.101, 0.042);
      r.box("oak", side * 0.997, 0.673, 0, 0.052, 0.102, 0.677);
      for (const end of [-1, 1])
        r.box("oak", side * 0.995, 0.364, end * 0.319, 0.075, 0.728, 0.069);
    }
  });
  for (const x of [4.342, 5.478]) chair(r, x, 2.158, H, "cream", "oak");
  for (const s of [-1, 1]) chair(r, 4.968 + s * 1.391, 2.661, s * Q, "cream", "oak");
  downlights(r, 3.879, 2.091, 5, 1, 1.847, 1);
  for (const x of [0.943, 3.925, 5.644]) {
    r.box("putty", x, 0.427, 1.041, 0.197, 0.109, 0.018);
    for (const s of [-1, 1]) r.box("base", x + 0.047 * s, 0.427, 1.055, 0.073, 0.065, 0.014);
  }
  airUnit(r, 8.426, 2.323, -Q, 2.467);
  openFrame(r, 6.491, 0.968, true);
  r.at(6.503, -1.423, -Q, () => sitting(r));
  r.at(10.247, 1.218, -Q, () => kitchen(r));
  if (id === "199") {
    // The panorama takes in both door jambs from near the entry wall.
    // Keep the player one step forward to leave space for the return walk.
    r.entry(1.824, 2.026, 0.694);
    r.station("VT216", 1.875, 2.615, 0.5945);
  }
  if (id === "201") {
    // The desk is on the right of the bed in VT218, on its left
    // in VT219. Returning to the entrance keeps the previous walking
    // origin in the left bay. The photographic viewpoints are separate.
    r.entry(-0.152, -0.384, Q - 0.118);
    r.station("VT218", 2.663, -0.384, -Q + 0.118);
    r.station("VT219", 0.236, -0.339);
  }
  return r;
}
function sitting(r: Layout) {
  shade(r, -2.347, -0.032, Q, 1.952, true);
  airUnit(r, -2.271, -0.052, Q, 2.439);
  lowCupboard(r, -0.278, -1.687, 2.014, 0.473, 0.546, "walnut", 0);
  r.box("graphite", -0.263, 1.012, -1.641, 1.513, 0.869, 0.047);
  r.box("screen", -0.263, 1.012, -1.612, 1.481, 0.844, 0.017);
  for (const s of [-1, 1]) {
    r.box("black", -0.263 + s * 0.508, 0.535, -1.657, 0.033, 0.193, 0.279, 0, 0, -s * 0.21);
    r.barrier(s * 1.89, -1.056, 0.56, 0.56, 0, true, 0.423);
    r.round("slat", s * 1.89, 0.234, -1.056, 0.555, 0.378);
    r.round("putty", s * 1.89, 0.054, -1.056, 0.497, 0.072);
  }
  lounge(r, -0.291, 1.548, 2.941, "#7a6a61", H);
  for (const x of [-1.172, -0.297, 0.578])
    r.oval("linenGrey", x, 0.501, 1.529, 0.893, 0.093, 0.513);
  r.box("walnut", -0.278, 0.487, -1.687, 2.061, 0.021, 0.602);
  r.solid("ivory", -1.947, 1.38, -1.861, 0.879, 2.76, 0.435);
  r.box("linen", 0.252, 2.539, -1.926, 3.861, 0.442, 0.294);
  r.box("base", 2.275, 0.049, -1.014, 0.065, 0.098, 1.623);
  r.box("putty", 2.309, 1.246, -0.875, 0.061, 0.119, 0.226);
  r.box("lamp", 0, 2.707, 0, 1.187, 0.031, 0.146);
  if (r.id === "200") r.station("VT217", -0.936, -0.628, 0.931);
}
