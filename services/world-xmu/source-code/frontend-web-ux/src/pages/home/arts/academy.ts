import { post } from "../campus";
import { frame, level, pitch, west, type Site } from "./frame";
import type { Room } from "./school";

const light = "#fff4d1";
const charcoal = "#414748";
const oak = "#bf9971";
const maple = "#d6b594";
const linen = "#e7e1d2";
const chairBlue = "#527079";

function fixture(s: Site, x: number, z: number, y: number, w: number) {
  const ceiling = y + pitch - 0.21;
  s.box(x, z, w, 0.23, ceiling - 0.089, ceiling + 0.018, "#cbc7be");
  s.box(x, z, w - 0.16, 0.137, ceiling - 0.096, ceiling - 0.087, light);
}

function seat(s: Site, x: number, z: number, y: number, color: string, yaw = 0, padded = false) {
  const here = s.axes;
  s.at(frame(here, x, z, yaw));
  s.box(0, 0, 0.44, 0.432, y + 0.414, y + 0.477, color);
  s.box(0, 0.177, 0.447, 0.058, y + 0.466, y + 0.899, color);
  if (padded) {
    for (const dx of [-0.178, 0.178]) {
      for (const dz of [-0.158, 0.158]) s.box(dx, dz, 0.039, 0.039, y, y + 0.422, charcoal);
      s.box(dx, 0.013, 0.047, 0.344, y + 0.651, y + 0.688, charcoal);
    }
  } else {
    s.box(0, 0.045, 0.095, 0.135, y + 0.036, y + 0.417, charcoal);
    s.box(0, 0, 0.376, 0.345, y, y + 0.039, charcoal);
  }
  s.at(here);
}

function table(s: Site, x: number, z: number, y: number, w: number, d: number) {
  s.box(x, z, w, d, y + 0.715, y + 0.75, maple);
  for (const dx of [-w / 2 + 0.1, w / 2 - 0.1])
    s.box(x + dx, z, 0.055, d - 0.1, y, y + 0.722, charcoal);
}

function cabinet(s: Site, x: number, z: number, y: number, w: number, yaw = 0) {
  const here = s.axes;
  s.at(frame(here, x, z, yaw));
  s.wall(0, 0, w, 0.45, y, y + 0.786, oak);
  s.box(0, 0.005, w + 0.046, 0.478, y + 0.786, y + 0.819, maple);
  s.box(0, 0.228, 0.019, 0.013, y + 0.045, y + 0.771, "#806346");
  for (const dx of [-0.057, 0.057]) s.box(dx, 0.24, 0.031, 0.031, y + 0.625, y + 0.728, charcoal);
  s.at(here);
}

function chalkboard(s: Site, wz: number, y: number, width: number) {
  s.box(0, wz, width, 0.083, y + 0.945, y + 2.34, "#9e9784");
  s.box(0, wz + 0.048, width - 0.077, 0.031, y + 1.002, y + 2.29, "#344e48");
  s.box(0, wz + 0.066, width - 0.09, 0.128, y + 0.928, y + 0.956, "#c3c2b4");
  for (const x of [-width * 0.417, width * 0.417])
    s.box(x, wz, 0.064, 0.389, y, y + 1.02, charcoal);
  s.block(0, wz, width, 0.392, y, y + 2.34);
}

function display(s: Site, x: number, z: number, y: number, w: number, yaw = 0) {
  const here = s.axes;
  s.at(frame(here, x, z, yaw));
  const h = w * 0.5625;
  const low = y + 1.22,
    hi = low + h;
  s.box(0, 0, w + 0.084, 0.104, low - 0.046, hi + 0.045, "#2c3035");
  s.box(0, 0.057, w, 0.021, low, hi, "#94babc");
  s.box(0, 0.072, w - 0.024, 0.012, low + 0.018, hi - 0.031, "#315274");
  s.box(0, 0.081, w - 0.12, 0.016, hi - 0.16, hi - 0.07, "#4a76a0");
  s.box(w * 0.208, 0.091, w * 0.414, 0.023, low + 0.16, hi - 0.28, "#648cac");
  s.box(w * 0.208, 0.104, w * 0.336, 0.01, low + 0.267, hi - 0.38, "#93b7c8");
  for (const [i, width] of [w * 0.265, w * 0.283, w * 0.188].entries())
    s.box(
      -w * 0.327 + width / 2,
      0.096,
      width,
      0.025,
      low + h * 0.5 - i * 0.095,
      low + h * 0.5 + 0.023 - i * 0.095,
      "#d8e4e4",
    );
  s.box(w * 0.208, 0.114, w * 0.18, 0.014, low + 0.43, hi - 0.47, "#446a91", 0);
  s.at(here);
}

function panel(s: Site, x: number, z: number, y: number, w: number, h: number, yaw: number) {
  const here = s.axes;
  s.at(frame(here, x, z, yaw));
  s.box(0, 0, w, 0.08, y, y + h, "#a57b57");
  for (let offset = -0.5 * w + 0.13; offset < 0.5 * w - 0.08; offset += 0.21)
    s.box(offset, 0.058, 0.112, 0.055, y + 0.023, y + h - 0.023, "#ba916b");
  s.at(here);
}

function conference(s: Site, { y, w, d }: Room) {
  const z = -d * 0.607;
  s.box(0, z, 1.625, 3.933, y + 0.69, y + 0.752, oak);
  s.box(0, z, 1.658, 3.951, y + 0.752, y + 0.787, "#c49a6f");
  for (const dz of [-1.2, 1.2]) {
    s.box(0, z + dz, 1.08, 0.117, y, y + 0.7, "#75593e");
    s.box(0, z + dz, 0.73, 0.018, y + 0.18, y + 0.707, "#96704f");
  }
  for (const side of [-1, 1]) {
    for (const dz of [-1.41, -0.47, 0.47, 1.41]) {
      seat(s, side * 1.028, z + dz, y, chairBlue, (side * Math.PI) / 2, true);
      s.box(side * 0.59, z + dz, 0.22, 0.303, y + 0.787, y + 0.805, "#f4f0de", side * 0.13);
    }
  }
  for (const dz of [-1.11, 0, 1.11]) {
    s.box(0, z + dz, 0.156, 0.108, y + 0.787, y + 0.825, charcoal);
    s.column(0.012, z + dz, 0.008, y + 0.824, y + 0.993, charcoal, false);
    s.box(0.033, z + dz, 0.074, 0.024, y + 0.987, y + 1.011, charcoal);
  }
  s.block(0, z, 2.51, 3.955, y, y + 0.95);
  panel(s, -w / 2 + 0.145, z, y + 0.51, 4.84, 2.71, Math.PI / 2);
  display(s, -w / 2 + 0.28, z, y, 3.345, Math.PI / 2);
  for (const dz of [-1.5, 0, 1.5])
    s.box(w / 2 - 0.131, z + dz, 0.11, 1.115, y + 1.08, y + 2.57, "#827f73");
  cabinet(s, w / 2 - 0.45, -1.49, y, 1.79, -Math.PI / 2);
  fixture(s, 0, -2.01, y, 3.14);
  fixture(s, 0, -5.37, y, 3.14);
}

function presentationRoom(s: Site, { y, w, d }: Room) {
  const z = -d + 0.21;
  panel(s, 0, z, y + 0.37, 4.72, 3.05, 0);
  display(s, 0.34, z + 0.13, y, 3.73);

  const lecternX = -w * 0.318,
    lecternZ = z + 1.13;
  s.wall(lecternX, lecternZ, 0.68, 0.47, y, y + 1.086, "#946342");
  s.box(lecternX, lecternZ, 0.76, 0.52, y + 1.086, y + 1.144, maple);
  s.box(lecternX, lecternZ + 0.124, 0.5, 0.051, y + 1.143, y + 1.454, charcoal);
  s.column(lecternX - 0.24, lecternZ - 0.084, 0.012, y + 1.145, y + 1.42, charcoal, false);
  s.box(lecternX - 0.22, lecternZ - 0.084, 0.075, 0.027, y + 1.407, y + 1.437, charcoal);

  for (const side of [-1, 1]) {
    const x = side * w * 0.266;
    for (const row of [3.1, 4.52, 5.94]) {
      table(s, x, -row, y, 1.79, 0.53);
      s.box(x, -row - 0.197, 1.52, 0.042, y + 0.52, y + 0.718, oak);
      for (const dx of [-0.436, 0.436]) {
        seat(s, x + dx, -row + 0.523, y, "#8a4842");
        s.box(x + dx, -row - 0.045, 0.19, 0.264, y + 0.751, y + 0.767, linen);
      }
      s.block(x, -row + 0.256, 1.79, 1.015, y, y + 0.91);
    }
  }
  for (const z of [-1.8, -4.31, -6.85]) fixture(s, 0, z, y, 3.22);
}

function seminar(s: Site, { w, d, y }: Room) {
  chalkboard(s, -d + 0.54, y, w * 0.38);
  for (const side of [-1, 1]) {
    const x = side * w * 0.274;
    for (const [row, z] of [-d * 0.38, -d * 0.596].entries()) {
      table(s, x, z, y, 1.61, 0.51);
      const seats = row === 0 ? [-0.394, 0.394] : [0];
      for (const dx of seats) seat(s, x + dx, z + 0.513, y, chairBlue);
      s.block(x, z + 0.256, 1.61, 1.002, y, y + 0.91);
    }
  }
  fixture(s, 0, -d * 0.29, y, w * 0.46);
  fixture(s, 0, -d * 0.68, y, w * 0.46);
}

function ensemble(s: Site, { w, d, y }: Room) {
  chalkboard(s, -d + 0.55, y, 3.17);
  cabinet(s, w * 0.5 - 0.42, -d + 2.26, y, 2.57, -Math.PI / 2);
  for (const side of [-1, 1]) {
    for (const z of [-d * 0.33, -d * 0.55]) {
      for (const offset of [2.26, 3.79]) {
        const x = side * offset,
          front = z - 0.54;
        seat(s, x, z, y, "#586266");
        s.column(x, front, 0.025, y + 0.022, y + 1.143, charcoal, false);
        s.box(x, front, 0.28, 0.265, y, y + 0.024, charcoal);
        s.c.box(x, y + 1.128, front, 0.464, 0.312, 0.029, "#454849", 0, 0, -0.62);
        s.box(x, front + 0.068, 0.47, 0.072, y + 0.991, y + 1.02, charcoal);
        s.block(x, z - 0.24, 0.472, 1.01, y, y + 1.26);
      }
    }
  }
  for (const z of [-d * 0.27, -d * 0.68]) for (const x of [-3, 3]) fixture(s, x, z, y, 3.43);
}

export function academy(s: Site, room: Room) {
  s.at(room.axes);
  if (room.id === "A301") conference(s, room);
  else if (room.id === "A411") presentationRoom(s, room);
  else if (room.id.startsWith("B")) ensemble(s, room);
  else seminar(s, room);
}

const palettes = [
  ["#d5b080", "#c05f40", "#465f6c", "#e6ce9a", "#703849"],
  ["#bbc6b7", "#df9c53", "#296c70", "#eef1cf", "#394663"],
  ["#ccb3a3", "#875e81", "#31496b", "#ddd295", "#a84f4c"],
  ["#aebdc5", "#d17450", "#53767c", "#e8d9b4", "#404b56"],
  ["#decaa2", "#b85c42", "#4b6a56", "#d0975b", "#355f78"],
  ["#b7c3a0", "#cb7a54", "#6c5c7d", "#eed4a3", "#4a5855"],
] as const;

function canvas(s: Site, x: number, y: number, side: number, index: number) {
  const [paper, warm, cool, highlight, ink] =
    palettes[(Math.floor(index / 3) + 2 * index) % palettes.length]!;
  const mid = y + 1.555;
  s.box(x, side * 0.195, 1.668, 0.013, y + 0.93, y + 2.182, linen);
  s.box(x, side * 0.204, 1.438, 0.014, mid - 0.507, mid + 0.507, paper);

  const direction = side * (Math.floor(index / 6) % 2 ? -1 : 1);
  let depth = 0.216;
  function stroke(dx: number, dy: number, w: number, h: number, shade: string, angle = 0) {
    s.c.box(x + direction * dx, mid + dy, side * depth, w, h, 0.008, shade, 0, direction * angle);
    depth += 0.005;
  }
  function circle(dx: number, dy: number, r: number, shade: string) {
    s.c.add(
      post,
      x + direction * dx,
      mid + dy,
      side * depth,
      r,
      0.008,
      r,
      shade,
      0,
      0,
      Math.PI / 2,
    );
    depth += 0.005;
  }

  switch (index % 3) {
    case 0:
      // Late light on the coastline, built from layered bands and silhouettes.
      circle(0.345, 0.228, 0.141, warm);
      stroke(0, -0.219, 1.425, 0.554, cool);
      stroke(-0.391, 0.054, 0.627, 0.07, ink, 0.11);
      stroke(-0.425, 0.063, 0.551, 0.082, ink, -0.125);
      stroke(0.243, -0.061, 0.64, 0.021, highlight);
      stroke(0.276, -0.137, 0.532, 0.025, highlight);
      stroke(-0.398, -0.405, 0.607, 0.111, ink);
      stroke(0.367, -0.316, 0.552, 0.022, highlight);
      stroke(-0.384, -0.249, 0.295, 0.018, highlight);
      break;
    case 1:
      // Offset pieces of colored paper, with a disk crossing the main axis.
      stroke(-0.257, 0.035, 0.432, 0.806, cool, -0.137);
      stroke(0.295, -0.09, 0.507, 0.539, ink, 0.286);
      circle(0.095, 0.124, 0.253, warm);
      stroke(0.069, -0.23, 0.876, 0.142, highlight, 0.178);
      circle(0.432, 0.318, 0.086, highlight);
      stroke(-0.188, 0.08, 0.077, 0.711, ink, 0.238);
      stroke(0.305, -0.045, 0.416, 0.025, highlight, -0.17);
      stroke(-0.411, -0.363, 0.188, 0.076, warm, 0.126);
      stroke(0.532, -0.307, 0.114, 0.02, paper);
      break;
    default:
      // Repeated upright slivers, arranged in two intersecting rhythms.
      stroke(-0.334, 0.009, 0.437, 0.89, ink, -0.096);
      stroke(0.118, -0.121, 1.1, 0.475, cool, 0.165);
      for (let i = 0; i < 5; i++)
        stroke(
          -0.292 + i * 0.177,
          0.031 + Math.abs(i - 2) * 0.085,
          0.072,
          0.487,
          i % 2 ? highlight : warm,
          -0.11,
        );
      circle(0.451, -0.211, 0.136, paper);
      circle(0.449, -0.21, 0.076, warm);
  }
  s.box(x + side * 0.621, side * 0.145, 0.285, 0.022, y + 0.607, y + 0.753, "#e6ddcb");
  s.box(x + side * 0.608, side * 0.161, 0.182, 0.008, y + 0.698, y + 0.711, "#776953");
  s.box(x + side * 0.646, side * 0.161, 0.112, 0.008, y + 0.667, y + 0.674, "#aaa088");
}

function track(s: Site, y: number, side: number) {
  const z = side * 1.02;
  s.box(0, z, 4.93, 0.05, y + 3.141, y + 3.222, charcoal);
  for (const x of [-2.21, 2.21])
    s.column(x, z, 0.009, y + 3.221, y + pitch - 0.18, charcoal, false);
  for (const x of [-1.53, 1.53]) {
    s.c.add(post, x, y + 3.025, z - side * 0.056, 0.076, 0.211, 0.076, charcoal, 0, 0, side * 0.43);
    s.c.add(post, x, y + 2.926, z - side * 0.1, 0.064, 0.016, 0.064, light, 0, 0, side * 0.43);
  }
}

function plinth(s: Site, x: number, z: number, y: number, width: number) {
  s.wall(x, z, width, width, y, y + 0.823, "#e4e2d8");
  s.box(x, z, width + 0.051, width + 0.051, y + 0.823, y + 0.855, "#f3eede");
  s.box(x, z + width / 2 + 0.008, 0.244, 0.018, y + 0.563, y + 0.713, "#c5baa7");
}

function sculptures(s: Site, y: number) {
  const b = y + 0.855;
  plinth(s, 12.77, 11.43, y, 1.27);
  // Water-worn pieces arranged in a helix on a steel foot.
  s.column(12.77, 11.43, 0.274, b, b + 0.049, "#4f4b39", false);
  for (let i = 0; i < 11; i++) {
    const angle = i * 0.38;
    s.c.box(
      12.77 + 0.124 * Math.sin(angle),
      b + 0.093 + i * 0.086,
      11.43 + 0.12 * Math.cos(angle),
      0.702 - i * 0.027,
      0.101,
      0.237,
      i % 3 ? "#987d48" : "#826b45",
      angle,
      i * 0.024,
    );
  }

  plinth(s, 14.74, 19.72, y, 1.37);
  // Ceramic bodies thrown in three profiles with visible glaze bands.
  for (const [dx, dz, scale, glaze] of [
    [-0.253, 0.143, 0.84, "#67a8a5"],
    [0.221, 0.125, 1.07, "#305e76"],
    [0.028, -0.229, 1.37, "#ba7857"],
  ] as const) {
    const x = 14.74 + dx,
      z = 19.72 + dz;
    s.column(x, z, 0.086 * scale, b, b + 0.101 * scale, "#a6886e", false);
    s.column(x, z, 0.142 * scale, b + 0.083 * scale, b + 0.313 * scale, glaze, false);
    s.column(x, z, 0.116 * scale, b + 0.31 * scale, b + 0.42 * scale, glaze, false);
    s.column(x, z, 0.082 * scale, b + 0.417 * scale, b + 0.512 * scale, glaze, false);
    s.column(x, z, 0.085 * scale, b + 0.507 * scale, b + 0.532 * scale, "#d1ae8c", false);
    s.column(x, z, 0.062 * scale, b + 0.531 * scale, b + 0.534 * scale, "#3e4d48", false);
  }

  plinth(s, 13.6, 28.04, y, 1.45);
  // A small timber assemblage composed of interlocking lengths.
  for (let i = 0; i < 4; i++) {
    const x = 13.24 + 0.22 * i;
    s.c.box(x, b + 0.412 - 0.054 * i, 28.04, 0.103, 0.831 - 0.107 * i, 0.124, oak, 0.17, -0.14);
    s.c.box(
      x + 0.013,
      b + 0.265 + 0.078 * i,
      28.04 + 0.027 * i,
      0.145,
      0.097,
      0.651,
      "#725647",
      0.7 - 0.3 * i,
      0.16,
    );
  }
}

export function exhibition(s: Site) {
  const y = level(0);
  for (const [row, z] of [15.38, 23.86, 32.35].entries()) {
    for (const [col, x] of [8.91, 20.27].entries()) {
      s.at(frame(west, x, z, (row - 1) * 0.28));
      for (const side of [-1, 1]) {
        track(s, y, side);
        for (const [j, offset] of [-1.46, 1.46].entries())
          canvas(s, offset, y, side, row * 8 + col * 4 + (side > 0 ? 2 : 0) + j);
      }
    }
  }
  s.at(west);
  sculptures(s, y);
}
