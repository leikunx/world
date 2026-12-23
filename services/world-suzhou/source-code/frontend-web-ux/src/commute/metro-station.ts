import * as T from "three";
import { Batch } from "../mesh";
import { Display } from "../finishes";
import { dispose } from "../region/blocks";
import type { Sign } from "../region/landmark";
import { clamp, transform } from "../geography";
import type { Platform } from "./metro-route";
import { signage } from "./signage";
import { trackHeight } from "./metro-car";

const red = 0xb41e42,
  light = 0xd2d8d3,
  dark = 0x203b46,
  steel = 0x98a7a9;
const side = -4.62;
export function platformPoint(stop: Platform, fraction: number) {
  return transform(...stop.at, stop.yaw, side * (1 - fraction), 0);
}
const body = "#a21a3b";
const half = Math.PI / 2;
export function platform(scene: T.Scene, material: T.Material, s: Platform, dir: string) {
  const root = new T.Group();
  root.name = s.name + "站台";
  root.position.set(s.at[0], trackHeight, s.at[1]);
  root.rotation.y = -s.yaw;
  const b = new Batch(),
    signs: Sign[] = [];
  b.box(-5.94, -0.29, 0, 8.86, 0.576, 132, 0xc1c8c4);
  b.box(0, -1.25, 0, 21, 0.18, 132, 0x263743);
  b.box(0, 4.628, 0, 22, 0.25, 136, light);
  b.box(-10.14, 2.023, 0, 0.327, 5.079, 132, 0x939e9e);
  b.box(3.829, 1.577, 0, 0.2, 6.119, 132, 0x738891);
  b.box(3.701, 1.319, 0, 0.087, 0.315, 132, red);
  for (const sign of [-1, 1]) {
    b.box(0, 1.613, sign * 66, 22, 6, 0.137, dark);
    b.box(0.742 * sign, -0.881, 0, 0.125, 0.17, 132, steel);
  }
  b.box(-1.945, 0.014, 0, 0.14, 0.026, 130, 0xf0b543);
  b.box(-2.62, 0.008, 0, 0.32, 0.022, 130, 0xe8b560);
  b.box(-1.632, 2.648, 0, 0.155, 0.473, 132, light);
  b.box(-1.718, 2.544, 0, 0.042, 0.146, 132, red);
  for (const x of [-8.28, -5.99, -3.08, 0.014]) {
    b.surface = Display;
    b.box(x, 4.456, 0, 0.311, 0.113, 132, 0xfbf8ef);
    b.surface = 0;
  }
  for (let i = -11; i <= 11; i++) {
    const z = i * 5.76;
    b.box(-6, 0.009, z + 1, 8.5, 0.014, 0.02, steel);
    b.box(-6, 0.009, z - 1, 8.5, 0.014, 0.02, steel);
    b.box(-6.77, 1.92, z + 2.88, 0.711, 4.57, 0.688, light);
    b.box(-6.77, 2.99, z + 2.88, 0.742, 0.344, 0.709, red);
    b.box(-6.77, 4.223, z + 2.88, 1.166, 0.584, 1.342, steel);
    b.box(-9.956, 1.76, z, 0.092, 2.338, 5.52, i % 2 === 0 ? light : 0xa3b9ba);
    for (const sign of [-1, 1]) {
      b.box(-1.645, 1.254, z + sign * 0.866, 0.126, 2.53, 0.109, steel);
      b.box(-1.644, 1.264, z + sign * 2.82, 0.084, 2.57, 0.102, dark);
      b.box(-1.638, 0.239, z + sign * 1.871, 0.117, 0.509, 2.013, dark);
      b.box(-1.639, 1.162, z + sign * 1.872, 0.072, 0.071, 2.011, red);
      b.box(-2.172, 0.011, z + sign * 1.234, 0.739, 0.037, 0.071, 0xe7b04b);
    }
    if (i % 3 === 0) {
      for (const x of [-9.874, 3.63])
        signs.push({
          at: [x, 1.857, z],
          angle: x > 0 ? half : -half,
          w: 4.26,
          h: 0.85,
          title: s.name,
          color: body,
        });
      signs.push({
        at: [-1.747, 2.728, z],
        angle: half,
        w: 2.97,
        h: 0.411,
        title: "2   " + dir + "方向",
        color: "#152e38",
      });
      signs.push({
        at: [-6.171, 2.166, z + 2.88],
        angle: -half,
        w: 1.12,
        h: 0.369,
        title: s.name,
        color: "#1b394a",
      });
      if (i !== 0) continue;
      signs.push({
        at: [-4.55, 3.149, -4.85],
        angle: 0,
        w: 3.515,
        h: 0.66,
        title: "2    " + s.name + "   →",
        color: body,
      });
    }
  }
  root.add(b.finish("站台 · 屏蔽门与引导带", material), signage(signs));
  scene.add(root);
  const leaves = [-1, 1].map((sign) => {
    const leaf = new Batch(),
      x = -1.609;
    leaf.box(x, 0.22, sign * 0.406, 0.043, 0.426, 0.811, dark);
    leaf.box(x, 1.221, sign * 0.406, 0.054, 0.071, 0.82, red);
    leaf.box(x, 2.269, sign * 0.406, 0.068, 0.317, 0.812, steel);
    for (const u of [0.022, 0.787]) leaf.box(x, 1.292, u * sign, 0.056, 2.21, 0.044, dark);
    const pane = leaf.finish("站台门", material);
    root.add(pane);
    return (k: number) => {
      pane.position.z = k * sign * 0.856;
    };
  });
  return {
    open(k: number) {
      for (const set of leaves) set(k);
    },
    get visible() {
      return root.visible;
    },
    set visible(value: boolean) {
      root.visible = value;
    },
    dispose() {
      dispose(root);
    },
  };
}

// Ground entrance, paid concourse and platform stair lie in the same world
// frame as the mapped gate and track. The internal geometry is illustrative.
export function passage(scene: T.Scene, material: T.Material, s: Platform, ground: number) {
  const [gx, gz] = s.gate!;
  const [x, z] = transform(...s.at, s.yaw, side, 17.4);
  const yaw = Math.atan2(x - gx, gz - z),
    first = Math.hypot(x - gx, z - gz);
  const landing = 4.68;
  const firstStair = Math.min(17, first * 0.46);
  const base = landing + firstStair;
  const total = first + 17.4;
  const hall = -6.7;
  function place(d: number) {
    if (d < first) {
      const [x, z] = transform(gx, gz, yaw, 0, -d);
      return { x, z, y: ground + (hall - ground) * clamp((d - landing) / firstStair, 0, 1), yaw };
    }
    const [u, v] = transform(x, z, s.yaw, 0, first - d);
    return {
      x: u,
      z: v,
      y: hall + (trackHeight - hall) * clamp((d - first) / 17.4, 0, 1),
      yaw: s.yaw,
    };
  }
  const top = new T.Group(),
    lower = new T.Group();
  scene.add(top, lower);
  top.position.set(gx, ground, gz);
  top.rotation.y = -yaw;
  lower.position.set(x, hall, z);
  lower.rotation.y = -s.yaw;
  const porch = new T.Group();
  porch.position.z = -landing;
  top.add(porch);
  const shell = new Batch();
  shell.box(0, 3.051, -4.87, 5.93, 0.264, 11.56, steel);
  shell.box(0, 2.719, 0.846, 5.973, 0.707, 0.31, red);
  for (let j = 0; j < 6; j++) shell.box(0, 2.886, -j * 1.91, 5.973, 0.111, 0.171, dark);
  for (const sign of [-1, 1]) {
    shell.box(sign * 2.72, 0.501, -5.13, 0.339, 0.952, 12.17, light);
    shell.box(sign * 2.75, 0.951, -5.13, 0.371, 0.112, 12.17, steel);
    for (let j = 0; j < 6; j++)
      shell.box(sign * 2.76, 1.622, 0.801 - j * 2.01, 0.163, 2.89, 0.171, dark);
  }
  porch.add(
    shell.finish("出入口雨棚", material),
    signage([
      {
        at: [0, 2.743, 1.007],
        angle: 0,
        w: 5.252,
        h: 0.611,
        title: "2   " + s.name + "   " + s.portal,
        color: body,
      },
    ]),
  );
  const shutters = [-1, 1].map((sign) => {
    const b = new Batch(),
      x = 1.265 * sign;
    b.box(x, 1.246, 0, 2.529, 2.494, 0.086, 0x25515d);
    for (let i = 0; i <= 4; i++)
      b.box(sign * (0.056 + i * 0.611), 1.21, 0.052, 0.047, 2.429, 0.034, steel);
    b.box(x, 0.836, 0.073, 2.52, 0.153, 0.033, red);
    b.box(x, 1.91, 0.079, 2.52, 0.06, 0.042, steel);
    b.box(0.174 * sign, 1.292, 0.119, 0.044, 0.573, 0.063, light);
    const leaf = b.finish("进站门", material);
    porch.add(leaf);
    return (fraction: number) => {
      leaf.position.x = sign * fraction * 2.53;
      leaf.visible = fraction < 1;
    };
  });
  const stairs = (root: T.Group, length: number, drop: number, isLower: boolean) => {
    const b = new Batch();
    const count = Math.ceil(drop / 0.17);
    for (let j = 0; j < count; j++) {
      const d = ((j + 0.5) * length) / count,
        y = (-(j + 0.5) * drop) / count;
      b.box(0, y - 0.117, -d, 4.646, 0.218, length / count + 0.005, 0x98a3a7);
      b.box(
        0,
        y,
        -d - (length / count) * 0.404,
        4.51,
        0.027,
        0.052,
        j % 4 === 0 ? 0xebc348 : 0x657072,
      );
    }
    for (const sign of [-1, 1]) {
      const x = sign * 2.26;
      b.beam([x, 1.21, 0], [x, 1.21 - drop, -length], 0.3, 3.99, light);
      b.beam([x * 0.903, 1.06, 0], [x * 0.903, 1.06 - drop, -length], 0.095, 0.08, dark);
      b.beam([x * 0.903, 1.394, 0], [x * 0.903, 1.394 - drop, -length], 0.035, 0.116, red);
    }
    b.beam([0, 3.33, 0], [0, 3.33 - drop, -length], 4.89, 0.28, steel);
    for (let j = 0; j < 6; j++) {
      b.surface = Display;
      b.box(0, 2.98 - (drop * j) / 6, (-length * j) / 6, 2.413, 0.161, 0.241, 0xfff2cf);
    }
    root.add(b.finish("地下通道 · 楼梯", material));
    root.add(
      signage([
        {
          at: [0, 2.295 - drop * 0.78, -length * 0.78],
          angle: 0,
          w: 3.08,
          h: 0.476,
          title: isLower ? "2   " + s.name + "站台   ↓" : "2   站厅   ↓",
          color: "#173b43",
        },
      ]),
    );
  };
  stairs(porch, firstStair, ground - hall, false);
  stairs(lower, 17.4, hall - trackHeight, true);
  const corridor = new Batch(),
    signs: Sign[] = [];
  const len = first - base,
    mid = -(first + base) / 2,
    y = hall - ground;
  corridor.box(0, y - 0.094, mid, 4.81, 0.179, len + 0.54, 0xcccdc1);
  corridor.box(0, y + 3.269, mid, 5.032, 0.211, len + 0.54, steel);
  for (const sign of [-1, 1]) {
    corridor.box(sign * 2.33, y + 1.46, mid, 0.21, 3.44, len - 2.1, light);
    corridor.box(sign * 2.201, y + 1.61, mid, 0.07, 0.155, len - 2.1, red);
    corridor.box(sign * 0.815, y + 0.003, mid, 0.139, 0.012, len, 0xedb855);
  }
  for (let i = 0; i * 4.8 + base + 2 < first - 1.8; i++) {
    const j = base + 2 + i * 4.8;
    corridor.surface = Display;
    corridor.box(0, y + 3.097, -j, 2.631, 0.168, 0.265, 0xfffae8);
    corridor.surface = 0;
    corridor.box(0, y + 0.002, -j, 4.56, 0.009, 0.031, steel);
    if (i % 4 === 0) {
      const title = "2    " + s.name + "站台    ↑";
      signs.push({ at: [0, y + 2.626, -j], angle: 0, w: 3.09, h: 0.467, title, color: body });
      signs.push({
        at: [0, y + 2.626, -j - 0.032],
        angle: Math.PI,
        w: 3.09,
        h: 0.467,
        title: "出站   " + s.portal + "   ↑",
        color: "#09624e",
      });
    }
  }
  for (const side of [-1, 1]) {
    corridor.box(side * 0.871, y + 0.543, -base - 6, 0.393, 1.084, 1.79, steel);
    corridor.box(side * 0.871, y + 1.082, -base - 6, 0.39, 0.083, 1.713, dark);
    corridor.surface = Display;
    corridor.box(side * 0.871, y + 1.118, -base - 5.48, 0.238, 0.037, 0.394, 0x7cffe0);
    corridor.surface = 0;
  }
  top.add(corridor.finish("站厅", material), signage(signs));
  return {
    total,
    place,
    first,
    open(fraction: number) {
      for (const move of shutters) move(fraction);
    },
    dispose() {
      dispose(top);
      dispose(lower);
    },
  };
}
