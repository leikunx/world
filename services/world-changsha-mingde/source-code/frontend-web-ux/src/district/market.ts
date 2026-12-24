import * as T from "three";
import { paint } from "../materials";
import { seeded } from "../site";
import { marketAngle, marketPlace, marketPoint } from "./market-location";
import {
  marketFloor as floor,
  marketAisles,
  marketPillars,
  marketStalls,
  marketTills,
} from "./market-plan";

// All solids are instances of block and curl from models/architecture.sculta.
// Use local shop axes so the same assembly can be opened on its own in Sculta.
type Piece = { matrix: T.Matrix4; tint: number; round: boolean };
type PlacePiece = (
  tint: number,
  u: number,
  y: number,
  v: number,
  w: number,
  h: number,
  d: number,
  round?: boolean,
) => void;
const fern = 0x166355,
  jade = 0x318877,
  cream = 0xf0e8d5,
  amber = 0xf3be52;
const slate = 0x364c4d,
  steel = 0x738184,
  glass = 0x52727a;
const rock = 0xb3a896,
  trim = 0xced2c5;
const board = 0x885232,
  wood = 0xbd8750;

function clay(tint: number) {
  // The vertical view cannot see the clerestory walls. Keep the lower metal
  // roof a shade darker so the high central strip also reads from above.
  if (tint === steel || tint === glass) return 0xcfd3cf;
  if (tint === rock || tint === jade) return 0xe2dfd6;
  return 0xf5f1e9;
}

export function marketParts(white: boolean, walk: boolean, low: boolean) {
  const parts: Piece[] = [];
  const box: PlacePiece = (tint, u, y, v, w, h, d, round = false) => {
    const matrix = new T.Matrix4().makeScale(w, h, d).setPosition(u, y + h / 2, v);
    parts.push({
      matrix,
      tint: white ? clay(tint) : tint,
      round,
    });
  };

  // The entrance plaza meets the street on a narrow paved spur.
  box(rock, 0, -0.06, 22.8, 50, floor + 0.06, 16.4);
  box(rock, 0, -0.06, -16.05, 50, floor + 0.06, 2.9);
  for (const side of [-1, 1]) box(rock, side * 23.55, -0.06, 0, 2.9, floor + 0.06, 29.2);
  box(0xe4dccc, 0, -0.06, 0, 44.2, floor + 0.06, 29.2);
  box(rock, 0, -0.06, 35, 7, floor + 0.06, 8);
  if (walk) {
    for (let u = -20; u <= 20; u += 4) box(rock, u, floor, 0, 0.028, 0.006, 29.2);
    for (let v = -12; v <= 12; v += 4) box(rock, 0, floor, v, 44.2, 0.005, 0.028);
  }

  // Raised roof lantern above the central aisles. The opening passes through
  // the lower roof so visitors can see the higher ceiling from inside.
  for (const side of [-1, 1]) {
    box(steel, 0, 6, side * 9.95, 46.6, 0.35, 11.1);
    box(steel, side * 20.9, 6, 0, 4.8, 0.35, 8.8);
    box(glass, 0, 6, side * 4.3, 37, 2.18, 0.2);
    box(cream, side * 18.4, 6, 0, 0.2, 2.18, 8.4);
    for (let u = -18; u <= 18; u += 3) box(cream, u, 6.35, side * 4.47, 0.15, 1.83, 0.14);
    if (!low) for (let u = -21; u <= 21; u += 3) box(trim, u, 6.35, side * 9.95, 0.1, 0.08, 11.1);
  }
  box(fern, 0, 8.18, 0, 38, 0.32, 9.4);
  for (const side of [-1, 1]) box(jade, 0, 8.5, side * 4.54, 38, 0.1, 0.24);

  // Full rear wall, side walls, and two five-bay storefronts with a clear
  // 5 m passage between the inner jambs. No backing mesh spans the door.
  box(cream, 0, floor, -14.8, 45, 6 - floor, 0.4);
  box(cream, 0, 3.6, 14.8, 45, 2.4, 0.4);
  for (const side of [-1, 1]) {
    box(cream, side * 22.3, floor, 0, 0.4, 6 - floor, 29.2);
    box(fern, side * 22.56, floor, 0, 0.12, 0.8, 29.2);
    box(fern, side * 12.5, floor, 14.8, 20, 0.58, 0.4);
    box(glass, side * 12.5, floor + 0.58, 14.8, 20, 3.02 - floor, 0.16);
    for (let k = 0; k < 5; k++) {
      const u = side * (4.5 + k * 4);
      box(slate, u, floor + 0.58, 14.94, 0.09, 3.02 - floor, 0.12);
      box(trim, side * (2.6 + k * 4), floor + 0.58, 14.8, 0.2, 3.02 - floor, 0.44);
      const v = (k - 2) * 5.8;
      box(rock, side * 22.6, floor + 0.8, v, 0.2, 5.105, 0.32);
      if (k < 4) box(glass, side * 22.535, 3.1, v + 2.9, 0.07, 1.56, 4.6);
    }
    box(cream, side * 22.34, floor + 0.58, 14.8, 0.32, 3.02 - floor, 0.4);
    box(jade, side * 12.5, 1.2, 15.04, 20, 0.17, 0.08);
    box(fern, side * 12.5, 2.98, 15.04, 20, 0.085, 0.08);
    box(fern, side * 2.63, floor, 15.12, 0.26, 3.6 - floor, 0.24);
    for (const u of [5.5, 16.5]) {
      box(steel, side * u, floor, -15.07, 5.6, 3.6, 0.14);
      box(fern, side * u, 3.695, -15.44, 6.2, 0.28, 0.88);
      if (walk)
        for (let y = 0.4; y < 3.6; y += 0.22) box(slate, side * u, y, -15.16, 5.6, 0.045, 0.04);
    }
  }

  // Covered arcade, green-and-cream valance, and high illuminated fascia.
  box(fern, 0, 3.8, 17.6, 45.6, 0.44, 5.2);
  box(jade, 0, 4.24, 17.6, 45.6, 0.24, 5.2);
  box(amber, 0, 4.24, 20.23, 45.6, 0.08, 0.06);
  for (const u of marketPillars) {
    box(slate, u, floor, 19.5, 0.52, 0.52, 0.52);
    box(cream, u, floor + 0.52, 19.5, 0.33, 3.42 - floor - 0.52, 0.33);
    box(fern, u, 3.42, 19.5, 0.52, 0.38, 0.52);
  }
  box(fern, 0, 4.48, 19.8, 10, 2.62, 0.8);
  box(amber, 0, 6.98, 20.25, 10, 0.12, 0.1);
  if (walk) {
    box(fern, 0, floor, 16.9, 4.5, 0.014, 2.9);
    for (const side of [-1, 1]) {
      box(trim, side * 3.3, floor, 26.4, 0.17, 0.009, 10);
      for (let v = 19; v < 31; v += 2) box(0x8e897f, side * 14.25, floor, v, 20.5, 0.009, 0.035);
    }
    for (let i = 0; i < 38; i++)
      box(i % 2 ? cream : jade, (i - 18.5) * 1.2, 3.68, 20.12, 1.2, 0.12, 0.16);
    for (const u of [-16, -8, 0, 8, 16]) box(0xffefc3, u, 3.72, 17.5, 5, 0.08, 0.26);
    interior(box, low);
  }
  return parts;
}

const produce = [
  [0x7dae38, 0x428444, 0x8bbc54],
  [0xfc9235, 0xfbaf2b, 0xe7841c],
  [0xcf4430, 0xfa6350, 0xb7331d],
  [0x97bd69, 0x5f9230, 0x478157],
  [0xe5bf44, 0xf6d256, 0xe2a939],
  [0x7b4a74, 0x925381, 0x673965],
];
function interior(box: PlacePiece, low: boolean) {
  const r = seeded(157563);
  for (const u of marketPillars) {
    box(slate, u, 5.5, 0, 0.27, 0.5, 29.2);
    for (const v of [-10, 0, 10]) box(0xffefc3, u, 5.4, v, 0.31, 0.1, 6);
  }
  for (const { u, v, type } of marketStalls) {
    box(0x706045, u, floor, v, 2.3, 0.06, 5.94);
    box(board, u, floor + 0.06, v, 2.18, 0.62, 5.8);
    box(wood, u, floor + 0.68, v, 2.4, 0.12, 6);
    const tray = floor + 0.8;
    for (const dir of [-1, 1]) box(board, u, tray, v + dir * 0.955, 2.18, 0.19, 0.08);
    for (const side of [-1, 1]) {
      box(wood, u + side * 1.145, tray, v, 0.11, 0.18, 6);
      box(board, u, tray, v + side * 2.94, 2.18, 0.18, 0.12);
      box(jade, u, floor + 0.25, v + side * 2.915, 1.6, 0.23, 0.03);
    }
    for (let k = -1; k <= 1; k++) {
      const colors = produce[(type + k + 6) % 6]!;
      box(colors[0]!, u, tray, v + k * 1.91, 2.16, 0.12, 1.83);
      const n = low ? 3 : 6;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const x = u + ((i + 0.5 - n / 2) * 2.06) / n;
          const z = v + k * 1.91 + ((j + 0.5 - n / 2) * 1.73) / n;
          const size = 1.85 / n + r() * 0.06;
          box(
            colors[Math.floor(r() * colors.length)]!,
            x,
            tray + 0.07,
            z,
            size,
            0.21 + r() * 0.1,
            size * 0.9,
            true,
          );
        }
    }
    if (v > 0) {
      for (const side of [-1, 1]) box(slate, u + side * 0.95, 3.56, 7.55, 0.045, 2.44, 0.045);
      box(fern, u, 2.86, 7.55, 2.72, 0.7, 0.14);
    }
  }
  // The back fascia and alternating glass doors break up the cold aisle.
  box(fern, 0, 3.25, -14.48, 42, 1.85, 0.24);
  box(amber, 0, 5.1, -14.45, 42, 0.085, 0.3);
  box(slate, 0, 5.63, -14.25, 44.2, 0.37, 0.7);
  for (const side of [-1, 1]) {
    box(slate, side * 21.82, 5.63, 0.35, 0.56, 0.37, 28.5);
    box(fern, side * 22.04, floor, 0, 0.12, 0.8, 29.2);
    for (const v of [-11, -5.5, 0, 5.5, 11]) {
      box(rock, side * 22, 0.895, v, 0.2, 4.735, 0.35);
      box(glass, side * 22.045, 3.22, v + 1.4, 0.11, 1.38, 2.14);
      box(glass, side * 22.045, 3.22, v - 1.4, 0.11, 1.38, 2.14);
    }
  }
  // Refrigerated wall and four checkout positions.
  box(slate, 0, floor, -13.8, 42, 2.5, 1.6);
  box(jade, 0, 2.595, -13.8, 42, 0.15, 1.6);
  for (let i = -10; i <= 10; i++) {
    box(glass, 2 * i, 0.42, -12.974, 1.88, 1.86, 0.052);
    box(trim, 2 * i, 0.42, -12.92, 0.06, 1.86, 0.056);
  }
  for (const u of marketTills) {
    box(cream, u, floor, 11.6, 1.32, 0.82, 2.68);
    box(slate, u, floor + 0.82, 11.6, 1.4, 0.09, 2.8);
    box(steel, u, floor + 0.91, 11.9, 0.12, 0.16, 0.12);
    box(slate, u, floor + 1.07, 11.9, 0.58, 0.38, 0.12);
    box(jade, u, 0.23, 12.96, 1.32, 0.43, 0.04);
  }
}

// A single texture and draw for the fascia and six suspended aisle signs.
function lettering(shop: T.Group) {
  const pos: number[] = [],
    uv: number[] = [];
  const texture = paint(1024, 768, (p, width, height) => {
    p.fillStyle = "#145b47";
    p.fillRect(0, 0, width, height);
    p.fillStyle = "#fff9e8";
    p.textBaseline = "middle";
    p.textAlign = "center";
    p.font = "bold 71px sans-serif";
    p.fillText(marketPlace.name, 362, 82, 507);
    p.fillStyle = "#ffc446";
    p.beginPath();
    p.arc(62, 89, 35, 0, Math.PI * 2);
    p.fill();
    p.fillStyle = "#aada70";
    p.beginPath();
    p.ellipse(76, 40, 22, 10, -0.56, 0, Math.PI * 2);
    p.fill();
    function label(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      a: number,
      b: number,
      dw: number,
      dh: number,
    ) {
      for (const [i, j] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ] as const) {
        pos.push(x + (i - 0.5) * w, y + (j - 0.5) * h, z);
        uv.push((a + i * dw) / width, 1 - (b + (1 - j) * dh) / height);
      }
    }
    label(0, 5.73, 20.225, 9.9, 2.42, 0, 0, 630, 154);
    p.font = "bold 47px sans-serif";
    marketAisles.forEach((u, i) => {
      const x = 340 * (i % 3),
        y = 176 + 100 * Math.floor(i / 3);
      p.fillStyle = "#fff7dd";
      p.fillText(
        "0" + (i + 1) + "  " + ["时蔬", "瓜果", "鲜果", "蔬菜", "水果", "生鲜"][i],
        x + 170,
        y + 44,
      );
      label(u, 3.21, 7.64, 2.69, 0.68, x, y, 340, 86);
    });
    p.fillStyle = "#fff8d5";
    p.font = "bold 32px sans-serif";
    ["冷冻面点", "冰淇淋", "低温乳品", "冷藏饮品", "果蔬原汁", "冷藏甜品"].forEach((title, i) => {
      const x = (i % 3) * 340,
        y = 388 + Math.floor(i / 3) * 66;
      p.fillText([...title].join(" "), x + 122, y + 33);
      label((i - 2.5) * 7, 4.18, -14.34, 6.96, 1.81, x, y, 244, 63);
    });
    p.font = "bold 22px sans-serif";
    const tokens = ["应季时蔬", "金秋鲜橙", "本地番茄", "清甜瓜果", "热带水果", "当季鲜果"];
    tokens.forEach((name, i) => p.fillText(name, 735 + (i % 2) * 190, 26 + 47 * Math.floor(i / 2)));
    for (const { u, v, type } of marketStalls) {
      label(
        u,
        floor + 0.365,
        v + 2.95,
        1.22,
        0.224,
        640 + (type % 2) * 190,
        9 + 47 * Math.floor(type / 2),
        190,
        35,
      );
    }

    // Four small shop-window tiles share the same texture as the labels.
    // Shelf strips, lids and glass glints stay legible right up to the case.
    const r = seeded(104);
    for (let i = 0; i < 4; i++) {
      const left = 256 * i;
      p.fillStyle = "#335058";
      p.fillRect(left, 528, 256, 240);
      for (let j = 0; j < 4; j++) {
        const y = 581 + 57 * j;
        p.fillStyle = "#7f9490";
        p.fillRect(left, y, 256, 5);
        for (let k = 0; k < 10; k++) {
          const x = left + 11 + k * 24;
          const high = Math.round(27 + r() * 10);
          p.fillStyle = ["#ebebd8", "#ecd393", "#9bc2ab", "#cc9e83"][(i + j + Number(k > 4)) % 4]!;
          p.fillRect(x, y - high, 18, high);
          p.fillRect(x + 4, y - high - 5, 10, 5);
          p.fillStyle = ["#458475", "#975c49", "#ac7e33", "#485e79"][(i + j) % 4]!;
          p.fillRect(x + 4, y - high - 7, 10, 4);
          p.fillRect(x, y - high + 9, 18, 10);
        }
      }
      p.fillStyle = "rgba(147, 188, 205, .34)";
      p.fillRect(left, 528, 256, 240);
      p.fillStyle = "rgba(255, 255, 255, .13)";
      p.beginPath();
      p.moveTo(left + 30, 528);
      p.lineTo(left + 85, 528);
      p.lineTo(left + 224, 768);
      p.lineTo(left + 174, 768);
      p.fill();
    }
    for (let k = 0; k < 21; k++)
      label((k - 10) * 2, 1.35, -12.94, 1.82, 1.79, (k % 4) * 256 + 3, 533, 250, 230);
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  shop.add(new T.Mesh(geo, new T.MeshBasicMaterial({ map: texture })));
}

export function addMarket(
  root: T.Group,
  unit: T.BufferGeometry,
  white: boolean,
  walk: boolean,
  low: boolean,
  sprout?: T.BufferGeometry,
) {
  const shop = new T.Group();
  shop.name = marketPlace.name;
  const [x, z] = marketPoint(0, 0);
  shop.position.set(x, 0, z);
  shop.rotation.y = marketAngle;
  const parts = marketParts(white, walk, low);
  const finish = new T.MeshLambertMaterial();
  for (const round of [false, true]) {
    const instances = parts.filter((part) => part.round === round);
    if (!instances.length) continue;
    const mesh = new T.InstancedMesh(round && sprout ? sprout : unit, finish, instances.length);
    mesh.name = round ? "果蔬" : "市集";
    instances.forEach(({ matrix, tint }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, new T.Color(tint));
    });
    mesh.castShadow = walk && !round;
    mesh.receiveShadow = true;
    if (round) {
      // Only the shallow filled crates are visible from across the street.
      const produce = new T.LOD();
      produce.addLevel(mesh, 0);
      produce.addLevel(new T.Group(), 60, 0.12);
      shop.add(produce);
    } else shop.add(mesh);
  }
  if (walk && !white && typeof document !== "undefined") lettering(shop);
  root.add(shop);
}
