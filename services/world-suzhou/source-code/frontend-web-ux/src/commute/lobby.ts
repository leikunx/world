import { Display, Flags, Glass, Wood } from "../finishes";
import { frame, type Batch } from "../mesh";
import { lobbyStations, lobby, parking, type Office } from "./offices";
import { furnishings } from "./furniture";
import type { Sign } from "../region/landmark";

// Align the paint with the same stopping point used by the driver. In this
// frame the car faces along u and the pedestrian exit is towards negative v.
export function dropOff(b: Batch, o: Office) {
  const { at } = frame(b, ...parking(o), o.angle);
  const y = o.id === "zhongmeng" ? 0.057 : 0.081;
  const paint = (u: number, v: number, w: number, d: number, color: number, h = y + 0.009) => {
    const x = w / 2,
      z = d / 2;
    b.quad(
      at(u - x, h, v + z),
      at(u + x, h, v + z),
      at(u + x, h, v - z),
      at(u - x, h, v - z),
      color,
    );
  };
  const line = 0xffdf92;
  paint(0, 0, 7.4, 3.2, 0x376965, y);
  for (const side of [-1, 1]) {
    paint(side * 3.61, 0, 0.12, 3.1, line);
    // The interrupted border opens towards the lobby.
    paint(side * 2.28, -1.5, 2.54, 0.11, line);
  }
  for (let i = -2; i <= 2; i++) paint(i * 1.49, 1.5, 1.09, 0.11, line);
  // Keep pedestrians beyond both bumpers, in the gap between the entrance
  // and the first tree. The west drive is 8.25 m wide.
  if (o.id === "zhongmeng") {
    for (let i = -2; i <= 2; i++) paint(7 + 0.78 * i, 2, 0.42, 7.8, 0xeeeede);
  }
}

const canopySignHeight = 5.26;

// The three lobbies have fictional desk arrangements. All furniture is in
// the entrance frame, so the desk and screen stay aligned with the seat.
export function interiors(b: Batch, o: Office, detail: boolean) {
  const { at, box } = frame(b, ...lobby(o), o.angle);
  const accent = o.accent,
    warm = o.id === "ms-26",
    garden = o.id === "zhongmeng";
  const oak = warm ? 0xb77f55 : garden ? 0xba945a : 0xd1ab77;
  const coal = 0x21323a,
    linen = 0xeae5d8,
    alloy = 0x8d999b;
  const y = 0.106;
  const { bar, fern, light, deskSet } = furnishings(b, { at, box }, accent, oak);
  b.surface = Flags;
  box(0, 0.043, -7.9, 15.28, 0.124, 16.22, 0xc9c6b6);
  b.surface = 0;
  box(0, 4.79, -7.9, 15.44, 0.29, 16.38, linen);
  box(0, 2.38, -15.9, 15.36, 4.76, 0.29, accent);
  // Preserve the entry opening through the glazing, frames and header.
  for (const s of [-1, 1]) {
    b.surface = Glass;
    box(4.65 * s, 2.31, -0.018, 5.95, 4.62, 0.156, 0x6b96a2);
    b.surface = 0;
    box(7.59 * s, 2.39, -7.94, 0.19, 4.78, 15.96, warm ? 0xcdab83 : 0xc8cece);
    for (let j = 0; j <= 4; j++) box(s * (1.62 + j * 1.49), 2.34, 0.099, 0.095, 4.68, 0.225, coal);
    for (const h of [0.28, 1.1, 3.64]) box(4.68 * s, h, 0.099, 5.95, 0.048, 0.084, alloy);
    box(1.57 * s, 1.88, 0.19, 0.135, 3.76, 0.26, alloy);
    box(2.6 * s, 2.18, 4.3, 0.35, 4.36, 0.35, 0xaeb8b9);
  }
  box(0, 4.25, 0.036, 3.28, 1.06, 0.29, coal);
  box(0, 3.69, 0.08, 3.3, 0.11, 0.42, alloy);
  // Frosted glass canopy with real knee braces and four recessed luminaires.
  b.surface = Glass;
  box(0, 4.51, 4.17, 6.64, 0.128, 8.74, 0x769bab);
  b.surface = 0;
  box(0, 4.58, 8.62, 6.74, 0.405, 0.31, alloy);
  box(0, canopySignHeight, 8.66, 5.29, 0.976, 0.213, 0x273e45);
  for (let j = -3; j <= 3; j++) box(j * 1.07, 4.37, 4.22, 0.138, 0.187, 8.62, 0xc0c8c6);
  for (let j = 0; j < 7; j++) box(0, 4.27, j * 1.25 + 0.39, 6.56, 0.12, 0.14, alloy);
  for (const s of [-1, 1]) {
    for (const k of [-1, 1])
      b.beam(at(2.6 * s, 3.16, 4.3), at(2.6 * s, 4.32, 4.3 + 1.53 * k), 0.13, 0.17, alloy);
    light(2 * s, 4.2, 6.49, 0.26, 1.22);
  }
  if (!detail) return;
  // Continuous path between reception and the lounge; the brass inlay ends
  // before the rolling chair. Only the carpet is raised above the paving.
  box(0, 0.115, -10.98, 14.97, 0.0195, 8.28, garden ? 0x434e5c : warm ? 0x735b54 : 0x516463);
  for (const side of [-1, 1]) {
    box(side * 1.11, 0.139, -4.84, 0.05, 0.018, 9.47, 0xdab775);
    for (let j = 0; j < 13; j++) {
      b.surface = Wood;
      box(side * (4.49 + j * 0.227), 2.37, -15.68, 0.115, 4.5, 0.212, oak);
      b.surface = 0;
    }
    // Back-lit recesses and vertical reveals make the offices legible from outside.
    for (let j = 0; j < 7; j++) {
      const v = -1.37 - j * 2.12;
      b.surface = Glass;
      box(7.43 * side, 2.52, v, 0.116, 2.89, 2.05, garden ? 0x40687b : 0x6e9198);
      b.surface = 0;
      box(7.34 * side, 2.38, v + 1.029, 0.125, 4.58, 0.071, coal);
      box(7.32 * side, 1.04, v, 0.19, 0.133, 2.06, oak);
    }
    fern(6.45 * side, -1.22, y, 0.368);
    fern(5.72 * side, -8.12, y, 0.42);
    for (let j = 0; j < 9; j++) {
      b.surface = Wood;
      box(side * (0.41 + j * 0.75), 4.48, -7.75, 0.14, 0.244, 15.48, oak);
    }
    b.surface = 0;
    for (const v of [-2, -5.34, -9, -12.5]) {
      light(side * 1.51, 4.22, v, 0.113, 2.39);
      light(side * 5.25, 4.22, v, 0.15, 2.39);
    }
    for (const v of [-5.93, -13.66]) box(2.68 * side, 2.36, v, 0.23, 4.52, 0.29, 0xa3a6a2);
  }
  b.surface = Wood;
  box(-4.65, 0.605, -3.72, 3.36, 0.95, 1.024, oak);
  b.surface = 0;
  box(-4.65, 1.11, -3.72, 3.52, 0.093, 1.105, linen);
  box(-4.65, 0.63, -3.18, 2.98, 0.592, 0.065, accent);
  box(-4.65, 1.39, -3.79, 0.895, 0.49, 0.068, coal);
  box(-4.65, 1.265, -3.86, 0.083, 0.292, 0.079, alloy);
  fern(-3.31, -3.67, 1.165, 0.116);
  for (let j = 0; j < 3; j++) {
    box(3.82 + j * 1.08, 0.398, -3.9, 1.038, 0.376, 1.17, j === 1 ? 0x918072 : accent);
    box(3.82 + j * 1.08, 0.861, -4.42, 1.04, 0.77, 0.215, j === 1 ? 0x918072 : accent);
  }
  // Pendant ring and a ceiling mosaic specific to the selected building.
  for (let j = 0; j < 18; j++) {
    const a = (j * Math.PI) / 9,
      u = 1.18 * Math.sin(a),
      v = -3.74 + 1.18 * Math.cos(a);
    b.surface = Display;
    box(u, 3.59, v, 0.426, 0.083, 0.107, j % 3 === 0 ? accent : 0xffdb95, -a);
    b.surface = 0;
    if (j % 6 === 0) bar(u, v, 0.013, 3.62, 4.6, coal);
  }
  if (warm) {
    // Coloured display niches and a circular garden window behind the sofa.
    for (let j = 0; j < 4; j++) {
      const tint = [0xcd462e, 0x72ac32, 0x0994ce, 0xe3a81e][j]!;
      box(
        -5.39 + (j % 2) * 1.02,
        2.149 + Math.floor(j / 2) * 0.91,
        -5.074,
        0.976,
        0.863,
        0.127,
        tint,
      );
    }
    for (let i = 0; i < 36; i++) {
      const a = (i * Math.PI) / 18,
        c = ((i + 1) * Math.PI) / 18;
      const edge = (t: number) =>
        at(4.85 + 1.365 * Math.cos(t), 2.203 + 1.365 * Math.sin(t), -4.893);
      b.beam(edge(a), edge(c), 0.149, 0.134, oak);
    }
  } else if (garden) {
    for (let j = 0; j < 3; j++) {
      const u = 3.788 + j * 1.1,
        h = 2.214 + j * 0.421;
      bar(u, -3.914, 0.019, h, 4.55, alloy);
      b.surface = Glass;
      box(u, h, -3.914, 0.858, 0.585, 0.77, accent);
      b.surface = Display;
      box(u, h - 0.312, -3.914, 0.849, 0.054, 0.762, 0xef953f);
      b.surface = 0;
    }
  } else {
    for (let j = 0; j < 9; j++) {
      b.surface = Display;
      box(
        -6.145 + j * 0.388,
        3.418,
        -3.931,
        0.379,
        0.778,
        0.132,
        [0xdf982d, 0xddbe28, 0x9fb639, 0x429552, 0x029c70, 0x059489, 0x088eb1, 0x1389c1, 0x3073ab][
          j
        ]!,
      );
      b.surface = 0;
      bar(-6.145 + j * 0.388, -3.931, 0.014, 3.792, 4.581, alloy);
    }
  }
  for (const s of lobbyStations) deskSet(s);
}

export function lobbySigns(o: Office): Sign[] {
  const at = (u: number, y: number, v: number): [number, number, number] => {
    const [x, z] = lobby(o, u, v);
    return [x, y, z];
  };
  return [
    {
      at: at(0, canopySignHeight, 8.8),
      angle: o.angle,
      w: 5.21,
      h: 0.93,
      title: "Microsoft",
      brand: true,
      color: "#273e45",
    },
    ...lobbyStations.map((s) => ({
      at: at(s.u + 0.706, 1.482, s.v - 0.133),
      angle: o.angle,
      w: 0.281,
      h: 0.119,
      title: s.id,
      color: "#1e5160",
    })),
    { at: at(0, 4.188, 0.195), angle: o.angle, w: 3.24, h: 0.9, title: o.name, color: "#1e353e" },
    {
      at: at(0, 2.65, -15.731),
      angle: o.angle,
      w: 3.26,
      h: 0.79,
      title: "Microsoft",
      brand: true,
      color: "#153449",
    },
    {
      at: at(-4.65, 0.635, -3.14),
      angle: o.angle,
      w: 2.13,
      h: 0.54,
      title:
        o.id === "ms-25" ? "1F 金色迎宾厅" : o.id === "ms-26" ? "1F 园景接待厅" : "1F 西庭会客厅",
      color: "#23495a",
    },
  ];
}
