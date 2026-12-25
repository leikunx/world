// The residential directory groups photographs by block type, not by room
// number. A local entry describes the layout, never a claimed building link.
import { type Layout, range, quarterTurn as Q, halfTurn as H } from "./layout";
import { chamber, cove, downlights } from "./exchange";
import { barstool, leafDoor } from "./elements";
import { basin, fridge, pullHandle } from "./pantry";
import { table, chair } from "./furniture";
import { glass } from "./room";

function lingyunSink(r: Layout, x: number) {
  r.at(x, 0, 0, () => {
    // One rim set into the black counter, with a single bent chrome tap.
    r.box("iron", 0, 0.901, 0, 0.643, 0.018, 0.413);
    r.box("graphite", 0, 0.913, 0, 0.599, 0.009, 0.369);
    for (const side of [-1, 1]) {
      r.box("silver", side * 0.329, 0.914, 0, 0.044, 0.048, 0.43);
      r.box("silver", 0, 0.914, side * 0.215, 0.704, 0.048, 0.044);
    }
    r.round("chrome", 0.176, 1.062, -0.215, 0.039, 0.314);
    for (let k = 0; k < 10; k++) {
      const a = ((k + 0.5) * H) / 10;
      r.round(
        "chrome",
        0.176,
        1.219 + 0.112 * Math.sin(a),
        -0.103 - 0.112 * Math.cos(a),
        0.039,
        0.04,
        a,
      );
    }
    r.round("chrome", 0.176, 1.202, 0.009, 0.044, 0.056);
    r.box("silver", 0.119, 1.041, -0.215, 0.139, 0.028, 0.034);
    for (const u of [-0.205, -0.102]) {
      r.round(u < -0.15 ? "mint" : "azure", u, 0.998, -0.234, 0.071, 0.198);
      r.round("chalk", u, 1.106, -0.234, 0.031, 0.021);
    }
  });
}
function stoveRun(
  r: Layout,
  x: number,
  z: number,
  span: number,
  yaw: number,
  basinType: "furong" | "lingyun",
) {
  r.at(x, z, yaw, () => {
    const count = Math.round(span / 0.483);
    const w = span / count;
    r.solid("putty", 0, 0.43, 0, span, 0.86, 0.642);
    r.box("graphite", 0, 0.87, 0, span + 0.039, 0.044, 0.717);
    r.box("iron", 0, 0.962, -0.298, span, 0.143, 0.036);
    range(count, w, (u, i) => {
      const f = basinType === "furong" ? "oak" : "#dec9a3";
      const n = i === Math.floor(count * 0.36) ? 3 : 1;
      range(n, 0.739 / n, (v) => {
        r.box(f, u, 0.444 + v, 0.33, w - 0.008, 0.739 / n - 0.009, 0.031);
        pullHandle(r, u, 0.444 + v + 0.739 / (2 * n) - 0.079, 0.346, true);
      });
    });
    // Microwave with a dark viewing panel, two dials and pull.
    const left = 0.497 - span * 0.5;
    r.box("charcoal", left, 1.063, 0.017, 0.61, 0.328, 0.469);
    r.box("screen", left - 0.051, 1.058, 0.261, 0.441, 0.258, 0.018);
    for (const y of [1.012, 1.133]) r.round("silver", left + 0.234, y, 0.261, 0.059, 0.029, Q);
    r.box("steel", left + 0.135, 1.062, 0.279, 0.02, 0.245, 0.034);
    r.round("black", left + 0.779, 0.953, 0, 0.186, 0.104);
    r.round("steel", left + 0.779, 1.073, 0, 0.189, 0.192);
    r.round("charcoal", left + 0.779, 1.173, 0, 0.156, 0.046);
    r.box("black", left + 0.888, 1.072, 0, 0.068, 0.173, 0.061);
    r.box("ivory", left + 0.562, 1.234, -0.307, 0.236, 0.127, 0.054);
    for (const s of [-1, 1])
      r.box("black", left + 0.562 + s * 0.059, 1.232, -0.279, 0.063, 0.061, 0.026);
    const sinkX = span * 0.5 - 0.622;
    if (basinType === "lingyun") lingyunSink(r, sinkX);
    else basin(r, sinkX, 0, 0.896);
  });
}
function stool(r: Layout, x: number, z: number, f: string) {
  r.barrier(x, z, 0.364, 0.364, 0, true, 0.448);
  r.round(f, x, 0.438, z, 0.336, 0.039);
  for (let j = 0; j < 4; j++) {
    const a = (Math.PI * j) / 2;
    r.box(
      "chrome",
      x + 0.154 * Math.sin(a),
      0.216,
      z + 0.154 * Math.cos(a),
      0.021,
      0.423,
      0.019,
      a,
      -0.087,
    );
    r.round("iron", x + 0.171 * Math.sin(a), 0.021, z + 0.171 * Math.cos(a), 0.025, 0.039);
    r.round("steel", x + 0.095 * Math.sin(a), 0.459, z + 0.095 * Math.cos(a), 0.023, 0.003);
  }
  r.round("iron", x, 0.459, z, 0.032, 0.002);
}
function bistro(r: Layout, x: number, z: number, angle: number, n: number) {
  table(r, x, z, 0.923, "maple");
  for (let j = 0; j < n; j++) {
    const a = angle + (2 * Math.PI * j) / n;
    stool(r, x + 0.615 * Math.sin(a), z + 0.615 * Math.cos(a), j === 1 ? "linen" : "graphite");
  }
}
function waterBoiler(r: Layout, x: number, z: number, yaw: number) {
  r.at(x, z, yaw, () => {
    r.solid("steel", 0, 0.506, 0, 0.669, 1.012, 0.466);
    r.box("silver", 0, 0.505, 0.241, 0.637, 0.992, 0.018);
    r.box("chrome", 0, 1.017, 0, 0.683, 0.039, 0.493);
    for (const s of [-1, 1]) {
      r.round("chrome", s * 0.18, 1.173, -0.131, 0.017, 0.295);
      r.box("chrome", s * 0.18, 1.321, -0.077, 0.018, 0.019, 0.114);
      r.round(s === -1 ? "scarlet" : "azure", s * 0.18, 1.353, -0.133, 0.059, 0.027);
    }
    range(11, 0.036, (u) => r.box("iron", 0, 0.396 + u, 0.253, 0.366, 0.012, 0.008));
  });
}
function vending(r: Layout, x: number, z: number) {
  r.at(x, z, 0, () => {
    r.solid("ivory", 0, 0.969, 0, 1.149, 1.938, 0.796);
    r.box("iron", 0, 1.271, 0.413, 0.987, 1.018, 0.044);
    range(4, 0.227, (v, j) => {
      r.box("lamp", 0, 1.178 + v, 0.487, 0.924, 0.036, 0.119);
      range(9, 0.099, (u, k) => {
        r.round(
          ["denim", "cherry", "lemon", "azure", "mint"][(j + Math.floor(k * 0.5)) % 5]!,
          u,
          1.283 + v,
          0.483,
          0.084,
          0.173,
        );
        r.round("silver", u, 1.372 + v, 0.483, 0.047, 0.011);
      });
    });
    r.box("glass", 0, 1.271, 0.551, 0.99, 1.061, 0.014);
    r.box("iron", 0, 0.306, 0.412, 0.878, 0.219, 0.042);
    r.box("charcoal", 0.284, 0.646, 0.453, 0.394, 0.169, 0.071);
    r.box("azure", 0.287, 0.647, 0.497, 0.212, 0.087, 0.017);
  });
}
function furong(id: string) {
  const r = chamber(id, 4.914, 11.317, 2.891, "porcelainWhite", [], "chalk", 1.408);
  // The service machines seen beyond the glass are not a player shortcut.
  glass(r, 0, -1.917, 4.914, 2.89, 0, false, "black");
  vending(r, 0.586, -4.456);
  table(r, -1.333, -3.844, 0.991, "ivory");
  for (const s of [-1, 1]) chair(r, -1.326 + s * 0.616, -3.838, s * Q, "redCloth");
  r.box("day", -1.341, 1.721, -5.61, 1.667, 2.223, 0.023);
  range(4, 0.448, (u) => r.box("base", u - 1.338, 1.716, -5.581, 0.036, 2.238, 0.041));
  leafDoor(r, 1.928, -5.554, 0, "base", 0.927);
  stoveRun(r, -2.061, 0.524, 3.642, Q, "furong");
  bistro(r, 1.437, -0.628, Math.PI * 0.54, 4);
  r.at(1.977, 3.429, -Q, () => {
    fridge(r, 0, 0, 0.887, "#48464b");
    for (const u of [-0.108, 0.199]) {
      r.box("ivory", u, 1.648, 0.444, 0.241, 0.3, 0.006);
      range(9, 0.023, (v) => r.box("steel", u, 1.637 + v, 0.449, 0.193, 0.004, 0.002));
    }
    r.box("cream", -0.064, 1.116, 0.448, 0.451, 0.223, 0.015);
    for (const s of [-1, 1])
      r.oval(s === 1 ? "leaf" : "peach", -0.063 + s * 0.087, 1.122, 0.468, 0.116, 0.122, 0.021);
    r.box("putty", 0.261, 0.999, 0.449, 0.149, 0.283, 0.011);
    r.sign("NOTICE", -0.108, 1.757, 0.454, 0.211, 0.043, 0, "ivory");
  });
  r.solid("ivory", 1.892, 1.418, 2.741, 1.132, 2.836, 0.117);

  waterBoiler(r, -1.87, 4.764, Q);
  r.sign("BOILING WATER", -2.381, 1.664, 4.764, 0.477, 0.137, Q, "redCloth");
  leafDoor(r, 0.092, 5.581, H, "putty");
  r.box("grille", 0, 2.853, 0, 4.892, 0.073, 11.303);
  range(3, 3.63, (z) => {
    r.box("iron", 0, 2.78, z, 1.289, 0.069, 0.563);
    range(4, 0.12, (u) => r.box("lamp", 0, 2.729, z + u, 1.271, 0.046, 0.093));
  });
  r.entry(-0.434, 3.363, 0.069, -0.143);
  return r;
}
function lingyun(id: string) {
  const r = chamber(id, 9.69, 6.42, 3.071, "polishedTile", [], "#918377", 1.247);
  for (const s of [-1, 1]) {
    const x = s * 3.506;
    r.solid("#7e6d5e", x, 1.536, 1.914, 0.438, 3.072, 1.29);
    r.box("travertine", x, 0.069, 1.914, 0.465, 0.138, 1.315);
    cove(r, s * 1.587, -0.431, 3.158, 4.741, true, 0.278);
    r.box("ivory", s * 1.586, 3.037, -0.431, 2.632, 0.059, 4.206);
    leafDoor(r, s * 4.758, 0.308, -s * Q, "putty", 1.014);
  }
  r.sign("6", 3.502, 1.821, 2.568, 0.258, 0.373, 0, "slat");
  fridge(r, -3.505, -2.714, 0.934);
  stoveRun(r, 2.502, -2.777, 3.166, 0, "lingyun");
  waterBoiler(r, 4.462, -1.903, -Q);
  r.box("linen", -0.717, 1.533, -3.081, 2.829, 3.064, 0.163);
  r.box("black", -0.717, 1.566, -2.984, 1.984, 1.419, 0.083);
  for (const s of [-1, 1]) {
    r.box("day", -0.717 + s * 0.472, 1.564, -2.931, 0.907, 1.302, 0.027);
  }
  r.box("iron", -0.717, 1.599, -2.901, 1.941, 0.066, 0.051);
  r.solid("ivory", -0.717, 1.013, -2.594, 2.721, 0.059, 0.601);
  for (const s of [-1, 1]) r.round("chrome", -0.717 + s * 1.156, 0.514, -2.544, 0.064, 1.003);
  for (const x of [-1.574, -0.716, 0.142]) barstool(r, x, -2.039);
  bistro(r, -2.292, -0.753, 0.132, 5);
  bistro(r, 0.439, 0.731, 0.331, 5);
  downlights(r, 0, -0.136, 2, 2, 2.686, 2.361);
  r.entry(-0.369, 2.896, 0.048, -0.048);
  return r;
}
export function commonPantry(id: string) {
  return id === "205" ? furong(id) : lingyun(id);
}
