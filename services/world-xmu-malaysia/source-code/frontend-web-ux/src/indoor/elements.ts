import { Layout, range, quarterTurn as Q, halfTurn as H } from "./layout";
import { glass, pull, ceiling, wall, windowWall } from "./room";

export function bands(
  r: Layout,
  finish: string,
  x: number,
  y: number,
  z: number,
  radius: number,
  width: number,
  height: number,
  start = 0,
  end = H * 2,
  segments = 48,
) {
  const step = (end - start) / segments;
  for (let i = 0; i < segments; i++) {
    const a = start + step * (i + 0.5);
    r.box(
      finish,
      x + radius * Math.sin(a),
      y,
      z + radius * Math.cos(a),
      2 * (radius + width * 0.44) * Math.tan(step / 2),
      height,
      width,
      a,
    );
  }
}
// A hall, visible through an independent glazed bay in this room.
export function hall(r: Layout, x: number, z: number, w: number, d: number, yaw = 0, h = r.height) {
  r.at(x, z, yaw, () => {
    r.floor("tile", 0, 0, w, d);
    ceiling(r, w, d, h, "fins");
    for (const s of [-1, 1]) r.at((s * w) / 2, 0, -s * Q, () => wall(r, d, "chalk", h));
    r.at(0, -d / 2, 0, () => windowWall(r, w, h, 0.18));
  });
}

function honeycomb(r: Layout, x: number, w: number) {
  const n = Math.floor(w / 0.231);
  range(n, 0.231, (u, i) => {
    for (let j = 0; j < 3; j++) {
      const py = 1.02 + 0.244 * j + (i % 2) * 0.122;
      if (j === 2 && i % 2 === 1) continue;
      if ((i + j) % 4 === 0) {
        range(4, 0.046, (v) =>
          r.box("frost", x + u, py + v, 0.014, 0.217 - Math.abs(v) * 0.8, 0.046, 0.005),
        );
      } else
        for (let k = 0; k < 6; k++) {
          const a = (k * H) / 3;
          r.box(
            "frost",
            x + u + 0.098 * Math.sin(a),
            py + 0.098 * Math.cos(a),
            0.014,
            0.118,
            0.017,
            0.005,
            0,
            0,
            -a,
          );
        }
    }
  });
}
export function partition(
  r: Layout,
  w: number,
  door: number,
  gap = 1.85,
  open = true,
  h = r.height,
  motif = false,
) {
  for (const s of [-1, 1]) {
    const span = w / 2 - door * s - gap / 2;
    if (span > 0.02) {
      const midpoint = door + (s * (gap + span)) / 2;
      glass(r, midpoint, 0, span, h, 0, false);
      if (motif) honeycomb(r, midpoint, span);
    }
    const width = gap / 2 - 0.035;
    r.at(door + s * (gap / 2 - 0.017), 0, open ? -s * 1.48 : 0, () => {
      glass(r, (-s * width) / 2, 0, width, 2.316);
      if (motif) honeycomb(r, (-s * width) / 2, width);
      pull(r, -s * (width - 0.098), 0);
    });
  }
  r.box("iron", door, 2.35, 0, gap, 0.062, 0.075);
  if (h > 2.4) r.box("glass", door, (h + 2.38) / 2, 0, gap, h - 2.38, 0.017);
}

export function leafDoor(
  r: Layout,
  x: number,
  z: number,
  yaw = 0,
  finish = "birch",
  width = 1.02,
  exit = false,
) {
  r.at(x, z, yaw, () => {
    r.solid(finish, 0, 1.105, 0, width, 2.21, 0.072);
    for (const side of [-1, 1]) r.box("base", side * width * 0.5, 1.125, 0.023, 0.059, 2.25, 0.127);
    r.box("base", 0, 2.24, 0.023, width + 0.058, 0.077, 0.129);
    r.box("steel", width * 0.4, 1, 0.058, 0.045, 0.231, 0.026);
    r.box("chrome", width * 0.4 - 0.061, 1.03, 0.086, 0.16, 0.026, 0.042);
    r.box("silver", 0, 0.064, 0.041, width - 0.058, 0.128, 0.012);
    if (exit) r.sign("KELUAR", 0, 2.42, 0.055, 0.532, 0.167, 0, "teal");
  });
}

// Secondary arcade behind an interior window. The voussoirs, parapet and
// tree crowns are separate depth planes, visible on a lateral walk.
export function arcade(r: Layout, w: number, height = r.height, arches = Math.round(w / 2.6)) {
  glass(r, 0, 0, w, height);
  r.box("day", 0, height * 0.54, -3.4, w + 16, height * 1.8, 0.05);
  r.box("chalk", 0, height + 0.06, -1.68, w, 0.15, 3.45);
  r.box("putty", 0, 0.06, -1.45, w, 0.16, 2.95);
  r.box("chalk", 0, 0.338, -2.04, w, 0.64, 0.28);
  const pitch = w / arches;
  const radius = Math.min((pitch - 0.34) * 0.5, 0.96);
  const y = height - radius - 0.35;
  range(arches, pitch, (u, i) => {
    for (const sign of [-1, 1]) {
      const colWidth = (pitch - 2 * radius) / 2;
      r.box("ivory", u + sign * (radius + colWidth / 2), height / 2, -2.09, colWidth, height, 0.31);
      r.box("putty", u + sign * (radius + 0.07), y, -2.053, 0.199, 0.119, 0.372);
      const crown = 0.685 + ((i * 7) % 5) * 0.21 + sign * 0.138;
      r.oval("#73966d", u + sign * 0.403, crown * 0.69, -2.846, 1.38, crown, 0.909);
      for (let j = 0; j < 13; j++) {
        const angle = (i * 5 + j * 7) * 2.4;
        const f = ["#79996d", "#9fbb82", "#719567", "#b4c68b", "#83ab78"][(i + j) % 5]!;
        r.oval(
          f,
          u + sign * 0.394 + Math.cos(angle) * 0.494,
          crown + Math.sin(angle) * 0.19,
          -2.754 - j * 0.023,
          0.336 + Math.cos(angle) * 0.143,
          0.452,
          0.453,
          0,
          0,
          angle,
        );
      }
    }
    range(27, (radius * 2) / 27, (dx) => {
      const h = height - y - Math.sqrt(Math.max(0, radius ** 2 - dx * dx));
      r.box("ivory", u + dx, height - h * 0.5, -2.08, (radius * 2) / 27 + 0.002, h, 0.298);
    });
    for (let j = 0; j < 24; j++) {
      const a = ((j + 0.5) * H) / 24;
      r.box(
        "putty",
        u + radius * Math.cos(a),
        y + radius * Math.sin(a),
        -2.077,
        0.082,
        radius * 0.139,
        0.365,
        0,
        0,
        a,
      );
    }
  });
}
export function drapes(r: Layout, x: number, z: number, width: number, height = r.height, yaw = 0) {
  r.at(x, z, yaw, () => {
    range(17, width / 17, (u, i) => {
      const lean = Math.atan((u * 0.69) / height);
      r.box(
        "curtain",
        u * 0.61,
        height * 0.542,
        (i % 2) * 0.059,
        0.077 + width / 17,
        (height * 0.921) / Math.cos(lean),
        0.062,
        0,
        0,
        -lean,
      );
    });
    r.box("walnut", 0, 0.659, 0.059, width * 0.56, 0.086, 0.116);
  });
}
export function speaker(r: Layout, x: number, y: number, z: number, yaw = 0) {
  r.at(x, z, yaw, () => {
    r.box("black", 0, y, 0, 0.295, 0.446, 0.196);
    r.round("graphite", 0, y - 0.047, 0.104, 0.227, 0.022, Q);
    r.round("black", 0, y - 0.047, 0.122, 0.106, 0.02, Q);
    r.round("steel", 0, y + 0.125, 0.105, 0.058, 0.018, Q);
  });
}
export function projector(r: Layout, x: number, z: number, yaw = 0, y = r.height - 0.34) {
  r.at(x, z, yaw, () => {
    r.round("silver", 0, (r.height + y) / 2, 0, 0.04, r.height - y);
    r.box("ivory", 0, y, 0, 0.402, 0.138, 0.271);
    r.round("graphite", 0.096, y, -0.136, 0.097, 0.074, Q);
    r.round("teal", 0.096, y, -0.179, 0.062, 0.017, Q);
    range(11, 0.014, (u) => r.box("black", u - 0.073, y, -0.139, 0.006, 0.084, 0.006));
  });
}

export function printer(r: Layout, x: number, z: number, yaw = 0) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 0.65, 0.68, 0, false, 1.24);
    r.box("putty", 0, 0.408, 0, 0.645, 0.795, 0.644);
    range(4, 0.155, (v) => {
      r.box("silver", 0, 0.392 + v, 0.325, 0.616, 0.143, 0.012);
      r.box("iron", 0, 0.431 + v, 0.338, 0.226, 0.018, 0.012);
    });
    r.box("rubber", 0, 0.837, 0, 0.66, 0.123, 0.654);
    r.box("graphite", 0, 0.967, -0.083, 0.62, 0.174, 0.47);
    r.box("chalk", 0, 1.08, -0.011, 0.661, 0.078, 0.622);
    r.box("steel", -0.074, 1.165, -0.052, 0.454, 0.121, 0.42);
    r.box("graphite", 0.148, 1.042, 0.325, 0.31, 0.154, 0.058, 0, -0.596);
    r.box("screen", 0.146, 1.06, 0.354, 0.241, 0.117, 0.008, 0, -0.596);
    r.box("lamp", 0.278, 1.01, 0.388, 0.013, 0.013, 0.014);
  });
}

export function bucket(r: Layout, x: number, z: number, yaw = 0, f = "denim") {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 0.67, 0.69, 0, true, 0.864);
    range(4, Q, (a) =>
      r.box("chrome", 0.141 * Math.sin(a), 0.052, 0.141 * Math.cos(a), 0.037, 0.032, 0.293, a),
    );
    r.round("chrome", 0, 0.236, 0, 0.053, 0.35);
    r.oval(f, 0, 0.424, 0, 0.67, 0.155, 0.642);
    r.oval(f, 0, 0.694, 0.216, 0.63, 0.573, 0.19, 0, 0.3);
    for (const s of [-1, 1])
      r.oval(f, s * 0.278, 0.54, 0.096, 0.14, 0.331, 0.469, 0, 0.211, -s * 0.32);
  });
}
export function barstool(r: Layout, x: number, z: number, yaw = 0) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 0.475, 0.483, 0, false, 1.163);
    for (const s of [-1, 1]) {
      r.box("iron", s * 0.2, 0.025, 0, 0.025, 0.028, 0.463);
      for (const t of [-1, 1])
        r.box("iron", s * 0.2, 0.396, t * 0.189, 0.023, 0.744, 0.023, 0, -t * 0.063);
    }
    r.box("chrome", 0, 0.275, -0.201, 0.427, 0.025, 0.024);
    r.oval("graphite", 0, 0.782, 0, 0.491, 0.078, 0.47);
    r.box("black", 0, 0.921, 0.195, 0.459, 0.271, 0.054, 0, 0.16);
    r.oval("black", 0, 1.062, 0.217, 0.456, 0.147, 0.07);
  });
}
