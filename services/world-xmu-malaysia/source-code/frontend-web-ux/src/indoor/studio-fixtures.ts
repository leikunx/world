import { Layout, range, quarterTurn as Q, halfTurn as H } from "./layout";
import { windowWall, wall, edge, type Side } from "./room";
import { leafDoor } from "./elements";
import { desk, monitor } from "./furniture";

// Local teaching interiors. The frames are non-functional silhouettes with
// a solid boundary. All dimensions are visual estimates in the local room.
export function soffit(
  r: Layout,
  w = r.width,
  d = r.depth,
  h = r.height,
  style: "panel" | "open" | "strip" = "strip",
) {
  const dark = style === "open";
  r.box(dark ? "charcoal" : "grille", 0, h + 0.05, 0, w + 0.11, 0.1, d + 0.11);
  const nx = Math.max(2, Math.round(w / 2.55));
  const nz = Math.max(2, Math.round(d / 2.79));
  if (dark) {
    range(nx, w / nx, (x) => r.box("iron", x, h - 0.141, 0, 0.132, 0.284, d));
    range(nz, d / nz, (z) => r.box("iron", 0, h - 0.146, z, w, 0.237, 0.113));
    for (const s of [-1, 1]) r.box("terracotta", w * s * 0.287, h - 0.302, 0, 0.26, 0.103, d);
  }
  const lift = h - (dark ? 0.382 : 0.039);
  range(nx, w / nx, (x, i) =>
    range(nz, d / nz, (z, j) => {
      if (i % 3 === 1 && j % 3 === 1) {
        r.box("putty", x, lift, z, 0.918, 0.089, 0.916);
        r.box("vent", x, lift - 0.054, z, 0.737, 0.025, 0.707);
        for (const side of [-1, 1]) {
          r.box("steel", x, lift - 0.064, z + 0.383 * side, 0.749, 0.022, 0.047);
          r.box("steel", x + 0.386 * side, lift - 0.064, z, 0.045, 0.022, 0.736);
        }
        return;
      }
      const width = style === "panel" ? 0.594 : 0.357;
      r.box(dark ? "iron" : "silver", x, lift, z, width + 0.041, 0.067, 1.196);
      r.box("lamp", x, lift - 0.037, z, width, 0.024, 1.126);
      if (!dark)
        range(8, 0.135, (v) => r.box("silver", x, lift - 0.057, z + v, width, 0.026, 0.01));
    }),
  );
}

export function studio(
  id: string,
  w: number,
  d: number,
  windows: Partial<Record<Side, number | ((r: Layout, span: number) => void)>>,
  floor = "sandResin",
  height = 3.569,
  style: Parameters<typeof soffit>[4] = "strip",
) {
  const r = new Layout(id, w, d, height, 1.421);
  r.floor(floor, 0, 0, w, d);
  soffit(r, w, d, height, style);
  for (const s of ["front", "right", "left", "back"] as const) {
    edge(r, s, (span) => {
      const count = windows[s];
      if (typeof count === "function") count(r, span);
      else if (count === undefined) wall(r, span);
      else if (!count) windowWall(r, span, height, 0.046);
      else {
        const module = span / count;
        const ww = Math.min(1.683, module * 0.68);
        range(count, module, (x) => {
          r.at(x, 0, 0, () => {
            windowWall(r, ww, height, 0.417, false);
            for (const y of [height - 0.246, height - 0.412, height - 0.574, height - 0.737])
              r.box("iron", 0, y, 0.053, ww, 0.045, 0.073);
            r.box("iron", 0, height - 0.846, 0.017, ww, 0.128, 0.118);
            for (const side of [-1, 1]) {
              r.box(
                "iron",
                side * ww * 0.485,
                height / 2 + 0.21,
                0.024,
                0.089,
                height - 0.42,
                0.121,
              );
              const filler = (module - ww) * 0.5;
              r.solid(
                "chalk",
                side * (ww + filler) * 0.5,
                height * 0.5,
                -0.062,
                filler + 0.016,
                height,
                0.137,
              );
            }
            r.box("haze", 0, 0.764, -0.039, ww - 0.09, 0.664, 0.012);
            range(5, ww / 5, (u) => r.box("far", u, 0.821, -0.026, ww / 9, 0.369, 0.011));
          });
        });
      }
    });
  }
  return r;
}
export function exitDoor(r: Layout, side: Side, x: number, width = 1.084, double = false) {
  edge(r, side, () => {
    if (double) {
      for (const s of [-1, 1]) leafDoor(r, x + s * width * 0.5, 0.068, 0, "putty", width);
      r.sign("KELUAR", x, 2.426, 0.117, 0.625, 0.163, 0, "teal");
    } else leafDoor(r, x, 0.073, 0, "putty", width, true);
    r.box("silver", x - 0.309, 2.16, 0.144, 0.23, 0.061, 0.05);
    r.box("iron", x - 0.342, 2.192, 0.179, 0.201, 0.019, 0.014, 0, 0, 0.423);
  });
}

export function border(
  r: Layout,
  x: number,
  z: number,
  w: number,
  d: number,
  yaw = 0,
  solid = false,
) {
  r.at(x, z, yaw, () => {
    const f = solid ? "blueTape" : "warningTape";
    for (const s of [-1, 1]) {
      r.box(f, 0, 0.002, s * d * 0.5, w + 0.051, 0.004, 0.051);
      r.box(f, s * w * 0.5, 0.002, 0, d - 0.051, 0.004, 0.051, Q);
    }
  });
}
export function roundSeat(r: Layout, x: number, z: number, colour = "black", h = 0.575) {
  r.barrier(x, z, 0.379, 0.379, 0, true, h);
  r.round(colour, x, h - 0.031, z, 0.356, 0.062);
  r.round("chrome", x, h * 0.584, z, 0.043, h * 0.689);
  r.round("iron", x, h * 0.233, z, 0.071, h * 0.286);
  for (let k = 0; k < 5; k++)
    r.at(x, z, (2 * H * k) / 5, () => {
      r.box("iron", 0, 0.063, 0.116, 0.045, 0.038, 0.251, 0, 0.182);
      r.round("rubber", 0, 0.026, 0.223, 0.05, 0.047);
      r.box("iron", 0, 0.238, 0.138, 0.012, 0.015, 0.272);
      range(3, 0.417, (a) =>
        r.at(0, 0, a, () => r.box("iron", 0, 0.24, 0.192, 0.083, 0.019, 0.015)),
      );
    });
}

export function metalTable(
  r: Layout,
  x: number,
  z: number,
  w = 1.65,
  yaw = 0,
  pc = false,
  colour = "black",
  stools = 0,
) {
  r.at(x, z, yaw, () => {
    desk(r, 0, 0, w, 0.742, colour);
    for (const s of [-1, 1]) r.box("silver", s * (w / 2 - 0.062), 0.281, 0, 0.041, 0.045, 0.707);
    r.box("steel", 0, 0.289, -0.302, w - 0.111, 0.057, 0.044);
    if (pc) monitor(r, 0.208, -0.143);
    range(stools, 0.647, (u) => roundSeat(r, u, 0.463));
  });
}

export function cart(
  r: Layout,
  x: number,
  z: number,
  yaw = 0,
  accent = "teal",
  high = 1.691,
  open = false,
) {
  r.at(x, z, yaw, () => {
    const w = 1.228,
      d = 0.753;
    r.barrier(0, 0, w, d, 0, false, high);
    const color = open ? "chrome" : accent;
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        r.round("rubber", s * 0.571, 0.057, t * 0.334, 0.106, 0.044, 0, Q);
        const h = t < 0 || open ? high : 0.907;
        r.box("silver", s * 0.572, h * 0.5 + 0.049, t * 0.334, 0.041, h - 0.093, 0.041);
      }
    for (const y of [0.159, 0.907]) {
      r.box(color, 0, y, 0, w, 0.039, d);
      r.box("chrome", 0, y - 0.043, 0.339, w - 0.079, 0.045, 0.035);
    }
    if (!open) {
      r.box(accent, 0.309, 0.539, 0, 0.489, 0.672, d - 0.084);
      r.box("chrome", 0.303, 0.733, 0.351, 0.152, 0.018, 0.022);
      r.box("steel", -0.272, 1.05, 0.033, 0.275, 0.239, 0.247);
      r.box("iron", -0.276, 1.077, 0.163, 0.179, 0.099, 0.018);
      r.box("silver", -0.112, high - 0.047, -0.333, 0.959, 0.042, 0.041);
      for (const a of [-0.503, -0.121, 0.103])
        r.round("steel", a, (high + 0.892) * 0.5, -0.235, 0.028, high - 0.883);
      r.box("ivory", 0.341, 1.264, -0.216, 0.354, 0.532, 0.197);
    } else {
      for (const s of [-1, 1]) {
        r.box("chrome", 0, high - 0.03, s * 0.334, w - 0.089, 0.049, 0.044);
        r.box("chrome", s * 0.572, high - 0.03, 0, 0.043, 0.048, d - 0.039);
        r.round("steel", s * 0.173, high * 0.5, 0, 0.108, high - 0.314);
        r.box("iron", 0, high * 0.594, s * 0.304, w - 0.098, 0.036, 0.034);
      }
      r.box("putty", 0.289, high * 0.631, 0.314, 0.442, 0.58, 0.213);
      r.box("screen", 0.276, high * 0.663, 0.425, 0.314, 0.163, 0.017);
      r.box("black", -0.369, high * 0.702, 0.328, 0.47, 0.322, 0.056);
    }
  });
}
export function cornerCounter(
  r: Layout,
  x: number,
  z: number,
  w: number,
  yaw = 0,
  face = "slate",
  top = "black",
) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, w, 0.717, 0, false, 0.929);
    r.box("iron", 0, 0.411, 0, w - 0.085, 0.816, 0.584);
    r.box(top, 0, 0.881, 0, w, 0.062, 0.703);
    r.box(top, 0, 0.951, -0.319, w, 0.128, 0.067);
    const count = Math.round(w / 0.517),
      span = (w - 0.044) / count;
    range(count, span, (u, i) => {
      r.box(face, u, 0.473, 0.025, span - 0.007, 0.748, 0.596);
      r.box("silver", u + (i % 2 ? -1 : 1) * span * 0.293, 0.696, 0.34, 0.016, 0.146, 0.024);
      r.box("steel", u, 0.746, 0.329, span - 0.022, 0.009, 0.008);
    });
  });
}
export function firePoint(r: Layout, x: number, z: number, yaw = 0) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0.081, 0.221, 0.21, 0, true, 1.309);
    r.round("scarlet", 0, 0.836, 0.103, 0.176, 0.506);
    r.oval("scarlet", 0, 1.083, 0.103, 0.174, 0.106, 0.174);
    r.round("brass", 0, 1.136, 0.103, 0.051, 0.082);
    r.box("iron", -0.041, 1.175, 0.112, 0.127, 0.031, 0.038);
    r.box("scarlet", 0, 1.681, 0.023, 0.264, 0.297, 0.028);
    r.box("ivory", 0, 1.678, 0.045, 0.075, 0.148, 0.014);
    r.box("black", 0.091, 1.038, 0.103, 0.029, 0.277, 0.032, 0, 0, 0.291);
  });
}
