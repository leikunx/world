import type { Light } from "./daylight";
import { stands } from "./sports-sites";
import { blocks } from "./sport-model";
import apron from "../../../data/survey/archery-apron.json";
import terraces from "../../../data/survey/stands.json";
import * as T from "three";
import { Pieces, Finish as F, type Kit, white, trim } from "./kit";
import { local, type Pose } from "./survey";
import {
  pitches,
  courts,
  basketFoot,
  pickle,
  courtFinish,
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
export function recreation(kit: Kit, material: T.Material, light?: Light) {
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
    if (p.x < 0) {
      // Mark the actual start apron only. The inner lane is number one.
      sheet(
        "start",
        p,
        -p.cap - 25.3,
        0.015,
        p.radius + 3 * 1.22,
        6 * 1.22,
        1.8,
        -Math.PI / 2,
        -Math.PI / 2,
      );
    }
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
    sheet(courtFinish(c), c, 0, 0.018, 0, c.length, c.width, 0, -Math.PI / 2);
    if (c.kind === "futsal") goals(c, 12.5, 1.5, 2, 1);
    if (c.kind === "pickleball") {
      const { post, top } = pickle;
      sheet("rope", c, 0, top / 2, 0, 2 * post, top - 0.045, Math.PI / 2);
      for (const side of sides) {
        b.post(0, (top + 0.12) / 2, side * post, 0.136, top + 0.12, 0x223846);
        b.box(
          0,
          top - 0.026,
          (side * post) / 2,
          0.041,
          0.047,
          post,
          white,
          F.Paint,
          0,
          -side * 0.014,
        );
      }
    }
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
        // EW49-08 and ZSH-5060 distinguish the six transparent
        // southern panes from the other sites. Dimensions D.
        const clear = c.x < 0;
        const edge = clear ? 0xd1ded7 : 0x31433f;
        const p = basketFoot,
          green = 0x18755e;
        b.box(s * p.x, p.height * 0.5, 0, p.width, p.height, p.depth, green, F.Paint);
        b.box(s * p.x, 1.57, 0, 0.31, 3.14, 0.28, green, F.Steel);
        b.box(s * 13.69, 3.12, 0, 2.12, 0.188, 0.184, green, F.Steel);
        b.box(s * 13.74, 2.613, 0, 1.97, 0.128, 0.143, green, F.Steel, 0, 0, -s * 0.55);
        b.tier(1);
        for (const side of sides) {
          b.box(
            s * 13.69,
            3.346,
            0.204 * side,
            1.92,
            0.067,
            0.071,
            green,
            F.Steel,
            side * s * 0.21,
            0,
            -s * 0.269,
          );
          b.box(s * p.x, 0.427, side * 0.248, 0.85, 0.059, 0.075, 0x355e52, F.Steel);
          b.box(s * 12.668, 3.448, side * 0.891, 0.035, 1.105, 0.042, edge, F.Steel);
          b.box(s * 12.67, 3.444 + side * 0.528, 0, 0.042, 0.036, 1.8, edge, F.Steel);
        }
        b.tier(0);
        if (clear) {
          sheet("backboard", c, s * 12.697, 3.444, 0, 1.8, 1.08, Math.PI / 2);
          // Bracket between the pane and the back of the ring.
          b.box(s * 12.662, 3.058, 0, 0.098, 0.089, 0.145, scarlet, F.Steel);
        } else {
          b.box(s * 12.74, 3.444, 0, 0.12, 1.09, 1.83, 0xd9e3d6, F.Steel);
          b.box(s * 12.66, 3.12, 0, 0.036, 0.37, 0.73, scarlet);
          b.box(s * 12.62, 3.13, 0, 0.02, 0.27, 0.64, white);
        }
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
  blocks(b, archery, apron);
  for (const { x, z } of pools) {
    for (const side of sides) {
      b.box(x, 0.062, z + side * 10, 49.4, 0.16, 0.76, white, F.Stone);
      b.box(x + side * 24, 0.063, z, 0.76, 0.16, 20, white, F.Stone);
      for (let i = 0; i < 8; i++) {
        const lane = z - 8.75 + i * 2.5;
        b.box(x + side * 24.12, 0.313, lane, 0.51, 0.51, 0.57, 0xced6d4);
        b.box(x + side * 24.08, 0.62, lane, 0.72, 0.128, 0.62, 0x567d69, F.Paint);
        // EW88-34: horizontal grip on the inside of the block, with
        // short stand-offs. All three parts stay inside its footprint.
        b.tier(1);
        b.box(x + side * 23.804, 0.414, lane, 0.041, 0.044, 0.512, 0x343f42, F.Steel);
        for (const k of sides)
          b.box(x + side * 23.819, 0.48, lane + k * 0.22, 0.041, 0.168, 0.041, steel, F.Steel);
        b.tier(0);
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
          i === 1 || i === 7 ? 0x198378 : i >= 3 && i <= 5 ? 0xf8d146 : 0x255e98,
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
  for (const [kind, items] of stamps) paintSurface(root, items, kind, light);
  root.name = "运动场与球场";
  return { root, update: built.update };
}
