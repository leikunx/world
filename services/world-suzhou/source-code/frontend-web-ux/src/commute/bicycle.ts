import * as T from "three";
import { Batch } from "../mesh";
import { clamp, type Vec } from "../geography";
import { dispose } from "../region/blocks";
import type { Hooks } from "./directions";

const slate = 0x203342,
  rubber = 0x283239,
  silver = 0xb3ccd1,
  mint = 0x1ac6a0,
  gold = 0xffbd56;
const skin = 0xc68868,
  jeans = 0x35495c;
const axis = Math.PI * 2;
function ring(
  b: Batch,
  x: number,
  y: number,
  z: number,
  r: number,
  w: number,
  tint: number,
  n = 28,
) {
  const at = (a: number): Vec => [x, y + r * Math.cos(a), z + r * Math.sin(a)];
  for (let j = 0; j < n; j++) b.beam(at((j * axis) / n), at(((j + 1) * axis) / n), w, w, tint);
}
export function bicycle(h: Hooks) {
  const { p, scene, material } = h;
  const root = new T.Group();
  root.name = "城市单车";
  scene.add(root);
  const frame = new Batch();
  const wheelbase = 0.548,
    r = 0.347;
  for (const sign of [-1, 1]) {
    const z = sign * wheelbase;
    ring(frame, 0, r, z, r - 0.019, 0.039, rubber, 40);
    ring(frame, 0, r, z, r - 0.047, 0.016, silver, 40);
    frame.beam([-0.089, r, z], [0.089, r, z], 0.065, 0.065, slate);
    frame.beam([0.06 * sign, r, wheelbase], [0.03 * sign, 0.88, 0.115], 0.023, 0.024, mint);
    frame.beam([0.06 * sign, r, wheelbase], [0.03 * sign, 0.32, 0], 0.026, 0.022, mint);
    frame.beam([0.06 * sign, r, -wheelbase], [0.03 * sign, 0.81, -0.435], 0.033, 0.027, mint);
    frame.beam([0, 0.99, -0.42], [0.276 * sign, 1.05, -0.38], 0.03, 0.03, silver);
    frame.box(0.274 * sign, 1.055, -0.38, 0.136, 0.039, 0.056, rubber);
    frame.beam([0.16 * sign, 1.447, -0.115], [0.253 * sign, 1.217, -0.178], 0.107, 0.119, gold);
    frame.beam([0.253 * sign, 1.217, -0.178], [0.267 * sign, 1.076, -0.374], 0.075, 0.084, skin);
    frame.box(0.269 * sign, 1.068, -0.383, 0.09, 0.07, 0.09, slate);
  }
  frame.beam([0, 0.32, 0], [0, 0.986, 0.135], 0.052, 0.05, mint);
  frame.beam([0, 0.32, 0], [0, 0.728, -0.469], 0.048, 0.061, mint);
  frame.beam([0, 0.79, 0.095], [0, 0.818, -0.437], 0.045, 0.044, mint);
  frame.beam([0, 0.76, -0.448], [0, 1.012, -0.417], 0.039, 0.039, slate);
  frame.box(0, 0.986, 0.124, 0.21, 0.052, 0.25, rubber);
  frame.box(0, 0.936, 0.22, 0.092, 0.062, 0.028, 0xf54c31);
  frame.box(0, 0.88, -0.48, 0.087, 0.069, 0.069, 0xffedb7);
  for (const s of [-1, 1])
    frame.beam(
      [0.087, 0.32 + s * 0.079, 0],
      [0.087, r + s * 0.038, wheelbase],
      0.01,
      0.018,
      rubber,
    );
  ring(frame, 0.087, 0.32, 0, 0.078, 0.015, slate, 16);
  frame.box(0, 1.068, 0.119, 0.267, 0.151, 0.209, jeans);
  frame.beam([0, 1.092, 0.097], [0, 1.455, -0.114], 0.337, 0.222, gold);
  frame.beam([0, 1.191, 0.191], [0, 1.436, 0.051], 0.284, 0.119, slate);
  frame.beam([0, 1.279, 0.203], [0, 1.306, 0.189], 0.259, 0.028, silver);
  frame.pole(0, 1.432, -0.147, 0.068, 0.151, skin);
  frame.pole(0, 1.529, -0.177, 0.106, 0.169, skin, 12, 0.12);
  frame.pole(0, 1.617, -0.174, 0.126, 0.093, rubber, 12, 0.113);
  frame.pole(0, 1.648, -0.181, 0.145, 0.056, mint, 12, 0.142);
  frame.pole(0, 1.704, -0.176, 0.142, 0.058, mint, 12, 0.091);
  frame.box(0, 1.698, -0.29, 0.199, 0.025, 0.123, slate);
  for (const s of [-1, 1]) frame.box(s * 0.045, 1.762, -0.176, 0.026, 0.006, 0.115, slate);
  root.add(frame.finish("菱形车架与骑手", material));
  const wheels = [-1, 1].map((sign) => {
    const b = new Batch();
    for (let j = 0; j < 16; j++) {
      const a = (j * axis) / 16;
      b.beam(
        [((j % 2) - 0.5) * 0.083, 0, 0],
        [0, 0.296 * Math.cos(a), 0.296 * Math.sin(a)],
        0.006,
        0.006,
        silver,
      );
    }
    b.box(0, 0.202, 0, 0.015, 0.051, 0.035, gold);
    const mesh = b.finish("轮辐", material);
    mesh.position.set(0, r, sign * wheelbase);
    root.add(mesh);
    return mesh;
  });
  function limb(width: number, color: number) {
    const b = new Batch();
    b.box(0, 0.5, 0, width, 1, width, color);
    const mesh = b.finish("关节", material);
    root.add(mesh);
    return (x: number, y: number, z: number, u: number, v: number) => {
      mesh.position.set(x, y, z);
      mesh.scale.y = Math.hypot(u - y, v - z);
      mesh.rotation.x = Math.atan2(v - z, u - y);
    };
  }
  const legs = [-1, 1].map((sign) => {
    const thigh = limb(0.128, jeans),
      calf = limb(0.092, slate),
      crank = limb(0.024, silver);
    const foot = new Batch();
    foot.box(0, -0.039, -0.044, 0.125, 0.035, 0.252, 0xe6ded0);
    foot.box(0, 0.009, -0.038, 0.116, 0.081, 0.218, 0xf5f1e5);
    foot.box(0, -0.069, -0.05, 0.139, 0.029, 0.116, rubber);
    const shoe = foot.finish("鞋与脚踏", material);
    root.add(shoe);
    return (angle: number) => {
      const x = sign * 0.137,
        y = 0.392 + 0.162 * sign * Math.cos(angle),
        z = 0.05 + 0.162 * sign * Math.sin(angle);
      const dy = y - 1.036,
        dz = z - 0.118,
        d = Math.hypot(dy, dz);
      // Solve both links at the crank for a forward-bending knee.
      const along = (d * d + 0.438 ** 2 - 0.422 ** 2) / (2 * d);
      const bend = Math.sqrt(Math.max(0, 0.438 ** 2 - along ** 2));
      const ky = 1.036 + (dy * along - dz * bend) / d,
        kz = 0.118 + (dz * along + dy * bend) / d;
      thigh(x, 1.036, 0.118, ky, kz);
      calf(x, ky, kz, y, z);
      crank(0.102 * sign, 0.32, 0, y - 0.072, z - 0.05);
      shoe.position.set(x, y, z);
    };
  });
  let roll = 0,
    cadence = 0,
    lean = 0;
  return {
    move(distance: number, turn: number, dt: number) {
      roll -= distance / r;
      cadence -= (distance * axis) / 4.76;
      lean += clamp(-turn * 1.55 - lean, -dt * 1.62, dt * 1.62);
    },
    draw(camera: T.PerspectiveCamera) {
      const y = h.ground(p.x, p.z, p.under);
      const a = Math.sin(p.yaw),
        b = Math.cos(p.yaw);
      root.position.set(p.x, y + 0.015, p.z);
      const slope = Math.atan2(h.ground(p.x + a * 0.44, p.z - b * 0.44, p.under) - y, 0.44);
      root.rotation.set(clamp(slope, -0.15, 0.15), -p.yaw, lean, "YXZ");
      for (const mesh of wheels) mesh.rotation.x = roll;
      for (const pedal of legs) pedal(cadence);
      const behind = 3.58,
        offset = camera.aspect < 0.85 ? 0.46 : 0.82;
      camera.position.set(
        p.x - a * behind + b * offset,
        y + 2.09 - p.pitch * 1.28,
        p.z + b * behind + a * offset,
      );
      camera.rotation.set(
        clamp(p.pitch - 0.128, -0.7, 0.45),
        -p.yaw + Math.atan2(offset, behind + 0.864),
        0,
        "YXZ",
      );
    },
    dispose() {
      dispose(root);
    },
  };
}
