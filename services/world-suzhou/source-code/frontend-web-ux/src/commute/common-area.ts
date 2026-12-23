import type { Level } from "./levels";
import type { Sign } from "../region/landmark";
import { frame, tone, type Batch } from "../mesh";
import { Display, Wood, Glass } from "../finishes";
import { furnishings } from "./furniture";
import { type Vec } from "../geography";

export function commons(b: Batch, level: Level, signs: Sign[], oak: number) {
  const {
    bay,
    accent,
    feature: [x, z],
    pantry: [cx, cz],
    variant,
  } = level;
  const cream = 0xf3e9d2,
    black = 0x24333e,
    bronze = 0x966339;
  const { bar, fern, light } = furnishings(b, frame(b, 0, 0, 0), accent, oak);
  const box = b.box.bind(b);

  const soft = tone(accent, 1.47);
  const tones = [0xda6832, 0x83af36, 0x2699c5, 0xf3b02e];
  function wood(u: number, y: number, v: number, w: number, h: number, d: number, c = oak) {
    b.surface = Wood;
    box(u, y, v, w, h, d, c);
    b.surface = 0;
  }
  function cushion(u: number, v: number, w: number, tint: number) {
    box(u, 0.255, v, w - 0.06, 0.24, 0.74, black);
    box(u, 0.486, v, w, 0.25, 0.8, tint);
    box(u, 0.875, v + 0.34, w, 0.76, 0.21, tint);
    box(u, 0.984, v + 0.209, w * 0.85, 0.29, 0.098, tone(tint, 1.23));
  }
  function cafeTable(u: number, v: number, r: number) {
    bar(u, v, 0.256, 0.124, 0.18, black);
    bar(u, v, 0.057, 0.17, 0.797, black);
    bar(u, v, r, 0.79, 0.848, cream);
    fern(u, v, 0.849, r * 0.259);
  }
  function bottle(u: number, y: number, v: number, tint: number) {
    bar(u, v, 0.045, y, y + 0.145, tint);
    bar(u, v, 0.045, y + 0.145, y + 0.185, tint, 0.021);
    bar(u, v, 0.02, y + 0.18, y + 0.216, cream);
  }
  function stool(u: number, v: number, color: number) {
    bar(u, v, 0.18, 0.12, 0.153, black);
    bar(u, v, 0.039, 0.14, 0.782, black);
    bar(u, v, 0.225, 0.76, 0.842, color);
    box(u, 0.955, v - 0.193, 0.335, 0.295, 0.071, color);
    box(u, 0.354, v - 0.068, 0.305, 0.025, 0.22, bronze);
  }
  // Tea counter and water station face the aisle on every floor. The island
  // has reachable stools, storage below, an espresso machine and task lights.
  wood(cx, 0.627, cz + 0.29, 4.13, 0.972, 0.845);
  box(cx, 1.137, cz + 0.29, 4.24, 0.08, 0.948, cream);
  for (let j = 0; j < 24; j++)
    wood(cx - 1.94 + j * 0.168, 0.636, cz - 0.151, 0.055, 0.916, 0.047, tone(oak, 0.76));
  for (let i = 0; i < 3; i++) stool(cx - 0.86 + i * 0.87, cz - 0.78, i === 1 ? accent : oak);
  const sideRack = cx + Math.sign(cx) * 1.525;
  box(sideRack, 1.453, cz + 0.35, 0.676, 0.56, 0.445, black);
  box(sideRack, 1.431, cz + 0.117, 0.48, 0.293, 0.044, 0x748283);
  box(sideRack, 1.666, cz + 0.102, 0.257, 0.052, 0.054, 0x88e9d9);
  for (const s of [-1, 1]) bar(sideRack + 0.115 * s, cz + 0.04, 0.069, 1.18, 1.308, cream);
  fern(cx - Math.sign(cx) * 1.73, cz + 0.367, 1.19, 0.15);
  for (let i = 0; i < 5; i++)
    bottle(cx - 0.84 + 0.17 * i, 1.178, cz + 0.526, i % 2 ? accent : bronze);
  wood(cx, 3.45, cz + 0.3, 4.85, 0.205, 1.32);
  for (let i = -2; i <= 2; i++) {
    const u = cx + i * 0.801;
    bar(u, cz + 0.22, 0.012, 2.84 + 0.095 * (i % 2), 3.46, black);
    bar(u, cz + 0.22, 0.197, 2.505 + 0.095 * (i % 2), 2.85 + 0.095 * (i % 2), bronze, 0.06);
    b.surface = Display;
    bar(u, cz + 0.22, 0.186, 2.491 + 0.095 * (i % 2), 2.51 + 0.095 * (i % 2), 0xffefbb);
    b.surface = 0;
  }
  signs.push({
    at: [cx, 3.448, cz - 0.369],
    angle: Math.PI,
    w: 1.46,
    h: 0.184,
    title: "茶水  /  TEA",
    color: "#604530",
  });
  box(x, 0.126, z, 5.35, 0.035, 3.572, tone(accent, 0.62));
  box(x, 0.153, z, 5.18, 0.024, 3.409, tone(accent, 0.79));
  // The internal display is oriented towards the workstations. The sign and
  // the real bay silhouettes also identify the room from the lift.
  const wall = z + 1.604;
  wood(x, 1.81, wall, 5.125, 3.348, 0.122);
  for (let j = 0; j < 25; j++)
    wood(x - 2.35 + j * 0.196, 1.79, wall - 0.109, 0.097, 3.22, 0.114, j % 5 ? oak : bronze);
  // Place the name on the leading face of deep canopies. A plaque on the
  // back wall can be partly hidden even from the middle of the aisle.
  const greenhouse = bay === "garden" && level.office === "ms-25";
  const readingRoom = bay === "library" && level.office === "ms-25";
  if (greenhouse) {
    for (const s of [-1, 1]) bar(x + s * 0.731, z - 0.931, 0.025, 2.213, 2.556, black);
    box(x, 2.085, z - 0.931, 2.418, 0.394, 0.086, black);
  } else if (readingRoom) box(x, 3.01, wall - 0.784, 3.29, 0.496, 0.101, bronze);
  signs.push({
    at: greenhouse
      ? [x, 2.085, z - 0.984]
      : readingRoom
        ? [x, 3.01, wall - 0.85]
        : [x, 3.051, wall - 0.19],
    angle: Math.PI,
    w: greenhouse ? 2.364 : 3.2,
    h: greenhouse ? 0.366 : 0.445,
    title: level.label + "  " + level.name,
    color: "#1c343d",
  });
  for (const s of [-1, 1]) {
    light(x + s * 1.475, 3.554, z, 0.137, 2.486);
    fern(x + s * 2.211, z - 0.987, 0.168, 0.231);
  }
  function poster(y: number, w = 3.35, h = 1.41) {
    box(x, y, wall - 0.236, w + 0.155, h + 0.16, 0.141, black);
    b.surface = Display;
    box(x, y, wall - 0.318, w, h, 0.056, 0x1a3949);
    for (let i = 0; i < 13; i++) {
      const bar = (0.25 + 0.58 * (0.5 + 0.5 * Math.sin(i * 0.76 + variant))) * h;
      box(
        x + (w * (i - 6)) / 14,
        y + bar / 2 - h * 0.46,
        wall - 0.356,
        w / 22,
        bar,
        0.034,
        i % 4 === 0 ? 0xf3b74e : 0x56ccb9,
      );
    }
    b.surface = 0;
  }
  if (greenhouse) {
    // Daylight panels under a pitched lattice over two planted benches.
    for (const s of [-1, 1]) {
      const u = x + s * 1.81;
      for (const v of [z - 0.93, z + 1.13]) {
        box(u, 1.233, v, 0.096, 2.142, 0.096, cream);
        b.beam([u, 2.3, v], [x, 2.72, v], 0.112, 0.112, cream);
        b.beam([u, 1.738, v], [u - 0.49 * s, 2.4, v], 0.074, 0.074, cream);
      }
      for (let j = 0; j < 4; j++) {
        const a = x + s * j * 0.4525,
          y = 2.72 - j * 0.105;
        b.surface = Display;
        b.beam(
          [a, y, z + 0.1],
          [a + s * 0.4525, y - 0.105, z + 0.1],
          2.01,
          0.033,
          j % 2 ? 0xa4d8e6 : 0xe1f3f4,
        );
        b.surface = 0;
        box(a + s * 0.4525, y - 0.105, z + 0.1, 0.069, 0.085, 2.08, black);
      }
      wood(x + s * 1.12, 0.397, z + 0.178, 1.102, 0.47, 1.875);
      box(x + s * 1.12, 0.645, z + 0.178, 1.137, 0.054, 1.9, cream);
      for (let j = -1; j <= 1; j++)
        fern(x + s * 1.12, z + 0.22 + j * 0.58, 0.672, 0.19 + (j + 1) * 0.042);
    }
    box(x, 2.718, z + 0.1, 0.119, 0.128, 2.24, cream);
    for (let i = 0; i < 5; i++) wood(x, 0.184, z - 1.27 + i * 0.515, 1.016, 0.04, 0.471);
  } else if (bay === "garden" && level.office === "zhongmeng") {
    // Echo the alternating orange soffits of the south facade in miniature.
    for (const s of [-1, 1]) {
      box(x + 1.22 * s, 1.28, z + 0.887, 0.108, 2.23, 0.113, black);
      b.beam([x + 1.37 * s, 0.17, z - 0.39], [x + 0.48 * s, 2.23, z + 0.72], 0.112, 0.108, cream);
    }
    for (let i = 0; i < 3; i++) {
      const h = 0.4 + i * 0.787,
        u = x + (i % 2 ? 0.44 : -0.44),
        v = z + i * 0.44 - 0.15;
      box(u, h, v, 3.41, 0.126, 1.024, 0xea843f);
      box(u, h + 0.104, v, 3.42, 0.082, 1.032, cream);
      for (let j = -2; j <= 2; j++)
        fern(u + j * 0.638, v, h + 0.145, 0.111 + ((j + i + 2) % 3) * 0.017);
      const depth = z + 1.24 - v;
      for (const s of [-1, 1])
        box(x + s * 1.22, h - 0.085, v - 0.32 + depth / 2, 0.09, 0.094, depth, black);
    }
    wood(x, 0.278, z - 1.143, 3.603, 0.225, 0.312);
  } else if (bay === "garden") {
    // A moon gate with separate front, back, inner and outer reveals.
    const r = 1.05,
      y = 1.395;
    const arc = (i: number, a: number, d: number): Vec => [
      x + Math.cos((i * Math.PI) / 22) * a,
      y + Math.sin((i * Math.PI) / 22) * a,
      z + d,
    ];
    for (let j = 0; j < 44; j++) {
      b.quad(
        arc(j, r, -0.093),
        arc(j + 1, r, -0.093),
        arc(j + 1, r + 0.15, -0.093),
        arc(j, r + 0.15, -0.093),
        cream,
      );
      b.quad(
        arc(j, r + 0.15, 0.093),
        arc(j + 1, r + 0.15, 0.093),
        arc(j + 1, r, 0.093),
        arc(j, r, 0.093),
        cream,
      );
      for (const a of [r, r + 0.15]) {
        const d = a === r ? 0.093 : -0.093;
        b.quad(arc(j, a, d), arc(j + 1, a, d), arc(j + 1, a, -d), arc(j, a, -d), 0xd5bc91);
      }
    }
    for (const s of [-1, 1]) wood(x + 0.61 * s, 0.31, z, 0.123, 0.43, 0.334);
    for (let j = -3; j <= 3; j++) fern(x + j * 0.63, z + 0.63, 0.165, 0.21 + Math.abs(j) * 0.057);
    for (let i = 0; i < 4; i++)
      bar(x + (i - 1.5) * 0.574, z - 0.816, 0.247, 0.17, 0.31 + i * 0.022, 0x9fa19b, 0.2);
  } else if (bay === "library" || bay === "lockers") {
    const locker = bay === "lockers";
    wood(x, 1.457, wall - 0.327, 4.514, 2.534, 0.372, 0x4c382a);
    for (let j = 0; j < 5; j++) {
      const y = 0.256 + j * 0.485;
      wood(x, y, wall - 0.489, 4.636, 0.068, 0.556);
      if (locker)
        for (let k = -4; k <= 4; k++) {
          const u = x + k * 0.49;
          box(u, y + 0.255, wall - 0.618, 0.467, 0.448, 0.238, (k + j) % 5 ? cream : soft);
          box(u + 0.139, y + 0.236, wall - 0.756, 0.055, 0.062, 0.049, black);
          for (let a = 0; a < 3; a++)
            box(u, y + 0.337 + 0.036 * a, wall - 0.748, 0.187, 0.011, 0.022, bronze);
        }
      else
        for (let k = 0; k < 38; k++) {
          const u = x + (k - 18.5) * 0.115;
          const h = 0.246 + 0.081 * ((k * 7 + j) % 3);
          box(
            u,
            y + 0.033 + h * 0.5,
            wall - 0.55,
            0.105,
            h,
            0.28,
            [accent, cream, 0x4a6172, 0x984d2b, 0xc49e55][(k + 3 * j) % 5]!,
          );
          box(u, y + 0.116, wall - 0.699, 0.087, 0.023, 0.019, 0xf2ddbb);
        }
    }
    if (level.office === "ms-26" && locker) {
      // A short bench and a maintenance stand with two spare wheels.
      wood(x - 0.944, 0.61, z - 0.64, 1.77, 0.081, 0.55);
      for (const s of [-1, 1]) {
        box(x - 0.944 + s * 0.701, 0.37, z - 0.64, 0.084, 0.411, 0.45, black);
        const u = x + 0.945 + s * 0.411;
        box(u, 0.23, z - 0.711, 0.62, 0.13, 0.305, black);
        box(u, 0.878, z - 0.711, 0.069, 1.225, 0.075, accent);
        for (let i = 0; i < 24; i++) {
          const at = (j: number): Vec => [
            u + 0.326 * Math.cos((Math.PI * j) / 12),
            1.362 + 0.326 * Math.sin((Math.PI * j) / 12),
            z - 0.83,
          ];
          b.beam(at(i), at(i + 1), 0.065, 0.057, black);
          if (i % 2 === 0) b.beam([u, 1.362, z - 0.83], at(i), 0.012, 0.013, 0xbcdeed);
        }
        box(u, 1.362, z - 0.779, 0.085, 0.083, 0.231, bronze);
      }
    } else if (level.office === "ms-26") {
      for (const s of [-1, 1]) cushion(x + s * 0.884, z + 0.12, 1.71, soft);
      for (let i = 0; i < 6; i++)
        box(
          x + (i - 2.5) * 0.617,
          0.201,
          z - 0.934 + (i % 2) * 0.167,
          0.546,
          0.072,
          0.545,
          0xbdb8a9,
        );
    } else {
      for (const s of [-1, 1]) box(x + 1.505 * s, 0.413, z - 0.671, 0.108, 0.49, 0.499, black);
      wood(x, 0.694, z - 0.671, 3.55, 0.083, 0.541);
      if (!locker) {
        box(x, 2.759, wall - 0.52, 4.752, 0.111, 0.74, accent);
        for (const s of [-1, 1]) light(x + s * 1.08, 2.683, wall - 0.803, 1.679, 0.084);
      }
    }
  } else if (bay === "cafe" && level.office === "ms-26") {
    wood(x, 0.69, z + 0.02, 3.93, 1.05, 0.72);
    for (let i = -12; i <= 12; i++)
      wood(x + i * 0.15, 0.705, z - 0.372, 0.069, 0.99, 0.078, bronze);
    box(x, 1.254, z + 0.02, 4.08, 0.085, 0.92, cream);
    for (let i = -1; i <= 1; i++) {
      const u = x + i * 1.237;
      stool(u, z - 0.96, i ? accent : cream);
      bar(u, z, 0.076, 1.296, 1.448, black, 0.081);
      bar(u, z, 0.071, 1.448, 1.456, bronze);
      bar(u, z, 0.016, 2.461, 3.629, black);
      bar(u, z, 0.247, 2.183, 2.517, 0xc67931, 0.067);
      b.surface = Display;
      bar(u, z, 0.196, 2.154, 2.185, 0xffdf81);
      b.surface = 0;
    }
    for (const s of [-1, 1]) fern(x + s * 1.773, z + 0.249, 1.297, 0.144);
  } else if (bay === "cafe" && level.office === "zhongmeng") {
    wood(x, 0.95, z + 0.876, 3.677, 1.57, 0.51, bronze);
    for (let i = -3; i <= 3; i++) {
      const u = x + 0.505 * i;
      wood(u, 1.003, z + 0.59, 0.472, 1.432, 0.085);
      box(u, 1.451, z + 0.532, 0.171, 0.046, 0.041, black);
      bar(u, z + 0.84, 0.16, 1.735, 2.114, i % 2 ? accent : cream, 0.144);
      bar(u, z + 0.84, 0.123, 2.113, 2.178, black);
    }
    wood(x, 0.503, z - 0.558, 1.55, 0.677, 0.547);
    box(x, 0.883, z - 0.558, 2.249, 0.112, 0.97, 0xe88739);
    bar(x, z - 0.524, 0.157, 0.939, 1.205, 0x78a799, 0.19);
    bar(x, z - 0.524, 0.182, 1.205, 1.29, 0x487876, 0.081);
    b.beam([x - 0.13, 1.033, z - 0.517], [x - 0.385, 1.236, z - 0.517], 0.069, 0.087, 0x78a799);
    for (const s of [-1, 1]) {
      cushion(x + s * 1.574, z - 0.474, 0.808, cream);
      for (let j = 0; j < 2; j++)
        bar(x + s * (0.564 + 0.265 * j), z - 0.684, 0.052, 0.939, 1.059, cream, 0.092);
    }
  } else if (bay === "cafe" || bay === "lounge") {
    for (let i = -1; i <= 1; i++) cushion(x + i * 1.248, z + 0.677, 1.246, i ? soft : 0xe5c78e);
    for (const s of [-1, 1]) {
      if (bay === "cafe") cafeTable(x + s * 0.989, z - 0.502, 0.511);
      else {
        wood(x + s * 0.757, 0.485, z - 0.517, 1.45, 0.097, 0.784);
        box(x + s * 0.757, 0.315, z - 0.517, 0.967, 0.305, 0.451, black);
        fern(x + s * 0.795, z - 0.517, 0.537, 0.151);
      }
    }
    if (bay === "lounge" && level.office === "ms-25") {
      for (let i = -9; i <= 9; i++) {
        const u = x + i * 0.22;
        const top = 2.36 + Math.cos(i * 0.67) * 0.316;
        bar(u, z + 1.243, 0.072, 0.165, top, i % 2 ? accent : soft);
        for (const h of [0.89, 1.62, 2.041]) bar(u, z + 1.243, 0.084, h, h + 0.052, 0xb3bf62);
      }
      for (const s of [-1, 1]) box(x + s * 1.932, 0.983, z + 0.516, 0.139, 1.633, 1.191, accent);
    } else if (bay === "lounge")
      for (let j = 0; j < 3; j++) {
        box(x - 1.25 + j * 1.25, 2.05, wall - 0.21, 1.08, 1.16, 0.076, cream);
        box(
          x - 1.25 + j * 1.25,
          2.05,
          wall - 0.259,
          0.903,
          0.997,
          0.028,
          tones[(variant + j) % 4]!,
        );
      }
    else
      for (const y of [1.731, 2.242]) {
        wood(x, y, wall - 0.316, 4.2, 0.077, 0.342);
        for (let i = 0; i < 18; i++)
          bottle(x - 1.892 + i * 0.219, y + 0.04, wall - 0.345, i % 3 ? accent : cream);
      }
  } else if (bay === "forum") {
    if (level.office === "ms-25") poster(1.966);
    else {
      for (let i = 0; i < 3; i++) {
        const u = x + (i - 1) * 1.335;
        box(u, 2.022, wall - 0.233, 1.283, 1.471, 0.128, black);
        b.surface = Display;
        for (let j = 0; j < 3; j++)
          box(
            u,
            2.276 - j * 0.419,
            wall - 0.311,
            1.131 - j * 0.187,
            0.242,
            0.04,
            tones[(i + j) % 4]!,
          );
        b.surface = 0;
      }
    }
    for (let j = 0; j < 3; j++) {
      const h = 0.23 + j * 0.22;
      wood(x, 0.164 + h / 2, z + 0.358 - j * 0.584, 3.86, h, 0.58);
      for (let i = -1; i <= 1; i++)
        box(
          x + i * 1.15,
          h + 0.214,
          z + 0.358 - j * 0.584,
          0.809,
          0.098,
          0.424,
          (j + i) % 2 ? soft : cream,
        );
    }
  } else if (bay === "games") {
    const chess = level.office === "zhongmeng";
    const size = chess ? 1.49 : 3.05;
    for (const s of [-1, 1])
      for (const r of [-1, 1])
        wood(x + s * (size / 2 - 0.184), 0.536, z + r * 0.576, 0.152, 0.739, 0.151);
    wood(x, 0.885, z, size, 0.181, 1.57);
    if (chess) {
      for (let j = 0; j < 8; j++)
        for (let i = 0; i < 8; i++) {
          const u = x + (i - 3.5) * 0.173,
            v = z + (j - 3.5) * 0.173;
          box(u, 0.99, v, 0.172, 0.03, 0.172, (i + j) % 2 === 1 ? cream : bronze);
          if (j < 2 || j > 5)
            bar(
              u,
              v,
              0.063,
              1.004,
              j === 0 || j === 7 ? 1.226 : 1.153,
              j < 2 ? black : cream,
              0.025,
            );
        }
      for (const s of [-1, 1]) stool(x + s * 1.194, z, soft);
    } else {
      box(x, 0.994, z, 2.819, 0.059, 1.355, 0x116b5b);
      for (const s of [-1, 1])
        for (const k of [-1, 0, 1]) bar(x + 1.382 * k, z + s * 0.663, 0.075, 1.018, 1.029, black);
      for (let j = 0; j < 5; j++)
        for (let i = 0; i <= j; i++)
          bar(
            x + 0.441 + 0.084 * j,
            z + 0.096 * (i - j / 2),
            0.045,
            1.024,
            1.105,
            tones[(i + j) % 4]!,
            0.03,
          );
      bar(x - 0.75, z - 0.143, 0.046, 1.024, 1.101, cream, 0.03);
    }
  } else if (bay === "fitness") {
    for (const s of [-1, 1]) {
      const u = x + 1.074 * s;
      for (const j of [-1, 1]) wood(u + j * 0.816, 1.4, wall - 0.273, 0.092, 2.469, 0.219, cream);
      for (let i = 0; i < 8; i++)
        wood(u, 0.603 + i * 0.274, wall - 0.354, 1.607, 0.061, 0.069, bronze);
      for (const j of [-1, 1]) {
        const a = u + j * 0.381;
        box(a, 1.857, wall - 0.391, 0.059, 1.346, 0.037, black);
        box(a, 1.196, wall - 0.402, 0.289, 0.089, 0.096, accent);
      }
    }
    for (let i = -2; i <= 2; i++) {
      box(x + i * 0.797, 0.185, z, 0.631, 0.029, 2.043, i % 2 ? soft : 0xbfc5a4);
      const u = x + i * 0.797;
      box(u, 0.32, z + 0.5, 0.413, 0.031, 0.03, black);
      for (const s of [-1, 1]) bar(u + s * 0.167, z + 0.5, 0.072, 0.197, 0.367, black);
    }
  } else if (bay === "music") {
    wood(x, 0.649, z + 0.331, 2.672, 0.941, 0.707, 0x242b30);
    box(x, 1.375, z + 0.611, 2.66, 0.84, 0.164, black);
    for (let i = 0; i < 36; i++) {
      const u = x + (i - 17.5) * 0.069;
      box(u, 1.138, z + 0.187, 0.063, 0.06, 0.472, cream);
      if (![2, 6].includes(i % 7)) box(u + 0.035, 1.191, z + 0.298, 0.034, 0.057, 0.264, black);
    }
    cushion(x, z - 0.675, 1.421, soft);
    for (const s of [-1, 1]) {
      box(x + s * 1.795, 0.856, z + 0.433, 0.567, 1.384, 0.572, black);
      for (const h of [0.573, 1.19])
        box(x + s * 1.795, h, z + 0.133, 0.339, 0.339, 0.049, 0x607885);
    }
  } else if (bay === "workshop" && level.office === "zhongmeng") {
    wood(x, 0.543, z, 2.61, 0.756, 0.912);
    box(x, 0.986, z, 3.886, 0.13, 1.851, cream);
    // A cutaway model of the projecting boxes, with alternating terrace ends.
    for (let j = 0; j < 4; j++) {
      const h = 1.05 + j * 0.35,
        dir = j % 2 ? 1 : -1;
      box(x + dir * 0.266, h + 0.033, z, 2.741, 0.074, 1.172, 0xde763b);
      box(x + dir * 0.266, h + 0.199, z, 2.694, 0.278, 1.051, 0x436a80);
      for (let i = -5; i <= 5; i++)
        box(x + dir * 0.266 + i * 0.247, h + 0.2, z - 0.534, 0.02, 0.267, 0.024, 0xa5bcca);
      box(x + dir * 0.266, h + 0.327, z, 2.733, 0.051, 1.113, black);
      if (j !== 3) for (const s of [-1, 1]) fern(x + 1.367 * dir, z + 0.313 * s, h + 0.35, 0.073);
    }
  } else if (bay === "workshop") {
    wood(x, 0.999, z, 3.871, 0.095, 1.729);
    for (const sign of [-1, 1]) box(x + 1.428 * sign, 0.544, z, 0.458, 0.79, 1.216, cream);
    for (let i = -3; i <= 3; i++)
      for (let j = -1; j <= 1; j++) {
        const h = 0.146 + (((i + 4) * 7 + (j + 1) * 5 + variant) % 8) * 0.102;
        box(
          x + i * 0.492,
          1.052 + h / 2,
          z + j * 0.448,
          0.348,
          h,
          0.3,
          (i - j) % 3 === 0 ? accent : cream,
        );
        box(x + i * 0.492, 1.07 + h, z + j * 0.448, 0.361, 0.034, 0.318, black);
      }
  } else if (bay === "studio" && level.office === "ms-25") {
    // Material samples and drawings pinned above the drafting bench.
    box(x, 1.916, wall - 0.233, 4.24, 1.577, 0.117, black);
    box(x, 1.916, wall - 0.314, 4.144, 1.471, 0.063, 0xa38156);
    for (let i = 0; i < 5; i++) {
      const u = x + (i - 2) * 0.79;
      box(u, 1.93, wall - 0.365, 0.711, 1.036, 0.038, cream);
      box(u, 2.413, wall - 0.41, 0.104, 0.107, 0.052, accent);
      for (let j = 0; j < 3; j++)
        box(u, 1.6 + j * 0.28, wall - 0.397, 0.476, 0.227, 0.031, tones[(i + j) % 4]!);
    }
    wood(x, 1.028, z, 3.911, 0.116, 1.357);
    for (const s of [-1, 1]) {
      for (const j of [-1, 1])
        b.beam(
          [x + 1.434 * s, 0.165, z + j * 0.536],
          [x + 1.434 * s, 0.993, z - j * 0.5],
          0.099,
          0.089,
          black,
        );
      stool(x + s * 0.929, z - 1.147, soft);
      box(x + s * 0.99, 1.099, z, 0.86, 0.026, 0.516, cream, -0.115 * s);
    }
    for (let j = 0; j < 4; j++)
      bar(x + j * 0.076 - 0.112, z + 0.08, 0.036, 1.086, 1.431 + j * 0.046, tones[j]!);
  } else if (bay === "studio") {
    for (let i = -1; i <= 1; i++) {
      const u = x + i * 1.4;
      for (const s of [-1, 1])
        b.beam([u + s * 0.519, 0.17, z - 0.37], [u + s * 0.09, 2.632, z + 0.05], 0.079, 0.077, oak);
      b.beam([u, 0.18, z + 0.746], [u, 2.629, z + 0.05], 0.083, 0.082, oak);
      box(u, 1.61, z - 0.296, 1.165, 1.454, 0.086, cream);
      for (let j = 0; j < 5; j++)
        box(
          u,
          1.104 + j * 0.248,
          z - 0.35,
          1.024,
          0.237,
          0.028,
          j === 0 ? black : tones[(variant + j + i) % 4]!,
        );
    }
  } else if (level.office === "zhongmeng") {
    // A sheltered footbridge displayed in section above a strip of water.
    wood(x, 0.494, z, 3.748, 0.664, 0.978);
    box(x, 0.881, z, 4.141, 0.114, 1.294, 0x4ea0ac);
    for (const s of [-1, 1]) {
      for (const u of [-1.49, 0, 1.49])
        box(x + u, 1.097, z + s * 0.267, 0.135, 0.328, 0.144, cream);
      for (const u of [-1.49, -0.75, 0, 0.75, 1.49])
        box(x + u, 1.655, z + s * 0.27, 0.065, 0.826, 0.071, bronze);
      box(x, 1.554, z + s * 0.27, 3.164, 0.049, 0.076, bronze);
      b.beam([x, 2.293, z], [x, 2.012, z + s * 0.531], 3.579, 0.075, black);
    }
    box(x, 1.305, z, 3.38, 0.118, 0.766, cream);
    box(x, 2.294, z, 3.716, 0.099, 0.083, 0x426575);
  } else {
    box(x, 1.888, wall - 0.271, 3.714, 1.588, 0.173, black);
    for (let i = 0; i < 4; i++) {
      const u = x + (i - 1.5) * 0.98;
      b.surface = Display;
      box(x + (i - 1.5) * 0.856, 1.874, wall - 0.381, 0.812, 1.377, 0.066, tones[i]!);
      b.surface = 0;
      const y = 1.081 + (i % 2) * 0.151;
      box(u, (y + 0.165) * 0.5, z - 0.379, 0.817, y - 0.165, 0.866, cream);
      b.surface = Glass;
      box(u, y + 0.076, z - 0.379, 0.853, 0.162, 0.917, 0x316573);
      b.surface = 0;
      box(u, y + 0.184, z - 0.425, 0.674, 0.054, 0.465, black);
      box(u, y + 0.428, z - 0.219, 0.676, 0.471, 0.051, black);
      b.surface = Display;
      box(u, y + 0.431, z - 0.25, 0.614, 0.391, 0.025, tones[i]!);
      b.surface = 0;
    }
  }
}
