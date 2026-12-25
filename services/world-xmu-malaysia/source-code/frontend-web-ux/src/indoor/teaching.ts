import { Layout, range, quarterTurn as Q } from "./layout";
import { glass, pull, windowWall } from "./room";
import { leafDoor } from "./elements";

// Teaching-room fixtures. All placement is relative to the occupied floor.
export function board(r: Layout, x: number, z: number, w: number, h = 1.27, y = 1.643, yaw = 0) {
  r.at(x, z, yaw, () => {
    r.box("silver", 0, y, 0, w, h, 0.053);
    r.box("ivory", 0, y, 0.029, w - 0.048, h - 0.046, 0.019);
    r.box("chrome", 0, y - h / 2, 0.06, w - 0.062, 0.021, 0.115);
    for (const s of [-1, 1]) {
      r.box("iron", s * (w / 2 - 0.05), y + h / 2 - 0.048, 0.042, 0.064, 0.051, 0.011);
      r.round(s > 0 ? "denim" : "brick", s * 0.166, y - h / 2 + 0.023, 0.083, 0.019, 0.113, 0, Q);
    }
  });
}
export function portableBoard(r: Layout, x: number, z: number, yaw = 0) {
  r.at(x, z, yaw, () => {
    board(r, 0, 0, 1.784, 1.006, 1.432);
    r.barrier(0, 0, 1.786, 0.576, 0, false, 1.95);
    for (const u of [-0.764, 0.764]) {
      r.box("chrome", u, 0.843, 0, 0.043, 1.547, 0.05);
      r.box("chrome", u, 0.089, 0, 0.064, 0.033, 0.538);
      for (const s of [-1, 1]) r.round("rubber", u, 0.041, s * 0.238, 0.081, 0.031, 0, Q);
    }
  });
}
export function display(
  r: Layout,
  x: number,
  y: number,
  z: number,
  w: number,
  yaw = 0,
  suspend = false,
) {
  const h = w * 0.5625;
  r.at(x, z, yaw, () => {
    if (suspend) {
      r.round("iron", 0, (r.height + y) / 2, -0.173, 0.054, r.height - y);
      r.box("iron", 0, y, -0.104, 0.279, 0.185, 0.163);
    }
    r.solid("rubber", 0, y, 0, w, h, 0.081);
    r.box("blueDisplay", 0, y, 0.044, w - 0.062, h - 0.052, 0.012);
    r.box("day", w * 0.397, y - h * 0.475, 0.046, 0.016, 0.008, 0.008);
  });
}

export function lectern(
  r: Layout,
  x: number,
  z: number,
  wood = "oak",
  trim = "walnut",
  wide = 0.957,
) {
  r.at(x, z, 0, () => {
    r.barrier(0, 0, wide, 0.614, 0, false, 1.155);
    r.box(trim, 0, 0.05, 0, wide * 0.896, 0.1, 0.565);
    r.box(wood, 0, 0.538, 0, wide * 0.747, 0.927, 0.483);
    r.box(trim, 0, 0.558, 0.244, wide * 0.628, 0.856, 0.023);
    r.box(wood, 0, 1.047, 0, wide, 0.085, 0.608, 0, -0.108);
    r.box(wood, 0, 1.071, 0.294, wide, 0.137, 0.042);
    r.box("iron", 0.221, 1.135, -0.161, 0.202, 0.021, 0.152);
    r.round("black", 0.223, 1.243, -0.181, 0.013, 0.244, 0.241);
    r.round("graphite", 0.223, 1.384, -0.179, 0.028, 0.117, -1.074);
  });
}
export function stage(
  r: Layout,
  x: number,
  z: number,
  w: number,
  d: number,
  tint: string,
  h = 0.169,
) {
  r.floor(tint, x, z, w, d, h);
  r.box(tint, x, h * 0.42, z, w, h * 0.84, d);
  r.box("chrome", x, h - 0.019, z + d / 2, w, 0.029, 0.017);
  return h;
}

// Long banks of folding seats with shared metal runners and backrests.
export function bench(r: Layout, x: number, z: number, n: number, tint = "birch", slatted = false) {
  r.at(x, z, 0, () => {
    const step = 0.572,
      w = n * step;
    r.barrier(0, 0, w, 0.798, 0, false, 0.979);
    if (!slatted) r.box(tint, 0, 0.749, -0.247, w, 0.045, 0.381);
    r.box("steel", 0, 0.41, 0.101, w - 0.038, 0.078, 0.081);
    range(n, step, (u, i) => {
      r.box(tint, u, 0.452, 0.124, step - 0.026, 0.045, 0.336);
      r.box(tint, u, 0.727, 0.334, step - 0.031, 0.376, 0.036, 0, 0.112);
      r.box("silver", u, 0.913, 0.354, step, 0.033, 0.05);
      if (slatted) {
        // The front writing panel folds down around its side pivots.
        r.box(tint, u, 0.469, -0.181, step - 0.038, 0.356, 0.036, 0, 0.081);
        r.box("silver", u, 0.652, -0.167, step - 0.031, 0.024, 0.051);
        r.round("steel", u - 0.265, 0.557, -0.167, 0.082, 0.054, 0, Math.PI / 2);
        r.box("silver", u - 0.26, 0.634, -0.108, 0.041, 0.051, 0.158, 0, -0.188);
        // VT074 shows a full wood panel at the back. The opposite side
        // has a narrow wood strip above four silver slats and a jointed arm.
        range(4, 0.061, (dy) => {
          r.box("silver", u, 0.672 + dy, 0.299 + dy * 0.112, 0.505, 0.046, 0.033, 0, 0.112);
        });
        r.box("oak", u, 0.842, 0.312, 0.508, 0.096, 0.023, 0, 0.112);
        r.box("steel", u - 0.261, 0.635, 0.108, 0.048, 0.038, 0.359);
        r.box("silver", u - 0.261, 0.661, 0.118, 0.051, 0.018, 0.383);
        r.box("silver", u - 0.261, 0.561, 0.046, 0.041, 0.184, 0.042, 0, -0.25);
        r.round("silver", u - 0.262, 0.54, 0.251, 0.089, 0.059, 0, Math.PI / 2);
      }
      r.box("steel", u - step / 2 + 0.017, 0.625, 0.325, 0.034, 0.613, 0.058, 0, 0.112);
      if (i % 2 === 0 || i === n - 1) {
        r.box("steel", u, 0.024, 0.036, 0.081, 0.048, 0.614);
        r.box("steel", u, 0.257, 0.038, 0.065, 0.454, 0.092, 0, 0.146);
        if (slatted) r.box("steel", u, 0.453, -0.077, 0.052, 0.284, 0.047, 0, -0.828);
        else r.box("steel", u, 0.561, -0.107, 0.052, 0.408, 0.047, 0, -0.853);
      }
    });
    r.box("steel", w / 2 - 0.011, 0.625, 0.325, 0.031, 0.613, 0.057, 0, 0.112);
  });
}

export function pleats(
  r: Layout,
  x: number,
  z: number,
  width: number,
  finish: string,
  yaw = 0,
  tied = false,
  h = r.height,
) {
  r.at(x, z, yaw, () => {
    const n = Math.ceil(width / 0.065),
      step = width / n;
    r.box("steel", 0, h - 0.032, 0, width + 0.06, 0.064, 0.115);
    const knot = tied ? 0.908 : 0.112;
    range(n, step, (u, i) => {
      const inset = 0.032 * Math.sin(i * 1.7);
      const gap = tied ? 0.78 : 0.06,
        lower = u * (1 - gap);
      const dy = h - 0.047 - knot;
      r.box(
        finish,
        (u + lower) * 0.5,
        (h + knot - 0.047) * 0.5,
        inset,
        step * 1.21,
        Math.hypot(dy, u - lower),
        0.081,
        0,
        0,
        -Math.atan2(u - lower, dy),
      );
      if (tied)
        r.box(
          finish,
          lower * 1.24,
          knot * 0.54,
          inset,
          step * 0.69,
          knot * 0.96,
          0.087,
          0,
          0,
          Math.atan2(lower * 0.48, knot),
        );
    });
    if (tied) r.box("brass", 0, knot, 0.042, width * 0.24, 0.079, 0.121);
    r.barrier(0, 0, tied ? width * 0.51 : width, 0.103, 0, false, h);
  });
}

export function brightWindows(r: Layout, w: number, n: number, green = false) {
  windowWall(r, w, r.height, 0.084, false);
  range(n, w / n, (u, i) => {
    const span = w / n;
    r.box("terracotta", u, 1.654, -0.034, span * 0.949, 0.246, 0.013);
    r.box("ivory", u, 1.294, -0.035, span * 0.925, 0.513, 0.01);
    range(4, span / 5, (v) => r.box("haze", u + v, 1.27, -0.023, span / 9, 0.344, 0.005));
    range(7, span / 7, (v, j) => {
      const k = (i * 7 + j * 31) % 19;
      r.oval(
        k % 3 === 0 ? "sprout" : "leaf",
        u + v,
        0.543 + k * 0.026,
        -0.016,
        span / 4,
        0.882 + 0.314 * Math.sin(k),
        0.017,
      );
    });
  });
  range(n + 1, w / n, (u) =>
    pleats(
      r,
      u,
      0.148,
      Math.min(1.65, (w / n) * 0.811),
      green ? "greenCurtain" : "tanCurtain",
      0,
      true,
    ),
  );
}

export function glazedDoor(r: Layout, x: number, z: number, yaw = 0, w = 1.691) {
  r.at(x, z, yaw, () => {
    r.box("sage", 0, 1.263, -0.041, w, 2.53, 0.077);
    glass(r, 0, 0.029, w, 2.531);
    pull(r, -0.082, 0.067);
    pull(r, 0.082, 0.067);
    r.sign("KELUAR", 0, 2.677, 0.063, 0.57, 0.159, 0, "teal");
  });
}
export function sideExit(r: Layout, side: number, z: number) {
  leafDoor(r, side * (r.width * 0.5 - 0.069), z, -side * Q, "putty", 1.069, true);
}
export function pinLights(
  r: Layout,
  z: number,
  count: number,
  pitch: number,
  y = r.height - 0.042,
) {
  range(count, pitch, (x) => {
    r.round("iron", x, y, z, 0.128, 0.044);
    r.round("warm", x, y - 0.023, z, 0.094, 0.013);
  });
}
