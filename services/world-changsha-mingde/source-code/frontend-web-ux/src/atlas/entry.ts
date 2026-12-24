import * as T from "three";

// A small architectural scale reference, not a survey of people or uniforms.
// Positive X is outside the school. Leave the book sculpture at X=99 clear.
// Each group has a different spacing, stride phase and bag colour.
const groups = [
  [169.1, -1.4, 1.2],
  [166.5, 0.4, 1.5, 2.65],
  [163.8, -2.5, -1.32],
  [160.1, 0.6, 1.76],
  [158.7, -2.05],
  [155.7, -0.8, 1],
  [151.8, 1.7, 2.74],
  [148.7, -2.7, -1.54],
  [144.8, -0.01, 1.22, 2.53],
  [139.9, -2.9, -1.55],
  [132, 2.1, 3.24],
  [128, -1.4, -0.24],
  [120.3, -3.5, -2.27],
  [116, 2.2],
] as const;
export const students = groups.flatMap(([x, ...offsets], n) =>
  offsets.map((offset, i) => ({
    x: x + (i === 0 ? 0 : i === 1 ? 0.41 : -0.44),
    z: -34 + offset,
    scale: 0.94 + ((n * 5 + i * 7) % 11) / 100,
    phase: n * 2.15 + i * 1.2,
  })),
);
export const walkSeconds = 6;
const stride = 1.32;
const packs = [0xa1422c, 0x25476b, 0x22665f, 0xd08735, 0x30334e];

// Reuse the active Sculta kit. One batch for clothing, another for heads
// and soft contact marks. Never animate the wide shot or the ground game.
export function entry(slab: T.BufferGeometry, white: boolean) {
  const root = new T.Group();
  root.name = "东门 · 入校";
  const block = slab.clone().center();
  block.computeBoundingBox();
  const size = block.boundingBox!.getSize(new T.Vector3());
  block.scale(1 / size.x, 1 / size.y, 1 / size.z);
  const material = new T.MeshLambertMaterial();
  const parts = new T.InstancedMesh(block, material, students.length * 20);
  const soft = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.5, 1),
    material,
    students.length * 3,
  );
  root.add(parts, soft);
  const joint = new T.Object3D();
  const paint = new T.Color();
  let previous = -1;
  function pose(seconds: number) {
    if (seconds === previous) return;
    const first = previous < 0;
    previous = seconds;
    parts.count = soft.count = 0;
    for (const [index, student] of students.entries()) {
      const { z, scale: s } = student;
      const x = student.x - stride * seconds;
      const y = x <= 148 ? (white ? 0.17 : 0.14) : x >= 155 ? 0.1 : white ? 0.12 : 0.103;
      const t = student.phase + seconds * 2 * Math.PI;
      const step = Math.sin(t);
      const bounce = 0.035 * Math.cos(2 * t);
      const blue = white ? 0x405965 : 0x14437a;
      const chalk = white ? 0xe2e2d9 : 0xf3f6f8;
      const hair = white ? 0x3e4749 : 0x302830;
      const bag = white ? (index % 3 ? 0x485664 : 0x935b49) : packs[index % packs.length]!;
      function part(
        tint: number,
        dx: number,
        dy: number,
        dz: number,
        w: number,
        h: number,
        d: number,
        lean = 0,
        batch = parts,
      ) {
        const i = batch.count++;
        joint.position.set(x + dx * s, y + dy * s, z + dz * s);
        joint.rotation.z = lean;
        joint.scale.set(w * s, h * s, d * s);
        joint.updateMatrix();
        batch.setMatrixAt(i, joint.matrix);
        if (first) batch.setColorAt(i, paint.setHex(tint));
      }
      part(white ? 0xbab9ad : 0x988f7d, 0.055, 0.003, 0, 0.89, 0.012, 0.48, 0, soft);
      part(blue, -0.018, 1.11 + bounce, 0, 0.28, 0.57, 0.412, 0.09);
      part(chalk, -0.032, 1.24 + bounce, 0, 0.295, 0.24, 0.42, 0.09);
      part(white ? 0xc6b8a5 : 0xe4aa85, -0.085, 1.5 + bounce, 0, 0.254, 0.29, 0.235, 0, soft);
      part(hair, -0.064, 1.565 + bounce, 0, 0.285, 0.24, 0.278, 0, soft);
      part(bag, 0.17, 1.13 + bounce, 0, 0.199, 0.44, 0.354, 0.08);
      part(bag, 0.283, 1.049 + bounce, 0, 0.059, 0.161, 0.285, 0.08);
      part(chalk, 0.304, 1.13 + bounce, 0, 0.032, 0.03, 0.157);
      for (const side of [-1, 1]) {
        const leg = side * step;
        const lift = Math.max(0, -side * Math.cos(t)) * 0.11;
        const knee = -leg * 0.14 - lift;
        const ankle = -leg * 0.285 + lift;
        const hip = 0.86 + bounce;
        const foot = 0.088 + lift;
        const middle = (hip + foot) * 0.5;
        const a = side * 0.105;
        part(
          blue,
          knee / 2,
          (hip + middle) / 2,
          a,
          0.164,
          Math.hypot(hip - middle, knee) + 0.04,
          0.157,
          Math.atan2(knee, hip - middle),
        );
        part(
          blue,
          (ankle + knee) / 2,
          (middle + foot) / 2,
          a,
          0.136,
          Math.hypot(middle - foot, ankle - knee) + 0.03,
          0.137,
          Math.atan2(ankle - knee, middle - foot),
        );
        part(chalk, ankle - 0.051, foot - 0.04, a, 0.265, 0.095, 0.154);
        part(
          blue,
          0.066 * leg - 0.01,
          1.212 + bounce,
          side * 0.257,
          0.135,
          0.31,
          0.119,
          0.46 * leg,
        );
        part(
          chalk,
          0.18 * leg - 0.065,
          0.949 + bounce,
          side * 0.257,
          0.117,
          0.27,
          0.109,
          0.4 * leg - 0.37,
        );
        part(bag, -0.04, 1.361 + bounce, side * 0.142, 0.33, 0.085, 0.044, 0.14);
      }
    }
    for (const batch of [parts, soft]) {
      batch.receiveShadow = true;
      batch.instanceMatrix.needsUpdate = true;
      // Keep the swept extent valid when the player zooms in on the gate.
      if (first) batch.boundingSphere = new T.Sphere(new T.Vector3(139, 1, -34), 34);
    }
  }
  pose(0);
  return { root, pose, duration: walkSeconds };
}
