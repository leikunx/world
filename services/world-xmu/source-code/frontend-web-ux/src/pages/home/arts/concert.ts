import { post } from "../campus";
import { frame, level, north, type Site, west } from "./frame";
import { grand } from "./pianos";

const light = "#fff4d1";
const charcoal = "#282a2b";
const darkWood = "#75462f";
const brass = "#c0965f";
const ceiling = "#efebe3";

function downlight(s: Site, x: number, z: number, underside: number) {
  s.column(x, z, 0.125, underside - 0.025, underside, "#c7c0b6", false);
  s.column(x, z, 0.091, underside - 0.031, underside - 0.023, light, false);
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

const hallPlaster = "#cec4b5";
const hallSoffit = "#e9e7e2";
const ribWood = ["#c88749", "#cf9156", "#bf7d48"] as const;

function squareDiffuser(s: Site, x: number, z: number, y: number) {
  s.box(x, z, 0.43, 0.43, y - 0.012, y + 0.006, "#878b89");
  for (const [index, width] of [0.371, 0.278, 0.181].entries()) {
    const face = y - 0.019 - 0.009 * index;
    s.box(x, z, width, width, face, face + 0.012, index % 2 ? "#9a9e9a" : "#b9bcb7");
  }
}

function frontSpots(s: Site, y: number) {
  const z = -29.65;
  const x = 35.26;
  s.box(x, z, 0.21, 0.13, y - 0.032, y + 0.008, charcoal);
  s.box(x, z, 0.042, 0.037, y - 0.112, y - 0.027, charcoal);
  s.box(x, z, 0.63, 0.037, y - 0.124, y - 0.092, charcoal);
  const tilt = 0.47;
  for (const offset of [-0.236, 0.236]) {
    s.box(x + offset, z + 0.021, 0.045, 0.057, y - 0.151, y - 0.105, charcoal);
    s.c.add(post, x + offset, y - 0.197, z - 0.007, 0.068, 0.197, 0.068, charcoal, 0, 0, tilt);
    s.c.add(post, x + offset, y - 0.283, z - 0.051, 0.052, 0.016, 0.052, light, 0, 0, tilt);
  }
}

function smallHallCeiling(s: Site, y: number) {
  const frontLid = y + 5.565;
  const audienceLid = y + 5.405;
  const left = 30.88;
  const right = 39.76;
  const start = -29.98;
  const rear = -17.69;
  const segments = 16;
  const step = (right - left) / segments;
  const edgeAt = (x: number) => -30.24 - 0.54 * ((2 * x - right - left) / (right - left)) ** 2;
  s.box((left + right) / 2, -25.255, right - left, 15.13, frontLid, y + 5.616, "#eeebe6");
  s.box(
    (left + right) / 2,
    (start + rear) / 2,
    right - left,
    rear - start,
    audienceLid,
    frontLid + 0.01,
    hallSoffit,
  );
  // Chord faces cover the shallow leading edge of the plaster soffit.
  // Each thin front face sits just below its backing panel.
  for (let index = 0; index < segments; index++) {
    const a = left + step * index;
    const b = left + step * (index + 1);
    const centre = (a + b) / 2;
    const z1 = edgeAt(a);
    const z2 = edgeAt(b);
    const edge = (z1 + z2) / 2;
    s.box(centre, (start + edge) / 2, step, start - edge, audienceLid, frontLid + 0.01, hallSoffit);
    s.box(
      centre,
      edge,
      Math.hypot(b - a, z2 - z1) - 0.006,
      0.159,
      audienceLid - 0.007,
      frontLid + 0.012,
      hallSoffit,
      -Math.atan2(z2 - z1, b - a),
    );
  }

  // Recessed rectangular panels and square stepped outlets sit in separate rows.
  for (const x of [31.83, 33.18, 34.53, 35.88, 37.23, 38.58]) {
    s.box(x, -32.31, 0.875, 0.472, frontLid - 0.015, frontLid + 0.007, "#a8a9a5");
    s.box(x, -32.31, 0.826, 0.422, frontLid - 0.022, frontLid - 0.011, "#c7c8c1");
  }
  for (const x of [32.5, 33.85, 35.2, 36.55, 37.9, 39.23]) downlight(s, x, -32.3, frontLid);
  for (const x of [33.02, 35.26, 37.5]) squareDiffuser(s, x, -31.42, frontLid);
  for (const z of [-29.21, -25.71, -22.26, -18.72]) {
    for (const x of [31.86, 34.14, 36.38, 38.66]) downlight(s, x, z, audienceLid);
  }
  for (const x of [33.1, 37.42]) squareDiffuser(s, x, -23.58, audienceLid);

  s.box(35.26, -30.04, 1.13, 0.275, audienceLid - 0.031, audienceLid + 0.007, "#a5a7a3");
  s.box(35.26, -30.04, 1.07, 0.223, audienceLid - 0.043, audienceLid - 0.027, "#c3c4bd");
  frontSpots(s, audienceLid);
}

function smallHallTimber(s: Site, y: number) {
  const lowerEdge = -32.06;
  const rearEdge = -24.38;
  const wallTop = y + 5.575;
  const span = rearEdge - lowerEdge;
  const metres = span / 31;
  for (const side of [-1, 1]) {
    const backingX = side === 1 ? 30.947 : 39.638;
    const backingWidth = side === 1 ? 0.167 : 0.266;
    const x = side === 1 ? 31.014 : 39.509;
    s.box(backingX, (lowerEdge + rearEdge) / 2, backingWidth, span, y + 0.003, wallTop, "#97613d");
    for (let index = 0; index < 31; index++) {
      const z = lowerEdge + metres * (index + 0.5);
      s.box(x, z, 0.099, 0.128, y + 0.002, wallTop - 0.006, ribWood[index % ribWood.length]!);
    }

    // The timber ribs turn from the side walls into the stage back.
    const steps = 9;
    for (let index = 0; index < steps; index++) {
      const a = (Math.PI * index) / (2 * steps);
      const b = (Math.PI * (index + 1)) / (2 * steps);
      const x1 = x + side * 0.303 * (1 - Math.cos(a));
      const x2 = x + side * 0.303 * (1 - Math.cos(b));
      const z1 = lowerEdge - 0.6 * Math.sin(a);
      const z2 = lowerEdge - 0.6 * Math.sin(b);
      const dx = x2 - x1;
      const dz = z2 - z1;
      const length = Math.hypot(dx, dz);
      const yaw = -Math.atan2(dz, dx);
      const centre = (x1 + x2) / 2;
      const z = (z1 + z2) / 2;
      s.box(centre, z, length - 0.001, 0.089, y + 0.235, wallTop, "#97613d", yaw);
      s.box(
        centre - (0.043 * side * dz) / length,
        z + (0.043 * Math.abs(dx)) / length,
        0.71 * length,
        0.071,
        y + 0.248,
        wallTop - 0.01,
        ribWood[index % ribWood.length]!,
        yaw,
      );
    }
  }
}

function smallHallRear(s: Site, y: number) {
  const baseboard = "#825b43";
  const head = y + 5.57;
  s.box(35.32, -17.703, 8.9, 0.03, y + 0.002, head, hallPlaster);
  s.box(35.32, -17.726, 8.86, 0.022, y + 0.002, y + 0.114, baseboard);
  s.box(30.867, -21.033, 0.027, 6.694, y + 0.002, head, hallPlaster);
  s.box(30.887, -21.056, 0.024, 6.632, y + 0.002, y + 0.114, baseboard);

  // The corridor door is at z = -20.44 with a clear opening 1.91 m wide.
  for (const [start, end] of [
    [-24.38, -21.403],
    [-19.476, -17.695],
  ] as const) {
    s.box(39.762, (start + end) / 2, 0.026, end - start, y + 0.002, head, hallPlaster);
    const stop = Math.min(end, -17.739);
    s.box(39.742, (start + stop) / 2, 0.025, stop - start, y + 0.002, y + 0.114, baseboard);
  }
  s.box(39.763, -20.4395, 0.028, 1.927, y + 2.602, head, hallPlaster);
  for (const x of [30.99, 39.548])
    s.box(x, -24.382, 0.155, 0.041, y + 0.002, head - 0.044, "#9e6842");
}

function smallHallStepFaces(s: Site, y: number) {
  // Each thin riser skin follows the original walking slab and tread.
  for (const [z, low] of [
    [-29.984, y],
    [-30.334, y + 0.18],
  ] as const) {
    s.box(35.34, z, 8.765, 0.018, low + 0.003, low + 0.178, "#743a2d");
    s.box(35.34, z + 0.006, 8.757, 0.011, low + 0.154, low + 0.173, "#814331");
  }
}

function smallHall(s: Site) {
  s.at(north, "425 小厅");
  const y = level(0);
  smallHallCeiling(s, y);
  smallHallTimber(s, y);
  smallHallRear(s, y);
  smallHallStepFaces(s, y);

  // The active display face belongs to links.ts. The back of this enclosure
  // meets the timber wall, and its header sits just above the active area.
  s.box(35.24, -32.57, 7.98, 0.264, y + 0.94, y + 4.86, "#20272b");
  s.box(35.24, -32.426, 7.96, 0.041, y + 4.259, y + 4.87, "#2b3032");
  s.box(35.24, -32.432, 7.99, 0.055, y + 4.85, y + 4.879, "#b88452");
  for (const x of [31.34, 39.14]) speaker(s, x, -32.317, y + 3.44, 0.318, 0.83);
  s.box(35.34, -32.638, 0.145, 0.045, y + 0.536, y + 0.635, "#e3d7bc");
  lectern(s, 33.27, -31.89, y + 0.36);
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
  const soffit = "#d7cdbd";
  s.box(14, 18.95, 20.1, 27.26, lid, lid + 0.148, ceiling);
  for (const x of [4.675, 23.325]) {
    s.box(x, 18.95, 1.45, 27.26, band, lid + 0.019, soffit);
    s.box(
      x + (x < 14 ? -0.562 : 0.562),
      18.95,
      0.061,
      27.19,
      band - 0.012,
      band + 0.006,
      warmLight,
    );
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
