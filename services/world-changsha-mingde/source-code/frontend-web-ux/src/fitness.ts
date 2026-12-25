import type { Builder } from "./kit";
import { deckLevel as floor, deckSteps, equipment } from "./exercise-deck";

// The early film shows powder-coated steel, two hanging seats and pale
// finials. The reverse sides and smaller fastenings are inferred.
export const violet = 0x7354aa,
  aqua = 0x2ba6ad;
const gold = 0xf4c149,
  ivory = 0xe5d5a6,
  dark = 0x433458;
type P = [number, number, number];

function seats(b: Builder) {
  const {
    pivot: [x, z],
    height,
    seat,
  } = equipment;
  const top = floor + height;
  b.add("column", violet, x, floor, z, 0.197, height - 0.02, 0.197);
  b.add("column", dark, x, floor, z, 0.23, 0.053, 0.23);
  b.add("column", dark, x, top - 0.06, z, 0.51, 0.064, 0.51);
  b.add("column", ivory, x, top, z, 0.405, 0.018, 0.405);
  for (const k of [-1, 1]) {
    // Two mirror assemblies hang from opposite sides of the central shaft.
    const p = (u: number, v: number, s = 0): P => [x + k * u, floor + v, z + s];
    const tube = (a: P, c: P, r: number, color = gold) => b.beam("column", color, a, c, r);
    tube(p(0.17, height - 0.11, -0.098), p(0.17, height - 0.11, 0.098), 0.154, violet);
    tube(p(0.17, height - 0.11, -0.11), p(0.17, height - 0.11, 0.11), 0.079, dark);
    tube(p(0.17, height - 0.11, -0.116), p(0.17, height - 0.11, 0.116), 0.038, ivory);
    const arm: P[] = [
      p(0.17, height - 0.11),
      p(0.405, 1.9),
      p(0.486, 0.64),
      p(0.496, 0.54),
      p(0.534, 0.47),
      p(0.605, 0.437),
      p(seat + 0.25, 0.437),
    ];
    for (let i = 1; i < arm.length; i++) tube(arm[i - 1]!, arm[i]!, 0.067);
    for (const j of [-1, 1]) {
      tube(p(0.17, height - 0.13, 0.079 * j), p(0.17, height - 0.033, 0.079 * j), 0.052, violet);
      tube(p(0.38, 1.94, 0.014 * j), p(0.418, 1.87, 0.014 * j), 0.062);
    }
    const sx = x + k * seat;
    b.add("coping", ivory, sx, floor + 0.431, z, 0.395, 0.061, 0.377);
    for (const side of [-1, 1]) {
      tube(p(seat - 0.128, 0.425, 0.145 * side), p(seat + 0.18, 0.425, 0.145 * side), 0.035);
      tube(p(seat - 0.13, 0.422), p(seat - 0.13, 0.422, 0.15 * side), 0.035);
    }
    b.add(
      "pillar",
      ivory,
      sx + k * 0.225,
      floor + 0.48,
      z,
      0.065,
      0.37,
      0.38,
      0,
      "plain",
      0,
      k * -0.094,
    );
    for (const j of [-1, 1]) {
      tube(p(seat + 0.195, 0.431, 0.132 * j), p(seat + 0.233, 0.851, 0.132 * j), 0.037);
      tube(p(seat + 0.232, 0.834, 0.132 * j), p(seat + 0.232, 0.905, 0.083 * j), 0.037);
      tube(p(seat - 0.105, 0.487, 0.18 * j), p(seat - 0.089, 0.671, 0.18 * j), 0.03);
      tube(p(seat - 0.089, 0.671, 0.18 * j), p(seat + 0.15, 0.671, 0.18 * j), 0.033, dark);
    }
    tube(p(seat + 0.232, 0.905, -0.087), p(seat + 0.232, 0.905, 0.087), 0.038);
    // Footrests are fixed on the shaft, below the moving arms.
    tube(p(0, 0.55), p(0.34, 0.55), 0.061, violet);
    tube(p(0.34, 0.525, -0.19), p(0.34, 0.525, 0.19), 0.036, violet);
    for (const s of [-0.13, 0.13]) {
      b.box(dark, x + 0.34 * k, floor + 0.538, z + s, 0.162, 0.034, 0.181);
      if (!b.low)
        for (const j of [-1, 0, 1])
          b.box(0x84817c, x + 0.34 * k, floor + 0.572, z + s + 0.046 * j, 0.119, 0.005, 0.013);
    }
  }
}

function bars(b: Builder) {
  const { high, ends, rails, railTop } = equipment;
  const tube = (x: number, z: number, h: number) => {
    b.add("column", violet, x, floor, z, 0.116, h, 0.116);
    b.add("column", ivory, x, floor + h, z, 0.117, 0.032, 0.117);
    b.add("column", dark, x, floor, z, 0.15, 0.035, 0.15);
    if (!b.low) b.add("column", 0xb5abaa, x, floor + h - 0.042, z, 0.119, 0.013, 0.119);
  };
  for (const [i, [x, z, h]] of high.entries()) {
    tube(x, z, h);
    if (!i) continue;
    const [u, v, k] = high[i - 1]!;
    const y = floor + Math.min(h, k) - 0.108;
    b.beam("column", aqua, [x, y, z], [u, y, v], 0.044);
    for (const [a, c] of [
      [x, z],
      [u, v],
    ] as const)
      b.add("column", aqua, a, y - 0.043, c, 0.128, 0.086, 0.128);
  }
  for (const z of rails) {
    for (const x of ends) tube(x, z, railTop + 0.07);
    b.beam("column", violet, [ends[0], floor + railTop, z], [ends[1], floor + railTop, z], 0.06);
  }
}

export function fitnessDeck(b: Builder) {
  const start = deckSteps[0]!;
  b.box(
    0xb8796a,
    start.x,
    0.07,
    start.z - start.d / 2 - 1.49,
    start.w + 0.24,
    0.025,
    3.02,
    0,
    "path",
  );
  for (const [i, s] of deckSteps.entries()) {
    b.box(0xb1b1a5, s.x, s.top - 0.15, s.z, s.w, 0.146, s.d, 0, "stone");
    b.box(0xd0cbbb, s.x, s.top - 0.028, s.z, s.w + 0.024, 0.028, s.d + 0.024, 0, "stone");
    if (i === 2)
      b.box(0x91ad99, s.x, s.top - 0.018, s.z, s.w - 0.076, 0.02, s.d - 0.076, 0, "path");
    if (!b.low)
      for (const k of [-1, 0, 1]) {
        b.box(0x6b706c, s.x + k * 2.68, s.top - 0.136, s.z - s.d / 2, 0.015, 0.108, 0.009);
      }
  }
  for (const [x, z, r] of equipment.beds) {
    b.add("column", 0xaf7c63, x, floor, z, 2 * r, 0.311, 2 * r, 0, "brick");
    b.add("column", 0xcb9874, x, floor + 0.301, z, 2 * r + 0.014, 0.032, 2 * r + 0.014);
    b.add("column", 0x615038, x, floor + 0.328, z, 2 * r - 0.35, 0.009, 2 * r - 0.35);
    const n = b.low ? 24 : 48;
    for (let i = 0; i < n; i++) {
      const angle = (i * Math.PI * 2) / n;
      b.box(
        0xddad89,
        x + (r - 0.013) * Math.sin(angle),
        floor + 0.006,
        z + (r - 0.013) * Math.cos(angle),
        0.012,
        0.289,
        0.038,
        angle,
      );
    }
  }
  bars(b);
  seats(b);
}
