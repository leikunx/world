import { type Layout, range, quarterTurn as Q, halfTurn as H } from "./layout";
import { monitor } from "./furniture";
import { roundSeat } from "./studio-fixtures";

export type CounterOptions = {
  face?: string;
  top?: string;
  upper?: "glass" | "solid" | "shelf";
  ends?: number;
  shelving?: number;
  seats?: number;
  seat?: string;
  objects?: number;
  screen?: boolean;
};
export function locker(
  r: Layout,
  x: number,
  z: number,
  span: number,
  yaw = 0,
  face = "putty",
  top = false,
) {
  r.at(x, z, yaw, () => {
    const n = Math.max(2, Math.round(span / 0.468)),
      w = span / n;
    const h = top ? 0.869 : 2.243,
      depth = top ? 0.362 : 0.535,
      base = top ? 1.618 : 0;
    r.solid("chalk", 0, base + h * 0.5, 0, span, h, depth);
    range(n, w, (u, i) => {
      const v = depth * 0.5;
      r.box(face, u, base + h * 0.5, v + 0.005, w - 0.014, h - 0.026, 0.03);
      r.box("screen", u, base + h * 0.609, v + 0.024, w - 0.106, h * 0.645, 0.018);
      r.box(
        "chrome",
        u + (i % 2 ? -1 : 1) * (w / 2 - 0.031),
        base + h * (top ? 0.216 : 0.481),
        v + 0.036,
        0.016,
        0.159,
        0.022,
      );
      r.box("glass", u, base + h * 0.61, v + 0.037, w - 0.122, h * 0.623, 0.007);
      if (!top) r.box("base", u, base + 0.436, v + 0.026, w - 0.112, 0.017, 0.013);
    });
  });
}
// Simplified display props. No readable papers, branding or machine functions.
export function detail(r: Layout, x: number, z: number, v: number, y = 0.921, angle = 0) {
  r.at(
    x,
    z,
    angle,
    () => {
      const f = ["chalk", "base", "steel", "graphite", "porcelainWhite"][v % 5]!;
      if (v % 7 === 0) {
        range(4, 0.053, (u) => r.box(f, 0, 0.078 + u, 0, 0.423, 0.029, 0.367));
        for (const s of [-1, 1]) r.box("steel", 0.198 * s, 0.115, 0.14, 0.018, 0.215, 0.02);
        return;
      }
      const h = 0.158 + 0.074 * (v % 4);
      r.box(f, 0, h * 0.5, 0, 0.364, h, 0.312);
      r.box(v % 2 ? "iron" : "screen", 0, h * 0.579, 0.163, 0.257, h * 0.438, 0.018);
      if (v % 3) {
        range(4, 0.032, (u, i) =>
          r.box(i === v % 4 ? "azure" : "chrome", 0.05 + u, h * 0.152, 0.164, 0.021, 0.017, 0.009),
        );
        r.box("silver", -0.119, h * 0.159, 0.159, 0.052, 0.017, 0.012);
      } else {
        range(6, 0.039, (u) => r.box("iron", u, h + 0.013, 0, 0.014, 0.013, 0.252));
      }
    },
    y,
  );
}
export function island(
  r: Layout,
  x: number,
  z: number,
  len: number,
  yaw: number,
  options: CounterOptions = {},
) {
  const {
    face = "putty",
    top = "black",
    upper,
    shelving = 0,
    seats = 0,
    seat = "cobalt",
    ends = 2,
    objects = 0,
    screen = false,
  } = options;
  r.at(x, z, yaw, () => {
    const d = ends === 1 ? 0.729 : 1.461,
      n = Math.max(2, Math.round(len / 0.562)),
      gap = (len - 0.046) / n;
    r.barrier(0, 0, len, d, 0, false, 0.929);
    r.box("slate", 0, 0.059, 0, len - 0.118, 0.118, d - 0.094);
    r.box("chalk", 0, 0.47, 0, len - 0.025, 0.803, d - 0.045);
    r.box(top, 0, 0.889, 0, len, 0.057, d);
    for (const side of ends === 1 ? [1] : [-1, 1]) {
      r.at(0, 0, side === 1 ? 0 : H, () => {
        const v = d / 2 - 0.016;
        range(n, gap, (u, i) => {
          const split = (i % 5 === 0 || i % 5 === 1) && n > 4;
          const w = gap - 0.026;
          const num = split ? 3 : 1;
          const a = 0.745 / num;
          range(num, a, (offset) => {
            r.box(face, u, 0.476 + offset, v, w, a - 0.012, 0.028);
            const sign = i % 2 ? -1 : 1;
            r.box(
              "silver",
              u + (split ? 0 : sign * w * 0.413),
              0.485 + offset + a * 0.272,
              v + 0.03,
              split ? 0.167 : 0.016,
              split ? 0.019 : 0.115,
              0.024,
            );
          });
        });
        range(seats, len / Math.max(1, seats), (u, i) =>
          roundSeat(r, u, d * 0.5 + 0.217 + (i % 3) * 0.057, seat),
        );
        if (screen) r.at(len * 0.298, 0, 0, () => monitor(r, 0, d * 0.5 - 0.415), 0.156);
        range(objects, (len - 0.467) / Math.max(1, objects), (u, i) => {
          if (screen && Math.abs(u - len * 0.298) < 0.591) return;
          detail(
            r,
            u,
            d * 0.5 - 0.257 + (i % 3) * 0.032,
            (i * 17 + Math.ceil(len * 31) + (side === 1 ? 2 : 5)) % 19,
            0.921,
            ((i % 3) - 1) * 0.077,
          );
        });
      });
    }
    if (upper === "glass") locker(r, 0, -0.159, len, 0, face, true);
    if (upper === "solid") {
      const w = len / n;
      r.solid("chalk", 0, 1.986, -0.153, len, 0.852, 0.354);
      range(n, w, (u) => {
        r.box(face, u, 1.994, 0.034, w - 0.019, 0.826, 0.031);
        r.box("chrome", u - w * 0.309, 1.692, 0.057, 0.021, 0.164, 0.014);
      });
    }
    const tiers = upper === "shelf" ? 2 : shelving;
    if (tiers) {
      const z = ends === 1 ? -0.146 : 0;
      const span = Math.ceil(len / 1.716);
      const step = (len - 0.087) / span;
      range(span + 1, step, (u) => {
        for (const s of [-1, 1]) r.box("chalk", u, 1.387, z + 0.166 * s, 0.056, 0.951, 0.042);
      });
      for (let j = 0; j < tiers; j++) {
        const h = 1.773 - (tiers - 1 - j) * 0.383;
        r.box("ivory", 0, h, z, len, 0.047, 0.415);
        for (const s of [-1, 1]) r.box("steel", 0, h + 0.021, z + s * 0.195, len, 0.048, 0.015);
        range(span, step, (u) => {
          r.box("base", u, h + 0.039, z, step * 0.361, 0.056, 0.266);
          r.box("chalk", u - step * 0.277, h + 0.093, z, 0.164, 0.143, 0.237);
        });
      }
    }
  });
}
export function panelBench(r: Layout, x: number, z: number, w: number, yaw = 0, monitorOn = true) {
  r.at(x, z, yaw, () => {
    island(r, 0, 0, w, 0, { face: "base", top: "chalk", ends: 1, seats: 2 });
    r.box("slate", 0, 1.32, -0.255, w - 0.061, 0.848, 0.184);
    range(3, (w - 0.061) / 3, (u, i) => {
      r.box("putty", u, 1.324, -0.164, (w - 0.074) / 3 - 0.013, 0.783, 0.044);
      range(4, 0.071, (v, j) =>
        range(5, 0.068, (s, k) => {
          const tint = (i + j + k) % 7 === 0 ? "scarlet" : (j + k) % 5 === 0 ? "steel" : "iron";
          r.round(tint, u + v, 1.429 + s, -0.133, 0.021, 0.029, Q);
        }),
      );
      r.box(i !== 1 ? "base" : "screen", u, 1.147, -0.13, 0.278, 0.107, 0.024);
    });
    if (monitorOn) r.at(0, 0.134, 0, () => monitor(r, 0, -0.043), 0.155);
  });
}
export function pendant(r: Layout, x: number, z: number, y = 1.734, yaw = 0) {
  const h = r.height - y;
  r.at(x, z, yaw, () => {
    r.round("base", 0, y + h * 0.5, 0, 0.073, h);
    r.round("silver", 0, y + 0.183, 0, 0.109, 0.192);
    r.oval("chalk", 0, y + 0.069, 0, 0.421, 0.207, 0.421);
    r.round("putty", 0, y + 0.025, 0, 0.418, 0.069);
    r.round("steel", 0, y - 0.013, 0, 0.37, 0.024);
  });
}
