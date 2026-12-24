import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { edge, room, wall, ceiling, glass } from "./room";
import { leafDoor, drapes } from "./elements";

const dark = "#312a29",
  teal = "#37555d";
function acoustic(r: Layout, w: number) {
  r.solid("iron", 0, r.height / 2, -0.036, w, r.height, 0.109);
  const n = Math.round(w / 1.08);
  range(n, w / n, (x, i) => {
    r.box(teal, x, r.height * 0.511, 0.021, w / n - 0.026, r.height - 0.132, 0.107);
    r.box("steel", x + (w / n) * 0.5, 0.242, 0.058, 0.016, 0.022, 0.016);
    if (i % 3 === 1)
      for (const s of [-1, 1]) r.box("ivory", x + s * 0.093, 0.274, 0.096, 0.082, 0.086, 0.038);
  });
}
function cove(r: Layout) {
  r.floor("plumCarpet", 0, 0, r.width, r.depth);
  const y = r.height;
  // A gently cambered light recess with a pair of concealed warm sources.
  range(15, r.depth / 15, (v) => {
    const h = y - 0.028 * v * v;
    r.box("ivory", 0, h + 0.049, v, r.width + 0.086, 0.115, r.depth / 15 + 0.018, 0, 0.056 * v);
  });
  for (const sign of [-1, 1]) {
    r.box("putty", 0, y - 0.258, sign * (r.depth / 2 - 0.369), r.width, 0.386, 0.741);
    r.box("warm", 0, y - 0.345, sign * (r.depth / 2 - 0.772), r.width, 0.089, 0.092);
    r.box("ivory", 0, y - 0.438, sign * (r.depth / 2 - 0.552), r.width, 0.092, 1.186);
    range(5, r.width / 5, (x) => {
      r.round("iron", x, y - 0.506, sign * (r.depth / 2 - 0.534), 0.164, 0.047);
      r.round("lamp", x, y - 0.534, sign * (r.depth / 2 - 0.534), 0.098, 0.024);
    });
    r.box("putty", sign * 2.102, y - 0.122, 0, 1.152, 0.175, 1.152);
    r.box("vent", sign * 2.102, y - 0.211, 0, 0.932, 0.052, 0.932);
    range(7, 0.106, (v) => r.box("silver", sign * 2.102, y - 0.252, v, 0.887, 0.043, 0.042));
  }
}
function screen(r: Layout) {
  r.box("black", 0, 1.738, 0.139, 2.138, 1.267, 0.122);
  r.box("screen", 0, 1.738, 0.211, 2.062, 1.186, 0.033);
  r.box("silver", 0, 1.129, 0.205, 0.126, 0.016, 0.009);
}
function media() {
  const r = new Layout("170", 9.748, 5.662, 3.579, 1.411);
  cove(r);
  edge(r, "front", (w) => acoustic(r, w));
  edge(r, "left", (w) => {
    acoustic(r, w);
    screen(r);
  });
  edge(r, "right", (w) => {
    wall(r, w, "birch");
    leafDoor(r, 1.272, 0.063, 0, "oak", 1.07);
  });
  edge(r, "back", (w) => {
    wall(r, w, "veneer");
    range(7, w / 7, (x) => r.box("birch", x, 1.845, 0.037, w / 7 - 0.014, 2.096, 0.066));
  });
  r.station("VT179", 0.383, 0.013, rad(3.53));
  return r;
}
function leatherSeat(r: Layout, x: number, z: number, yaw: number) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 0.929, 0.931, 0, false, 1.122);
    for (const s of [-1, 1]) {
      r.box("merbau", s * 0.403, 0.361, 0.004, 0.107, 0.675, 0.811, 0, -0.043);
      r.oval("walnut", s * 0.403, 0.682, 0.016, 0.142, 0.119, 0.847);
      r.box("merbau", s * 0.407, 0.261, 0.383, 0.121, 0.522, 0.113, 0, 0.113);
    }
    r.box(dark, 0, 0.291, 0.036, 0.727, 0.356, 0.816);
    r.oval(dark, 0, 0.479, 0.057, 0.773, 0.227, 0.884);
    r.box(dark, 0, 0.747, -0.301, 0.735, 0.731, 0.187, 0, -0.16);
    r.oval(dark, 0, 0.756, -0.199, 0.602, 0.537, 0.219, 0, -0.164);
    r.oval(dark, 0, 1.034, -0.245, 0.649, 0.247, 0.211, 0, -0.146);
    r.box("black", 0, 0.899, -0.136, 0.419, 0.012, 0.015);
  });
}
function greenRoom() {
  const r = new Layout("171", 8.277, 6.364, 3.71, 1.369);
  cove(r);
  edge(r, "front", (w) => acoustic(r, w));
  edge(r, "back", (w) => {
    glass(r, 0, 0, w);
    drapes(r, 1.04, 0.19, w - 0.916, r.height);
  });
  edge(r, "left", (w) => {
    wall(r, w);
    screen(r);
    leafDoor(r, -1.977, 0.117, 0, "oak");
  });
  edge(r, "right", (w) => wall(r, w));
  range(5, 1.033, (x) => leatherSeat(r, x - 0.382, -2.552, 0));
  range(4, 1.031, (x) => leatherSeat(r, x - 0.292, 2.293, H));
  range(3, 1.072, (z) => leatherSeat(r, 3.466, z, -Q));
  for (const s of [-1, 1]) {
    r.solid("merbau", s * 1.729, 0.273, 0.011, 0.736, 0.545, 0.594);
    r.box("walnut", s * 1.729, 0.554, 0.011, 0.812, 0.054, 0.672);
  }
  r.station("VT180", 0.038, 0.129, rad(-21));
  return r;
}
function foldingChair(r: Layout, x: number, z: number, yaw: number) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 0.479, 0.562, 0, false, 0.81);
    for (const side of [-0.217, 0.217]) {
      for (const t of [-1, 1]) r.box("black", side, 0.245, 0, 0.027, 0.629, 0.028, 0, t * 0.693);
      r.box("iron", side, 0.566, 0.163, 0.031, 0.471, 0.028, 0, 0.209);
      r.round("silver", side, 0.269, 0, 0.037, 0.041, 0, Q);
    }
    r.box("black", 0, 0.457, -0.057, 0.454, 0.045, 0.443);
    r.oval("black", 0, 0.741, 0.216, 0.496, 0.184, 0.066, 0, 0.173);
  });
}
function vanity(r: Layout, w: number, rear: boolean, lit: boolean) {
  r.solid("oak", 0, 0.798, 0.372, w, 0.071, 0.694);
  r.box("walnut", 0, 0.682, 0.196, w, 0.201, 0.263);
  r.box("merbau", 0, 1.641, 0.042, w - 0.085, 1.565, 0.084);
  r.box(rear ? "mirrorRear" : "mirrorWall", 0, 1.659, 0.103, w - 0.257, 1.376, 0.03);
  for (const s of [-1, 1]) {
    r.box("warm", s * (w / 2 - 0.121), 1.645, 0.133, 0.031, 1.431, 0.044);
    if (lit)
      range(5, 0.282, (u) => {
        r.round("ivory", s * (w / 2 - 0.065), 1.642 + u, 0.14, 0.102, 0.099, Q);
        r.oval("lamp", s * (w / 2 - 0.065), 1.642 + u, 0.207, 0.126, 0.132, 0.132);
      });
  }
  // The writing surface faces into the room. Chair fronts look down local -Z.
  foldingChair(r, 0, 0.952, 0);
  r.box("ivory", 0, 0.698, 0.698, 0.196, 0.091, 0.06);
}
function basin(r: Layout, w: number, mirror = true) {
  r.solid("oak", 0, 0.441, 0.462, w, 0.812, 0.791);
  r.box("graphite", 0, 0.847, 0.464, w, 0.076, 0.843);
  if (mirror) {
    r.box("walnut", 0, 1.742, 0.04, w - 0.098, 1.461, 0.092);
    r.box("mirrorWall", 0, 1.742, 0.103, w - 0.17, 1.322, 0.03);
  }
  const n = w > 1.78 ? 2 : 1;
  range(n, w / n, (x) => {
    r.oval("chalk", x, 0.928, 0.464, 0.638, 0.172, 0.475);
    r.oval("base", x, 0.996, 0.464, 0.49, 0.056, 0.366);
    r.oval("linen", x, 1.004, 0.464, 0.414, 0.027, 0.303);
    r.round("chrome", x, 1.033, 0.183, 0.054, 0.328);
    r.box("silver", x, 1.188, 0.242, 0.051, 0.038, 0.172);
    r.box("iron", x, 0.471, 0.867, 0.131, 0.019, 0.023);
  });
}
function dressingRoom() {
  const r = new Layout("172", 9.9, 4.672, 2.962, 1.427);
  room(r, "honeyOak", "plain");
  for (const edge of [-1, 1]) {
    r.at(0, edge * 2.336, edge < 0 ? 0 : H, () => {
      range(6, 1.382, (u) => r.at(u, 0, 0, () => vanity(r, 1.381, edge > 0, true)));
      for (const x of [-4.091, 0, 4.091]) r.solid("walnut", x, 0.388, 0.327, 0.063, 0.774, 0.633);
    });
  }
  r.at(4.872, -0.914, -Q, () => basin(r, 2.323, false));
  r.box("silver", 4.866, 1.677, -0.914, 0.102, 1.278, 2.28);
  leafDoor(r, 4.862, 1.189, -Q, "walnut");
  r.solid("oak", -4.515, 0.782, 0, 0.765, 0.105, 1.755);
  r.box("chrome", -4.827, 1.621, 0, 0.124, 1.466, 1.338);
  for (const s of [-1, 1])
    range(5, 0.271, (y) => r.oval("lamp", -4.672, 1.552 + y, s * 0.733, 0.121, 0.126, 0.132));
  foldingChair(r, -3.574, 0.113, Q);
  r.station("VT181", 1.648, -0.398, rad(83));
  return r;
}
function wardrobe(r: Layout, x: number, z: number) {
  r.at(x, z, 0, () => {
    r.barrier(0, 0, 1.171, 0.489, 0, false, 1.782);
    for (const s of [-1, 1]) {
      r.round("ivory", s * 0.569, 0.856, 0, 0.027, 1.69);
      r.box("silver", s * 0.566, 0.059, 0, 0.042, 0.045, 0.487);
      for (const t of [-1, 1]) r.round("iron", s * 0.56, 0.038, t * 0.192, 0.071, 0.024, 0, Q);
    }
    r.round("silver", 0, 1.692, 0, 0.033, 1.167, 0, Q);
    range(5, 0.052, (u) =>
      r.at(u - 0.193, 0, 0.964, () => {
        for (const side of [-1, 1])
          r.box("black", side * 0.108, 1.528, 0, 0.246, 0.025, 0.028, 0, 0, -side * 0.384);
        r.round("black", 0, 1.579, 0, 0.021, 0.219);
        r.round("black", 0, 1.48, 0, 0.028, 0.431, 0, Q);
      }),
    );
  });
}
function performers() {
  const r = new Layout("173", 5.611, 4.105, 2.904, 1.43);
  r.floor("parquet", 0, 0, r.width, r.depth);
  ceiling(r, r.width, r.depth, r.height);
  for (const side of ["front", "back", "left", "right"] as const) edge(r, side, (w) => wall(r, w));
  leafDoor(r, -2.701, 0.845, Q, "oak");
  leafDoor(r, 2.703, 0.816, -Q, "oak");
  r.at(-0.357, -2.052, 0, () => basin(r, 1.071));
  r.at(1.29, -2.052, 0, () => vanity(r, 2.112, false, false));
  wardrobe(r, -1.577, -1.66);
  r.solid("black", -2.364, 0.059, -1.421, 0.623, 0.118, 0.596);
  r.box("silver", -2.364, 0.943, -1.427, 0.615, 1.591, 0.048);
  r.oval("silver", -2.364, 1.656, -1.427, 0.614, 0.766, 0.049);
  r.station("VT182", -0.261, 0.341, rad(5.41));
  return r;
}
export function backstage(id: string) {
  if (id === "170") return media();
  if (id === "171") return greenRoom();
  if (id === "172") return dressingRoom();
  return performers();
}
