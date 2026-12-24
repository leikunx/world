// VT212. The stepped section continues to an estimated gallery. No
// position on this local slab is used as a campus-space exit.
import { courtyardDay } from "./courtyard-day";
import { Layout, range, quarterTurn as Q } from "./layout";
import { plant } from "./furniture";
import { glass, wall, edge } from "./room";
import { downlights } from "./exchange";

function benchSet(r: Layout, x: number, z: number) {
  r.at(x, z, 0, () => {
    r.barrier(0, 0, 1.586, 2.402, 0, false, 0.79);
    range(6, 0.125, (u) => r.box("walnut", u, 0.761, 0, 0.119, 0.056, 2.421));
    for (const s of [-1, 1]) {
      range(3, 0.091, (u) => r.box("walnut", s * 0.662 + u, 0.443, 0, 0.082, 0.047, 2.411));
      for (const t of [-1, 1]) {
        r.box("merbau", s * 0.315, 0.373, t * 0.86, 0.086, 0.811, 0.079, 0, 0, s * 0.464);
        r.box("chrome", s * 0.49, 0.036, t * 0.86, 0.085, 0.079, 0.093);
        r.box("walnut", s * 0.557, 0.379, t * 0.86, 0.455, 0.084, 0.082);
        r.round("iron", s * 0.314, 0.384, t * 0.86 + 0.046, 0.022, 0.017, Q);
        for (const u of [0.58, 0.742]) r.round("black", s * u, 0.469, t * 0.86, 0.015, 0.005);
      }
      r.box("walnut", 0, 0.691, s * 0.86, 0.706, 0.088, 0.081);
      r.box("walnut", 0, 0.373, s * 0.86, 1.54, 0.089, 0.094);
      r.box("merbau", 0, 0.532, s * 0.433, 0.054, 0.061, 0.948, 0, -s * 0.328);
    }
  });
}
function railing(r: Layout, x: number, z: number, w: number, h: number, angle = 0) {
  r.at(
    x,
    z,
    angle,
    () => {
      const n = Math.ceil(w / 0.124);
      range(n + 1, w / n, (v, i) =>
        r.box("black", v, 0.54, 0, i % 11 === 0 ? 0.049 : 0.017, 1.08, 0.023),
      );
      for (const y of [0.101, 1.091]) r.box("iron", 0, y, 0, w, 0.049, 0.055);
      r.barrier(0, 0, w, 0.066, 0, false, 1.126);
    },
    h,
  );
}

const landing = 3.939,
  left = -5.633,
  foot = 3.419,
  head = -4.128;
function gardenStairs(r: Layout) {
  const count = 23,
    span = foot - head,
    step = span / count;
  for (let j = 0; j < count; j++) {
    const z = foot - (j + 0.5) * step,
      h = (landing * (j + 1)) / count;
    r.floor("marble", left, z, 1.666, step + 0.0002, h);
    // Under-stair clearance ends below the stringer. Offset the top by one
    // tread so a capsule on the preceding nosing can still step up.
    if (j > 1) r.barrier(left, z, 1.652, step, 0, false, h - 0.296);
    r.box("silver", left, h + 0.002, z + 0.137, 1.653, 0.008, 0.025);
    r.box("linen", left, h - 0.145, z, 1.652, 0.181, step + 0.0001);
    for (const s of [-1, 1]) {
      const x = left + s * 0.837;
      r.box("ivory", x, h - 0.161, z, 0.107, 0.36, step + 0.005);
      r.barrier(x, z, 0.092, step, 0, false, h + 1.117);
      for (const t of [-1, 1]) r.box("iron", x, h + 0.508, z + t * 0.079, 0.021, 1.102, 0.022);
    }
  }
  const a = Math.atan(landing / span);
  for (const s of [-1, 1]) {
    const mid = (foot + head) * 0.5;
    r.box(
      "linen",
      left + s * 0.811,
      landing * 0.5 - 0.295,
      mid,
      0.19,
      0.286,
      Math.hypot(landing, span),
      0,
      a,
    );
    r.box(
      "black",
      left + s * 0.833,
      landing * 0.5 + 1.103,
      mid,
      0.059,
      0.058,
      Math.hypot(landing, span),
      0,
      a,
    );
  }
  // Physical upper support, with a single opening the width of the stair.
  r.floor("porcelainWhite", -3.118, -5.564, 12.464, 2.872, landing);
  r.box("chalk", -3.118, landing - 0.288, -4.204, 12.447, 0.565, 0.242);
  railing(r, -7.917, -4.169, 2.862, landing);
  railing(r, -0.843, -4.17, 7.911, landing);
  railing(r, 3.061, -5.561, 2.883, landing, Q);
  r.at(0, -6.967, 0, () => glass(r, -3.103, 0, 12.438, 3.473), landing);
}
function palm(r: Layout, x: number, z: number) {
  plant(r, x, z, 1.231);
  range(9, 0.736, (a) => {
    r.at(x, z, a, () => {
      range(9, 0.089, (u, n) => {
        const v = 0.39 + u;
        const h = 1.539 - 0.981 * (v - 0.342) ** 2;
        r.box("leaf", 0, h, v, 0.018, 0.013, 0.102, 0, (v - 0.339) * 1.84);
        for (const s of [-1, 1]) {
          const w = 0.142 * Math.sin((n + 1) * 0.3);
          r.oval(
            n % 3 ? "leaf" : "sprout",
            s * w,
            h - 0.038,
            v,
            0.041,
            0.024,
            0.021 + w * 2.51,
            -s * 1.025,
            0.297,
          );
        }
      });
    });
  });
}
export function terrace(id: string) {
  const r = new Layout(id, 18.7, 14, 7.64, 1.205);
  r.stoneShader = courtyardDay;
  r.floor("porcelainWhite", 0, 0, 18.7, 14);
  r.floor("matteDeck", 0, 0.377, 7.212, 9.114, 0.033);
  edge(r, "front", (w) => wall(r, w, "chalk"));
  edge(r, "left", (w) => glass(r, 0, 0, w, 7.426, 0, true));
  edge(r, "back", (w) => glass(r, 0, 0, w, r.height));
  r.box("day", -9.591, 3.867, 0, 0.074, 8.047, 14.6);
  r.box("day", 0, 3.886, 7.074, 19.239, 8.106, 0.085);
  r.box("ivory", -3.018, 7.709, 0, 12.679, 0.138, 14.52);
  downlights(r, -2.76, 0, 5, 4, 2.211, 3.579);
  r.box("day", 6.347, 8.62, 0, 7.26, 0.134, 15.973);
  r.box("ivory", 9.371, 3.813, 0, 0.188, 7.626, 14.112);
  r.barrier(9.371, 0, 0.188, 14.112, 0, false, 7.626);
  r.box("olive", 8.525, 0.031, 0, 1.462, 0.125, 13.96);
  for (const z of [-4.681, 0.618, 5.724]) {
    r.pillar("chalk", -3.915, z, 0.702);
    r.solid("clayBrick", 3.679, 3.805, z, 1.278, 7.61, 1.292);
    r.solid("base", 3.679, 0.516, z, 1.305, 1.032, 1.322);
    r.box("chalk", 6.551, 3.696, z, 5.809, 0.765, 0.538);
    r.box("ivory", 6.551, 7.339, z, 5.809, 0.576, 0.392);
  }
  r.box("chalk", -2.904, 3.613, -4.186, 12.039, 0.624, 0.361);
  r.box("olive", -1.737, 1.827, -6.917, 2.364, 1.311, 0.063);
  r.sign("INFORMATION CORNER", -1.737, 2.286, -6.871, 2.189, 0.171, 0, "olive");
  range(5, 0.384, (x, i) =>
    range(2, 0.357, (y, j) => {
      r.box("linen", x - 1.737, y + 1.725, -6.866, 0.297, 0.335, 0.018);
      r.box(
        (i + j) % 2 ? "printBlue" : "printSepia",
        x - 1.737,
        y + 1.759,
        -6.852,
        0.269,
        0.183,
        0.008,
      );
    }),
  );
  for (const x of [-1.628, 1.628]) {
    for (const z of [-2.027, 1.968]) benchSet(r, x, z);
    palm(r, x, -5.742);
  }
  for (const z of [-5.007, -2.116, 0.425, 3.742, 5.621]) {
    const x = 8.474;
    r.pillar("walnut", x, z, 0.168, 2.696);
    for (let i = 0; i < 8; i++) {
      const a = i * 2.413;
      r.oval(
        "canopyLeaf",
        x + 0.493 * Math.sin(a),
        2.625 + 0.214 * Math.cos(a * 2),
        z + 0.705 * Math.cos(a),
        1.266,
        1.074,
        1.174,
      );
    }
  }
  for (const u of [2.491, 2.618]) {
    r.round("putty", u, 1.604, -6.878, 0.117, 3.208);
    for (const h of [0.872, 2.634]) r.round("steel", u, h, -6.878, 0.13, 0.03);
  }
  r.solid("linen", -3.527, 0.367, -6.635, 1.162, 0.729, 0.451);
  for (const y of [0.094, 0.424])
    range(3, 0.366, (u) => {
      r.box("base", -3.527 + u, y + 0.115, -6.403, 0.339, 0.278, 0.014);
      r.box("putty", -3.527 + u, y + 0.063, -6.384, 0.234, 0.089, 0.048);
    });
  gardenStairs(r);
  r.station("VT212", 0.061, 0.942, 0, undefined, 0.033);
  return r;
}
