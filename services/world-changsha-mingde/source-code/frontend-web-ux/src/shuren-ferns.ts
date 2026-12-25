// Low planters round the front of the casting in M. The fronds curve
// out of each pot, with alternating leaflets on a tapering rib. One mesh
// for the bed on either tier rather than a draw for every pot.
import * as T from "three";
import { type Builder, pi } from "./kit";
import { seeded } from "./site";
import { memorial, hallLevel, fence } from "./shuren-plan";

export function galleryFerns(b: Builder) {
  const { x, z } = memorial;
  const rand = seeded(1934034);
  const positions: number[] = [],
    colors: number[] = [];
  function at(u: number, y: number, v: number, tone: T.Color, gain: number) {
    positions.push(u, y, v);
    colors.push(tone.r * gain, tone.g * gain, tone.b * gain);
  }
  const plants = 11,
    branches = b.low ? 8 : 13,
    pairs = b.low ? 7 : 11;
  b.add("panel", 0xffffff, x, hallLevel + 0.009, z - 0.21, 3.02, 0.005, 2.14, 0, "shadow");
  for (let j = 0; j < plants; j++) {
    const a = (j / (plants - 1) - 0.5) * pi;
    const u = 0.942 * Math.sin(a),
      v = -0.07 - 0.728 * Math.cos(a);
    b.add("column", 0x854934, x + u, hallLevel, z + v, 0.203, 0.211, 0.203);
    b.add("column", 0xc1815c, x + u, hallLevel + 0.172, z + v, 0.244, 0.062, 0.244);
    b.add("column", 0x3c3123, x + u, hallLevel + 0.215, z + v, 0.206, 0.021, 0.206);
    for (let k = 0; k < branches; k++) {
      const angle = k * 2.39996 + 0.27 * rand() + a;
      const dx = Math.cos(angle),
        dz = Math.sin(angle);
      const upright = k % 3 === 0;
      const length = (upright ? 0.212 : 0.354) * (0.81 + rand() * 0.49);
      const lift = (upright ? 0.304 : 0.274) * (0.79 + rand() * 0.4);
      const droop = upright ? 0.63 : 1.149;
      const tint = new T.Color(
        [0x366d40, 0x4a8239, 0x4f8c49, 0x2a572c, 0x779649][(j + 2 * k) % 5]!,
      );
      function leaf(t: number, S: number, across: number = 0) {
        const y = 0.221 + lift * t * (1.82 - droop * t);
        const rad = length * t;
        at(u + dx * rad + dz * across, y, v + dz * rad - dx * across, tint, S);
      }
      for (let i = 0; i < pairs; i++) {
        const t = i / pairs,
          q = (i + 1) / pairs;
        const light = 0.48 + 0.61 * t;
        const width = 0.0032 * (1 - 0.65 * t);
        leaf(t, light, width);
        leaf(t, light, -width);
        leaf(q, light, width * 0.78);
        leaf(q, light, width * 0.78);
        leaf(t, light, -width);
        leaf(q, light, -width * 0.78);
        for (const side of [-1, 1]) {
          const base = 0.096 + 0.88 * t + (side > 0 ? 0.031 : 0),
            end = Math.min(1, base + 0.036 + 0.021 * rand());
          const taper = Math.sin(pi * Math.pow(base, 0.84));
          const span = side * (0.019 + 0.083 * taper) * (0.82 + 0.4 * rand());
          const drift = length * base + 0.035 + 0.038 * taper;
          const h = 0.221 + lift * base * (1.82 - droop * base);
          const tipY = h + 0.054 + rand() * 0.053 - 0.078 * base;
          const tip = () =>
            at(u + dx * drift + dz * span, tipY, v + dz * drift - dx * span, tint, light * 1.49);
          const fold = () =>
            at(
              u + dx * (drift - 0.026) + dz * span * 0.47,
              (h + tipY) * 0.5 + 0.015,
              v + dz * (drift - 0.026) - dx * span * 0.47,
              tint,
              light * 1.66,
            );
          leaf(base, light * 0.72);
          fold();
          tip();
          leaf(base, light * 0.77);
          leaf(end, light);
          fold();
          leaf(end, light);
          tip();
          fold();
        }
      }
    }
  }
  const foliage = new T.BufferGeometry();
  foliage.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  foliage.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  foliage.computeVertexNormals();
  const branchesMesh = new T.Mesh(
    foliage,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  branchesMesh.name = "四箴堂 · 展柜前盆栽";
  branchesMesh.position.set(x, hallLevel, z);
  branchesMesh.receiveShadow = true;
  b.root.add(branchesMesh);
  // Two rails actually follow the curve so every picket touches a rail.

  let last: [number, number] | undefined;
  for (const [i, { x: u, z: v, yaw }] of fence.entries()) {
    const height = 0.229 + 0.018 * Math.sin(2 * i);
    b.box(0xd6b282, u, hallLevel, v, 0.052, height, 0.034, yaw);
    if (last) {
      for (const h of [0.073, 0.166])
        b.beam(
          "block",
          0x976f46,
          [last[0], hallLevel + h, last[1]],
          [u, hallLevel + h, v],
          0.028,
          0.03,
          "plain",
        );
    }
    last = [u, v];
  }
}
