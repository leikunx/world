import * as T from "three";
import { post, ridge, round, type Campus } from "./campus";
import {
  catLane,
  entrance,
  foot,
  muralPanels,
  overhead,
  pawStation,
  streetAt,
  approachPosts,
  postOffice,
  type Frame,
} from "./street-plan";
import { lettering, mural, paintPaw, signboard, type StreetArt } from "./street-art";
import { terrainHeight } from "./relief";
import type { StreetLights } from "./street-lights";

const ink = "#253842",
  cream = "#fff4da",
  coral = "#e5915f",
  steel = "#415d65";
const ear = new T.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4);
const pennant = new T.ConeGeometry(1, 1, 3).rotateX(Math.PI);
function sculpt(c: Campus, x: number, y: number, z: number, s: number, d: number) {
  const shape = c.high ? ridge : round;
  const ball = (
    u: number,
    v: number,
    w: number,
    width: number,
    h: number,
    depth: number,
    color: string,
    angle = 0,
  ) => c.add(shape, x + s * u, y + s * v, z + s * w, s * width, s * h, s * depth, color, 0, angle);
  const fur = d === 1 ? coral : "#8499ac";
  ball(0, 0.42, -0.06, 0.43, 0.49, 0.36, cream);
  ball(0, 1.02, 0, 0.566, 0.485, 0.45, cream);
  for (const side of [-1, 1]) {
    const a = side * d;
    c.add(
      ear,
      x + side * 0.327 * s,
      y + 1.407 * s,
      z,
      0.26 * s,
      0.42 * s,
      0.22 * s,
      a === 1 ? fur : cream,
      0,
      -0.22 * side,
    );
    c.add(
      ear,
      x + side * 0.343 * s,
      y + 1.432 * s,
      z + 0.093 * s,
      0.141 * s,
      0.268 * s,
      0.154 * s,
      "#ed9b93",
      0,
      -0.22 * side,
    );
    ball(side * 0.18, 1.053, 0.425, 0.036, 0.061, 0.025, ink);
    ball(side * 0.18 - 0.008, 1.067, 0.45, 0.012, 0.013, 0.006, "#fbffff");
    ball(side * 0.307, 0.952, 0.362, 0.074, 0.031, 0.032, "#e38774");
    ball(side * 0.115, 0.924, 0.425, 0.119, 0.077, 0.058, "#fff8eb");
    ball(side * 0.206, 0.118, 0.15, 0.158, 0.112, 0.187, cream);
    ball(
      side * 0.309,
      a === 1 ? 0.702 : 0.412,
      0.164,
      0.13,
      0.221,
      0.13,
      cream,
      -side * (a === 1 ? 0.6 : 0.21),
    );
    for (const k of [-1, 1])
      c.box(
        x + s * side * 0.494,
        y + s * (0.963 + k * 0.045),
        z + s * 0.253,
        s * 0.233,
        0.013 * s,
        0.014 * s,
        ink,
        0,
        k * 0.13 * side,
      );
  }
  ball(0, 0.971, 0.481, 0.05, 0.032, 0.028, "#9a5c53");
  ball(d * 0.257, 1.31, 0.18, 0.226, 0.168, 0.135, fur, d * 0.52);
  ball(-d * 0.371, 0.363, -0.007, 0.088, 0.173, 0.21, fur);
  ball(0, 0.663, 0.113, 0.418, 0.068, 0.219, "#a74335");
  ball(0, 0.603, 0.341, 0.062, 0.067, 0.06, "#e5b349");
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    ball(
      d * (0.27 + 0.39 * Math.sin(t * 2.41)),
      0.114 + 0.432 * t,
      -0.214,
      0.09,
      0.098,
      0.092,
      i % 5 < 3 ? fur : cream,
    );
  }
}

// The guardian board is an in-game visit counter only. Its canvas is redrawn
// on a press, never per frame, and no real-world number or player ID is used.
function guardian(c: Campus, art: StreetArt) {
  // Leave a sightline to the counter past the third-person traveller.
  const offset = -0.98;
  c.box(offset, 1.42, 0.225, 1.75, 2.16, 0.185, "#ddecea");
  c.box(offset, 2.582, 0.34, 2.14, 0.164, 0.904, "#246793");
  art.add(
    "guardian",
    (p) => {
      p.fillStyle = "#e5efea";
      p.fillRect(0, 0, 512, 256);
      lettering(p, "文明护猫", 256, 75, 98, "#21547c");
      lettering(p, "本次按爪", 256, 192, 54, "#22516c");
    },
    offset,
    2.138,
    0.328,
    1.63,
    0.59,
  );
  c.box(offset, 1.496, 0.318, 1.245, 0.54, 0.038, ink);
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const board = new T.Mesh(new T.PlaneGeometry(1.196, 0.482), new T.MeshBasicMaterial({ map }));
  const { x, z } = c.project(offset, 0.34);
  board.position.set(x, c.base! + 1.495, z);
  board.rotation.y = c.axis;
  board.name = "本次按爪";
  c.scene.add(board);
  c.add(post, offset, 0.851, 0.354, 0.297, 0.132, 0.297, "#df8835", 0, 0, Math.PI / 2);
  art.add(
    "paw",
    (p) => {
      p.fillStyle = "#ffe19c";
      p.fillRect(0, 0, 512, 256);
      p.save();
      p.scale(2, 1);
      paintPaw(p, 128, 145, 1.92, "#a24b30");
      p.restore();
    },
    offset,
    0.86,
    0.424,
    0.403,
    0.403,
  );
  art.add("pledge", mural(1), 1.083, 1.388, 0.134, 2.249, 1.66);
  function setCount(n: number) {
    ctx.fillStyle = "#132d35";
    ctx.fillRect(0, 0, 384, 128);
    const s = String(n).padStart(5, "0");
    ctx.fillStyle = "#365052";
    for (let i = 1; i < 5; i++) ctx.fillRect((384 * i) / 5, 0, 3, 128);
    lettering(ctx, s, 192, 65, 103, "#fff5c7", 363);
    map.needsUpdate = true;
  }
  setCount(0);
  return setCount;
}

export function catWalk(c: Campus, art: StreetArt, { bulb, pool }: StreetLights) {
  function place(f: Frame) {
    c.place(f.x, f.z, f.yaw);
    c.base = terrainHeight(f.x, f.z);
  }
  for (const f of muralPanels) {
    place(f);
    if (f.awning) {
      const color = ["#1b7382", "#d47a68", "#287b88", "#ad6638"][f.i % 4]!;
      c.box(0, 1.266, 0.118, f.width * 0.907, 2.51, 0.071, color);
      for (let j = 0; j < 15; j++)
        c.box(0, 0.168 + j * 0.118, 0.165, f.width * 0.839, 0.038, 0.024, "#92a6a8");
      c.box(0, 2.302, 0.482, f.width * 0.993, 0.095, 0.958, color, 0, 0, 0.21);
      for (let k = 0; k < 15; k++)
        c.box(
          (k - 7) * f.width * 0.065,
          2.138,
          0.936,
          f.width * 0.065,
          0.172,
          0.076,
          k % 2 ? color : cream,
        );
      art.add(
        "shop" + f.i,
        signboard(f.i % 2 ? "巷口茶铺" : "猫街小铺", color, "顶 澳 仔"),
        0,
        2.033,
        0.21,
        2.07,
        0.42,
      );
      bulb(0, 2.102, 0.726, 0.06, 0.1);
    } else {
      art.add("art" + f.i, mural(f.i), 0, 1.526, 0.103, f.width - 0.09, 1.942);
      for (const s of [-1, 1])
        c.box(s * (f.width / 2 - 0.028), 1.526, 0.134, 0.066, 2.02, 0.052, "#6095a9");
    }
  }
  place(foot);
  sculpt(c, -0.98, 0.932, 0, 0.782, -1);
  sculpt(c, 1.012, 0.932, 0, 0.918, 1);
  art.add("south", signboard("顶澳仔猫街", "#185272", "8 号"), 0, 0.504, 0.747, 3.55, 0.641);
  place(entrance);
  for (const s of [-1, 1]) {
    c.place(entrance.x, entrance.z, entrance.yaw + Math.PI / 2);
    sculpt(c, -2 * s, 0.777, 0.31, 0.796, s);
  }
  place(entrance);
  // A continuous pair of rails traces the ears and ties the supports together.
  const wire = [
    [-2.08, 3],
    [-1.98, 3.492],
    [-1.91, 4.34],
    [-1.16, 3.877],
    [-0.64, 4.085],
    [0, 4.136],
    [0.64, 4.085],
    [1.16, 3.877],
    [1.91, 4.34],
    [1.98, 3.492],
    [2.08, 3],
  ] as const;
  for (const x of [-0.109, 0.109]) {
    for (let i = 1; i < wire.length; i++) {
      const [z, y] = wire[i - 1]!,
        [v, h] = wire[i]!;
      c.add(
        post,
        x,
        (y + h) / 2,
        (z + v) / 2,
        0.049,
        Math.hypot(z - v, y - h) + 0.037,
        0.049,
        steel,
        0,
        0,
        Math.atan2(v - z, h - y),
      );
      c.box(0, y, z, 0.25, 0.082, 0.071, steel);
    }
  }
  c.box(0, 3.278, 0, 0.167, 0.592, 2.882, steel);
  for (const d of [-1, 1])
    art.add(
      "north",
      signboard("顶澳仔猫街", "#214858", "思明南路口"),
      d * 0.094,
      3.277,
      0,
      2.85,
      0.559,
      (d * Math.PI) / 2,
    );
  for (const frame of overhead) {
    const { along: n, span } = frame;
    place(frame);
    for (const d of [-1, 1])
      c.box(0, 2.963, (d * span) / 4, 0.025, 0.021, span / 2 + 0.06, "#34474a", 0, 0, -0.093 * d);
    const flags = n % 2 === 1;
    if (!flags) pool(0, 0, 6, span * 0.92);
    const num = flags ? 12 : 6;
    for (let i = 0; i < num; i++) {
      const z = ((i - (num - 1) / 2) * span) / num;
      const y = 2.963 + 0.093 * (Math.abs(z) - span / 4);
      if (flags)
        c.add(
          pennant,
          0,
          y - 0.183,
          z,
          0.04,
          0.387,
          0.218,
          ["#eca05b", "#d95852", "#4aaeb6", "#fae793"][(i + n) % 4]!,
          0,
        );
      else {
        c.add(post, 0, y - 0.101, z, 0.011, 0.204, 0.011, ink);
        for (const s of [-1, 1]) {
          c.add(post, 0, y - 0.345 + s * 0.193, z, 0.088, 0.048, 0.088, "#8f462b");
          c.add(post, 0, y - 0.345 + s * 0.137, z, 0.147, 0.017, 0.147, "#f7be61");
        }
        c.add(post, 0, y - 0.656, z, 0.024, 0.21, 0.024, "#bc5934");
        bulb(0, y - 0.345, z, 0.18, 0.211);
      }
    }
  }
  place(streetAt(catLane, 52.9));
  pool(0, -0.46, 1.55, 1.55, 1);
  place(streetAt(catLane, 56.4));
  pool(0, 0.42, 1.4, 1.4, 2);
  // Short approach bollards and wayfinding run along the verge, never across
  // the median of Yanwu Road or the western branch of the alley.
  for (const f of approachPosts) {
    place(f);
    c.add(post, 0, 0.342, 0, 0.077, 0.684, 0.077, f.distance % 2 ? "#45657c" : "#9c5439");
    c.add(post, 0, 0.566, 0, 0.081, 0.087, 0.081, "#ffdd8a");
  }
  place(postOffice);
  art.add(
    "post",
    signboard("厦大邮政支局", "#146557", "顶澳仔 12 号"),
    0,
    1.83,
    0.075,
    3.48,
    0.943,
  );
  c.box(0, 1.83, 0, 3.58, 1.017, 0.121, "#205046");
  for (const s of [-1, 1]) c.support(1.46 * s, 0.733, 0, 0.06, 1.466, 0.06, "#346850", 0, post);
  place(pawStation);
  return guardian(c, art);
}
