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
  signs.push({
    at: [x, 3.051, wall - 0.19],
    angle: Math.PI,
    w: 3.2,
    h: 0.445,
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
  if (bay === "garden") {
    // A moon gate consists of two polygonal reveals and narrow radial caps.
    const r = 1.153,
      y = 1.514;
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
        arc(j, r, 0.093),
        arc(j + 1, r, 0.093),
        arc(j + 1, r + 0.15, 0.093),
        arc(j, r + 0.15, 0.093),
        cream,
      );
      for (const a of [r, r + 0.15])
        b.quad(
          arc(j, a, -0.094),
          arc(j + 1, a, -0.094),
          arc(j + 1, a, 0.094),
          arc(j, a, 0.094),
          0xd5bc91,
        );
    }
    for (const s of [-1, 1]) wood(x + 0.61 * s, 0.31, z, 0.123, 0.43, 0.334);
    for (let j = -3; j <= 3; j++) fern(x + j * 0.63, z + 0.63, 0.158, 0.35 + 0.071 * (j % 2));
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
    for (const s of [-1, 1]) box(x + 1.505 * s, 0.413, z - 0.671, 0.108, 0.49, 0.499, black);
    wood(x, 0.694, z - 0.671, 3.55, 0.083, 0.541);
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
    if (bay === "lounge")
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
    poster(1.966);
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
    for (let i = -2; i <= 2; i++) {
      box(x + i * 0.797, 0.185, z, 0.631, 0.029, 2.043, i % 2 ? soft : 0xbfc5a4);
      const u = x + i * 0.797;
      box(u, 0.32, z + 0.5, 0.413, 0.031, 0.03, black);
      for (const s of [-1, 1]) bar(u + s * 0.167, z + 0.5, 0.072, 0.197, 0.367, black);
      fern(u, wall - 0.403, 0.166, 0.205);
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
  } else {
    poster(2.015);
    for (let i = -1; i <= 1; i++) {
      const y = 1.103 + i * 0.144;
      box(x + i * 1.345, (y + 0.16) * 0.5, z - 0.379, 0.888, y - 0.16, 0.866, cream);
      b.surface = Glass;
      box(x + i * 1.345, y + 0.076, z - 0.379, 0.932, 0.162, 0.917, 0x316573);
      b.surface = 0;
      box(x + i * 1.345, y + 0.491, z - 0.379, 0.464, 0.67, 0.283, tones[i + 1]!);
    }
  }
}
