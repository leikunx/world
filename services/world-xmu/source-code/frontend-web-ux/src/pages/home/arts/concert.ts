import { post } from "../campus";
import { frame, level, north, type Site, west } from "./frame";
import { grand } from "./pianos";

const light = "#fff4d1";
const screen = "#94babc";
const charcoal = "#282a2b";
const darkWood = "#75462f";
const maple = "#cc9665";
const brass = "#c0965f";
const ceiling = "#f1e9da";

function downlight(s: Site, x: number, z: number, underside: number) {
  s.column(x, z, 0.125, underside - 0.025, underside, "#c7c0b6", false);
  s.column(x, z, 0.091, underside - 0.031, underside - 0.023, light, false);
}

function vent(s: Site, x: number, z: number, underside: number) {
  s.box(x, z, 0.7, 0.5, underside - 0.026, underside, "#7b817f");
  for (const offset of [-0.145, 0, 0.145]) {
    s.box(x, z + offset, 0.63, 0.059, underside - 0.034, underside - 0.024, "#b8b7ae");
  }
}

function speaker(s: Site, x: number, z: number, y: number, width: number, height: number) {
  s.box(x, z, width, 0.25, y, y + height, charcoal);
  s.box(x, z + 0.13, width - 0.055, 0.02, y + 0.035, y + height - 0.035, "#414446");
  s.box(x + width * 0.29, z + 0.145, 0.042, 0.012, y + 0.07, y + 0.083, "#b8b7ae");
}

function lectern(s: Site, x: number, z: number, floor: number) {
  s.box(x, z, 0.855, 0.653, floor, floor + 0.076, darkWood);
  s.box(x, z + 0.315, 0.732, 0.036, floor + 0.09, floor + 1.114, "#965233");
  for (const u of [-0.292, 0.292]) {
    s.box(x + u, z + 0.343, 0.027, 0.017, floor + 0.14, floor + 1.075, brass);
  }
  s.c.box(x, floor + 1.152, z + 0.028, 0.912, 0.084, 0.651, "#ad663b", 0, 0, 0.12);
  s.box(x, z + 0.352, 0.922, 0.051, floor + 1.082, floor + 1.151, darkWood);
  s.box(x - 0.117, z + 0.06, 0.347, 0.265, floor + 1.188, floor + 1.212, charcoal);
  s.c.box(x - 0.117, floor + 1.302, z + 0.18, 0.347, 0.215, 0.025, charcoal, 0, 0, 0.25);
  s.column(x + 0.273, z + 0.216, 0.044, floor + 1.163, floor + 1.21, charcoal, false);
  s.column(x + 0.273, z + 0.216, 0.012, floor + 1.209, floor + 1.346, charcoal, false);
  s.c.box(x + 0.273, floor + 1.407, z + 0.16, 0.019, 0.162, 0.019, charcoal, 0, 0, -0.69);
  s.c.box(x + 0.273, floor + 1.476, z + 0.102, 0.038, 0.074, 0.045, charcoal, 0, 0, -0.69);
}

function smallHall(s: Site) {
  s.at(north, "425 小厅");
  const y = level(0);

  // The press photographs show a bright recessed ceiling and a dark surround
  // framing the screen at the front of the wood-lined lecture room.
  const underside = y + 5.49;
  s.box(35.26, -25.24, 8.77, 15.04, underside, y + 5.578, ceiling);
  for (const x of [31.04, 39.48]) {
    s.box(x, -25.24, 0.18, 14.99, underside - 0.11, underside, "#ba8350");
    s.box(
      x + (x < 35 ? 0.114 : -0.114),
      -25.24,
      0.042,
      14.92,
      underside - 0.041,
      underside - 0.027,
      light,
    );
  }
  for (const z of [-31.77, -29.28, -26.38, -23.58, -20.78, -18.36]) {
    for (const x of [31.87, 34.15, 36.37, 38.65]) downlight(s, x, z, underside);
  }
  for (const z of [-31.78, -26.39]) {
    for (const x of [32.98, 35.26, 37.54]) vent(s, x, z, underside);
  }

  s.box(35.24, -32.524, 7.98, 0.172, y + 0.94, y + 4.86, charcoal);
  s.box(35.24, -32.424, 7.96, 0.04, y + 4.259, y + 4.87, "#303639");
  s.box(35.24, -32.4, 6.37, 0.013, y + 4.033, y + 4.245, "#4a7292");
  s.box(35.24, -32.401, 5.55, 0.012, y + 1.735, y + 3.928, "#609ebc");
  for (let i = 0; i < 5; i++) {
    s.box(35.46, -32.39, 3.79, 0.01, y + 2.65 + 0.108 * i, y + 2.665 + 0.108 * i, screen);
  }
  for (const [i, h] of [1, 2, 4, 3, 2, 4, 6].entries()) {
    const x = 34.03 + 0.44 * i;
    const note = y + 2.649 + h * 0.054;
    s.c.add(post, x, note, -32.38, 0.063, 0.012, 0.039, "#d1e4ed", 0, 0, Math.PI / 2);
    s.box(x + 0.055, -32.374, 0.02, 0.01, note + 0.01, note + 0.258, "#d1e4ed");
  }
  for (const x of [31.34, 39.14]) speaker(s, x, -32.307, y + 3.44, 0.318, 0.83);
  for (const x of [31.19, 39.33]) {
    for (let j = 0; j < 5; j++) {
      const inset = Math.abs(j - 2);
      s.box(
        x + (j - 2) * 0.107,
        -32.461 + 0.043 * (2 - inset),
        0.074,
        0.213,
        y + 0.36,
        y + 5.34,
        j % 2 ? maple : "#bb8050",
      );
    }
  }
  s.box(35.34, -32.534, 0.145, 0.045, y + 0.536, y + 0.635, "#e3d7bc");
  s.box(35.34, -30.154, 8.77, 0.032, y + 0.181, y + 0.193, brass);
  s.box(35.34, -30.355, 8.77, 0.032, y + 0.361, y + 0.374, brass);
  lectern(s, 33.27, -31.89, y + 0.36);

  for (let row = 0; row < 8; row++) {
    const z = -28.62 + row * 1.22;
    for (const x of [32.427, 38.132]) {
      s.box(x, z + 0.067, 0.062, 0.45, y + 0.586, y + 0.642, darkWood);
    }
  }
}

function stageTruss(s: Site, z: number, y: number, count: number, pitch: number) {
  const center = 14;
  const darkMetal = "#222020";
  for (const offset of [-0.23, 0.23]) {
    s.box(center, z + offset, 19.14, 0.046, y + 6.437, y + 6.493, darkMetal);
    s.box(center, z + offset, 19.14, 0.046, y + 6.68, y + 6.727, darkMetal);
  }
  for (const x of [4.52, 7.68, 10.84, 14, 17.16, 20.32, 23.48]) {
    s.box(x, z, 0.049, 0.507, y + 6.421, y + 6.724, "#323132");
    s.box(x, z, 0.018, 0.022, y + 6.727, y + 7.217, darkMetal);
  }
  const tilt = 0.54;
  const rim = 0.145;
  const lampZ = z - 0.301;
  for (let i = 0; i < count; i++) {
    const x = center + (i - (count - 1) / 2) * pitch;
    s.box(x, z - 0.23, 0.052, 0.1, y + 6.348, y + 6.466, darkMetal);
    s.c.add(post, x, y + 6.282, lampZ, 0.118, 0.294, 0.118, charcoal, 0, 0, tilt);
    s.c.add(
      post,
      x,
      y + 6.282 - rim * Math.cos(tilt),
      lampZ - rim * Math.sin(tilt),
      0.086,
      0.023,
      0.086,
      light,
      0,
      0,
      tilt,
    );
  }
}

function mainCeiling(s: Site, y: number) {
  const lid = y + 7.2;
  const band = y + 6.927;
  const warmLight = "#ffe0a8";
  const soffit = "#dbc1a7";
  s.box(14, 18.95, 20.1, 27.26, lid, lid + 0.148, ceiling);
  for (const x of [4.675, 23.325]) {
    s.box(x, 18.95, 1.45, 27.26, band, lid + 0.019, soffit);
    for (const z of [7.44, 11.72, 16, 20.28, 24.56, 28.84, 31.58]) {
      downlight(s, x, z, band);
    }
  }
  for (const z of [5.67, 32.23]) {
    s.box(14, z, 17.2, 0.7, band, lid + 0.02, soffit);
    s.box(14, z + (z < 14 ? 0.327 : -0.327), 17.07, 0.025, band - 0.008, band + 0.002, warmLight);
  }
  for (const z of [8.64, 12.77, 16.9, 21.03, 25.16, 29.29]) {
    s.box(14, z, 17.19, 0.98, band, lid + 0.008, ceiling);
    for (const side of [-1, 1]) {
      s.box(14, z + side * 0.462, 16.93, 0.042, band - 0.006, band + 0.015, warmLight);
    }
    for (const x of [7.78, 10.89, 14, 17.11, 20.22]) {
      s.column(x, z, 0.074, band - 0.009, band + 0.002, light, false);
    }
    for (const x of [9.68, 18.32]) {
      s.box(x, z + 0.776, 5.38, 0.159, lid - 0.018, lid + 0.004, "#b8afa0");
      for (const offset of [-0.043, 0.043]) {
        s.box(x, z + 0.776 + offset, 5.29, 0.015, lid - 0.021, lid - 0.014, "#77756e");
      }
    }
  }
  stageTruss(s, 10.63, y, 11, 1.46);
  stageTruss(s, 15.26, y, 18, 1.024);
}

function stageBack(s: Site, stage: number, wallTop: number) {
  s.box(14, 5.341, 20.1, 0.041, stage, wallTop, "#9e603d");
  for (let i = 0; i < 34; i++) {
    const pitch = 20.09 / 34;
    s.box(
      3.955 + (i + 0.5) * pitch,
      5.369,
      pitch - 0.018,
      i % 3 === 0 ? 0.097 : 0.068,
      stage,
      wallTop - 0.01,
      ["#bd7b4d", "#c88855", "#b87546", "#c58657"][i % 4]!,
    );
  }
  for (const x of [6.25, 21.75]) {
    // The timber reflector boxes share the same panel finish as the stage wall.
    s.box(x, 5.621, 1.31, 0.467, stage + 2.68, stage + 3.567, "#b87849");
    s.box(x, 5.853, 1.21, 0.015, stage + 2.742, stage + 3.515, "#c68b58");
    s.box(x, 5.558, 0.27, 0.169, stage + 3.557, stage + 3.758, charcoal);
  }
  const depth = (6.95 - 5.32) / 3;
  for (let i = 0; i < 3; i++) {
    const front = 6.95 - i * depth;
    const top = stage + (i + 1) * 0.195;
    // Stepped front edges preserve walk-surface support through all three rises.
    s.slab(6.6, 21.4, 5.32, front, top, 3, "#be8553", 0.195);
    s.box(14, front + 0.004, 14.795, 0.018, top - 0.063, top - 0.013, "#ab7248");
  }
}

function mainScreen(s: Site, y: number) {
  const x = 14;
  const z = 5.482;
  const gold = "#efbc78";
  // The projection occupies about three fifths of the choir risers' width.
  s.box(x, z - 0.024, 8.91, 0.058, y + 1.999, y + 6.705, "#51352c");
  s.box(x, z + 0.011, 8.77, 0.019, y + 2.056, y + 6.649, "#b7344b");
  s.box(x, z + 0.004, 9.05, 0.105, y + 6.687, y + 6.8, charcoal);
  for (const side of [-1, 1]) {
    s.box(x + side * 4.2, z + 0.027, 0.025, 0.012, y + 2.215, y + 6.487, gold);
    for (let i = 0; i < 5; i++) {
      s.c.box(
        x + side * (3.46 - 0.11 * i),
        y + (side < 0 ? 5.21 + 0.197 * i : 2.79 + 0.194 * i),
        z + 0.029,
        1.08 + 0.147 * i,
        0.117,
        0.008,
        i % 2 ? "#d86262" : "#c14d55",
        0,
        side * 0.425,
      );
    }
    s.box(x + side * 3.267, z + 0.03, 0.9, 0.008, y + 5.537, y + 5.556, gold);
  }
  for (const h of [2.893, 3.026, 3.159, 3.292, 3.425]) {
    s.box(x, z + 0.034, 5.39, 0.009, y + h, y + h + 0.021, gold);
  }
  for (const [i, h] of [1, 3, 2, 4, 5, 7, 6].entries()) {
    const u = x - 2.239 + 0.743 * i;
    const note = y + 2.894 + 0.0665 * h;
    s.c.add(post, u, note, z + 0.047, 0.083, 0.009, 0.052, "#f9d78d", 0, 0, Math.PI / 2);
    s.box(u + 0.073, z + 0.044, 0.02, 0.015, note + 0.011, note + 0.36, "#f9d78d");
  }
  s.label("音乐会", x, z + 0.061, y + 4.671, 4.02, 0.913, 0, "transparent", "#fae3a4");
}

function musician(s: Site, x: number, z: number, y: number, yaw: number) {
  const p = s.axes;
  s.at(frame(p, x, z, yaw));
  s.box(0, 0, 0.46, 0.444, y + 0.421, y + 0.489, charcoal);
  s.c.box(0, y + 0.69, -0.214, 0.442, 0.382, 0.055, charcoal, 0, 0, -0.108);
  for (const u of [-0.189, 0.189]) {
    s.c.box(u, y + 0.214, 0.174, 0.032, 0.443, 0.031, "#373b3b", 0, 0, 0.13);
    s.c.box(u, y + 0.326, -0.182, 0.031, 0.66, 0.031, "#373b3b", 0, 0, -0.14);
  }

  s.column(0, 0.614, 0.014, y + 0.107, y + 1.102, charcoal, false);
  for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
    s.c.box(
      Math.sin(a) * 0.098,
      y + 0.063,
      0.614 + Math.cos(a) * 0.098,
      0.024,
      0.022,
      0.19,
      charcoal,
      a,
      0,
      -0.39,
    );
  }
  s.c.box(0, y + 1.119, 0.615, 0.415, 0.287, 0.029, charcoal, 0, 0, 0.46);
  s.c.box(0, y + 0.993, 0.548, 0.415, 0.031, 0.055, "#4e5252", 0, 0, 0.17);
  s.block(0, 0.264, 0.489, 1.052, y, y + 1.254);
  s.at(p);
}

function concertBassDrum(s: Site, x: number, z: number, y: number) {
  // The school orchestra photo shows the large drum on the stage-left side.
  const p = s.axes;
  s.at(frame(p, x, z, 0.5));
  s.c.box(0, y + 0.33, 0, 0.57, 0.057, 0.42, charcoal);
  for (const u of [-0.32, 0.32]) {
    s.c.box(u, y + 0.225, 0, 0.045, 0.451, 0.052, charcoal, 0, Math.sign(u) * 0.42);
    s.box(u * 1.24, 0, 0.058, 0.515, y + 0.008, y + 0.05, charcoal);
  }
  s.c.add(s.c.block, 0, y + 0.3, 0, 0.198, 0.351, 0.045, charcoal);
  s.c.add(s.c.block, 0, y + 0.27, 0, 0.591, 0.05, 0.05, charcoal);
  s.c.add(s.c.block, -0.34, y + 0.62, 0, 0.075, 0.52, 0.075, charcoal, 0, -0.14);
  s.c.add(s.c.block, 0.34, y + 0.62, 0, 0.075, 0.52, 0.075, charcoal, 0, 0.14);
  s.c.add(post, 0, y + 0.844, 0, 0.466, 0.353, 0.466, "#85533c", 0, 0, Math.PI / 2);
  for (const d of [-1, 1]) {
    s.c.add(post, 0, y + 0.844, d * 0.182, 0.479, 0.033, 0.479, "#6b5744", 0, 0, Math.PI / 2);
    s.c.add(post, 0, y + 0.844, d * 0.199, 0.43, 0.014, 0.43, "#eee2c9", 0, 0, Math.PI / 2);
  }
  s.block(0, 0, 0.96, 0.54, y, y + 1.31);
  s.at(p);
}

function mainHall(s: Site) {
  s.at(west, "426 音乐厅");
  const y = level(1);
  const stage = y + 0.6;
  mainCeiling(s, y);
  stageBack(s, stage, y + 7.2);
  mainScreen(s, y);

  // Keep the stage lip and both side-door approaches clear.
  grand(s, 9.22, 11.13, stage, 0.48);
  concertBassDrum(s, 7.19, 8.37, stage);
  for (const [x, z, a] of [
    [12.56, 9.08, 0.16],
    [14.75, 8.87, 0],
    [16.92, 9.06, -0.14],
    [12.88, 11.55, 0.21],
    [15.15, 11.4, 0.015],
    [17.39, 11.52, -0.14],
    [19.65, 11.76, -0.34],
  ] as const) {
    musician(s, x, z, stage, a);
  }
}

export function performances(s: Site) {
  smallHall(s);
  mainHall(s);
}
