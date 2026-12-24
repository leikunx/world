import { Layout, range, quarterTurn } from "./layout";

// Front is +Z. Chairs at positive Z face the working surface at local -Z.
export function chair(
  r: Layout,
  x: number,
  z: number,
  yaw = 0,
  fabric = "graphite",
  frame = "chrome",
  wheels = false,
) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0.015, 0.475, 0.495, 0, false, 0.93);
    if (wheels) {
      r.round(frame, 0, 0.255, 0, 0.071, 0.34);
      range(5, (Math.PI * 2) / 5, (a) =>
        r.at(0, 0, a, () => {
          r.box(frame, 0, 0.105, 0.14, 0.042, 0.038, 0.27, 0, 0.09);
          r.round("rubber", 0, 0.043, 0.259, 0.079, 0.044, 0, quarterTurn);
        }),
      );
    } else {
      for (const side of [-1, 1]) {
        r.box(frame, side * 0.191, 0.222, 0.196, 0.026, 0.408, 0.028, 0, -0.075);
        r.box(frame, side * 0.191, 0.219, -0.182, 0.026, 0.408, 0.028, 0, 0.083);
        for (const end of [-1, 1])
          r.box("rubber", side * 0.191, 0.021, end * 0.205, 0.034, 0.042, 0.035);
      }
    }
    r.box(fabric, 0, 0.45, 0, 0.459, 0.062, 0.413);
    r.oval(fabric, 0, 0.467, -0.012, 0.486, 0.079, 0.458);
    for (const side of [-1, 1])
      r.box(frame, side * 0.207, 0.623, 0.198, 0.023, 0.421, 0.026, 0, 0.12);
    if (fabric === "graphite") {
      r.box("mesh", 0, 0.825, 0.222, 0.431, 0.33, 0.007, 0, 0.132);
      r.oval(fabric, 0, 0.659, 0.21, 0.47, 0.144, 0.073);
      r.oval("rubber", 0, 0.998, 0.249, 0.499, 0.051, 0.064);
      for (const s of [-1, 1]) {
        r.box("rubber", s * 0.222, 0.807, 0.219, 0.039, 0.392, 0.041, 0, 0.132);
        if (wheels) {
          r.round("chrome", s * 0.241, 0.54, 0.072, 0.038, 0.269, 0, -s * 0.17);
          r.oval("rubber", s * 0.256, 0.675, 0.038, 0.059, 0.058, 0.247);
        }
      }
    } else {
      r.box(fabric, 0, 0.743, 0.225, 0.451, 0.347, 0.045, 0, 0.114);
      r.oval(fabric, 0, 0.903, 0.244, 0.46, 0.082, 0.05);
    }
  });
}

export function desk(
  r: Layout,
  x: number,
  z: number,
  w: number,
  d = 0.68,
  finish = "birch",
  yaw = 0,
  panel = false,
) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, w, d, 0, false, 0.762);
    r.box(finish, 0, 0.736, 0, w, 0.052, d);
    r.box("steel", 0, 0.679, 0, w - 0.122, 0.061, 0.056);
    for (const side of [-1, 1]) {
      const u = side * (w / 2 - 0.062);
      if (panel) {
        r.box("silver", u, 0.367, 0, 0.069, 0.69, d - 0.1);
        r.box("steel", u, 0.052, 0, 0.115, 0.069, d + 0.012);
      } else
        for (const sign of [-1, 1]) {
          r.box("ivory", u, 0.379, sign * (d / 2 - 0.063), 0.048, 0.689, 0.048);
          r.box("graphite", u, 0.019, sign * (d / 2 - 0.063), 0.041, 0.038, 0.041);
        }
    }
    if (panel) {
      r.box("silver", 0, 0.441, -d / 2 + 0.069, w - 0.166, 0.417, 0.019);
      for (let i = 1; i < 4; i++)
        r.box("steel", 0, 0.235 + 0.09 * i, -d / 2 + 0.081, w - 0.208, 0.009, 0.004);
    }
  });
}

export function monitor(r: Layout, x: number, z: number, yaw = 0) {
  r.at(x, z, yaw, () => {
    r.box("rubber", 0, 0.779, 0, 0.255, 0.025, 0.17);
    r.box("graphite", 0, 0.91, 0, 0.052, 0.28, 0.04);
    r.box("rubber", 0, 1.065, 0, 0.54, 0.34, 0.055, 0, -0.077);
    r.box("screen", 0, 1.069, 0.029, 0.512, 0.304, 0.009, 0, -0.077);
    r.box("slate", 0, 0.776, 0.218, 0.374, 0.025, 0.144, 0, -0.054);
    range(5, 0.024, (v) => r.box("rubber", 0, 0.793, 0.212 + v, 0.354, 0.006, 0.019));
    r.oval("rubber", 0.259, 0.792, 0.212, 0.066, 0.043, 0.107);
  });
}

export function table(r: Layout, x: number, z: number, dia = 1.25, finish = "ivory", h = 0.77) {
  r.barrier(x, z, dia, dia, 0, true, h);
  r.round("steel", x, 0.028, z, dia * 0.49, 0.056);
  r.round("silver", x, h / 2, z, 0.117, h - 0.05);
  r.round("silver", x, h - 0.074, z, dia * 0.35, 0.058);
  r.round(finish, x, h - 0.027, z, dia, 0.054);
}

// Solid bottom units, open square cubbies, and tall library stacks.
const covers = [
  "#44697c",
  "#b7bfc0",
  "#734942",
  "#e2d9c0",
  "#b99640",
  "#dcccab",
  "#32535d",
  "#708188",
  "#e0d8ca",
  "#8d463c",
  "#c4ac86",
  "#505463",
  "#dedad2",
];
export function shelf(
  r: Layout,
  x: number,
  z: number,
  w: number,
  h: number,
  cols: number,
  rows: number,
  finish = "oak",
  books = false,
  yaw = 0,
  depth = 0.36,
) {
  r.at(x, z, yaw, () => {
    const t = 0.026,
      stepX = (w - t) / cols,
      stepY = (h - t) / rows;
    r.barrier(0, 0, w, depth, 0, false, h);
    r.box(finish, 0, h / 2, -depth / 2 + 0.016, w, h, 0.032);
    range(cols + 1, stepX, (u) => r.box(finish, u, h / 2, 0, t, h, depth));
    range(rows + 1, stepY, (v) => r.box(finish, 0, v + h / 2, 0, w, t, depth));
    if (books)
      range(cols, stepX, (u, i) => {
        for (let j = 0; j < rows; j++) {
          const count = Math.floor((stepX - 0.066) / 0.067);
          range(count, 0.067, (xx, k) => {
            const s = (k * 37 + i * 13 + j * 23 + Math.round(Math.abs(x * 61 + z * 26))) % 193;
            const length = (stepY - 0.046) * (0.68 + (0.32 * ((s * 31) % 89)) / 89);
            if (s % 23 < 3) return;
            r.box(
              covers[s % covers.length]!,
              u + xx,
              j * stepY + t + length / 2,
              0.031 + (s % 8) * 0.003,
              0.061,
              length,
              depth * 0.65,
            );
          });
        }
      });
  });
}
export function lowCupboard(
  r: Layout,
  x: number,
  z: number,
  w: number,
  h = 0.811,
  d = 0.56,
  finish = "oak",
  yaw = 0,
) {
  r.at(x, z, yaw, () => {
    r.solid(finish, 0, h / 2, 0, w, h, d);
    r.box("putty", 0, h - 0.021, 0, w + 0.044, 0.052, d + 0.052);
    r.box("slate", 0, 0.04, d / 2, w, 0.076, 0.009);
    const n = Math.max(1, Math.round(w / 0.48));
    range(n, w / n, (u, i) => {
      r.box(finish, u, h / 2 + 0.025, d / 2, w / n - 0.01, h - 0.121, 0.012);
      r.box("chrome", u + (i % 2 ? -0.1 : 0.1), h - 0.139, d / 2 + 0.021, 0.104, 0.019, 0.023);
    });
  });
}
export function lounge(
  r: Layout,
  x: number,
  z: number,
  w: number,
  finish: string,
  yaw = 0,
  back = true,
) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, w, 0.745, 0, false, back ? 0.914 : 0.43);
    range(2, w - 0.18, (u) =>
      range(2, 0.57, (v) => r.box("graphite", u, 0.09, v, 0.049, 0.18, 0.048)),
    );
    r.box(finish, 0, 0.297, 0, w, 0.256, 0.727);
    range(Math.max(1, Math.round(w / 0.68)), w / Math.max(1, Math.round(w / 0.68)), (u) => {
      const span = w / Math.max(1, Math.round(w / 0.68)) - 0.014;
      r.box(finish, u, 0.437, 0, span, 0.097, 0.708);
      if (back) r.box(finish, u, 0.723, -0.295, span, 0.545, 0.164, 0, -0.09);
    });
  });
}
export function plant(r: Layout, x: number, z: number, height = 1.4) {
  r.barrier(x, z, 0.49, 0.49, 0, true, height);
  r.round("terracotta", x, 0.216, z, 0.408, 0.423);
  r.round("earth", x, 0.433, z, 0.383, 0.015);
  r.round("walnut", x, height * 0.48, z, 0.04, height * 0.58);
  for (let k = 0; k < 16; k++)
    r.at(x, z, k * 2.4, () => {
      r.oval(
        k % 2 ? "leaf" : "sprout",
        0,
        height * (0.53 + 0.023 * k),
        0.16,
        0.146,
        height * 0.36,
        0.053,
        0,
        0.94 - 0.04 * k,
      );
    });
}
