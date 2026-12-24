import { stands } from "./sports-sites";
import { blocks } from "./sport-model";
import terraces from "../../../data/survey/stands.json";
import * as T from "three";
import { Pieces, Finish as F, type Kit, white, trim } from "./kit";
import { local, type Pose } from "./survey";
import {
  pitches,
  courts,
  pools,
  floodlights,
  strips,
  lampsByCourts,
  diamond,
  archery,
} from "./sports-sites";
import { paintSurface, type Stamp, type Linework } from "./court-lines";

const sides = [-1, 1] as const;
const steel = 0x7c8c90,
  scarlet = 0xb3312a;
export function recreation(kit: Kit, material: T.Material) {
  const b = new Pieces(),
    root = new T.Group();
  const stamps = new Map<Linework, Stamp[]>();
  function sheet(
    kind: Linework,
    p: Pose,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    yaw = 0,
    pitch = 0,
  ) {
    let list = stamps.get(kind);
    if (!list) stamps.set(kind, (list = []));
    list.push({ ...local(p, x, z), y, w, h, yaw: p.yaw + yaw, pitch });
  }
  function goals(p: Pose, half: number, r: number, high: number, d: number) {
    b.frame(p);
    for (const s of sides) {
      const x = s * half;
      for (const k of sides) {
        b.post(x, high / 2, r * k, 0.12, high, white);
        b.post(x + s * d, high * 0.46, r * k, 0.066, high * 0.92, steel);
        b.box(x + s * d * 0.5, 0.046, k * r, d + 0.1, 0.091, 0.084, white, F.Steel);
        b.box(
          x + s * d * 0.5,
          high * 0.955,
          k * r,
          d + 0.05,
          0.064,
          0.054,
          white,
          F.Steel,
          0,
          0,
          (-s * 0.09 * high) / d,
        );
        sheet("net", p, x + s * d * 0.5, 0.47 * high, r * k, d, 0.94 * high);
      }
      b.put("post", x, high, 0, 0.122, r * 2 + 0.12, 0.122, white, F.Steel, 0, Math.PI / 2);
      sheet("net", p, x + s * d, 0.46 * high, 0, r * 2, 0.92 * high, Math.PI / 2);
      sheet("net", p, x + s * d * 0.5, 0.955 * high, 0, d, r * 2, 0, -Math.PI / 2);
    }
  }
  for (const p of pitches) {
    goals(p, p.half, 3.66, 2.44, 2);
    for (const s of sides)
      for (const k of sides) {
        const x = p.half * s,
          z = p.width * 0.5 * k;
        b.post(x, 0.8, z, 0.054, 1.6, white);
        b.box(x + 0.205, 1.39, z, 0.42, 0.32, 0.037, k > 0 ? 0xd63b1d : 0xf5bc28, F.Paint, 0.35);
      }
  }
  for (const p of floodlights) {
    const side = p.side;
    b.frame(p);
    b.put("plinth", 0, 0.39, 0, 0.63, 0.78, 0.63, trim, F.Stone);
    b.put("cone", 0, 8.33, 0, 0.39, 16, 0.39, steel, F.Steel);
    for (const s of sides) {
      const y = 16.48 + s * 0.44;
      b.box(0, y, 0, 3.42, 0.08, 0.13, steel, F.Steel);
      for (let i = -2; i <= 2; i++) {
        const turn = side > 0 ? Math.PI : 0;
        b.box(i * 0.68, y, 0, 0.64, 0.79, 0.38, 0x334443, F.Steel, turn, 0.4);
        b.box(i * 0.68, y - 0.08, -side * 0.19, 0.57, 0.66, 0.035, 0xd2decd, F.Lamp, turn, 0.4);
      }
    }
  }
  for (const c of courts) {
    b.frame(c);
    sheet(
      c.kind === "basket" && c.x < 0 ? "south" : c.kind,
      c,
      0,
      0.018,
      0,
      c.length,
      c.width,
      0,
      -Math.PI / 2,
    );
    if (c.kind === "futsal") goals(c, 12.5, 1.5, 2, 1);
    if (c.kind === "tennis" || c.kind === "volley") {
      const v = c.kind === "volley",
        r = v ? 5.35 : 6.35,
        top = v ? 2.38 : 0.99;
      sheet("rope", c, 0, top - 0.48, 0, 2 * r, 0.96, Math.PI / 2);
      for (const s of sides) b.post(0, (top + 0.17) / 2, s * r, 0.13, top + 0.17, 0x184c44);
      b.box(0, top, 0, 0.069, 0.068, 2 * r, white);
      if (v) b.box(0, top - 0.945, 0, 0.044, 0.05, 2 * r, white);
    }
    if (c.kind === "basket")
      for (const s of sides) {
        b.box(s * 14.64, 1.57, 0, 0.31, 3.14, 0.28, 0x217365, F.Steel);
        b.box(s * 13.69, 3.12, 0, 2.12, 0.26, 0.21, steel, F.Steel);
        b.box(s * 12.74, 3.444, 0, 0.12, 1.09, 1.83, 0xd9e3d6, F.Steel);
        b.box(s * 12.66, 3.12, 0, 0.036, 0.37, 0.73, scarlet);
        b.box(s * 12.62, 3.13, 0, 0.02, 0.27, 0.64, white);
        b.put("ring", s * 12.41, 3.051, 0, 0.49, 0.059, 0.49, 0xdc4824, F.Steel);
      }
  }
  for (const s of strips) {
    b.frame(s);
    const n = Math.ceil(s.length / (s.rail ? 1.8 : 3.8)),
      w = s.length / n;
    for (let i = 0; i <= n; i++)
      b.post(w * (i - n / 2), s.height / 2, 0, 0.099, s.height, 0x2c554c);
    for (const y of [s.height, s.rail ? 0.5 : 0.09])
      b.box(0, y, 0, s.length, 0.079, 0.082, 0x356052, F.Steel);
    if (!s.rail)
      for (let i = 0; i < n; i++)
        sheet("mesh", s, w * (i + 0.5 - n / 2), s.height / 2, 0, w, s.height - 0.07);
  }
  b.frame();
  for (const { x, z } of lampsByCourts) {
    b.post(x, 4.13, z, 0.19, 8.26, steel);
    b.box(x, 8.26, z, 1.42, 0.62, 0.24, 0x203e43, F.Steel);
    b.box(x, 8.22, z, 1.33, 0.5, 0.27, 0xffe9c1, F.Lamp);
  }
  const { x: home, z: line, base } = diamond;
  for (const i of [0, 1])
    for (const j of [0, 1]) {
      const side = i + j === 0 ? 0.51 : 0.41;
      b.box(home - i * base, 0.044, line - j * base, side, 0.089, side, white, F.Paint);
    }
  b.box(home - 13, 0.041, line - 13, 0.61, 0.082, 0.15, white, F.Paint, Math.PI / 4);
  // The plan only resolves the separate safety enclosure. No target count
  // or open access to the range is inferred from the diagram.
  b.box(archery.x, 1.72, archery.z - archery.d / 2, archery.w, 3.44, 0.08, 0x356558, F.Paint);
  for (const { x, z } of pools) {
    for (const side of sides) {
      b.box(x, 0.062, z + side * 10, 49.4, 0.16, 0.76, white, F.Stone);
      b.box(x + side * 24, 0.063, z, 0.76, 0.16, 20, white, F.Stone);
      for (let i = 0; i < 8; i++) {
        const lane = z - 8.75 + i * 2.5;
        b.box(x + side * 24.12, 0.313, lane, 0.51, 0.51, 0.57, 0xced6d4);
        b.box(x + side * 24.08, 0.62, lane, 0.72, 0.128, 0.62, 0x4686a4, F.Paint);
      }
    }
    for (let i = 1; i < 8; i++)
      for (let k = -2; k <= 2; k++) {
        b.put(
          "post",
          x + 9.55 * k,
          -0.106,
          z - 10 + i * 2.5,
          0.087,
          9.54,
          0.087,
          Math.abs(k) === 2 ? scarlet : i % 2 ? 0xf8d146 : 0x255e98,
          F.Paint,
          0,
          0,
          Math.PI / 2,
        );
      }
  }
  for (const [index, p] of stands.entries()) {
    blocks(b, p, index === 0 ? terraces.north : terraces.south);
    b.frame(p);
    const back = p.rows * 0.82 - 0.34;
    const high = p.rows * 0.34;
    for (const y of [0.47, 1.01]) {
      b.box(0, high + y, -back, p.length, 0.055, 0.058, steel, F.Steel);
      for (const side of sides)
        b.box((side * p.length) / 2, high + y, -back / 2, 0.052, 0.058, back, steel, F.Steel);
    }
    for (let x = -p.length / 2; x <= p.length / 2; x += 2.5)
      b.post(x, high + 0.5, -back, 0.084, 1.06, steel);
    for (const side of sides)
      for (let j = 0; j < p.rows; j++) {
        const base = (j + 1) * 0.34;
        const h = high + 1.04 - base;
        b.post((side * p.length) / 2, base + h * 0.5, -0.82 * j, 0.079, h, steel);
      }
  }
  b.frame();
  const built = b.build(kit, material);
  root.add(built.root);
  for (const [kind, items] of stamps) paintSurface(root, items, kind);
  root.name = "运动场与球场";
  return root;
}
