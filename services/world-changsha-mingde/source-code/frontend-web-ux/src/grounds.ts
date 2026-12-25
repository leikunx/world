import { boxJunction, gateZ, zebraZ } from "./box-junction";
import { laterBend, beforeStand, originalPlan } from "./edition";
import { aroundField } from "./field-plan";
import { perimeter, versePath, isVerseSection } from "./fixtures";
import { verticalPanel } from "./landmark-signs";
import { type Builder, facade } from "./kit";
import { survey, boundary, pathWidth } from "./site";

export function grounds(b: Builder) {
  const xs = boundary.map((p) => p[0]),
    zs = boundary.map((p) => p[1]);
  const x = Math.min(...xs),
    z = Math.min(...zs),
    w = Math.max(...xs) - x,
    d = Math.max(...zs) - z;
  b.add("parcel", 0x9eb371, x + w / 2, -4.5, z + d / 2, w, 4.5, d, 0, "grass");
  b.add("parcel", 0xf0e8d7, x + w / 2, -5.6, z + d / 2, w + 1.3, 1.2, d + 1.3);
  for (const way of survey) {
    const path = way.p;
    const street = way.kind === "residential",
      width = pathWidth(way.kind);
    if (!width || ["470178150", "470178144", "470178197"].includes(way.id)) continue;
    path.slice(1).forEach((p, i) => {
      const prev = path[i]!;
      b.path(
        street ? 0x888888 : 0xd3d1c8,
        prev,
        p,
        width,
        street ? 0.078 : 0.065,
        0.12,
        street ? "asphalt" : "path",
      );
      if (i && street)
        b.add("column", 0x888888, prev[0], -0.04, prev[1], 7.55, 0.115, 7.55, 0, "asphalt");
    });
  }
  // Fill around the medallion and the two guide strips. Overlaying them
  // on the grey pavement produces depth banding from high flight.
  function field(x0: number, x1: number, offset: number, depth: number) {
    b.box(0xb7bbbc, (x0 + x1) / 2, 0.05, -34 + offset, x1 - x0, 0.081, depth, 0, "plaza");
  }
  field(82, 108.6, 0, 16.8);
  field(125.4, 148, 0, 16.8);
  for (const side of [-1, 1]) {
    field(82, 148, side * 10.2, 3.6);
    field(82, 85.5, side * 12.6, 1.2);
    field(146.5, 148, side * 12.6, 1.2);
    field(82, 148, side * 20.375, 14.35);
    b.box(0xb78e80, 116, 0.05, -34 + side * 12.6, 61, 0.091, 1.2, 0, "paving");
  }
  // The bands switch to the same square module as the seal bed, so every
  // corner is flush and lands on a joint.
  function border(outer: number, inner: number, tint: number) {
    const width = (outer - inner) / 2,
      mid = (outer + inner) / 4;
    for (const dir of [-1, 1]) {
      b.box(tint, 117 + dir * mid, 0.05, -34, width, 0.093, outer, 0, "paving");
      b.box(tint, 117, 0.05, -34 + dir * mid, inner, 0.093, width, 0, "paving");
    }
  }
  border(16.8, 13.2, 0xb28878);
  border(13.2, 12, 0x737f85);
  b.box(0xc7caca, 117, 0.05, -34, 12, 0.093, 12, 0, "paving");
  b.box(0xd1d3d1, 153.75, -0.05, -34, 11.5, 0.152, 21, 0, "plaza");
  // Soft contact marks supplement the shadow map where the ground changes
  // height by a few centimetres. Only place them on top of the actual paving.
  for (const s of [-1, 1]) {
    b.add("panel", 0xffffff, 159.25, 0.105, -34 + s * 9.83, 3.1, 0.005, 2.85, 0, "shadow");
    for (const offset of [4.93, 8.32])
      for (const x of [153.15, 156.85])
        b.add("panel", 0xffffff, x, 0.105, -34 + s * offset, 3.62, 0.005, 3.62, 0, "shadow");
    for (const offset of [5.24, 11.25])
      b.add("panel", 0xffffff, 83.66, 0.134, -34 + s * offset, 4.54, 0.005, 4.66, 0, "shadow");
  }
  b.add("panel", 0xffffff, 99, 0.132, -34, 8.51, 0.003, 10.64, 0, "shadow");
}

export function walls(b: Builder) {
  for (const side of [-1, 1]) {
    b.box(0xb7634b, 155, -0.01, -34 + side * 30, 0.55, 1.89, 23, 0, "brick");
    b.box(0xe6d5bf, 155, 1.88, -34 + side * 30, 0.76, 0.19, 23);
    for (let i = 0; i <= 5; i++)
      b.box(0xce9978, 155, 0, -34 + side * (19 + i * 4.4), 0.8, 2.34, 0.8, 0, "brick");
  }
  // The low wall follows the campus perimeter except across each gate.
  for (const [p, q] of perimeter) {
    if (isVerseSection(p, q)) continue;
    if (
      !originalPlan &&
      !beforeStand &&
      p[0] < -165 &&
      q[0] < -165 &&
      Math.abs(q[1] - p[1]) > 100
    ) {
      // The west elevation is visible through the setback below the
      // trees in T. Low plinth and open infill follow the same boundary.
      b.path(0xb29e85, p, q, 0.46, 0.37, 0.42, "stone");
      b.path(0xd7cec0, p, q, 0.49, 0.43, 0.077);
      for (const y of [0.51, 1.55, 1.72]) b.path(0x44575a, p, q, 0.067, y, 0.055);
      const n = Math.round(Math.hypot(p[0] - q[0], p[1] - q[1]) / 2.76);
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        const x = p[0] + (q[0] - p[0]) * k,
          z = p[1] + (q[1] - p[1]) * k;
        b.box(0x676c68, x, 0.39, z, 0.123, 1.43, 0.125);
        if (i === n) break;
        const divisions = b.low ? 7 : 12;
        for (let j = 1; j < divisions; j++) {
          const r = (i + j / divisions) / n;
          b.box(
            0x455456,
            p[0] + (q[0] - p[0]) * r,
            0.434,
            p[1] + (q[1] - p[1]) * r,
            0.039,
            1.25,
            0.035,
          );
        }
      }
      continue;
    }
    if (beforeStand && p[0] < -90 && q[0] < -90 && Math.min(p[1], q[1]) > 9) {
      // Alternating brick piers and open iron bays behind the exercise
      // seats in the 2012 footage. Keep the same surveyed boundary.
      const dx = q[0] - p[0],
        dz = q[1] - p[1];
      const count = Math.ceil(Math.hypot(dx, dz) / 4.2),
        yaw = -Math.atan2(dz, dx);
      b.path(0x857d6b, p, q, 0.41, 0.26, 0.29, "stone");
      for (const y of [0.36, 1.56, 1.69]) b.path(0x353e3e, p, q, 0.062, y, 0.052);
      for (let i = 0; i < count; i++) {
        const x = p[0] + (dx * i) / count,
          z = p[1] + (dz * i) / count;
        b.box(0xaf674b, x, 0, z, 0.52, 2.09, 0.53, yaw, "brick");
        for (const y of [1.83, 2.08]) b.box(0xe2d4bb, x, y, z, 0.57, 0.063, 0.58, yaw);
        const n = b.low ? 11 : 21;
        for (let j = 1; j < n; j++) {
          b.box(
            0x373b3b,
            x + (dx * j) / (count * n),
            0.249,
            z + (dz * j) / (count * n),
            0.037,
            1.53,
            0.037,
            yaw,
          );
        }
      }
      continue;
    }
    // The later aerial shows a light wall with inset sheets between red
    // brick piers behind the four round beds and along the new south wing.
    if (laterBend && p[0] < -90 && q[0] < -90 && Math.min(p[1], q[1]) > 9) {
      const dx = q[0] - p[0],
        dz = q[1] - p[1];
      const yaw = -Math.atan2(dz, dx);
      const count = Math.round(Math.hypot(dx, dz) / 4.45);
      b.path(0xada49a, p, q, 0.51, 0.44, 0.54, "stone");
      b.path(0xefece4, p, q, 0.25, 1.77, 1.34);
      b.path(0xd5cbbb, p, q, 0.34, 1.87, 0.115);
      for (let i = 0; i <= count; i++) {
        if (i === count && q[0] > -170) continue;
        const x = p[0] + (dx * i) / count,
          z = p[1] + (dz * i) / count;
        b.box(0xc47560, x, -0.06, z, 0.52, 2.025, 0.58, yaw, "brick");
        b.box(0xd4c2aa, x, 1.965, z, 0.62, 0.07, 0.67, yaw, "stone");
      }
      continue;
    }
    b.path(0xbb8066, p, q, 0.5, 1.9, 2, "brick");
    b.path(0xe1d6c3, p, q, 0.68, 2, 0.15);
  }
}

// The alignment is from OSM. Texts are illustrative public-domain
// excerpts, not transcribed inscriptions. Share four surfaces across bays.
export function poetryWall(b: Builder) {
  const panels = [
    ["路漫漫其修远兮", "吾将上下而求索"],
    ["朝饮木兰之坠露兮", "夕餐秋菊之落英"],
    ["袅袅兮秋风", "洞庭波兮木叶下"],
    ["青山一道同云雨", "明月何曾是两乡"],
  ].map((lines) => verticalPanel(lines, "#e5d6b7", "#453d32", true));
  let n = 0;
  for (let i = 1; i < versePath.length; i++) {
    const [a, c] = versePath[i - 1]!,
      [x, z] = versePath[i]!;
    const length = Math.hypot(x - a, z - c);
    const f = facade(b, (x + a) / 2, (z + c) / 2, -Math.atan2(z - c, x - a));
    f("block", 0xbb8066, 0, -0.1, 0, length + 0.04, 2, 0.5, "brick");
    f("block", 0xe1d6c3, 0, 1.85, 0, length + 0.04, 0.15, 0.68);
    const count = Math.round(length / 4.4),
      w = length / count;
    for (let j = 0; j < count; j++) {
      const u = (j + 0.5) * w - length / 2;
      f("block", 0x8d6851, u, 0.453, 0.269, w - 0.55, 1.212, 0.102);
      f("block", 0xffffff, u, 0.51, 0.33, w - 0.66, 1.102, 0.046, panels[n++ % panels.length]!);
      f("block", 0xa1654e, u - w / 2, 0.02, 0, 0.508, 2.05, 0.647, "brick");
      f("coping", 0xe5d1af, u - w / 2, 2.07, 0, 0.7, 0.123, 0.777, "stone");
    }
    f("block", 0x948576, 0, 0.082, 0.12, length, 0.302, 0.482, "stone");
  }
}

export function avenue(b: Builder) {
  aroundField(-800, -800, 800, 800, (x, z, w, d) =>
    b.box(0x9aaf72, x, -1.02, z, w, 1, d, 0, "grass"),
  );
  b.box(0xd1d3d1, 163.25, -0.05, -34, 7.5, 0.152, 21, 0, "plaza");
  b.box(0x787776, 178.5, -0.04, 0, 26, 0.12, 576, 0, "asphalt");
  for (const [start, end] of [
    [-280, -44.5],
    [-23.5, 280],
  ] as const)
    b.box(0xbfc1c0, 162, -0.04, (start + end) / 2, 7.4, 0.14, end - start, 0, "path");
  for (const a of [-1, 1]) {
    for (const [left, right] of [
      [-280, -42.1],
      [-25.9, 280],
    ] as const)
      b.box(0xefc169, 178.5 + a * 0.18, 0.083, (left + right) / 2, 0.16, 0.008, right - left);
    for (let i = -20; i <= 20; i++)
      if (i !== -4 && i !== -3) b.box(0xefeee6, 178.5 + a * 5.5, 0.082, 10 * i, 0.166, 0.008, 4.3);
  }
  boxJunction(
    (x, y, z, w, h, d, yaw, tint) => b.box(tint, x, y, z, w, h, d, yaw),
    178.5,
    gateZ,
    0,
    11.52,
    8,
  );
  for (let i = -5; i <= 5; i++) b.box(0xe2dfd7, 178.5 + i * 1.05, 0.084, zebraZ, 0.63, 0.009, 6);
}
