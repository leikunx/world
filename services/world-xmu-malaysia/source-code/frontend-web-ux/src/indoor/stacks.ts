import { Layout, halfTurn as H, quarterTurn as Q, range } from "./layout";

// Original branching ink illustration used on the backlit reading wall.
// Only its type, size and location are inferred from the reference.
export function lineStudy(r: Layout, x: number, y: number, z: number) {
  function branch(px: number, py: number, angle: number, len: number, depth: number) {
    const dx = Math.cos(angle) * len,
      dy = Math.sin(angle) * len * 0.69;
    const width = 0.0037 + depth * 0.0016;
    if (Math.abs(px + dx - x) > 2.446 || Math.abs(py + dy - y) > 1.201) return;
    r.box(
      "graphiteBlue",
      px + dx / 2,
      py + dy / 2,
      z,
      Math.hypot(dx, dy) + 0.004,
      width,
      0.006,
      0,
      0,
      Math.atan2(dy, dx),
    );
    if (depth) {
      const bend = 0.309 + 0.071 * (depth % 4);
      branch(px + dx, py + dy, angle - bend, len * 0.749, depth - 1);
      branch(px + dx, py + dy, angle + bend, len * 0.752, depth - 1);
    } else {
      r.oval("navy", px + dx, py + dy, z, 0.065, 0.019, 0.008, 0, 0, angle);
    }
  }
  for (let i = 0; i < 7; i++) branch(x, y - 0.414, 0.142 + i * 0.471, 0.552 + (i % 3) * 0.067, 5);
  branch(x, y - 0.422, -Q, 0.334, 3);
}

// Double-sided shelving. Both faces use the same set of steel uprights and
// one collision envelope, with open gaps between the runs of books.
export function stack(
  r: Layout,
  x: number,
  z: number,
  length: number,
  height: number,
  yaw = 0,
  dark = false,
  label = "",
  seed = 0,
  white = false,
) {
  const tint = dark ? "charcoal" : "ivory",
    end = dark ? "merbau" : white ? "ivory" : "veneer";
  const width = dark ? 0.548 : 0.603,
    bays = Math.max(1, Math.round(length / 0.946));
  const tiers = Math.round((height - 0.081) / 0.362);
  const span = (length - 0.108) / bays,
    rise = (height - 0.105) / tiers;
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, width + 0.022, length, 0, false, height);
    r.box(tint, 0, 0.044, 0, width - 0.057, 0.088, length - 0.081);
    r.box(end, 0, height - 0.016, 0, width + 0.012, 0.032, length + 0.012);
    range(bays + 1, span, (v) => {
      r.box(tint, 0, height * 0.5, v, 0.078, height, 0.048);
      for (const side of [-1, 1])
        r.box(tint, side * 0.174, height * 0.5, v, 0.024, height - 0.054, 0.029);
    });
    for (let j = 0; j < tiers; j++) {
      const y = 0.08 + j * rise;
      r.box(tint, 0, y, 0, width - 0.009, 0.022, length - 0.094);
      range(bays, span, (v, i) => {
        for (const s of [-1, 1]) {
          const k = (i * 79 + j * 13 + seed * 73 + s * 29 + 315) % 131;
          if (k % 19 < 3) continue;
          const n = (k % 4) + 2;
          const run = (span - 0.079) * (0.4 + (k % 7) * 0.094),
            step = run / n;
          const start = (span - 0.079 - run) * ((k % 5) * 0.25 - 0.5);
          range(n, step, (u, m) => {
            const p = (k * 37 + m * 13) % 61;
            const lift = (rise - 0.037) * (0.62 + (0.34 * p) / 61);
            r.box(
              ["spines", "spinesDark", "spinesWarm", "spinesDark", "spines"][p % 5]!,
              s * (0.147 + (p % 9) * 0.003),
              y + 0.012 + lift * 0.5,
              v + u + start,
              step - 0.005,
              lift,
              0.177 + (0.033 * (p % 4)) / 4,
              s * Q,
            );
          });
        }
      });
    }
    for (const side of [-1, 1]) {
      r.at(0, side * (length - 0.048) * 0.5, side > 0 ? 0 : H, () => {
        if (white) {
          for (const u of [-0.277, 0.277]) r.box("ivory", u, height * 0.5, 0, 0.052, height, 0.048);
          return;
        }
        r.box(end, 0, height * 0.5, 0, width + 0.011, height, 0.048);
        const y = height * 0.67;
        r.box("brass", 0, y, 0.025, width * 0.79, 0.194, 0.009);
        r.box("maple", 0, y, 0.032, width * 0.763, 0.177, 0.011);
        if (label && side === 1) r.sign(label, 0, y, 0.043, width * 0.72, 0.133, 0, "maple");
        else
          range(3, 0.028, (v, i) =>
            r.box("walnut", 0, y + v, 0.041, 0.132 + 0.061 * i, 0.006, 0.005),
          );
        if (dark) {
          r.box("chalk", 0, y - 0.326, 0.031, 0.289, 0.363, 0.009);
          range(11, 0.022, (v, i) =>
            r.box(
              "slate",
              -0.029 + (i % 3) * 0.014,
              y - 0.327 + v,
              0.041,
              0.159 + (i % 4) * 0.014,
              0.005,
              0.004,
            ),
          );
        }
      });
    }
  });
}

// A section of the shallow wall display, facing +Z. Upper and lower runs
// have separate opening heights, so a doorway can interrupt the lower run.
export function bookWall(
  r: Layout,
  w: number,
  h: number,
  d = 0.352,
  rows = Math.round(h / 0.428),
  lit = false,
) {
  const n = Math.max(1, Math.round(w / 0.897)),
    dx = (w - 0.03) / n,
    dy = (h - 0.03) / rows;
  r.barrier(0, 0, w, d, 0, false, h);
  r.box("walnut", 0, h / 2, -d / 2 + 0.012, w, h, 0.024);
  range(n + 1, dx, (x) => r.box("veneer", x, h / 2, 0, 0.03, h, d));
  range(rows + 1, dy, (v) => r.box("oak", 0, v + h / 2, 0, w, 0.03, d));
  range(n, dx, (x, i) => {
    for (let j = 0; j < rows; j++) {
      const k = (i * 37 + j * 19) % 53,
        y = 0.031 + dy * j;
      if (k % 9 === 2) continue;
      const count = 2 + (k % 4);
      const step = (dx - 0.072) / count;
      range(count, step, (u, m) => {
        const seed = (k * 13 + m * 23) % 59;
        if (seed % 13 === 4) return;
        const lift = (dy - 0.046) * (0.518 + 0.469 * (seed / 59));
        r.box(
          ["spines", "spinesDark", "spinesWarm", "spines"][seed % 4]!,
          x + u,
          y + lift * 0.5,
          d * 0.105,
          step - 0.007,
          lift,
          0.64 * d,
        );
      });
    }
  });
  if (lit) r.box("warm", 0, h - 0.046, d / 2 - 0.023, w, 0.032, 0.059);
}
