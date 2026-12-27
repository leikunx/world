import * as T from "three";
import type { Campus } from "./campus";
import type { NanguangStation } from "./nanguang-stations";
import { partition } from "./stairwell";

const width = 5.33;
const steel = "#a6ada8";
const orderInk = "#88482b";
const collectInk = "#266358";
const cream = "#fff2d7";
const lit = new T.BoxGeometry();
lit.userData.finish = new T.MeshLambertMaterial({ emissive: 0x463521, emissiveIntensity: 0.32 });
const lightStrip = new T.BoxGeometry();
lightStrip.name = "Nanguang counter lighting";
lightStrip.userData.finish = new T.MeshBasicMaterial();
const bite = new T.IcosahedronGeometry(1, 1);
const strand = new T.TorusGeometry(1, 0.13, 5, 12).rotateX(-Math.PI / 2);
const bowl = new T.LatheGeometry(
  [
    new T.Vector2(0, -0.5),
    new T.Vector2(0.42, -0.5),
    new T.Vector2(0.62, -0.31),
    new T.Vector2(0.94, 0.34),
    new T.Vector2(1, 0.43),
    new T.Vector2(0.94, 0.5),
    new T.Vector2(0.87, 0.43),
    new T.Vector2(0.55, -0.24),
    new T.Vector2(0, -0.25),
  ],
  16,
);
const liquid = new T.CylinderGeometry(1, 1, 1, 16);

function rim(c: Campus, u: number, y: number, v: number, w: number, d: number, color: string) {
  c.box(u, y - 0.024, v, w, 0.032, d, color);
  for (const side of [-1, 1]) {
    c.box(u + side * (w / 2 - 0.009), y, v, 0.018, 0.055, d, color);
    c.box(u, y, v + side * (d / 2 - 0.009), w - 0.034, 0.055, 0.018, color);
  }
}

const foodColors = {
  早点: ["#dcc69c", "#f2d5a0", "#ce9e5f"],
  大众菜: ["#a16b39", "#769052", "#c97c44"],
  糕点: ["#ba8557", "#dfaf66", "#f1d4a2"],
  热菜: ["#b16e42", "#8f9e57", "#c39148"],
  面食: ["#e0bc70", "#e6d1a1", "#bd8a4d"],
  汤品: ["#b98350", "#c5985f", "#9f794d"],
} as const;

function foodTray(
  c: Campus,
  u: number,
  y: number,
  v: number,
  name: NanguangStation["name"],
  pan: number,
) {
  const tint = foodColors[name][pan]!;
  if (name === "汤品") {
    c.add(bowl, u, y + 0.1, v, 0.29, 0.23, 0.29, "#b3b5ae");
    c.add(liquid, u, y + 0.17, v, 0.248, 0.012, 0.248, tint);
    for (const [dx, dz] of [
      [-0.08, -0.025],
      [0.058, 0.045],
      [0.11, -0.067],
    ])
      c.add(bite, u + dx!, y + 0.181, v + dz!, 0.021, 0.007, 0.012, "#7b8a55");
    c.box(u + 0.23, y + 0.223, v - 0.13, 0.37, 0.019, 0.026, steel, 0.42, 0.18);
    return;
  }
  rim(c, u, y + 0.008, v, 0.71, 0.54, "#858c85");
  c.box(u, y - 0.003, v, 0.64, 0.026, 0.48, tint);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const x = u + (col - 1.5) * 0.144 + (row - 0.5) * 0.027;
      const z = v + (row - 0.5) * 0.19;
      const alternate = foodColors[name][(pan + ((row + col) % 3 === 0 ? 1 : 0)) % 3]!;
      const turn = (col - row) * 0.37;
      if (name === "面食") {
        c.add(strand, x, y + 0.025, z, 0.081, 0.052, 0.084, alternate, turn);
        c.add(strand, x, y + 0.04, z, 0.068, 0.066, 0.061, tint, turn + 1.4);
      } else if (name === "糕点" || (name === "早点" && pan === 2)) {
        c.add(lit, x, y + 0.03, z, 0.112, 0.058, 0.145, alternate, turn * 0.13);
      } else {
        const round = name === "早点";
        c.add(
          bite,
          x,
          y + 0.044,
          z,
          round ? 0.068 : 0.076,
          round ? 0.062 : 0.046,
          0.075,
          alternate,
          turn,
        );
      }
    }
  }
}

export function nanguangCounter(c: Campus, station: NanguangStation, y: number, color: string) {
  const { u, v, name, id, order, collect } = station;
  const left = u - width / 2,
    right = u + width / 2;
  partition(c, [left, right, v - 1.7, v + 0.5], y, y + 1.02, color);
  c.box(u, y + 0.13, v + 0.512, width, 0.2, 0.06, "#675b4c");
  c.box(u, y + 0.72, v + 0.526, width, 0.038, 0.041, "#d2bd95");
  c.box(u, y + 1.05, v, width + 0.11, 0.094, 1.18, "#d9d4c8");
  c.add(lit, u, y + 1.74, v - 1.48, width - 0.13, 1.28, 0.16, "#bfb4a2");
  for (const h of [1.28, 1.64, 2.0])
    c.box(u, y + h, v - 1.393, width - 0.18, 0.018, 0.014, "#917f69");
  c.box(u, y + 2.61, v - 0.55, width, 0.16, 2.17, "#d7c8ac");
  c.box(u, y + 2.42, v + 0.41, width, 0.49, 0.24, color);
  c.sign(name, u, y + 2.42, v + 0.55, width - 0.22, 0.43, color, cream, 0, `nanguang-${id}`);
  for (const side of [-1, 1])
    c.box(u + side * (width / 2 - 0.066), y + 1.71, v + 0.17, 0.097, 1.27, 0.13, steel);
  for (const depth of [-0.89, 0.2]) {
    c.box(u, y + 2.215, v + depth, width - 0.38, 0.069, 0.17, "#a29c8d");
    c.add(lightStrip, u, y + 2.173, v + depth, width - 0.52, 0.035, 0.13, "#fff0cd");
  }
  for (const [point, label, ink, band] of [
    [order, "点单", orderInk, "#c98656"],
    [collect, "取餐", collectInk, "#69a194"],
  ] as const) {
    c.box(point.u, y + 1.94, v + 0.38, 1.47, 0.295, 0.046, ink);
    c.sign(
      label,
      point.u,
      y + 1.94,
      v + 0.408,
      1.36,
      0.25,
      ink,
      cream,
      0,
      `nanguang-${id}-${label}`,
    );
    for (const side of [-1, 1])
      c.box(point.u + side * 0.39, y + 0.01, point.v, 0.038, 0.018, 0.52, band);
    c.box(point.u, y + 0.01, point.v - 0.26, 0.818, 0.018, 0.038, band);
  }
  for (let i = 0; i < 3; i++) foodTray(c, order.u + (i - 1) * 0.79, y + 1.153, v - 0.14, name, i);
  for (let i = 0; i < 4; i++)
    rim(
      c,
      collect.u + 0.3,
      y + 1.148 + i * 0.022,
      v - 0.173,
      0.93,
      0.51,
      i === 3 ? steel : "#7c8781",
    );
}
