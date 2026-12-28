import * as T from "three";
import { bankCampusGuide } from "./bank-campus-guide";
import type { Campus } from "./campus";
import { waterBottleStock } from "./furong6-water-bottle";
import { furong6WaterPoints } from "./furong6-water-points";
import { Finishes, lettering } from "./interior-finish";
import { partition } from "./stairwell";
import { walks } from "./walk-surfaces";
import type { Unit } from "./public-places";

const steel = "#536666",
  oak = "#ae774e",
  ivory = "#eee7d5";
const tins = [
  "#c75939",
  "#edc575",
  "#47736a",
  "#dee5d1",
  "#6799ad",
  "#eda94d",
  "#be604c",
  "#92a860",
];

function attendant(c: Campus, x: number, z: number, cashier = false) {
  const floor = walks(c);
  floor.attendants.push({ ...c.project(x, z), angle: c.axis, y: c.base!, cashier });
  floor.wall(c, x, z, 0.56, 0.55, c.base!, c.base! + 1.79);
}

// One instanced profile for the whole bank of fridges. Keep the cap,
// paper bands and a bright shoulder even at low resolution.
function bottle(c: Campus): T.BufferGeometry {
  const cache = c.scene.userData;
  if (!cache.drink) {
    const profile = [
      [0, 0],
      [0.4, 0],
      [0.5, 0.047],
      [0.5, 0.64],
      [0.45, 0.72],
      [0.19, 0.84],
      [0.19, 0.91],
      [0.241, 0.91],
      [0.241, 1],
      [0, 1],
    ];
    const form = new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      c.high ? 8 : 6,
    );
    const mat = new T.MeshPhongMaterial({ specular: "#b8cacd", shininess: 38 });
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "varying float drinkY;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\ndrinkY = position.y;",
        );
      shader.fragmentShader =
        "varying float drinkY;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `
      #include <color_fragment>
      float band=step(.25,drinkY)*step(drinkY,.593);
      float stripe=step(.37,drinkY)*step(drinkY,.46);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,.87,.72),.86*band-.79*stripe);
      if (drinkY>.725 && drinkY<.91) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.83,.89),.74);
      `,
        );
    };
    form.userData.finish = mat;
    cache.drink = form;
  }
  return cache.drink;
}

function shelves(c: Campus, x: number, z: number, seed: number) {
  const n = c.high ? 16 : 11;
  const length = 3;
  walks(c).wall(c, x, z, 0.91, length, c.base!, c.base! + 1.64);
  c.box(x, 0.74, z, 0.098, 1.46, length, steel);
  for (const s of [-1, 1]) {
    c.box(x, 0.82, z + s * 1.48, 0.89, 1.64, 0.075, ivory);
    c.box(x, 1.25, z + s * 1.53, 0.78, 0.31, 0.026, seed % 2 ? "#b55137" : "#36776d");
  }
  for (let row = 0; row < 4; row++) {
    const y = 0.16 + row * 0.367;
    c.box(x, y, z, 0.9, 0.065, length, ivory);
    for (let i = 0; i < n; i++) {
      const k = seed + row * 5 + Math.floor(i / 3) * 3,
        px = z + ((i + 0.5) / n - 0.5) * 2.8;
      const h = 0.17 + 0.039 * (k % 4);
      c.box(x, y + 0.035 + h / 2, px, 0.76, h, 2.58 / n, tins[k % 8]!);
      if (i % 4 === 0) c.box(x, y - 0.006, px, 0.925, 0.064, 0.111, "#fcd886");
      if (c.high) c.box(x, y + 0.036 + h * 0.6, px, 0.769, 0.053, 2.14 / n, ivory);
    }
  }
}

// Refrigerated cabinets have a lit canopy and a recessed shelf behind
// the door. The continuous footprint keeps the player out of the cases.
function cooler(
  c: Campus,
  skin: Finishes,
  x: number,
  z: number,
  n: number,
  color: string,
  water = false,
) {
  const w = n * 1.19;
  partition(c, [x - w / 2, x + w / 2, z - 0.51, z - 0.45], 0, 2.24, steel);
  walks(c).wall(c, x, z, w, 1, c.base!, c.base! + 2.26);
  // A bumper under the handles gives shoulders and the close camera clearance.
  partition(c, [x - w / 2, x + w / 2, z + 0.48, z + 0.78], 0, 0.195, steel);
  c.box(x, 0.16, z + 0.79, w, 0.04, 0.036, "#adb6b0");
  for (const s of [-1, 1]) c.box(x + (s * w) / 2, 1.11, z, 0.094, 2.22, 1, steel);
  for (let r = 0; r < 5; r++) {
    const y = 0.2 + r * 0.37;
    c.box(x, y, z, w, 0.055, 0.95, "#98aca7");
    const perDoor = water ? (c.high ? 8 : 6) : c.high ? 11 : 9;
    const stock = bottle(c);
    for (let j = 0; j < n * perDoor; j++) {
      const k = Math.floor(j / 5) + 3 * r + (x > 0 ? 2 : 0);
      const h = 0.215 + 0.024 * (k % 4),
        size = 0.079 + 0.005 * (k % 5);
      const u = x + ((j + 0.5) / (n * perDoor) - 0.5) * w;
      if (water && r === 3 && Math.floor(j / perDoor) === 1) {
        c.add(waterBottleStock(), u, y + 0.028, z + 0.366, 1, 1, 1, "#ffffff");
        continue;
      }
      if ((j * 17 + 11 * r) % 37 !== 2)
        c.add(stock, u, y + 0.028, z + 0.333, size, h, size, tins[k % 8]!);
      if (c.high && !water) c.add(stock, u, y + 0.028, z + 0.157, size, h, size, tins[k % 8]!);
      if (j % perDoor === 2) c.box(u, y, z + 0.493, 0.184, 0.068, 0.019, "#ffe298");
    }
  }
  skin.window(c, x - w / 2, x + w / 2, z + 0.51, 0.12, 2.07, 1.2);
  for (let i = water ? 0 : 1; i < n; i++) {
    const at = x - w / 2 + (w * (water ? i + 1 : i)) / n - 0.075;
    if (water) c.box(at + 0.057, 1.09, z + 0.542, 0.046, 1.98, 0.028, "#385767");
    c.box(at, 1.165, z + 0.64, 0.037, 0.69, 0.064, "#b5bbb5");
    for (const y of [0.843, 1.491]) c.box(at, y, z + 0.594, 0.042, 0.041, 0.138, steel);
  }
  c.box(x, 2.2, z, w + 0.13, 0.32, 1.12, color);
  c.box(x, 2.026, z + 0.381, w - 0.16, 0.041, 0.094, "#fff5cd");
  if (water) {
    c.box(x, 1.31, z + 0.537, 0.84, 0.103, 0.023, "#4c7180");
    lettering(c, "饮用水", x, 1.31, z + 0.554, 0.58, 0.083, "#4c7180");
    lettering(c, "游戏内取水", x, 2.2, z + 0.572, 1.26, 0.255, color);
    for (const side of [-1, 1])
      lettering(c, "冷藏", x + side * 1.27, 2.2, z + 0.572, 0.79, 0.24, color);
  } else lettering(c, "冷 藏  ·  饮 品", x, 2.2, z + 0.572, 2.11, 0.258, color);
}

function furong6Market(c: Campus, skin: Finishes, u: number) {
  const { pickup, checkout, cooler: cabinet, counter, cashier } = furong6WaterPoints;
  const coolBlue = "#325a6a";
  cooler(c, skin, u + cabinet.du, cabinet.v, 3, coolBlue, true);
  for (const [i, offset] of [3.52, 6.36].entries()) shelves(c, u + offset, -6.85, 6 + i * 3);

  // Open the former shelf lane so the cashier is visible from the centre aisle.
  const x = u + counter.du;
  partition(c, [x - 1.38, x + 1.38, counter.v - 0.43, counter.v + 0.43], 0, 0.9, "#a8795e");
  c.box(x, 0.941, counter.v, 2.92, 0.082, 0.99, "#e0cfb2");
  c.box(x, 0.12, counter.v + 0.461, 2.78, 0.17, 0.038, "#684c42");
  c.box(x, 0.923, counter.v + 0.505, 2.91, 0.05, 0.024, "#f1e6d0");
  attendant(c, u + cashier.du, cashier.v, true);
  const monitor = x + 0.79;
  c.box(monitor, 1.142, counter.v - 0.027, 0.091, 0.34, 0.142, steel);
  c.box(monitor, 1.348, counter.v - 0.066, 0.51, 0.33, 0.061, "#405759");
  c.box(monitor, 1.35, counter.v - 0.031, 0.45, 0.278, 0.014, "#8eb7ba");
  const scanner = x - 0.63;
  c.box(scanner, 1.006, counter.v + 0.025, 0.35, 0.055, 0.25, "#4e5d5a");
  c.box(scanner, 1.037, counter.v + 0.025, 0.246, 0.006, 0.141, "#78948c");
  c.box(scanner, 1.041, counter.v + 0.025, 0.168, 0.004, 0.012, "#d69478");
  lettering(c, "游戏内结账", x, 0.62, counter.v + 0.443, 1.58, 0.308, "#8b573a");
  c.box(x, 2.42, counter.v, 1.74, 0.41, 0.053, "#8b573a");
  for (const edge of [-1, 1]) c.box(x + edge * 0.64, 2.93, counter.v, 0.017, 0.66, 0.017, steel);
  lettering(c, "←  收银", x, 2.423, counter.v + 0.036, 1.58, 0.325, "#8b573a");

  c.box(u + pickup.du, 0.017, pickup.v, 1.12, 0.011, 0.59, "#829fa6");
  c.box(u + checkout.du, 0.017, checkout.v, 1.12, 0.011, 0.59, "#b3a291");
}

export function market(c: Campus, skin: Finishes, unit: Unit) {
  const { u, color } = unit;
  if (unit.brand === "grocer") return furong6Market(c, skin, u);
  for (const [i, x] of [-5.93, -3, 3, 5.93].entries()) {
    if (x > 4) continue;
    shelves(c, u + x, -6.39, i * 3 + 3);
  }
  // Centre a full glass door on the aisle. The two neighbouring
  // cases join it at the sides, with no blind gap at eye height.
  cooler(c, skin, u, -9.86, 5, color);
  for (const side of [-1, 1]) cooler(c, skin, u + side * 4.866, -9.86, 3, color);
  const x = u + 6.5;
  partition(c, [x - 1.37, x + 1.37, -5.91, -5.05], 0, 0.97, oak);
  c.box(x, 1, -5.48, 2.87, 0.094, 1.02, "#ddcdb6");
  attendant(c, x - 0.31, -6.26, true);
  c.box(x, 1.22, -5.48, 0.095, 0.32, 0.15, steel);
  c.box(x, 1.41, -5.48, 0.64, 0.43, 0.072, steel);
  c.box(x, 1.42, -5.435, 0.56, 0.35, 0.021, "#9aaeb4");
  lettering(c, "收银", x, 0.67, -5.034, 1.03, 0.34, color);
  for (const offset of [-4.5, 0, 4.5]) {
    const x = u + offset;
    const text = offset === 0 ? "日用百货" : offset > 0 ? "结账出口" : "休闲食品";
    c.box(x, 2.49, -7.05, 1.82, 0.405, 0.076, color);
    for (const edge of [-1, 1]) c.box(x + edge * 0.67, 2.88, -7.05, 0.018, 0.4, 0.018, steel);
    lettering(c, text, x, 2.49, -7, 1.62, 0.33, color);
  }
  for (const j of [0, 1, 2]) {
    c.box(u + 7.81 - j * 0.034, 0.22 + j * 0.094, -4.1, 0.62, 0.21, 0.45, color);
    c.box(u + 7.81 - j * 0.034, 0.34 + j * 0.094, -4.1, 0.65, 0.04, 0.48, ivory);
  }
}

function kiosk(c: Campus, x: number, z: number, color: string, campusGuide = false) {
  partition(c, [x - 0.54, x + 0.54, z - 0.5, z + 0.38], 0, 1.97, "#d2d8d8");
  c.box(x, 1.3, z + 0.4, 0.75, 0.61, 0.066, steel);
  c.box(x, 1.32, z + 0.44, 0.61, 0.39, 0.035, "#618aa0");
  c.box(x, 0.87, z + 0.47, 0.87, 0.1, 0.35, steel);
  c.box(x, 0.65, z + 0.407, 0.42, 0.062, 0.052, "#344443");
  if (campusGuide) {
    c.box(x, 1.91, z + 0.35, 1.67, 0.43, 0.13, color);
    lettering(c, bankCampusGuide.label, x, 1.93, z + 0.43, 1.55, 0.34, color);
    lettering(c, "游戏导览", x, 1.31, z + 0.47, 0.53, 0.19, "#284356");
  } else {
    c.box(x, 1.85, z + 0.43, 1, 0.24, 0.056, color);
    lettering(c, "自助服务", x, 1.85, z + 0.47, 0.89, 0.205, color);
  }
}

function bankBench(c: Campus, x: number, z: number, seats: number, color: string) {
  const width = seats * 0.65;
  walks(c).wall(c, x, z, width, 0.71, c.base!, c.base! + 0.92);
  c.box(x, 0.31, z, width, 0.088, 0.35, steel);
  for (const end of [-1, 1]) c.box(x + end * (width / 2 - 0.38), 0.18, z, 0.15, 0.38, 0.44, steel);
  for (let j = 0; j < seats; j++) {
    const u = x + (j - (seats - 1) / 2) * 0.65;
    c.box(u, 0.46, z, 0.61, 0.107, 0.54, color);
    c.box(u, 0.73, z + 0.26, 0.61, 0.49, 0.088, color, 0, 0, 0.11);
  }
}

export function bank(c: Campus, skin: Finishes, { u, color, brand, sign }: Unit) {
  const ccb = brand === "ccb";
  const icbc = brand === "icbc";
  const accent = ccb ? "#46728e" : icbc ? "#ab4a3d" : "#994d5b";
  const width = ccb ? 7.7 : icbc ? 9 : 5.5;
  const count = ccb ? 2 : icbc ? 3 : 1;
  const bay = width / count;
  const counter = ccb ? "#c0d3da" : icbc ? "#b69070" : "#65615c";
  partition(c, [u - width / 2, u + width / 2, -8.53, -7.72], 0, 0.95, counter);
  c.box(u, 0.98, -8.11, width + 0.26, 0.085, 1, ivory);
  c.box(u, 0.72, -7.706, width, ccb ? 0.21 : 0.091, 0.047, accent);
  c.box(u, 2.84, -8.28, width + 0.3, ccb ? 0.38 : 0.28, 1.26, color);
  skin.window(c, u - width / 2, u + width / 2, -8.16, 1.24, 2.71, bay);
  for (const side of [-1, 1]) {
    const x = u + (side * width) / 2;
    partition(c, [x - 0.076, x + 0.076, -10.76, -8.13], 0, 2.76, "#d8d9cf");
    c.box(x, 2.79, -9.413, 0.22, 0.23, 2.73, steel);
  }
  c.box(u, 1.63, -10.61, width - 0.23, 2.98, 0.14, ccb ? "#d5e3e7" : icbc ? "#e4d8c2" : "#e7ddd1");
  c.box(u, 0.62, -10.49, width - 0.28, 1.24, 0.13, accent);
  if (icbc) {
    for (const side of [-1, 1])
      for (let k = 0; k < 9; k++)
        c.box(u + side * (2.48 + k * 0.21), 1.57, -10.39, 0.105, 3, 0.094, "#9d7959");
  } else {
    c.box(u, 1.27, -10.47, width - 0.28, ccb ? 0.14 : 0.072, 0.1, ccb ? "#7398a8" : "#ad815d");
  }
  lettering(c, sign, u, 2.078, -10.46, 3.1, 0.448, "transparent", color);
  // Keep the second attendant behind the single counter in the compact lobby.
  if (count === 1) attendant(c, u - 1.65, -8.95);
  for (let i = 0; i < count; i++) {
    const x = u + (i - (count - 1) / 2) * bay;
    if (i < 2) attendant(c, x, -8.95);
    lettering(
      c,
      count === 1 ? "模拟柜台" : "0" + (i + 1) + "  模拟柜台",
      x,
      2.49,
      -8.04,
      1.94,
      0.34,
      color,
    );
    c.box(x + 0.64, 1.25, -8.47, 0.51, 0.38, 0.09, "#505653");
    c.box(x + 0.64, 1.07, -8.49, 0.086, 0.132, 0.109, steel);
    c.box(x, 1.03, -7.974, 0.632, 0.022, 0.41, steel);
  }
  if (ccb) {
    const { u: offset, v } = bankCampusGuide.kiosk;
    kiosk(c, u + offset, v, color, true);
    c.box(u + offset, 0.021, -5.17, 1.68, 0.019, 1.1, "#7496a7");
    bankBench(c, u + 5.75, -6.31, 3, "#77909e");
  } else if (icbc) {
    kiosk(c, u - 6.32, -9.83, color);
    for (const z of [-5.15, -6.65]) bankBench(c, u + 5.63, z, 5, "#8f6b53");
    lettering(c, "等 候 区", u + 6.16, 2.63, -10.31, 1.87, 0.316, color);
  } else {
    bankBench(c, u - 5.47, -6.08, 4, "#8b686b");
    c.box(u, 0.018, -5.79, 3.2, 0.01, 0.091, "#ba9c75");
  }
}
