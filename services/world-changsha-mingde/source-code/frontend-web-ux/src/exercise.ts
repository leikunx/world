import type { Builder } from "./kit";
import { fitnessDeck, violet, aqua } from "./fitness";
import { beforeStand, earlyBend, laterBend } from "./edition";
import { mats, parallel as p, singles as s, rubberTop } from "./exercise-plan";

const enamel = laterBend ? 0x34413e : violet,
  collar = laterBend ? 0x59645c : 0x493f6c,
  metal = 0xbac3c5,
  cap = laterBend ? 0xadb0a1 : 0xe6d49b;

function upright(b: Builder, x: number, z: number, h: number) {
  const tube = (y: number, height: number, width: number, tint: number) =>
    b.add("column", tint, x, y, z, width, height, width);
  tube(rubberTop - 0.009, 0.054, 0.34, 0x6b777a);
  tube(rubberTop + 0.034, 0.09, 0.184, collar);
  tube(rubberTop + 0.11, h - 0.11, 0.112, enamel);
  tube(rubberTop + 0.12, 0.027, 0.131, 0x799591);
  tube(rubberTop + 0.23, 0.062, 0.116, cap);
  if (!b.low)
    for (const dx of [-0.088, 0.088])
      for (const dz of [-0.088, 0.088])
        b.add("column", metal, x + dx, rubberTop + 0.042, z + dz, 0.029, 0.022, 0.029);
}

export function exercise(b: Builder) {
  // One open grassy area in W, then a pale strip against the darker
  // apron in T and K23. The mats and later equipment are estimates.
  if (!laterBend)
    b.add(
      "exercisePad",
      earlyBend ? 0x739967 : 0x166e5d,
      -148.95,
      0.014,
      28,
      46.5,
      0.052,
      32.6,
      0,
      earlyBend ? "grass" : "path",
    );

  for (const [x, z, w, d] of mats) {
    b.box(0x314748, x, 0.061, z, w, 0.025, d);
    b.box(0x418c84, x, 0.084, z, w - 0.074, rubberTop - 0.084, d - 0.074);
    for (const direction of [-1, 1]) {
      b.box(0xe4cf99, x, 0.098, z + direction * (d / 2 - 0.128), w - 0.224, 0.002, 0.036);
      b.box(0xe4cf99, x + direction * (w / 2 - 0.128), 0.098, z, 0.036, 0.002, d - 0.224);
    }
    if (!b.low)
      for (let k = -2; k <= 2; k++)
        b.box(0x37796d, x, 0.098, z + (k * d) / 6, w - 0.32, 0.001, 0.009);
  }
  for (const [i, x] of s.posts.entries()) {
    const h = s.heights[i === 2 ? 1 : 0] + 0.14;
    upright(b, x, s.z, h);
    b.add("column", cap, x, rubberTop + h - 0.02, s.z, 0.134, 0.042, 0.134);
    b.add("column", collar, x, rubberTop + h + 0.02, s.z, 0.111, 0.014, 0.111);
    for (const [j, height] of s.heights.entries()) {
      if (i !== j && i !== j + 1) continue;
      const y = rubberTop + height;
      b.add("column", collar, x, y - 0.081, s.z, 0.158, 0.162, 0.158);
      b.beam("column", metal, [x, y, s.z - 0.09], [x, y, s.z + 0.09], 0.031);
      const sign = i === j ? 1 : -1;
      b.beam("column", cap, [x, y, s.z], [x + 0.144 * sign, y, s.z], 0.074);
    }
  }
  for (const [i, height] of s.heights.entries()) {
    const y = rubberTop + height;
    const left = s.posts[i]!,
      right = s.posts[i + 1]!;
    b.beam("column", laterBend ? 0x69736a : aqua, [left, y, s.z], [right, y, s.z], 0.042);
    for (const dx of [-0.31, 0.31]) {
      const x = (left + right) / 2 + dx;
      b.beam(
        "column",
        laterBend ? 0x374741 : 0x399698,
        [x - 0.16, y, s.z],
        [x + 0.16, y, s.z],
        0.044,
      );
    }
  }
  if (beforeStand) return fitnessDeck(b);
  for (const x of p.rails) {
    const y = rubberTop + p.height;
    for (const side of [-1, 1]) {
      const z = p.z + side * p.support;
      upright(b, x, z, p.height - 0.24);
      b.add("column", metal, x, y - 0.25, z, 0.073, 0.238, 0.073);
      b.add("column", cap, x, y - 0.31, z, 0.139, 0.069, 0.139);
      b.beam("column", collar, [x, y - 0.043, z - 0.068], [x, y - 0.043, z + 0.068], 0.091);
      const end = p.z + side * p.half;
      b.beam("column", collar, [x, y, end - 0.04 * side], [x, y, end + 0.006 * side], 0.065);
    }
    b.beam("column", enamel, [x, y, p.z - p.half], [x, y, p.z + p.half], 0.058, 0.068);
  }
}
