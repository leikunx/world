import { type Layout, quarterTurn as Q, range } from "./layout";
import { glass, pull } from "./room";

// Pool-local frame. The two long windows are on opposite banks AND opposite
// halves of the pool. VT141 faces the cardio side. VT142 is at the starts.
export const cardioX = 22.299,
  cardioZ = -12.5;
const glassX = 16.899,
  doorZ = cardioZ - 6.614;
function drape(r: Layout, x: number, z: number, yaw: number) {
  r.at(x, z, yaw, () =>
    range(17, 0.058, (u, i) => {
      r.box(
        "greenCurtain",
        u,
        1.753,
        0.037 * Math.cos(i * 1.73),
        0.091,
        3.47,
        0.042,
        Math.sin(i * 1.73) * 0.927,
      );
    }),
  );
}
function cardioScreen(r: Layout) {
  const left = cardioZ - 10.5,
    right = cardioZ + 10.5;
  const half = 1.2095;
  for (const [a, b] of [
    [left, doorZ - half],
    [doorZ - half, doorZ + half],
    [doorZ + half, right],
  ] as const)
    glass(r, glassX, (a + b) / 2, b - a, 3.611, Q);
  for (const s of [-1, 1]) pull(r, glassX + 0.032, doorZ + s * 0.083, Q);
  for (const z of [-9.573, -8.184, -4.537, 1.544, 8.554]) drape(r, glassX + 0.235, cardioZ + z, Q);
  // A separate glazed return faces the brick entry. Glazing remains a barrier.
  r.box("iron", glassX, 3.542, cardioZ, 0.106, 0.114, 21);
}
function strengthFront(r: Layout) {
  // The solid wall ends before the weights room and the upper opening
  // continues above the beam. Retain the handrail in front of both.
  r.solid("chalk", -16.967, 1.858, -11.5, 0.156, 3.716, 27);
  r.solid("chalk", -16.967, 1.858, 22.5, 0.156, 3.716, 5);
  r.solid("chalk", -16.967, 3.288, 11, 0.215, 0.86, 18.04);
  range(4, 4.5, (z) => glass(r, -glassX, 11 + z, 4.5, 2.859, Q));
  for (const z of [2.358, 6.683, 11.01, 15.403, 19.657]) {
    r.at(-17.154, z, Q, () =>
      range(10, 0.073, (x, i) =>
        r.box(
          "greenCurtain",
          x,
          1.422,
          0.056 * Math.cos(2 * i),
          0.099,
          2.833,
          0.062,
          Math.sin(2 * i),
        ),
      ),
    );
  }
  for (const y of [0.128, 1.021]) r.box("iron", -14.232, y, -0.039, 0.058, 0.054, 49.806);
  r.barrier(-14.232, -0.039, 0.085, 49.806, 0, false, 1.045);
  range(25, 2.043, (z) => r.box("iron", -14.232, 0.532, z, 0.065, 1.064, 0.054));
  range(330, 0.15, (z) => r.box("iron", -14.232, 0.566, z, 0.024, 0.902, 0.018));
}
function gymBeyond(r: Layout, cardio: boolean) {
  const side = cardio ? 1 : -1;
  const z = cardio ? cardioZ : 11,
    length = cardio ? 21 : 18;
  r.box(cardio ? "honeyOak" : "trainingMat", side * 21.901, -0.067, z, 10, 0.134, length);
  r.box("chalk", side * 21.901, 3.671, z, 10, 0.12, length);
  r.box("day", side * 26.952, 1.924, z, 0.053, 3.899, length);
  for (const s of [-1, 1])
    r.box("chalk", side * 21.909, 1.803, z + (s * length) / 2, 10.08, 3.606, 0.141);
  range(14, length / 14, (u, i) => {
    r.box("iron", side * 26.461, 1.826, z + u, 0.072, 3.612, 0.071);
    r.oval(i % 2 ? "leaf" : "sprout", side * 26.514, 0.633, z + u, 0.271, 1.248, 1.73);
  });
  if (cardio) {
    cardioScreen(r);
    for (const u of [-8.784, -4.625, -3.176, -1.727, -0.278, 2.824, 4.158, 5.492, 6.826]) {
      r.at(cardioX - 3.606, z + u, Q, () => {
        r.box("black", 0, 0.172, 0, 0.892, 0.234, 1.911);
        for (const s of [-1, 1]) {
          r.box("steel", s * 0.394, 0.853, -0.628, 0.092, 1.244, 0.116, 0, -0.135);
          r.box("black", s * 0.394, 1.088, -0.333, 0.076, 0.091, 0.754);
        }
        r.box("graphite", 0, 1.422, -0.669, 0.854, 0.367, 0.196, 0, -0.516);
        r.box("screen", 0, 1.46, -0.57, 0.439, 0.168, 0.021, 0, -0.516);
      });
    }
  } else {
    range(5, 3.43, (u) => {
      for (const t of [-1, 1]) {
        r.box("steel", -18.416, 1.076, z + u + t * 0.693, 0.089, 2.152, 0.091);
        r.round("black", -18.267, 1.121, z + u + t * 0.727, 0.546, 0.148, Q);
      }
      r.box("iron", -18.416, 2.114, z + u, 0.091, 0.082, 1.597);
      r.round("chrome", -18.267, 1.121, z + u, 0.061, 1.825, Q);
      r.box("black", -18.703, 0.424, z + u, 1.55, 0.105, 0.526);
    });
  }
}
export function poolWindows(r: Layout) {
  strengthFront(r);
  gymBeyond(r, false);
  gymBeyond(r, true);
}

// Seen from VT144, outside the playable envelope. The mirrored wall in
// this room already occupies the reflection pass. Use the far surface and
// seven lane lines at their physical spacing without a second mirror pass.
export function poolFromCardio(r: Layout) {
  r.at(-cardioX, -cardioZ, 0, () => {
    cardioScreen(r);
    r.box("pool", 0, -0.075, 0, 20, 0.15, 50);
    range(7, 2.5, (x, i) => {
      for (const s of [-1, 1]) r.box("redCloth", x, 0.034, 22.5 * s, 0.115, 0.117, 5);
      r.box(i === 3 ? "cream" : i % 2 ? "teal" : "blueTape", x, 0.034, 0, 0.106, 0.105, 40);
    });
    for (const side of [-1, 1]) {
      r.box("deck", 13.45 * side, -0.094, 0, 6.9, 0.188, 50);
      r.box("putty", 10.097 * side, 0.002, 0, 0.194, 0.005, 50);
      r.box("ochre", 10.639 * side, 0.002, 0, 0.294, 0.005, 50);
      r.box("chalk", side * 14.62, 3.824, 0, 7.83, 0.226, 50.35);
      r.box("base", side * 11.155, 4.194, 0, 0.291, 0.692, 50);
      range(9, 6.25, (z) => r.round("chalk", side * 12.55, 1.979, z, 0.509, 3.958));
    }
    strengthFront(r);
    gymBeyond(r, false);
    r.box("chalk", 0, 6.157, 0, 22.86, 0.179, 50);
    r.box("day", 0, 4.53, 25.1, 34, 9.1, 0.122);
    r.box("deck", 0, -0.092, -28, 34, 0.184, 6);
    r.box("brick", 0, 2.295, -31, 34, 4.59, 0.138);
    for (const x of [-5.02, 3.1]) r.box("charcoal", x, 1.393, -30.884, 2.215, 2.786, 0.088);
    r.box("chalk", 0, 3.824, -28, 34, 0.226, 6);
    r.box("day", -16.344, 3.985, -28, 0.05, 8, 6);
    range(14, 0.385, (v, j) =>
      r.oval(
        j % 2 ? "sprout" : "leaf",
        -16.033,
        0.806,
        -28 + v,
        0.65,
        1.544 + Math.sin(j) * 0.448,
        0.711,
      ),
    );
  });
}
