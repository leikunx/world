// VT211, public room sample. No documents or names from the desks are reproduced.
import { type Layout, range, quarterTurn as Q, halfTurn as H } from "./layout";
import { chamber, armchair, gather, downlights } from "./exchange";
import { edge, glass, pull } from "./room";
import { desk, chair, monitor, plant } from "./furniture";

function sofa(r: Layout, x: number, z: number, yaw = 0) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 2.113, 0.865, 0, false, 0.969);
    for (const s of [-1, 1]) {
      r.box("iron", s * 1.023, 0.533, -0.398, 0.033, 1.073, 0.034);
      r.box("iron", s * 1.023, 0.32, 0.407, 0.037, 0.639, 0.037);
      r.box("iron", s * 1.023, 0.636, 0, 0.034, 0.037, 0.879);
      const f = "#6c615b";
      r.box(f, s * 0.51, 0.327, 0, 1.014, 0.161, 0.874);
      r.oval(f, s * 0.51, 0.402, 0, 1.019, 0.101, 0.831);
      r.box(f, s * 0.512, 0.661, -0.276, 1.016, 0.491, 0.196, 0, -0.105);
      r.oval(f, s * 0.517, 0.724, -0.19, 1.002, 0.404, 0.23, 0, -0.182);
      const cushion = "#e9bfae";
      r.box(cushion, s * 0.429, 0.614, 0.009, 0.337, 0.334, 0.097, s * 0.243, -0.209, 0.03);
      r.oval(cushion, s * 0.429, 0.614, 0.042, 0.375, 0.369, 0.189, s * 0.243, -0.209, 0.03);
      r.box(f, s * 0.928, 0.519, 0.074, 0.192, 0.149, 0.642);
    }
    r.box("black", 0, 1.058, -0.399, 2.068, 0.035, 0.039);
    r.box("black", 0, 0.218, 0, 2.074, 0.084, 0.826);
  });
}

// Round felt bear with stitched muzzle. The seat is a separate solid.
function toy(r: Layout) {
  r.at(1.313, 1.187, H, () => {
    const f = "walnut";
    r.barrier(0, 0, 0.573, 0.7, 0, false, 0.96);
    r.oval(f, 0, 0.385, 0, 0.463, 0.536, 0.384);
    r.oval(f, 0, 0.718, 0.038, 0.509, 0.478, 0.469);
    for (const s of [-1, 1]) {
      r.oval(f, s * 0.187, 0.862, 0.02, 0.192, 0.207, 0.126);
      r.oval("cream", s * 0.191, 0.862, 0.078, 0.109, 0.127, 0.05);
      r.oval(f, s * 0.171, 0.136, 0.192, 0.212, 0.221, 0.39, s * 0.19);
      r.oval("cream", s * 0.187, 0.145, 0.371, 0.137, 0.133, 0.048, s * 0.19);
      r.oval(f, s * 0.242, 0.384, 0.021, 0.165, 0.421, 0.182, 0, 0.02, s * 0.328);
      r.oval("black", s * 0.091, 0.746, 0.25, 0.045, 0.048, 0.031);
    }
    r.oval("cream", 0, 0.644, 0.251, 0.267, 0.176, 0.121);
    r.oval("black", 0, 0.693, 0.312, 0.083, 0.057, 0.04);
    range(9, 0.025, (y, j) =>
      r.round(j % 2 ? "linen" : "navy", 0, 0.408 + y, 0.008, 0.455 - Math.abs(y) * 0.371, 0.026),
    );
  });
}
function hanging(r: Layout, x: number) {
  r.at(x, -2.94, 0, () => {
    r.box("oak", 0, 1.876, 0, 0.371, 0.016, 0.026);
    for (const s of [-1, 1])
      r.box("cream", s * 0.083, 1.997, 0, 0.007, 0.302, 0.008, 0, 0, s * 0.587);
    range(13, 0.022, (u, j) => {
      const h = 0.396 + 0.181 * Math.cos(u * 10);
      r.round("cream", u, 1.866 - h / 2, 0, 0.011, h);
      r.oval("maple", u, 1.819 - Math.abs(u) * ((j % 2) + 0.207), 0, 0.023, 0.036, 0.031);
    });
  });
}
export function counselling(id: string) {
  const r = chamber(id, 6.875, 5.976, 2.87, "porcelainWhite", ["back"], "linen", 1.233);
  for (const s of [-1, 1]) {
    r.solid("clayBrick", -3.214, 1.405, s * 2.185, 0.439, 2.81, 1.602);
    r.box("ivory", -3.151, 2.63, s * 2.185, 0.55, 0.213, 1.689);
  }
  gather(r, -3.301, 0, 2.834, Q, "greenCurtain");
  gather(r, 3.295, -1.067, 3.751, -Q, "greenCurtain");
  edge(r, "back", (w) => {
    glass(r, 0, 0, w, 2.877, 0, true, "black");
    pull(r, -1.102, 0.033);
    r.box("linen", 0, 1.39, -1.778, w, 2.78, 0.142);
  });
  downlights(r, 0, 0, 3, 3, 2.121, 1.778);
  sofa(r, 1.471, -2.484);
  sofa(r, 2.763, -0.639, -Q);
  for (const x of [0.409, 1.875]) hanging(r, x);
  chair(r, -1.332, -2.46, H, "graphite", "iron", true);
  desk(r, -1.693, -1.519, 2.11, 0.796, "maple");
  monitor(r, -1.566, -1.455, H);
  r.solid("ivory", -2.756, 0.339, -1.766, 0.459, 0.676, 1.02);
  r.box("charcoal", -2.419, 0.884, -1.615, 0.447, 0.234, 0.283);
  for (let j = 0; j < 5; j++)
    r.box(
      j % 2 ? "linen" : "ivory",
      -2.134,
      0.787 + 0.015 * j,
      -1.3,
      0.311,
      0.014,
      0.254,
      j * 0.068,
    );
  r.box("denim", 1.384, 0.004, -0.309, 2.111, 0.008, 2.461);
  r.box("navy", 1.384, 0.012, -0.309, 1.966, 0.008, 2.315);
  r.box("azure", 1.384, 0.018, -0.309, 1.83, 0.005, 2.188);
  for (const u of [-0.439, 0.439]) {
    r.round("navy", 1.384 + u, 0.022, -0.802, 0.357, 0.004);
    r.round("denim", 1.384 + u, 0.025, -0.802, 0.174, 0.004);
  }
  toy(r);
  armchair(r, -1.978, 1.987, H - 0.413, "graphite", 0.741, "oak");
  armchair(r, -2.936, 0.438, Q, "graphite", 0.73, "oak");
  r.barrier(-1.267, 0.986, 0.969, 0.613, 0, false, 0.439);
  r.oval("walnut", -1.267, 0.421, 0.986, 1.095, 0.071, 0.668);
  for (const s of [-1, 1])
    r.box("merbau", -1.267 + s * 0.371, 0.21, 0.986, 0.054, 0.417, 0.423, 0, 0, 0.117 * s);
  plant(r, 2.921, 2.534, 1.618);
  r.station("VT211", -0.384, 0.632);
  return r;
}
