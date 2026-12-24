import { BufferGeometry, Float32BufferAttribute, BoxGeometry, IcosahedronGeometry } from "three";
import { distantShapes } from "./detail-shapes";
import type { WallPen } from "./wall-geometry";

// One metre of creepers in local +Z. Fold each blade along its midrib.
// The woody stems are separate, so a thin patch still reads as a vine
// against the stone. Both bands reuse the same two instanced geometries.
function creepers() {
  const blades: number[] = [];
  const twigs: number[] = [];
  for (let j = 0; j < 5; j++) {
    const n = [4, 8, 4, 6, 3][j]!;
    let a = j / 5 - 0.4,
      b = 0.06;
    for (let k = 0; k < n; k++) {
      const phase = j * 13.17 + k * 2.53;
      const x = a + 0.064 * Math.sin(phase) + 0.028 * Math.sin(3.51 * j);
      const y = b - 0.116 + 0.024 * Math.cos(phase);
      twigs.push(
        a - 0.007,
        b,
        0,
        x - 0.006,
        y,
        0,
        x + 0.006,
        y,
        0,
        a - 0.007,
        b,
        0,
        x + 0.006,
        y,
        0,
        a + 0.007,
        b,
        0,
      );
      for (const side of [1, -1]) {
        const angle = side * (0.93 + 0.37 * Math.cos(phase * side + 1));
        const w = (1 - (0.41 * k) / n) * (0.097 + 0.022 * Math.sin(phase + side));
        const u = Math.sin(angle) * w,
          v = Math.cos(angle) * w;
        const at = (i: number, t: number, h: number) =>
          [x + v * i + u * t, y + u * i - v * t, w * h] as const;
        const tip = at(0, 1.61, 0.46);
        const top = at(0, 0, 0.06);
        const left = at(-0.65, 0.41, 0.18),
          right = at(0.65, 0.41, 0.19);
        const vein = at(0, 0.65, 0.6);
        blades.push(
          ...top,
          ...left,
          ...vein,
          ...left,
          ...tip,
          ...vein,
          ...tip,
          ...right,
          ...vein,
          ...right,
          ...top,
          ...vein,
        );
      }
      a = x;
      b = y;
    }
  }
  const leaves = new BufferGeometry();
  leaves.setAttribute("position", new Float32BufferAttribute(blades, 3));
  leaves.computeVertexNormals();
  const stems = new BufferGeometry();
  stems.setAttribute("position", new Float32BufferAttribute(twigs, 3));
  stems.computeVertexNormals();
  distantShapes.set(
    leaves,
    new IcosahedronGeometry(1).scale(0.6, 0.19, 0.1).translate(0, -0.09, 0),
  );
  distantShapes.set(stems, new BoxGeometry(1, 0.052, 0.045));
  return { stems, leaves };
}
const ivy = creepers();

export function drape(
  c: WallPen,
  a: number,
  width: number,
  y: number,
  side: number,
  depth: number,
  deep = false,
) {
  const count = Math.ceil(width / 1.07);
  const facing = side > 0 ? 0 : Math.PI;

  for (let i = 0; i < count; i++) {
    const u = a + ((i + 0.5) * width) / count;
    const t = Math.sin(u * 3.73 + c.oz + c.ox * 0.33 + y * 2.13);
    const green = t > 0.41 ? "#829148" : t > -0.3 ? "#637c39" : "#475f31";
    const h = (deep ? 1.18 : 0.76) + 0.43 * t;
    const twist = Math.sin(u * 1.93 + c.ox + y) * 0.21;
    c.add(ivy.stems, u, y, depth * side, width / count, h, 1, "#564b34", facing, twist);
    c.add(ivy.leaves, u, y, depth * side, width / count, h, 1, green, facing, twist);
    c.add(
      ivy.leaves,
      u + 0.03,
      y,
      (depth + 0.008) * side,
      width / count,
      0.33,
      1.38,
      "#536634",
      facing,
      -twist,
    );
  }
}

// Topiary at the northwest edge of Haiyun. Each fan starts in the soil
// behind the curb. Leaf pairs share a stem. Keep the woody growth still
// and reserve the fine folded tips for the close batches.
function hedgeSpray() {
  const wood: number[] = [],
    tips: number[] = [];
  for (let i = 0; i < 7; i++) {
    const u = (i - 3) / 7;
    let x = 0.42 * u,
      y = 0,
      z = 0;
    for (let j = 1; j <= 7; j++) {
      const phase = (i + 1) * 12.82 + j * 9.73;
      const f = j / 7;
      const a = u * (0.44 + 0.77 * Math.sqrt(f)) + 0.056 * Math.sin(phase);
      const b = f * (1.41 + 0.084 * Math.sin(29.2 * i)) + 0.052 * Math.cos(phase);
      const d = 0.21 * f + 0.049 * Math.sin(phase * 2.1);
      const r = 0.016 - 0.011 * f;
      wood.push(x - r, y, z, x + r, y, z, a + r, b, d, x - r, y, z, a + r, b, d, a - r, b, d);
      x = a;
      y = b;
      z = d;
      for (const side of [-1, 1]) {
        const dx = side * (0.101 + 0.039 * Math.sin(phase));
        const dy = 0.12 + 0.074 * Math.cos(phase * side + 1);
        const dz = 0.096 + 0.049 * Math.cos(phase);
        const mid = [x + dx * 0.54, y + dy * 0.54, z + dz * 0.42];
        const tip = [x + dx, y + dy, z + dz];
        const l = [mid[0]! - dy * 0.37, mid[1]! + dx * 0.37, mid[2]! + 0.039];
        const r = [mid[0]! + dy * 0.37, mid[1]! - dx * 0.37, mid[2]! + 0.039];
        tips.push(
          x,
          y,
          z,
          ...r,
          ...mid,
          x,
          y,
          z,
          ...mid,
          ...l,
          ...mid,
          ...r,
          ...tip,
          ...mid,
          ...tip,
          ...l,
        );
      }
    }
  }
  function fan(v: number[], fallback: BufferGeometry) {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    distantShapes.set(g, fallback);
    return g;
  }
  return {
    stems: fan(wood, new BoxGeometry(0.051, 0.67, 0.058).translate(0, 0.32, 0)),
    leaves: fan(tips, new IcosahedronGeometry(1).scale(0.63, 0.74, 0.15).translate(0, 0.87, 0.13)),
  };
}
const spray = hedgeSpray();

export function clippedHedge(c: WallPen, start: number, width: number, level: number, scale = 1) {
  const n = Math.ceil(width / 0.91);
  const pitch = width / n;
  c.box(start + width / 2, level, 0, width, 0.055, 0.35, "#625849");
  for (let j = 0; j < n; j++) {
    const u = start + (j + 0.5) * pitch;
    const phase = 2.74 * u + c.ox * 0.62;
    const h = scale * (1 + 0.054 * Math.sin(phase));
    for (const side of [-1, 1]) {
      const facing = side > 0 ? 0 : Math.PI;
      const turn = 0.086 * Math.sin(phase + side);
      const tint = Math.sin(phase * 2.49 + side);
      c.add(spray.stems, u, level, 0.139 * side, pitch, h, 1, "#564936", facing, turn);
      c.add(
        spray.leaves,
        u,
        level,
        0.139 * side,
        pitch,
        h,
        1,
        tint > 0.52 ? "#789346" : tint < -0.41 ? "#4e7734" : "#61823c",
        facing,
        turn,
      );
      // Stagger the shorter, shaded shoots between neighbours. Their
      // roots stay inside the planter, including the two end plants.
      const inner = u + (j + 1 === n ? -1 : 1) * pitch * (0.24 + 0.065 * Math.sin(phase * 1.6));
      const rise = h * (0.81 + 0.071 * Math.cos(phase * 1.4 + side));
      c.add(spray.stems, inner, level, 0.086 * side, pitch, rise, 0.8, "#53452b", facing, -turn);
      c.add(spray.leaves, inner, level, 0.086 * side, pitch, rise, 0.8, "#45632f", facing, -turn);
    }
  }
}
