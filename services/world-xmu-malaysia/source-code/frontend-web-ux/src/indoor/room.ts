import { Layout, range, quarterTurn, halfTurn } from "./layout";
export type Side = "front" | "back" | "right" | "left";
export function edge(r: Layout, side: Side, make: (span: number) => void) {
  const w = r.width,
    d = r.depth;
  switch (side) {
    case "front":
      return r.at(0, -d / 2, 0, () => make(w));
    case "back":
      return r.at(0, d / 2, halfTurn, () => make(w));
    case "left":
      return r.at(-w / 2, 0, quarterTurn, () => make(d));
    case "right":
      return r.at(w / 2, 0, -quarterTurn, () => make(d));
  }
}
export function wall(r: Layout, w: number, finish = "chalk", h = r.height) {
  r.solid(finish, 0, h / 2, -0.062, w + 0.12, h, 0.124);
  r.box("base", 0, 0.049, 0.009, w, 0.098, 0.019);
}
export function panel(r: Layout, w: number, wood = "oak", board = false, h = 1.03) {
  r.solid(wood, 0, h / 2, 0.021, w, h, 0.042);
  r.box("walnut", 0, h, 0.029, w, 0.018, 0.035);
  if (board) r.box("sage", 0, (h + 2.42) / 2, 0.02, w, 2.42 - h, 0.034);
}
export function windowWall(r: Layout, w: number, h = r.height, bottom = 0.55, grid = true) {
  if (bottom > 0.005) r.solid("chalk", 0, bottom / 2, -0.04, w, bottom, 0.093);
  r.barrier(0, 0, w, 0.082, 0, false, h, bottom);
  const n = Math.max(1, Math.round(w / 1.15)),
    span = w / n;
  const clear = h - bottom - 0.17;
  r.box("day", 0, bottom + clear / 2, -0.062, w, clear, 0.02);
  range(n + 1, span, (u) => r.box("iron", u, (h + bottom) / 2, 0, 0.056, h - bottom, 0.104));
  if (grid)
    range(n, span, (u, i) => {
      if (i % 5 === 0) r.box("steel", u, (h + bottom) / 2, -0.019, 0.022, h - bottom - 0.1, 0.027);
      // Silhouettes on the far side of the glass, part of the local study only.
      const height = clear * (0.15 + 0.09 * (i % 3));
      r.box("haze", u, bottom + height / 2, -0.047, span, height, 0.008);
      range(3, 0.27, (x) =>
        r.box("far", u + x, bottom + height * 0.59, -0.042, 0.133, height * 0.47, 0.008),
      );
    });
  for (const y of [bottom, bottom + 0.54 * clear, h - 0.17])
    r.box("iron", 0, y, 0, w, 0.055, 0.102);
  if (bottom > 0.005) r.box("putty", 0, bottom, 0.032, w, 0.064, 0.164);
  r.box("chalk", 0, h - 0.075, -0.01, w, 0.15, 0.114);
}
// Mullioned transparent partition. Open spans have their own two jambs,
// no collider or glass is generated in the gap.
export function glass(
  r: Layout,
  x: number,
  z: number,
  w: number,
  h = r.height,
  yaw = 0,
  motif = false,
  finish = "iron",
) {
  if (w < 0.02) return;
  r.at(x, z, yaw, () => {
    r.solid("glass", 0, h / 2, 0, w, h, 0.016);
    const n = Math.max(1, Math.round(w / 1.27));
    range(n + 1, w / n, (u) => r.box(finish, u, h / 2, 0, 0.043, h, 0.07));
    for (const y of [0.035, Math.min(2.31, h - 0.034), h - 0.04])
      r.box(finish, 0, y, 0, w, 0.064, 0.068);
    if (motif)
      range(Math.max(1, Math.floor(w / 0.188)), 0.184, (u, i) => {
        for (const j of [-1, 0, 1]) {
          if (i % 4 === 2 && j) continue;
          r.box("frost", u, 1.226 + j * 0.174, 0.012, 0.117, 0.117, 0.004, 0, 0, Math.PI / 4);
        }
      });
  });
}
export function pull(r: Layout, x: number, z: number, yaw = 0) {
  r.at(x, z, yaw, () => {
    for (const side of [-1, 1]) {
      r.round("chrome", 0, 1.094, side * 0.069, 0.025, 0.539);
      for (const y of [0.878, 1.312]) r.box("chrome", 0, y, side * 0.041, 0.023, 0.025, 0.082);
    }
  });
}
export function ceiling(
  r: Layout,
  w: number,
  d: number,
  h: number,
  style: "plain" | "grid" | "oak" | "fins" | "dark" = "plain",
) {
  const fins = style === "oak" || style === "fins";
  r.box(
    fins ? "slat" : style === "dark" ? "charcoal" : style === "grid" ? "grille" : "chalk",
    0,
    h + 0.05,
    0,
    w + 0.16,
    0.1,
    d + 0.16,
  );
  if (fins)
    range(Math.round(w / 0.122), 0.122, (u) =>
      r.box(style === "oak" ? "oak" : "putty", u, h - 0.038, 0, 0.069, 0.08, d),
    );
  const nx = Math.max(1, Math.round(w / 2.92)),
    nz = Math.max(1, Math.round(d / 2.94));
  range(nx, w / nx, (x) =>
    range(nz, d / nz, (z) => {
      const bw = style === "grid" ? 0.59 : style === "dark" ? 0.048 : 0.101;
      const length = style === "grid" ? 0.59 : Math.min(2.26, (d / nz) * 0.75);
      const y = h - (fins ? 0.087 : 0.026);
      r.box("steel", x, y, z, bw + 0.045, 0.043, length + 0.082);
      r.box(style === "oak" ? "warm" : "lamp", x, y - 0.021, z, bw, 0.016, length);
    }),
  );
}
export function room(
  r: Layout,
  surface = "tile",
  top: Parameters<typeof ceiling>[4] = "plain",
  skip: Side[] = [],
  finish = "chalk",
) {
  r.floor(surface, 0, 0, r.width, r.depth);
  for (const s of ["front", "right", "left", "back"] as const)
    if (!skip.includes(s)) edge(r, s, (w) => wall(r, w, finish));
  ceiling(r, r.width, r.depth, r.height, top);
}
export function wallLight(r: Layout, x: number, y: number, z: number, yaw = 0) {
  r.at(x, z, yaw, () => {
    r.box("chrome", 0, y - 0.09, 0.114, 0.031, 0.047, 0.239);
    r.round("warm", 0, y, 0.197, 0.232, 0.216);
    r.round("brass", 0, y + 0.115, 0.197, 0.239, 0.009);
    r.round("brass", 0, y - 0.115, 0.197, 0.239, 0.009);
  });
}
