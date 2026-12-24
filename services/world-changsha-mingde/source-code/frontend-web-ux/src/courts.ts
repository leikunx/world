import { bridge, laneLights, memorialWall } from "./fixtures";
import { type Builder, pi, facade } from "./kit";
import { walks, walkPost, walkBench } from "./covered-plan";
import { beds, yards } from "./plantings";
import { seeded } from "./site";
import { shrub } from "./grove";
import { paint, decal, inscription } from "./materials";
const edge = 0xc9bcab;
const dark = 0x4a4940;
export function bench(b: Builder, x: number, z: number, facing: number) {
  const f = facade(b, x, z, facing);
  for (const a of [-1, 1]) {
    f("pillar", dark, 0.89 * a, 0.1, 0, 0.115, 0.48, 0.48);
    f("block", dark, 0.89 * a, 0.16, -0.21, 0.11, 0.84, 0.09);
  }
  for (let i = -2; i <= 2; i++) f("block", 0xaa6542, 0, 0.55, i * 0.121, 2.32, 0.068, 0.116);
  for (let i = 0; i < 3; i++) f("block", 0xbb7650, 0, 0.69 + i * 0.122, -0.23, 2.32, 0.115, 0.088);
}
function lamp(b: Builder, x: number, z: number, high: boolean) {
  const h = high ? 7.1 : 3.74;
  b.add("column", dark, x, 0.05, z, 0.129, h, 0.129);
  b.add("branch", 0x746858, x, 0.05, z, 0.37, 0.81, 0.37);
  b.add("column", 0x987d53, x, h - 0.26, z, 0.22, 0.37, 0.22);
  for (const k of high ? [-1, 0, 1] : [0]) {
    const y = h + (k === 0 ? 0.33 : 0),
      v = z + k * 0.48;
    b.beam("column", 0x84734d, [x, h - 0.45, z], [x, y, v], 0.062);
    b.add("coping", 0x786344, x, y, v, 0.29, 0.08, 0.29);
    b.add("pillar", 0xffefd3, x, y + 0.078, v, 0.246, 0.49, 0.246, 0, "lantern");
    for (const side of [-1, 1]) b.box(dark, x + 0.11 * side, y + 0.07, v, 0.044, 0.512, 0.263);
    b.add("hip", dark, x, y + 0.57, v, 0.364, 0.16, 0.382);
  }
}
// The square has tapering light clusters on tall steel masts. Place the
// rings around one shaft to keep the same footprint as the path obstacles.
function plazaLamp(b: Builder, x: number, z: number) {
  const steel = 0x858278;
  b.add("column", dark, x, 0.14, z, 0.209, 7.18, 0.209);
  b.add("branch", steel, x, 0.14, z, 0.38, 0.86, 0.38);
  for (let j = 0; j < 3; j++) {
    const y = 4.86 + j * 1.11;
    const r = 0.665 - 0.149 * j;
    b.add("column", steel, x, y, z, 2 * r, 0.08, 2 * r);
    const count = b.low ? 4 : 6;
    for (let i = 0; i < count; i++) {
      const angle = (i * 2 * pi) / count + j * 0.38;
      const u = x + Math.sin(angle) * r,
        v = z + Math.cos(angle) * r;
      b.beam("column", dark, [x, y - 0.88, z], [u, y, v], 0.058);
      b.add("column", steel, u, y, v, 0.114, 0.134, 0.114);
      b.add("pillar", 0xffefd3, u, y + 0.124, v, 0.087, 0.411, 0.087, angle, "lantern");
    }
  }
}
function forecourt(b: Builder) {
  const r = seeded(8824);
  for (const { x, z, direction } of beds) {
    b.add("coping", edge, x, 0.119, z, 18.74, 0.16, 10.73, 0, "stone");
    b.box(0x93ad52, x, 0.27, z, 18.23, 0.081, 10.27, 0, "grass");
    // Overlapping planted crescents pull the corners in towards the square.
    for (let i = 0; i < 33; i++) {
      const a = (i / 32) * 2 * pi;
      const u = x + 7.41 * Math.cos(a),
        v = z + direction * (3.57 * Math.sin(a) + 0.6 * Math.cos(a * 3));
      shrub(b, u, 0.343, v, 0.72 + r() * 0.38, 0.61 + r() * 0.18, i % 6 < 4 ? 0x51812b : 0x6a8b2a);
    }
    for (let i = 0; i < 9; i++) {
      const a = (i * pi) / 4.5;
      shrub(
        b,
        x + 2.8 * Math.sin(a),
        0.35,
        z + 2.4 * Math.cos(a),
        1.35,
        0.87,
        i % 2 ? 0x863938 : 0x702427,
      );
    }
    plazaLamp(b, x - 8.74, z - 5.07 * direction);
    bench(b, x + 3.7, z - 6.12 * direction, direction === 1 ? pi : 0);
  }
  // The freestanding board angles towards the centre of the square.
  // Show the school motto in place of a date-specific announcement.
  const display = facade(b, 93.5, -52.4, pi * 0.25);
  display("pillar", 0x706c68, 0, 0.31, 0, 0.66, 2.14, 0.61);
  display("coping", 0xada497, 0, 0.3, 0, 1.41, 0.29, 0.9, "stone");
  display("block", 0xc5c5bd, 0, 1.54, 0, 6.88, 3.61, 0.434);
  display("block", 0x3f3935, 0, 1.75, 0.239, 6.51, 3.23, 0.106);
  const screen = decal(
    paint(576, 280, (ctx, w, h) => {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#4e403d");
      bg.addColorStop(1, "#231c1a");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "40px STSong, serif";
      ctx.fillStyle = "#d38d64";
      ctx.fillText("明 德 中 学", w / 2, 65);
      for (const x of [64, 405]) ctx.fillRect(x, 64, 107, 2);
      ctx.font = "bold 99px STSong,serif";
      ctx.fillStyle = "#d97854";
      ctx.fillText("坚 苦 真 诚", w / 2, 174);
      ctx.fillStyle = "#13080477";
      for (let i = 0; i < h; i += 4) ctx.fillRect(0, i, w, 1);
      for (let i = 0; i < w; i += 4) ctx.fillRect(i, 0, 1, h);
    }),
    false,
  );
  display("block", 0xffffff, 0, 1.83, 0.306, 6.3, 3.064, 0.044, screen);
  display("block", 0x877f76, 0, 1.55, -0.228, 6.45, 3.36, 0.118);
  for (const direction of [-1, 1]) {
    b.box(0xd1c4af, 109, 0.06, -34 + direction * 33.98, 62, 0.047, 4.6, 0, "paving");
    for (let i = 0; i < 8; i++)
      b.box(0xf2ede0, 113 + i * 1.11, 0.074, -34 + direction * 30.9, 0.68, 0.014, 6.15);
    for (let j = 0; j < 28; j++) {
      const z = -34 + direction * (11.9 + j * 0.891);
      shrub(b, 82.29, 0.094, z, 0.97, 0.85, 0x617534);
      if (j % 7 === 1) b.add("plinth", 0x928169, 81.52, 0.08, z, 1.2, 1.21, 1.45, r(), "stone");
    }
    for (let i = 0; i < 4; i++) {
      const z = -34 + direction * (15 + i * 6.04);
      b.add("column", edge, 80.34, 0.08, z, 4.16, 0.22, 4.16, 0, "stone");
      shrub(b, 80.34, 0.25, z, 2.3, 2.51, 0x3c692d);
    }
  }
  // A book and a low planter on the central axis, as seen from the main gate.
  b.add("coping", edge, 99, 0.14, -34, 3.24, 0.19, 5.33, 0, "stone");
  b.add("coping", 0x625348, 99, 0.33, -34, 2.49, 0.19, 4.65, 0, "stone");
  b.add("folio", 0x453933, 99, 0.49, -34, 3.43, 1.97, 0.98, pi * 0.5);
  b.add("folio", 0x817568, 99.084, 0.55, -34, 3.32, 1.843, 1.02, pi * 0.5);
  b.add("column", 0x574439, 99.34, 0.51, -34, 0.082, 1.58, 0.082);
  for (const s of [-1, 1]) {
    // Follow the curved leaves. The recesses suggest engraving without
    // inventing the unrecorded wording of the stone.
    for (let i = 0; i < 8; i++) {
      const u = (i + 0.91) / 9,
        z = -34 + s * u * 1.66;
      const x = 99.084 + (1.02 * (0.089 * Math.sin(pi * u) + 0.109 * u + 0.044)) / 0.389;
      const top = 1.989 + 0.205 * Math.sin(pi * u) + 0.057 * u;
      for (let j = 0; j < 12; j++) {
        if (j > 7 && i % 3 === 0) break;
        b.box(0x51473d, x, top - 0.095 * j, z, 0.019, 0.054, 0.048);
      }
    }
  }
  for (let i = 0; i < 19; i++) {
    const z = -36.32 + i * 0.26;
    shrub(b, 100.39, 0.28, z, 0.26, 0.34, 0x4f762f);
    for (let j = 0; j < 3; j++)
      b.add(
        "bead",
        i % 3 ? 0xf49b67 : 0xfce1c5,
        100.4 + r() * 0.21,
        0.52 + r() * 0.14,
        z + r() * 0.17,
        0.109,
        0.088,
        0.11,
      );
  }
  // Let the square stone bed and its joints continue through the seal.
  const seal = decal(
    paint(512, 512, (p, w, h) => {
      p.translate(w / 2, h / 2);
      p.strokeStyle = "#657279";
      for (const radius of [169, 176, 204, 214]) {
        p.lineWidth = radius === 204 ? 5 : 2;
        p.beginPath();
        p.arc(0, 0, radius, 0, pi * 2);
        p.stroke();
      }
      for (let i = 0; i < 72; i++) {
        p.rotate(pi / 36);
        p.fillStyle = "#738083";
        p.fillRect(-1.5, 178, 3, 20);
      }
      p.rotate(-pi / 2);
      p.fillStyle = "#57656c";
      p.textAlign = "center";
      p.font = "bold 103px STSong,serif";
      p.fillText("明德", 0, 15);
      p.font = "42px Georgia,serif";
      p.fillText("1 9 0 3", 0, 87);
    }),
  );
  seal.transparent = true;
  seal.opacity = 0.64;
  seal.depthWrite = false;
  b.add("panel", 0xffffff, 117, 0.146, -34, 11, 0.006, 11, 0, seal);
}
function quadrangle(b: Builder, z: number) {
  b.box(0xe1d2ba, 35, -0.016, z, 68, 0.13, 22, 0, "paving");
  b.box(0xd9cdb7, 35, 0.091, z, 67, 0.056, 4, 0, "stone");
  for (const side of [-1, 1]) {
    const v = z + side * 6.64;
    b.add("coping", edge, 30, 0.09, v, 45.79, 0.143, 7.89, 0, "stone");
    b.box(0x8aab53, 30, 0.193, v, 45.39, 0.072, 7.48, 0, "grass");
    b.box(0xb29479, 35, 0.133, z + side * 1.79, 66, 0.03, 0.122);
    for (let i = 0; i < 13; i++) {
      const u = 9.7 + i * 3.31;
      shrub(b, u, 0.22, v + side * 1.62, 1.24, 0.84 + (i % 3) * 0.25, i % 3 ? 0x527737 : 0x6d933a);
    }
    for (const x of [14, 25, 44]) {
      bench(b, x, z + side * 2.21, side > 0 ? pi : 0);
      lamp(b, x + 1.94, z + side * 2.46, false);
    }
  }
}
function memorialWalk(b: Builder) {
  // Inner faces of the covered walk. The wood panels carry the school's motto.
  const motto = [..."坚苦真诚"].map((g) => inscription(g, "#462b23", "#cfab71"));
  for (const { x, z, step: d, half, bays } of walks) {
    for (let i = 0; i < bays; i++) {
      const v = z + i * d;
      for (const side of [-1, 1]) {
        if (!walkPost(d > 0, side, i)) continue;
        const a = x + side * half;
        b.box(0x653a2e, a - side * 0.271, 1.16, v, 0.051, 1.82, 0.41);
        for (const [j, mat] of motto.entries())
          b.box(
            0xffffff,
            a - side * 0.305,
            2.48 - j * 0.392,
            v,
            0.31,
            0.33,
            0.027,
            (-side * pi) / 2,
            mat,
          );
        if (walkBench(d > 0, side, i)) {
          const cx = a - 0.07 * side,
            cz = v + d * 0.5;
          b.box(0xb5a88e, cx, 0.585, cz, 0.47, 0.11, 2.48, 0, "stone");
          b.add("panel", 0xffffff, cx, 0.132, cz, 1.24, 0.003, 3.33, 0, "shadow");
          for (const s of [-1, 1]) {
            const foot = cz + s * 0.88;
            b.add("coping", 0x92836c, cx, 0.13, foot, 0.403, 0.458, 0.225, 0, "stone");
            if (!b.low) {
              b.box(0x746956, cx, 0.132, foot, 0.448, 0.059, 0.291);
              b.box(0x84745e, cx, 0.527, foot, 0.442, 0.061, 0.297);
            }
          }
        }
      }
    }
  }
}
// In view well before the visitor reaches the lake. The edge of the
// path and its solid wall must still be visible if the lake kit is slow.
function northWalk(b: Builder) {
  const { start, z } = bridge;
  b.path(0xd3d1c8, [start + 1, z], [66, z], 3.92, 0.097, 0.124, "path");
  b.path(0xd3d1c8, [109, z], [108.5, -110.4], 3.2, 0.098, 0.14, "path");
  // A short wall behind the path follows the original OSM alignment.
  const [p, q] = memorialWall;
  b.path(0x995440, p, q, 0.62, 2.42, 2.5, "brick");
  b.path(0xede5d5, p, q, 0.78, 2.61, 0.19);
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    const x = q[0] + (p[0] - q[0]) * t,
      z = q[1] + (p[1] - q[1]) * t;
    b.box(0x736250, x, 0.57, z, 2.86, 1.49, 0.79, 0, "stone");
    if (i === 4)
      b.box(
        0xffffff,
        x,
        0.86,
        z + 0.42,
        2.48,
        0.82,
        0.04,
        0,
        inscription("院士墙", "#6d4332", "#ffc376"),
      );
    else
      for (let k = 0; k < 5; k++)
        b.box(0xc5ae7d, x, 1.73 - k * 0.17, z + 0.41, 1.42 + 0.31 * (k % 3), 0.042, 0.045);
  }
}

export function courts(b: Builder) {
  forecourt(b);
  memorialWalk(b);
  for (const z of yards) quadrangle(b, z);
  b.box(0xe6d6be, 68.3, 0.042, -34, 32, 0.086, 22.8, 0, "paving");
  b.box(0xd8ccb8, 60.58, 0.03, -34, 9, 0.09, 47, 0, "paving");
  b.box(0xe6d7c0, 69, 0.07, -34, 11, 0.062, 76, 0, "paving");
  for (const [x, z, high] of laneLights) lamp(b, x, z, high);
  northWalk(b);
}
export function avenues(b: Builder) {
  for (let i = 0; i < 11; i++) if (i !== 4) lamp(b, 165, -135 + i * 25, true);
}
