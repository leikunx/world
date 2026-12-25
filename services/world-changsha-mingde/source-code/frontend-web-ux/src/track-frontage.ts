import type { Builder } from "./kit";
import { facade } from "./kit";
import { track } from "./fixtures";
import { base, supports, wings, westBack, endBay } from "./south-bend";
import { laterBend } from "./edition";

const ash = 0xece4da,
  brick = 0xc58068,
  brow = 0xcfc8b7,
  dark = 0x655445,
  pane = 0x748894,
  shadow = 0x4e5359;

// In the field frame, the seating is three metres below the street.
// The continuous rear elevation and two taller pergolas sit between
// the last row of seats and the trees on the public pavement.
export function trackFrontage(b: Builder) {
  const f = facade(b, ...track);
  const u = westBack,
    face = u - 0.535;
  f("block", 0xc0b8ac, face - 1.62, 0.01, 0, 3.3, 0.066, 151, "paving");
  f("block", brick, u, -2.85, 0, 1.07, 13.01, 151.03, "brick");
  f("block", 0xc2b4a9, u, 0.03, 0, 1.144, 1.18, 151, "stone");
  for (const y of [1.17, 4.49, 7.96, 10.14]) f("block", ash, u - 0.036, y, 0, 1.22, 0.18, 151.12);
  for (let i = 0; i <= 28; i++) {
    const v = -75.5 + (151 * i) / 28;
    f("block", ash, face - 0.26, 0.13, v, 0.72, 10.12, 0.42);
    f("block", 0xc4bcb2, face - 0.32, 0.078, v, 0.87, 0.51, 0.5, "stone");
    if (i === 28) continue;
    const mid = v + 151 / 56,
      portal = i === 0 || i === 27 || i === 2 || i === 25;
    if (portal) {
      f("block", shadow, face - 0.047, 0, mid, 0.121, 2.97, 3.23);
      f("block", ash, face - 0.125, 2.93, mid, 0.224, 0.211, 3.71);
      f("block", brow, face - 0.109, 0.04, mid, 0.13, 2.91, 0.09);
    }
    for (const [y, h] of [
      [1.52, 1.61],
      [5.29, 1.38],
      [8.44, 1.23],
    ] as const) {
      if (portal && y < 2) continue;
      const d = y > 8 ? 4.96 : 3.53;
      f("block", dark, face - 0.035, y, mid, 0.111, h, d);
      for (let j = 0; j < 4; j++)
        f(
          "block",
          pane,
          face - 0.086,
          y + 0.067,
          mid + ((j - 1.5) * d) / 4,
          0.047,
          h - 0.134,
          d / 4 - 0.078,
          "glass",
        );
      f("block", ash, face - 0.087, y - 0.112, mid, 0.177, 0.104, d + 0.29);
      if (!b.low) f("block", dark, face - 0.117, y + h * 0.69, mid, 0.021, 0.069, d);
    }
  }
  for (let j = -7; j <= 7; j++) {
    const v = 10 * j;
    f("block", brow, u + 0.48, 0, v, 0.69, 10.49, 0.46);
    f("block", ash, u + 0.94, 6.9, v, 1.32, 3.59, 0.25);
  }
  for (const side of [-1, 1]) {
    const z = side * endBay;
    f("block", brick, -55.09, 3.44, z, 11.27, 7.43, 13.79, "brick");
    for (const y of [3.38, 6.63, 10.59, 12.78]) f("block", ash, -55.09, y, z, 11.49, 0.243, 13.91);
    for (let i = -2; i <= 2; i++) {
      const v = z + i * 3.32;
      for (const x of [-60.65, -49.55]) f("block", ash, x, 0.08, v, 0.352, 13.02, 0.39);
      if (i === 2) continue;
      for (const y of [4.9, 8.14]) {
        for (const x of [-60.759, -49.407]) {
          f("block", brow, x, y - 0.096, v + 1.66, 0.143, 1.912, 2.69);
          f(
            "block",
            pane,
            x + (x < -55 ? -0.081 : 0.081),
            y,
            v + 1.66,
            0.049,
            1.748,
            2.45,
            "glass",
          );
          f("block", ash, x, y + 0.856, v + 1.66, 0.245, 0.076, 2.48);
        }
      }
    }
    for (let i = -1; i <= 1; i++) {
      f("block", ash, -55.09 + 4.51 * i, 3.45, z + side * 6.82, 0.56, 9.56, 0.3);
      for (const y of [4.56, 8.24])
        f("block", pane, -55.09 + 3.7 * i, y, z + side * 6.93, 2.89, 1.97, 0.08, "glass");
    }
    // Skip the deck between the slats. The gaps cast stripes on the parapet.
    for (const x of [-60.42, -49.75]) f("block", dark, x, 13.16, z, 0.39, 0.51, 13.91);
    for (let i = -5; i <= 5; i++) {
      f("block", 0x764639, -55.1, 13.57, z + i * 1.265, 11.57, 0.395, 0.445);
      if (!b.low) f("block", 0xb2714e, -55.1, 13.959, z + i * 1.265, 11.58, 0.046, 0.449);
    }
  }
  if (laterBend) {
    const end = b.beginFeature("track-annex");
    southBlock(b);
    end();
  }
}

function southBlock(b: Builder) {
  supports((x, z, w, d, hi, lo, yaw) => {
    b.box(ash, x, lo, z, w, hi - lo, d, yaw, "stone");
    b.box(0xafa49a, x, 0, z, w + 0.024, 0.67, d + 0.024, yaw);
  });
  for (const [index, { frame, w, d, height, bays }] of wings.entries()) {
    const f = facade(b, frame[0], frame[1], frame[2]);
    const tall = index === 0,
      levels = tall ? 3 : 2;
    const course = (height - base) / levels;
    f("block", tall ? brick : 0xe1ded7, 0, base, 0, w, height - base, d, tall ? "brick" : "stone");
    f("block", brow, 0, base - 0.019, 0, w + 0.21, 0.28, d + 0.21);
    // 080 · 俯25. The tower has a dark weathered flat roof and a light parapet.
    // The lower service decks are paler. Equipment positions are approximate.
    const deck = tall ? 0x817765 : index === 1 ? 0xa29a8c : 0xb9b4a8;
    f("block", deck, 0, height + index * 0.01, 0, w + 0.24, 0.137, d + 0.24);
    for (const sign of [-1, 1]) {
      f("block", ash, 0, height + 0.13, sign * d * 0.5, w + 0.184, 0.424, 0.19);
      f("block", ash, sign * w * 0.5, height + 0.13, 0, 0.19, 0.433, d + 0.19);
      const face = sign * (d * 0.5 + 0.034);
      for (let j = 0; j < levels; j++) {
        const y = base + j * course;
        if (!tall) f("block", 0xb9b9b6, 0, y + 0.376, face, w, 0.106, 0.175);
        for (let i = 0; i < bays; i++) {
          const u = ((i + 0.5 - bays / 2) * w) / bays;
          if (tall && i === 0) {
            f("block", ash, u, y, face, w / bays, course, 0.176);
            continue;
          }
          const ww = (w / bays) * (tall ? 0.56 : 0.684);
          f("block", shadow, u, y + 1.044, face, ww, 1.481, 0.108);
          f("block", pane, u, y + 1.103, face + sign * 0.052, ww - 0.088, 1.32, 0.053, "glass");
          f("block", brow, u, y + 0.946, face, ww + 0.192, 0.094, 0.21);
          f("block", ash, u, y + 1.051, face + sign * 0.074, 0.046, 1.463, 0.031);
          if (!b.low) f("block", ash, u, y + 2.046, face + sign * 0.071, ww, 0.055, 0.042);
        }
      }
    }
    if (tall) {
      f("block", ash, -w / 2, base, 0, 0.255, height - base, d);
      for (let j = 0; j < levels; j++) {
        const y = base + j * course;
        f("block", brow, -w * 0.5, y + 0.17, 0, 0.524, 0.112, d);
        f("block", pane, -w * 0.5 - 0.118, y + 1.02, -1.56, 0.082, 1.44, 4.626, "glass");
        for (let i = -2; i <= 2; i++)
          f("block", ash, -w * 0.5 - 0.2, y + 1, -1.56 + i * 1.127, 0.049, 1.46, 0.05);
      }
    } else {
      // Keep the centre of the roof clear. A pair of lines crosses the decks,
      // with a cluster of units on the street side, not a second full row.
      const y = height + 0.137 + index * 0.01;
      for (const side of [-1, 1]) f("block", 0x807a72, side * 2.15, y, 0, 0.15, 0.12, d - 0.54);
      f("block", 0xcac4bb, 0, y, d * 0.19, w - 0.33, 0.139, 0.18);
      for (let i = -1; i <= 1; i++) {
        const u = i * 3.69;
        f("block", 0xe2ded4, u, y, d * 0.29, 1.51, 0.74, 1.13);
        f("column", 0x696865, u, y + 0.735, d * 0.29, 0.82, 0.037, 0.82);
      }
    }
  }
}
