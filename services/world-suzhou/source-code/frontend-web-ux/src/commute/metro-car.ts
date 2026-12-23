import * as T from "three";
import { Batch } from "../mesh";
import { Display } from "../finishes";
import { dispose } from "../region/blocks";
import { signage } from "./signage";
import type { Sign } from "../region/landmark";

const red = 0xb4163f,
  steel = 0x9eadb3,
  light = 0xd7dee0,
  white = 0xf4efde,
  dark = 0x1e3541;
const half = Math.PI / 2;
export const trackHeight = -14;

// The local train travels towards -Z. The platform is on the left of each
// track. Lateral panes and the 1.4 m doorway are actual gaps in the shell.
export function train(scene: T.Scene, material: T.Material) {
  const group = new T.Group();
  group.name = "轨道交通 2 号线 · 客厢";
  scene.add(group);
  const b = new Batch(),
    signs: Sign[] = [];
  b.box(0, -0.077, 0, 2.86, 0.16, 29, 0x718386);
  b.box(0, 2.596, 0, 2.89, 0.21, 29, white);
  b.box(0, 2.49, 0, 0.82, 0.1, 28.9, light);
  for (let j = -52; j <= 52; j++) b.box(0, 0.008, j * 0.275, 0.03, 0.004, 0.092, 0x98aaac);
  for (const s of [-1, 1]) {
    const x = s * 1.369;
    b.surface = Display;
    b.box(s * 0.629, 2.474, 0, 0.247, 0.047, 28.9, 0xfffaf0);
    b.surface = 0;
    b.box(s * 0.896, 2.422, 0, 0.145, 0.083, 28.9, steel);
    for (let i = 0; i < 4; i++) b.box(s * (0.834 + 0.04 * i), 2.378, 0, 0.017, 0.021, 28.88, dark);
    b.box(x, 2.32, 0, 0.14, 0.48, 29, white);
    b.box(x + s * 0.08, 2.39, 0, 0.04, 0.188, 29, red);
    b.box(s * 0.524, 2.135, 0, 0.049, 0.048, 28.6, steel);
    for (let i = -2; i <= 2; i++) {
      const z = i * 5.76;
      for (const sign of [-1, 1]) {
        const v = z + sign * 1.811;
        b.box(x, 0.395, v, 0.117, 0.782, 2.14, white);
        b.box(x + s * 0.06, 0.627, v, 0.018, 0.269, 2.14, red);
        b.box(x, 0.842, v, 0.133, 0.121, 2.14, dark);
        b.box(x, 1.989, v, 0.132, 0.179, 2.14, dark);
        b.box(x, 1.397, z + sign * 0.869, 0.154, 1.23, 0.295, steel);
        b.box(x, 1.397, z + sign * 2.799, 0.154, 1.23, 0.19, light);
        // Individual silver seats, alternating reflections on the shells.
        for (let j = 0; j < 3; j++) {
          const at = z + sign * (1.305 + j * 0.536);
          b.box(s * 1.087, 0.449, at, 0.478, 0.077, 0.522, j === 1 ? 0xa6b2b6 : 0xb5c2c5);
          b.box(s * 1.293, 0.699, at, 0.087, 0.487, 0.522, steel);
          b.box(s * 1.053, 0.382, at, 0.425, 0.065, 0.522, dark);
          b.box(s * 0.844, 0.448, at, 0.027, 0.038, 0.496, light);
        }
        b.pole(s * 0.788, 0, z + sign * 1.011, 0.026, 2.44, steel, 8);
        b.beam(
          [s * 1.31, 0.88, z + sign * 1.011],
          [s * 0.788, 0.82, z + sign * 1.011],
          0.04,
          0.04,
          steel,
        );
        b.box(s * 0.518, 2.297, z + sign * 0.775, 0.044, 0.34, 0.038, steel);
        for (let j = 0; j < 3; j++) {
          const u = z + sign * (1.466 + j * 0.528);
          const grip = j === 0 ? red : 0xa5b3b8;
          b.box(s * 0.522, 2.062, u, 0.031, 0.157, 0.042, dark);
          b.beam([s * 0.522, 1.996, u], [s * 0.522, 1.84, u - 0.09], 0.023, 0.026, grip);
          b.beam([s * 0.522, 1.996, u], [s * 0.522, 1.84, u + 0.09], 0.023, 0.026, grip);
          b.box(s * 0.522, 1.84, u, 0.025, 0.029, 0.203, grip);
        }
      }
      b.box(s * 1.307, 2.242, z, 0.036, 0.24, 1.759, dark);
      b.box(s * 1.278, 2.257, z, 0.019, 0.021, 1.467, red);
      for (let j = -3; j <= 3; j++)
        b.box(s * 1.271, 2.257, z + 0.239 * j, 0.023, 0.055, 0.055, 0xfee7cc);
      b.box(s * 1.054, 0.013, z, 0.143, 0.02, 1.46, 0xffd57c);
      if (s === -1 && i === 0) continue;
      for (const sign of [-1, 1]) door(b, x, z + sign * 0.356, sign);
    }
    b.box(0, 1.2, 14.43 * s, 2.83, 2.61, 0.124, light);
    b.box(0, 1.148, 14.354 * s, 1.182, 2.185, 0.07, steel);
    b.box(0, 1.457, 14.309 * s, 0.747, 0.691, 0.036, dark);
    signs.push({
      at: [0, 2.201, s * 14.25],
      angle: s === 1 ? Math.PI : 0,
      w: 1.588,
      h: 0.33,
      title: "2   ·   苏州轨道交通",
      color: "#a71134",
    });
  }
  for (const z of [-8.64, -2.88, 2.88, 8.64]) {
    b.pole(0, 0, z, 0.035, 2.17, steel);
    b.box(0, 2.135, z, 1.029, 0.042, 0.053, steel);
    b.box(0, 2.198, z - Math.sign(z) * 0.86, 1.589, 0.358, 0.108, dark);
  }
  group.add(b.finish("车厢 · 银色座椅与吊环", material), signage(signs));
  const doors = [-1, 1].map((sign) => {
    const d = new Batch();
    door(d, -1.369, sign * 0.355, sign);
    const leaf = d.finish("列车门", material);
    group.add(leaf);
    return (fraction: number) => {
      leaf.position.z = sign * 0.73 * fraction;
      leaf.position.x = -0.055 * Math.min(1, fraction * 3);
    };
  });
  const tunnel = new Batch();
  tunnel.box(0, 4.12, 0, 8, 0.12, 70, dark);
  tunnel.box(0, -1.23, 0, 8, 0.12, 70, dark);
  for (const s of [-1, 1]) {
    tunnel.box(3.52 * s, 1.46, 0, 0.22, 5.34, 70, 0x132632);
    tunnel.box(3.379 * s, 1.27, 0, 0.074, 0.085, 70, 0x334450);
    for (let j = -9; j <= 9; j++) {
      tunnel.box(3.33 * s, 1.54, j * 3.5, 0.124, 4.778, 0.19, 0x3a4a52);
      if (j % 3 === 0) {
        tunnel.surface = Display;
        tunnel.box(3.213 * s, 1.76, j * 3.5, 0.18, 0.112, 1.028, 0xfdebc2);
        tunnel.surface = 0;
      }
    }
  }
  const tube = tunnel.finish("区间隧道", material);
  group.add(tube);
  let panel: T.Mesh | undefined;
  let previous = "";
  return {
    show(
      x: number,
      z: number,
      yaw: number,
      open: number,
      along: number,
      inStation: boolean,
      title: string,
    ) {
      group.position.set(x, trackHeight, z);
      group.rotation.y = -yaw;
      tube.visible = !inStation;
      tube.position.z = along % 10.5;
      for (const slide of doors) slide(open);
      if (previous === title) return;
      previous = title;
      if (panel) dispose(panel);
      const labels: Sign[] = [];
      for (const s of [-1, 1]) {
        const v = s === 1 ? -2.02 : 2.02;
        labels.push({
          at: [0, 2.193, v + s * 0.067],
          angle: s === 1 ? 0 : Math.PI,
          w: 1.552,
          h: 0.296,
          title,
          color: "#123238",
          ink: "#8bffcd",
        });
        labels.push({
          at: [1.249 * s, 2.25, 0],
          angle: s * half,
          w: 1.656,
          h: 0.242,
          title,
          color: "#112b33",
          ink: "#edffcf",
        });
      }
      panel = signage(labels);
      group.add(panel);
    },
    hide() {
      group.visible = false;
    },
    reveal() {
      group.visible = true;
    },
    dispose() {
      dispose(group);
    },
  };
}
function door(b: Batch, x: number, z: number, sign: number) {
  b.box(x, 0.353, z, 0.082, 0.69, 0.709, light);
  b.box(x, 1.958, z, 0.082, 0.245, 0.709, light);
  b.box(x, 1.27, z + sign * 0.304, 0.081, 1.175, 0.105, steel);
  b.box(x, 1.27, z - sign * 0.311, 0.092, 1.184, 0.081, dark);
  b.box(x, 0.703, z, 0.087, 0.043, 0.606, dark);
  b.box(x, 1.812, z, 0.087, 0.053, 0.611, dark);
  b.box(x, 0.524, z, 0.09, 0.098, 0.711, red);
  b.box(x, 1.94, z, 0.092, 0.059, 0.411, 0xe3a335);
}
