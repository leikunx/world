import { upperArcade } from "./apartment-details";
import { twinPortal } from "./apartment-portal";
import { haiyunBalconies } from "./apartment-balconies";
import {
  haiyun2015Height,
  isHaiyun2015,
  apartmentNumbers,
  galleries,
  shortFloors,
  residencePlan,
  shortWings,
} from "./east-plan";
import type { Elevation, WallPen } from "./wall-geometry";

const lime = "#f2ecdc",
  sill = "#d4cfc2",
  glass = "#36535d",
  iron = "#454d50";

// Complement the rigid archive meshes without duplicating their façades.
// The gallery is open below the first suspended slab. Each pair has a
// common terrain datum and a full-height masonry stair return.
export function apartmentCourts(c: WallPen, heightAt: Elevation) {
  const { lot, rooftop, base, ox, oz, axis } = c;
  c.lot = "";
  twinPortal(c, heightAt);
  // The archived green balconies are continuous across the ground floor.
  // Put the recessed door at the new landing and support the number plates
  // on the existing lintels on the other wings.
  c.rooftop = false;
  residencePlan.forEach(([x, z, yaw, width, depth], i) => {
    c.place(x, z, yaw);
    c.base = heightAt(x, z);
    const v = depth / 2;
    // The exposed gable at the turn by No. 8 is the estimate nearest
    // the shop and lane. Do not infer this glazing on every dormitory.
    if (i >= 1 && i <= 6) upperArcade(c, width, depth);
    if (apartmentNumbers[i] === 8) {
      const u = -width / 2;
      c.box(u - 0.225, 1.71, 0, 0.24, 3.48, depth + 0.17, "#8f948f");
      for (let row = 0; row < 8; row++)
        c.box(u - 0.364, 0.22 + row * 0.433, 0, 0.045, 0.033, depth + 0.21, "#737770");
      for (const offset of [-0.14, 5.46]) {
        c.box(u - 0.396, 11.05, offset, 0.28, 15.63, 2.71, "#939a8f");
        c.box(u - 0.556, 11.1, offset, 0.093, 15.41, 2.17, "#328361");
        for (const dz of [-1.12, 0, 1.12])
          c.box(u - 0.624, 11.08, offset + dz, 0.101, 15.58, 0.067, "#bcc1ac");
        for (let j = 0; j < 10; j++)
          c.box(
            u - 0.625,
            3.71 + 1.61 * j,
            offset,
            0.088,
            j % 2 === 0 ? 0.139 : 0.057,
            2.25,
            j % 2 ? "#b4bbb2" : "#58655e",
          );
      }
      // Shopfront and wall-mounted condensers at the gable in 041.
      c.box(u - 0.467, 1.466, 1.23, 0.166, 2.71, 7.5, "#2c4946");
      for (let j = -3; j <= 3; j++)
        c.box(u - 0.57, 1.487, 1.23 + 1.22 * j, 0.086, 2.77, 0.067, "#a6a295");
      c.box(u - 0.64, 2.88, 1.23, 0.48, 0.39, 7.61, "#845448");
      c.box(u - 0.76, 2.588, 1.23, 0.31, 0.119, 7.55, "#fde8b8");
      for (const v of [-5.23, -3.19, 2.32]) {
        for (let floor = 1; floor < 6; floor++) {
          const y = floor * 3.22 + 0.96;
          c.box(u - 0.479, y, v, 0.45, 0.642, 0.96, "#c8c8bb");
          for (const side of [-1, 1])
            c.box(u - 0.501, y - 0.33, v + side * 0.33, 0.56, 0.082, 0.066, iron);
          c.box(u - 0.708, y, v, 0.04, 0.39, 0.65, "#888c86");
          for (let i = 0; i < 4; i++)
            c.box(u - 0.742, y - 0.15 + i * 0.098, v, 0.039, 0.019, 0.68, "#bcc0b9");
        }
        c.box(u - 0.443, 10.6, v + 0.459, 0.062, 15.33, 0.065, "#a1a69d");
      }
      c.solid(u - 0.42, 0, 0.73, depth, 19.3, true);
    }
    c.box(
      0,
      i === 0 ? 3.61 : 3.03,
      v + (i === 0 ? 2.53 : 1.1),
      3.32,
      i === 0 ? 0.55 : 0.84,
      i === 0 ? 0.14 : 0.46,
      "#374642",
    );
    if (isHaiyun2015(apartmentNumbers[i]!)) {
      c.solid(0, 0, width, depth, haiyun2015Height, true);
      // The white gridded balcony face looks away from the inner arcade.
      c.place(x, z, yaw + Math.PI);
      haiyunBalconies(c, width, depth, 3.22, true);
      return;
    }
    if (i !== 0) return;
    // The raised sill and both rail returns share the centre of the
    // walkable landing. Recess smoked glass behind the metal door frames.
    c.box(0, 1.72, v + 0.61, 5.4, 3.48, 0.76, "#7a8282");
    c.box(0, 2.1, v + 1.014, 4.44, 2.46, 0.106, "#233c42");
    c.box(0, 3.43, v + 1.52, 5.58, 0.17, 2.11, "#aaa99e");
    c.box(0, 3.539, v + 1.52, 5.64, 0.075, 2.18, "#d7d6cb");
    for (const s of [-1, 1]) {
      for (const u of [0.023, 1.16, 2.22])
        c.box(s * u, 2.14, v + 1.079, 0.056, 2.43, 0.067, "#b5beb8");
      c.box(s * 0.13, 1.94, v + 1.135, 0.033, 0.68, 0.062, "#dbd2bc");
      c.box(s * 1.1, 2.977, v + 1.077, 2.2, 0.042, 0.063, "#c1c7c0");
      c.box(s * 1.65, 1.89, v + 1.083, 0.93, 0.064, 0.056, "#bcc0ba");
      for (const y of [0.41, 0.86, 1.32, 1.78, 2.24, 2.7, 3.16])
        c.box(2.477 * s, y, v + 1.008, 0.443, 0.025, 0.048, "#51575d");
    }
  });
  shortWings.forEach(([x, z, t, w, d], i) => {
    const n = apartmentNumbers[residencePlan.length + i]!;
    const floors = shortFloors(n),
      story = 3.22,
      h = story * floors;
    const side = d / 2,
      edge = w / 2;
    const finish = n <= 5 ? "#ebe2cd" : "#eeeae3";
    c.place(x, z, t);
    c.base = heightAt(x, z);
    c.rooftop = false;
    c.solid(0, 0, w, d, h, true);
    c.support(0, 0.02, 0, w - 0.08, 0.61, d - 0.05, "#837c70");
    c.box(0, h / 2, 0, w - 0.18, h, d - 2.36, finish);
    const bays = 2 * Math.round(w / 7),
      pitch = (w - 0.48) / bays;
    for (const s of [-1, 1]) {
      const front = s * side;
      c.box(s * (edge - 0.13), h / 2, 0, 0.28, h, d, lime);
      for (let j = 0; j <= bays; j++) {
        const u = (j - bays / 2) * pitch;
        c.box(u, h / 2, front - s * 0.61, j % 3 ? 0.16 : 0.29, h, 1.25, lime);
      }
      for (let j = 0; j < floors; j++) {
        const y = j * story;
        c.box(0, y + 0.17, front - s * 0.58, w, 0.22, 1.43, sill);
        c.box(s * (edge + 0.02), y + 1.8, 0, 0.09, 1.82, 1.47, glass);
        c.box(s * (edge + 0.069), y + 1.76, 0, 0.06, 0.064, 1.53, sill);
        for (let k = 0; k < bays; k++) {
          if (!j && s > 0 && Math.abs(k + 0.5 - bays / 2) < 1.01) continue;
          const u = (k + 0.5 - bays / 2) * pitch,
            v = front - s * 1.12;
          c.box(u, y + 1.57, v, pitch * 0.74, 2.29, 0.19, (k + j + n) % 4 ? glass : "#536567");
          c.box(u, y + 1.56, v + s * 0.106, 0.064, 2.3, 0.055, lime);
          c.box(u, y + 0.55, front - s * 0.02, pitch - 0.16, 0.63, 0.17, j ? finish : "#817e77");
          c.box(u, y + 1.24, front - s * 0.06, pitch, 0.083, 0.092, iron);
          c.box(u, y + 1.04, front - s * 0.06, 0.057, 0.39, 0.062, iron);
          if ((k + 3 * j + n) % 5 === 0) {
            c.box(u - 0.68, y + 2.54, v + s * 0.31, 0.82, 0.53, 0.49, "#d4d4c5");
            c.box(u - 0.68, y + 2.54, v + s * 0.56, 0.51, 0.36, 0.04, "#868c86");
          }
        }
      }
    }
    c.box(0, 1.63, side - 0.15, 4.49, 2.98, 1.99, "#746c61");
    c.box(0, 1.63, side + 0.86, 3.84, 2.67, 0.12, "#2f454c");
    c.box(0, 2.94, side + 0.92, 3, 0.6, 0.24, "#374642");
    c.box(0, 3.22, side + 1.01, 5.21, 0.26, 2.53, lime);
    for (const s of [-1, 1]) {
      c.box(s * 0.11, 1.45, side + 0.96, 0.04, 0.62, 0.05, "#c8b393");
      c.box(s * 1.26, 1.59, side + 0.93, 0.081, 2.65, 0.07, sill);
    }
    c.rooftop = true;
    c.box(0, h + 0.11, 0, w + 0.34, 0.25, d + 0.48, lime);
    if (n === 8 || n === 18) {
      c.box(0, h + 0.25, 0, w - 0.28, 0.16, d - 0.17, "#978f86");
      for (const s of [-1, 1]) {
        c.box(0, h + 0.49, s * side, w, 0.58, 0.17, sill);
        c.box(s * edge, h + 0.49, 0, 0.17, 0.58, d, sill);
      }
    } else {
      const rise = 1.96,
        run = side + 0.23;
      for (const s of [-1, 1]) {
        c.box(
          0,
          h + rise / 2 + 0.35,
          (s * run) / 2,
          w + 0.22,
          0.23,
          Math.hypot(run, rise),
          n <= 5 ? "#bb6343" : "#a45740",
          0,
          0,
          s * Math.atan2(rise, run),
        );
        // Stepped party wall under the pitch and its projecting verge.
        for (let k = 0; k < 8; k++) {
          c.box(
            s * edge,
            h + 0.36 + (rise * (k + 0.5)) / 8,
            0,
            0.24,
            rise / 8 + 0.02,
            2 * run * (1 - k / 8),
            lime,
          );
        }
        for (const face of [-1, 1])
          c.box(
            face * edge,
            h + rise / 2 + 0.51,
            (s * run) / 2,
            0.39,
            0.22,
            Math.hypot(run, rise) + 0.18,
            lime,
            0,
            0,
            s * Math.atan2(rise, run),
          );
      }
      c.box(0, h + rise + 0.4, 0, w + 0.65, 0.28, 0.38, "#99452f");
    }
  });
  for (const {
    number,
    sign,
    lot: [x, z, t, w, d],
    origin,
  } of galleries) {
    c.place(x, z, t);
    c.base = heightAt(origin[0], origin[1]);
    c.rooftop = false;
    const count = number === 8 ? 5 : number <= 10 ? 6 : 7;
    const whiteCourt = isHaiyun2015(number);
    // Keep the passage under the cross-wing usable, even on narrow courts.
    for (const s of [-1, 1]) {
      const v = s * (d / 2 - 1.6);
      if (whiteCourt) {
        // The return has a white ventilated wall beside the open passage.
        // Build the voids instead of printing black squares on the surface.
        const face = "#eceee9";
        const z = s * (d / 2 - 0.91);
        c.solid(0, z, w, 1.82, 3.21, true);
        c.support(0, 0.54, z, w, 1.16, 1.82, face);
        c.box(0, 2.88, z, w, 0.72, 1.82, face);
        const mid = s * (d / 2 - 1.696);
        const n = Math.floor((w - 0.54) / 0.48);
        const bay = (w - 0.54) / n;
        for (const edge of [-1, 1]) c.box(edge * (w / 2 - 0.135), 1.82, z, 0.27, 1.4, 1.82, face);
        for (let k = 0; k <= 3; k++) c.box(0, 1.21 + k * 0.405, mid, w, 0.19, 0.185, face);
        for (let k = 1; k < n; k++) c.box(bay * (k - n / 2), 1.82, mid, 0.236, 1.4, 0.185, face);
        // Sliding grille parked along the jambs. The photograph does not
        // determine its precise orientation or the open position.
        if (sign < 0) {
          const u = -w / 2 + 0.27;
          const leaf = s * (d / 2 - 2.4);
          for (let i = -4; i <= 4; i++) c.box(u, 1.49, leaf + i * 0.143, 0.061, 2.81, 0.035, iron);
          for (const y of [0.18, 1.19, 2.8]) c.box(u, y, leaf, 0.074, 0.07, 1.24, iron);
          c.solid(u, leaf, 0.11, 1.24, 2.91, true);
        }
      } else {
        c.support(0, 1.57, v, w, 3.28, 0.51, "#b8a38a");
        c.solid(0, v, w, 0.51, 3.21, true);
      }
    }
    for (let j = 1; j < count; j++) {
      const y = j * 3.22;
      c.box(0, y + 0.1, 0, w, 0.28, d + 0.27, whiteCourt ? "#f0eee8" : sill);
      for (const s of [-1, 1]) {
        c.box(
          s * (w / 2 - 0.09),
          y + 0.69,
          0,
          0.18,
          0.94,
          d,
          whiteCourt ? "#92999d" : number <= 5 ? "#c7ad92" : lime,
        );
        c.box(s * (w / 2 - 0.09), y + 1.31, 0, 0.13, 0.088, d, iron);
        for (let k = 0; k <= 4; k++)
          c.box(s * (w / 2 - 0.18), y + 1.65, ((k - 2) * d) / 4, 0.26, 3.22, 0.26, lime);
      }
    }
    c.rooftop = true;
    c.box(0, count * 3.22 + 0.16, 0, w + 0.34, 0.28, d + 0.22, lime);
    c.box(0, count * 3.22 + 0.33, 0, w, 0.11, d, whiteCourt ? "#93938a" : "#967966");
  }
  c.place(ox, oz, axis);
  c.lot = lot;
  c.rooftop = rooftop;
  c.base = base;
}
