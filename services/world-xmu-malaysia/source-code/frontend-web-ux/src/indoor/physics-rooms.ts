import { type Layout, range, halfTurn as H, quarterTurn as Q, rad } from "./layout";
import { board, lectern, pleats } from "./teaching";
import { locker } from "./casework";
import { exitDoor, firePoint, roundSeat, border, studio } from "./studio-fixtures";

// The two local studies are independent. Panorama ordinals are not room numbers.
function bench(
  r: Layout,
  x: number,
  z: number,
  w: number,
  angle: number,
  seats: number,
  divider = false,
) {
  r.at(x, z, angle, () => {
    const depth = 1.31;
    r.barrier(0, 0, w, depth, 0, false, 0.92);
    r.box("charcoal", 0, 0.857, 0, w, 0.059, depth);
    r.box("chalk", 0, 0.897, 0, w + 0.007, 0.027, depth + 0.007);
    r.box("base", 0, 0.437, 0, w - 0.056, 0.851, 0.148);
    for (const s of [-1, 1]) {
      r.box("putty", s * (w * 0.5 - 0.043), 0.426, 0, 0.072, 0.846, depth - 0.074);
      r.box("steel", s * (w * 0.5 - 0.043), 0.05, 0, 0.084, 0.094, depth - 0.073);
      r.at(0, 0, s > 0 ? 0 : H, () => {
        r.box("putty", 0, 0.591, 0.331, w - 0.139, 0.063, 0.591);
        const spacing = w / seats;
        range(seats - 1, spacing, (u) => {
          r.box("base", u, 0.719, 0.331, 0.039, 0.192, 0.57);
          r.box("putty", u, 0.311, 0.258, 0.291, 0.578, 0.539);
        });
        range(seats, spacing, (u, i) => {
          const q = i % 2 ? -0.182 : 0.139;
          roundSeat(r, u, 0.898 + (i % 2) * 0.054, "black", 0.574);
          border(r, u, 1.023, 0.606, 0.583, 0, true);
          r.box(i % 2 ? "slate" : "cobalt", u - 0.104, 0.63, 0.391, 0.306, 0.021, 0.238);
          r.box("silver", u + q, 0.971, 0.334, 0.326, 0.117, 0.279);
          r.box("iron", u + q, 1.03, 0.301, 0.243, 0.032, 0.061);
          range(4, 0.039, (v, k) =>
            r.round(k % 2 ? "black" : "brick", u + q + v, 0.978, 0.478, 0.019, 0.025, Q),
          );
          if (divider) {
            r.box("sun", u, 1.183, 0.071, 0.431, 0.532, 0.026);
            r.box("slate", u, 0.923, 0.074, 0.458, 0.027, 0.106);
          } else {
            r.box("teal", u - q, 0.996, 0.054, 0.252, 0.149, 0.026, 0, -0.436);
            r.box("chalk", u - q, 0.996, 0.07, 0.196, 0.094, 0.009, 0, -0.436);
            r.round("scarlet", u - q, 0.93, 0.319, 0.113, 0.025);
          }
        });
      });
    }
  });
}
function timepiece(r: Layout, x: number, y: number, z: number) {
  r.round("iron", x, y, z, 0.409, 0.047, Q);
  r.round("chalk", x, y, z + 0.036, 0.361, 0.029, Q);
  r.box("slate", x - 0.033, y + 0.021, z + 0.06, 0.121, 0.021, 0.012, 0, 0, -0.37);
  r.box("iron", x + 0.044, y + 0.038, z + 0.062, 0.128, 0.016, 0.012, 0, 0, 0.71);
}
function big() {
  const r = studio("149", 13.844, 14.271, { left: 5 }, "polishedTile", 3.51);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) bench(r, 2.986 * s, 2.199 * t, 3.641, 0, 3);
    exitDoor(r, s === 1 ? "front" : "back", -s * 2.069);
    r.at(0, -s * 7.011, s > 0 ? 0 : H, () => {
      board(r, s * 0.506, 0, 3.861, 1.271, 1.71);
      timepiece(r, s * 2.718, 2.54, 0.051);
      r.box("steel", 0.174, 3.269, 0, 4.391, 0.19, 0.118);
    });
  }
  bench(r, 0.774, -5.507, 2.171, 0, 1);
  locker(r, 6.505, -0.177, 4.861, -Q, "putty");
  exitDoor(r, "right", 4.733);
  firePoint(r, 6.771, -3.937, -Q);
  range(5, r.depth / 5, (z, i) =>
    pleats(r, -6.737, z, i === 4 ? 2.373 : 1.818, "curtain", Q, i !== 4),
  );
  r.station("VT135", -0.081, 3.842, rad(3));
  r.station("VT136", -0.096, -3.652, H + 0.16);
  r.station("VT137", -0.391, -0.11, H + 0.193);
  r.station("VT138", -2.216, -0.123, rad(87));
  return r;
}
function small() {
  const r = studio("150", 10.346, 11.731, { left: 3 }, "polishedTile");
  for (const s of [-1, 1]) {
    bench(r, 2.443 * s, 0.751, 4.858, Q, 4, true);
    locker(r, 3.835 * s, 5.458, 2.263, H, "base");
  }
  board(r, 0.376, -5.712, 3.766, 1.233, 1.689);
  timepiece(r, 2.587, 2.549, -5.722);
  firePoint(r, 3.431, -5.723);
  exitDoor(r, "front", -2.058);
  exitDoor(r, "right", -3.113);
  for (const z of [-3.925, -0.056, 3.825]) pleats(r, -4.994, z, 2.76, "curtain", Q, z === -0.056);
  r.solid("moss", 0.613, 0.441, -4.556, 2.248, 0.882, 0.732);
  r.box("black", 0.613, 0.897, -4.556, 2.318, 0.03, 0.787);
  r.box("putty", 0.613, 0.933, -4.556, 2.336, 0.044, 0.802);
  r.box("base", 0.613, 0.486, -4.178, 2.101, 0.705, 0.046);
  lectern(r, -0.926, -4.525, "walnut", "merbau", 0.763);
  r.solid("oak", -0.058, 1.013, 5.486, 4.905, 2.026, 0.129);
  r.solid("frost", -0.058, 2.415, 5.486, 4.904, 0.783, 0.07);
  range(6, 0.989, (x) => r.box("iron", x - 0.058, 2.445, 5.486, 0.032, 0.809, 0.079));
  r.station("VT139", 0.111, -2.584, rad(3));
  r.station("VT140", -0.913, 1.89, rad(-43));
  return r;
}
export function physicsRoom(id: string) {
  if (id === "149") return big();
  if (id === "150") return small();
  throw Error(id);
}
