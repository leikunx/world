import { Layout, range, halfTurn as H, quarterTurn as Q } from "./layout";
import { lowCupboard, monitor, plant } from "./furniture";

// LINC 2F C and D, viewed across the circular stair from VT020–022.
// The two sides have different uses. Positive X goes to the western gallery.
export function libraryCounters(r: Layout) {
  newBooks(r);
  circulation(r);
}

function newBooks(r: Layout) {
  // Rounded cream plinth, lower shadow line and a separate slanting display.
  r.at(7.21, 12.31, 0.261, () => {
    const half = 2.42;
    for (const [w, y, h, f] of [
      [0.812, 0.042, 0.084, "slate"],
      [0.967, 0.51, 0.89, "ivory"],
      [1.008, 0.967, 0.047, "walnut"],
    ] as const) {
      r.box(f, 0, y, 0, half * 2, h, w);
      for (const s of [-1, 1]) r.round(f, half * s, y, 0, w, h);
    }
    r.barrier(0, 0, half * 2, 1.008, 0, false, 0.992);
    for (const s of [-1, 1]) r.barrier(s * half, 0, 1.008, 1.008, 0, true, 0.992);
    r.box("ivory", 0, 1.228, 0.016, 4.964, 0.496, 0.074, 0, 0.296);
    r.box("chalk", 0, 1.006, -0.096, 4.968, 0.064, 0.193);
    r.box("silver", 0, 1.466, 0.085, 4.975, 0.024, 0.069);
    const colours = ["printNight", "printRose", "printSepia", "printBlue", "printSun", "slate"];
    range(13, 0.361, (u, i) => {
      const x = u + (i % 3) * 0.012;
      const w = 0.195 + ((i * 5) % 7) * 0.01;
      const h = 0.249 + ((i * 7) % 9) * 0.009;
      r.box("linen", x, 1.039 + h * 0.49, -0.069, w, h, 0.028, 0, 0.296);
      r.box(
        colours[i % colours.length]!,
        x,
        1.039 + h * 0.49,
        -0.085,
        w + 0.005,
        h + 0.005,
        0.004,
        0,
        0.296,
      );
      r.box("ivory", x, 1.025 + h * 0.831, -0.085 + h * 0.09, w * 0.686, 0.015, 0.006, 0, 0.296);
    });
    r.round("brass", 2.592, 1.104, 0, 0.083, 0.201);
    r.round("iron", 2.592, 1.014, 0, 0.192, 0.044);
    r.oval("brass", 2.592, 1.256, 0, 0.139, 0.148, 0.122);
  });
}

function circulation(r: Layout) {
  // A shallow bend breaks up the timber front. The writing ledge is set
  // back from the next aisle so a visitor can cross to the stairs.
  const segment = (x: number, z: number, w: number, yaw: number, pc: boolean) => {
    r.at(x, z, yaw, () => {
      r.solid("birch", 0, 0.492, 0, w, 0.984, 0.846);
      r.box("walnut", 0, 0.044, 0.426, w, 0.087, 0.021);
      r.box("iron", 0, 0.997, 0, w + 0.027, 0.047, 0.899);
      range(3, 0.193, (v) => r.box("oak", 0, 0.502 + v, 0.423, w, 0.006, 0.009));
      if (pc) {
        r.at(0.26, 0.047, H, () => monitor(r, 0, 0), 0.254);
        r.box("black", -0.364, 1.083, 0.132, 0.182, 0.126, 0.129);
        r.box("silver", -0.364, 1.154, 0.132, 0.161, 0.023, 0.109);
      }
    });
  };
  segment(-4.993, 12.808, 1.984, H - 0.128, true);
  segment(-6.821, 12.428, 1.907, H - 0.294, true);
  segment(-8.531, 12.047, 1.828, H - 0.19, true);
  segment(-11.011, 11.132, 1.879, Q + 0.657, false);
  // Black-backed recess, its heading and clock are visible in both photos.
  // The return leaves a full glazed bay beside the shelves (VT020).
  r.at(-9.03, 14.716, H, () => {
    r.solid("oak", 0, 1.764, 0, 5.606, 3.528, 0.188);
    r.box("slate", 0, 1.896, 0.124, 5.272, 2.622, 0.082);
    for (const s of [-1, 1]) r.box("oak", s * 2.69, 1.896, 0.357, 0.182, 2.697, 0.625);
    r.box("warm", 0, 3.134, 0.19, 5.244, 0.039, 0.072);
    r.box("oak", 0, 3.278, 0.298, 5.6, 0.116, 0.726);
    lowCupboard(r, 0, 0.413, 5.206, 0.796, 0.446, "oak");
    r.sign("CIRCULATION COUNTER", -1.233, 2.743, 0.168, 2.126, 0.239, 0, "slate");
    for (const [y, x, w] of [
      [1.531, -1.304, 2.359],
      [1.954, 1.493, 2.07],
      [2.526, 1.489, 2.11],
    ] as const) {
      r.box("walnut", x, y, 0.365, w, 0.055, 0.362);
      range(4, w * 0.222, (u, i) => {
        if (y === 1.531 && i === 3) return;
        if (i % 2 === 1) {
          r.box("brass", x + u, y + 0.211, 0.386, 0.094, 0.352, 0.093);
          r.round("graphite", x + u, y + 0.052, 0.386, 0.188, 0.065);
          r.oval("brass", x + u, y + 0.375, 0.386, 0.177, 0.105, 0.126);
        } else {
          r.box("oak", x + u, y + 0.235, 0.429, 0.31, 0.422, 0.039);
          r.box("linen", x + u, y + 0.235, 0.454, 0.269, 0.385, 0.015);
          r.box("teal", x + u, y + 0.216, 0.468, 0.128, 0.158, 0.012);
        }
      });
    }
    r.round("black", 0.006, 2.064, 0.232, 0.562, 0.088, Q);
    r.round("ivory", 0.006, 2.064, 0.287, 0.506, 0.028, Q);
    r.box("graphite", 0.052, 2.089, 0.309, 0.127, 0.016, 0.008, 0, 0, 0.47);
    r.box("graphite", -0.038, 2.149, 0.309, 0.015, 0.212, 0.008, 0, 0, 0.47);
  });
  plant(r, -10.93, 12.679, 1.487);
}
