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
  // The archived green balconies are continuous across the ground floor.
  // Put the recessed door at the new landing and support the number plates
  // on the existing lintels on the other wings.
  c.rooftop = false;
  residencePlan.forEach(([x, z, yaw, width, depth], i) => {
    c.place(x, z, yaw);
    c.base = heightAt(x, z);
    const v = depth / 2;
    c.box(0, 3.03, v + 1.1, 3.32, 0.84, 0.46, "#374642");
    if (isHaiyun2015(apartmentNumbers[i]!)) {
      c.solid(0, 0, width, depth, haiyun2015Height, true);
      // The white gridded balcony face looks away from the inner arcade.
      c.place(x, z, yaw + Math.PI);
      haiyunBalconies(c, width, depth, 3.22, true);
      return;
    }
    if (i !== 0) return;
    c.box(0, 1.51, v + 0.76, 4.46, 3.01, 0.45, "#ced0c4");
    c.box(0, 1.44, v + 1.019, 3.98, 2.64, 0.11, "#2d4750");
    c.box(0, 3.44, v + 1.25, 5.32, 0.18, 2.03, lime);
    c.box(0, 3.55, v + 1.25, 5.4, 0.064, 2.12, "#828d89");
    for (const s of [-1, 1]) {
      for (const u of [0.025, 1.16, 2]) c.box(s * u, 1.4, v + 1.11, 0.071, 2.4, 0.091, "#7d9390");
      c.box(s * 0.129, 1.35, v + 1.212, 0.042, 0.67, 0.088, "#c3b193");
      c.box(s * 1.55, 1.43, v + 1.103, 0.66, 0.046, 0.066, "#b7bcc0");
      c.box(s * 1.95, 3.31, v + 1.86, 0.33, 0.07, 0.14, "#fff4d7");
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
