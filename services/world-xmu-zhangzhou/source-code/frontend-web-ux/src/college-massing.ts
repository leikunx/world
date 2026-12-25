// Permanent silhouettes for the white model, low-end walk and interval
// before the close landmark arrives. Each part uses its parent wing ID.
import { Finish as F, type Pieces, stone, white, trim } from "./kit";
import type { Wing } from "./survey";
import { engineerTower, science, hall, lecture, passage, stairFront } from "./court-profile";

function arts(b: Pieces) {
  b.frame(hall);
  for (let i = 0; i < hall.count; i++) {
    const v = hall.edge + (hall.count - i) * hall.run,
      z = hall.rise * (i + 0.5);
    b.box(0, z, (v - hall.edge) / 2, v * 2, hall.rise, v + hall.edge, 0xdbc6ad, F.Stone);
  }
  const base = hall.rise * hall.count;
  const h = hall.top - base - 0.45;
  b.box(0, base + h / 2, 0, hall.side - 0.32, h, hall.side - 0.32, 0x534c43, F.Glazing);
  b.box(0, hall.top - 0.2, 0, hall.canopy, 0.49, hall.canopy, white);
  for (const sign of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      b.post(sign * 8.14, base + h / 2, 4.07 * i, 0.38, h, trim);
      if (Math.abs(i) < 2) b.post(4.07 * i, base + h / 2, sign * 8.14, 0.38, h, trim);
    }
    const d = sign * hall.side * 0.5;
    for (let k = 0; k <= 18; k++) {
      const x = hall.side * (k / 18 - 0.5);
      b.box(x, base + h / 2, d, 0.157, h, 0.26, stone);
      b.box(d, base + h / 2, x, 0.26, h, 0.157, stone);
    }
    for (let i = 1; i <= 16; i++) {
      b.box(0, base + (h * i) / 16, d, hall.side, 0.156, 0.26, stone);
      b.box(d, base + (h * i) / 16, 0, 0.26, 0.156, hall.side, stone);
    }
    b.box(0, base + h / 2, d + sign * 0.134, 3.42, h, 0.057, 0x266975, F.Glazing);
  }
}

function laboratory(b: Pieces, p: Wing) {
  b.frame(p);
  const top = science.count * science.rise;
  const depth = science.depth / science.count;
  for (let i = 0; i < science.count; i++) {
    const h = (i + 1) * science.rise;
    b.box(
      science.landing,
      h / 2,
      stairFront - depth * (i + 0.5),
      science.width,
      h,
      depth,
      stone,
      F.Stone,
    );
  }
  b.box(
    science.landing,
    top / 2,
    (science.front + 0.8) / 2,
    science.width,
    top,
    science.front - 0.8,
    stone,
    F.Stone,
  );
  b.box(5.54, 2.606, -1.73, 12.22, 5.212, 4.977, 0x395768, F.Glazing);
  for (let i = 0; i < 6; i++) b.box((i - 2.5) * science.bay, 2.61, 5.35, 0.56, 5.22, 0.56, white);
  b.box(0, 12.78, 0, p.w, 15.39, p.d, 0x3c666f, F.Glazing);
  for (let i = 0; i < 5; i++) {
    b.box(0, 5.24 + i * 3.78, 0, p.w + 0.19, 0.55, p.d + 0.17, white);
    if (i) b.box(15.46, i * 3.62 - 0.111, -9.26, 6.66, 0.23, 6.73, stone);
  }
  for (const sign of [-1, 1]) b.box(15.46 + sign * 3.17, 9.02, -10.47, 0.32, 18.04, 0.312, white);
  // Chords share their endpoints with the Blender curtain wall. Extend
  // the stone bands inward until they meet the rectangular floor plates.
  const left = -p.w / 2,
    n = 21,
    dx = (11.617 - left) / n;
  const depthAt = (i: number) => 7.051 + 1.849 * (1 - ((2 * i) / n - 1) ** 2);
  for (let i = 0; i < n; i++) {
    const a = depthAt(i),
      z = depthAt(i + 1),
      x = left + (i + 0.5) * dx;
    const angle = Math.atan2(a - z, dx),
      len = Math.hypot(dx, z - a) + 0.02;
    const d = (a + z) / 2;
    b.box(x, 12.8, d - 0.046, len, 15.21, 0.21, 0x47737b, F.Glazing, angle);
    b.box(left + i * dx, 12.8, a, 0.131, 15.28, 0.283, white);
    for (let j = 0; j <= 4; j++)
      b.box(
        x - 1.01 * Math.sin(angle),
        5.24 + j * 3.78,
        d - 1.01 * Math.cos(angle),
        len,
        0.65,
        2.36,
        stone,
        F.Stone,
        angle,
      );
  }
  const u = engineerTower(p);
  b.box(u, 10.69, 2.2, 8.44, 21.38, 9.7, 0x437780, F.Glazing);
  for (let i = 0; i <= 6; i++) b.box(u, 3.52 * i + 0.17, 2.2, 8.61, 0.298, 9.87, white);
  b.box(u, 21.33, 2.2, 9.4, 0.396, 10.66, stone);
  b.box(u - 2.85, 25.91, 2.2, 1.1, 9.12, 9.21, stone);
  b.box(u + 0.57, 22.83, 2.2, 6.37, 2.79, 8.66, 0x426870, F.Glazing);
  // A thin pitched sheet above the glazed headwall. Step the recessed
  // cheeks up to it so the distant silhouette keeps the same slope.
  const slope = Math.atan2(5.434, 6.2);
  b.box(u + 0.57, 26.957, 2.2, 8.347, 0.247, 8.83, 0x66979d, F.Glazing, 0, 0, -slope);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const h = ((i + 0.5) * 5.434) / 12;
      b.box(
        u + 3.67 - (6.2 * (i + 0.5)) / 12,
        24.18 + h / 2,
        2.2 + side * 4.277,
        0.522,
        h,
        0.143,
        0x426870,
        F.Glazing,
      );
    }
    b.box(u + 0.57, 27.05, 2.2 + side * 4.29, 8.48, 0.217, 0.195, white, F.Steel, 0, 0, -slope);
    b.box(u + 5.93, 21.367, 2.2 + side * 5.066, 3.65, 0.56, 0.546, white);
  }
  b.box(u + 7.56, 21.37, 2.2, 0.53, 0.61, 10.73, white);
  for (let i = -5; i <= 5; i++) b.box(u + 5.9, 21.28, 2.2 + i, 3.18, 0.22, 0.19, white);
}

export function newCollege(b: Pieces, p: Wing) {
  if (p.id === "technology-glass-2") {
    laboratory(b, p);
    return true;
  }
  if (p.id === "public-link-1") {
    const { radius: r, axis: x, top } = lecture;
    b.frame(p);
    b.box(-5.03, 9.635, 0, 23.62, 19.27, 10.51, 0x627983, F.Glazing);
    for (let i = 0; i <= 5; i++) {
      b.box((x - p.w / 2) / 2, 0.095 + i * 3.82, 0, p.w / 2 + x, 0.19, 11.25, stone);
      if (i) b.box(10.9, i * 3.56 - 0.12, -9.38, 6.74, 0.28, 8.02, stone);
    }
    for (const u of [-p.w / 2 + 1, -6.2, 1.9, 9.3])
      for (const s of [-1, 1]) b.box(u, 9.56, s * 5.26, 0.42, 19.12, 0.42, white);
    b.put("drum", x, top / 2, 0, r * 2, top, r * 2, white);
    b.put("drum", x, 17.28, 0, r * 2 + 0.38, 2.67, r * 2 + 0.38, 0x364e5a, F.Glazing);
    b.put("drum", x, top + 0.1365, 0, r * 2 + 0.58, 0.353, r * 2 + 0.58, white);
    return true;
  }
  if (p.id === "economics-south-1") {
    b.frame(p);
    const { width, offset, height, radius } = passage;
    const x = p.w / 2 - 0.37,
      left = -p.w / 2,
      right = x - radius + 0.66;
    b.put("drum", x, height / 2, 0, radius * 2, height, radius * 2, 0x477a82, F.Glazing);
    b.put("drum", x, height + 0.22, 0, radius * 2, 0.44, radius * 2, stone);
    for (let i = 0; i < 4; i++)
      b.box((left + right) / 2, i * 4.12 + 0.13, offset, right - left, 0.26, width, white);
    for (let i = 0; i < 3; i++)
      for (const sign of [-1, 1])
        b.box(
          (left + right) / 2,
          i * 4.12 + 3.782,
          offset + 2.261 * sign,
          right - left,
          0.507,
          0.179,
          0xaa4933,
        );
    for (let i = -3; i <= 2; i++)
      for (const s of [-1, 1])
        b.box(i * 5, height / 2, offset + s * 1.97, 0.45, height, 0.45, white);
    return true;
  }
  if (p.id === "humanities-2") arts(b);
  if (p.id === "economics-link-1") {
    b.frame(p);
    for (const x of [-14.82, 22.69]) {
      for (let i = 1; i < 5; i++) b.box(x, 3.57 * i - 0.135, 13.66, 4.71, 0.27, 18.24, stone);
      for (const v of [-6.81, -1.31, 5.49])
        for (const s of [-1, 1]) b.box(x - 2.141 * s, 7.14, 13.66 - v, 0.401, 14.28, 0.433, white);
    }
  }
  return false;
}
