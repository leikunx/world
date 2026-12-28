import { facade, type Builder, type Facade, pi } from "./kit";
import { label } from "./materials";
import { clockCase } from "./clock-case-plan";
import { clockGallery as g, galleryLevel as base } from "./clock-gallery-plan";
import { clockPlanters } from "./clock-planters";

// The indoor photograph shows vertical carved slips and slanted document
// cases. Paint the grain and cut marks, never a facsimile of an unknown text.
function carving() {
  return label(896, 192, (p, w, h) => {
    p.fillStyle = "#2c1a12";
    p.fillRect(0, 0, w, h);
    for (let i = 0; i < 48; i++) {
      const x = 2 + i * 18.6;
      const grain = p.createLinearGradient(x, 0, x + 17, 0);
      grain.addColorStop(0, "#342015");
      grain.addColorStop(0.16, i % 3 ? "#79533a" : "#845c40");
      grain.addColorStop(0.38, "#60402c");
      grain.addColorStop(0.96, "#3b241a");
      p.fillStyle = grain;
      p.fillRect(x, 2, 17, h - 4);
      for (let j = 0; j < 11 - (i % 7 === 0 ? 3 : 0); j++) {
        const y = 10 + 15 * j;
        for (let k = 0; k < 4; k++) {
          p.strokeStyle = k % 2 ? "#ba9153" : "#d2b374";
          p.lineWidth = 1.05;
          p.beginPath();
          p.moveTo(x + 4 + ((i + 7 * j + 3 * k) % 7), y + k * 2);
          p.lineTo(x + 5 + ((13 * i + 2 * j + 5 * k) % 8), y + 3 + ((k * 9 + i) % 8));
          p.stroke();
        }
      }
    }
  });
}
function documents() {
  return label(896, 96, (p, w, h) => {
    p.fillStyle = "#e3d9c1";
    p.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {
      const x = 7 + 63 * i;
      p.fillStyle = "#a07b64";
      p.fillRect(x, 8, 52, 3);
      p.fillStyle = i % 3 === 1 ? "#998f7d" : "#75766d";
      p.fillRect(x, 15, i % 2 ? 34 : 52, i % 2 ? 22 : 28);
      for (let j = 0; j < 9; j++) {
        p.fillStyle = "#807869";
        p.fillRect(x, 48 + j * 4, 50 - ((i * 3 + j * 2) % 11), 1);
      }
    }
  });
}

function cabinets(b: Builder, f: Facade) {
  const x = g.wallX,
    y = base,
    z = g.wallZ;
  const frame = 0x914a32;
  const { supports, leg, foot, lid } = clockCase;
  f("block", 0xece5d6, 0, y, 0, g.wallWidth, g.ceiling - y, 0.28);
  f("block", 0x64412d, 0, y + 1.44, 0.18, 3.47, 1.14, 0.09);
  if (typeof document !== "undefined") {
    const carved = carving();
    f("block", 0xffffff, 0, y + 1.475, 0.231, 3.4, 1.07, 0.016, carved);
    for (const side of [-1, 1])
      f("block", 0xc9ac82, 2.02 * side, y + 1.47, 0.186, 0.37, 1.1, 0.074, carved);
  }
  for (const u of supports) {
    f("block", frame, u, y, leg.x, leg.width, leg.height, leg.depth);
    f("block", 0x62341e, u, y, foot.x, foot.width, foot.height, foot.depth);
    f("block", 0xad6846, u, y + 0.09, 0.725, 0.64, 0.53, 0.021);
  }
  // The case is lower at the visitor edge. Local Y tilts towards the wall,
  // local Z faces east and up. Keep the papers just underneath the glass.
  const { tilt } = lid;
  const plate = (
    offset: number,
    depth: number,
    width: number,
    height: number,
    tint: number,
    finish: Parameters<Builder["add"]>[9],
    u = 0,
  ) =>
    b.add(
      "block",
      tint,
      x + lid.x + offset * Math.cos(tilt),
      y + lid.y - height / 2 - offset * Math.sin(tilt),
      z - u,
      width,
      height,
      depth,
      pi / 2,
      finish,
      tilt,
    );
  plate(0, lid.depth, lid.width, lid.height, frame, "plain");
  if (typeof document !== "undefined") plate(0.059, 0.011, 4.8, 0.662, 0xffffff, documents());
  plate(0.08, 0.015, 4.81, 0.68, 0xb7d6e3, "clear");
  for (let i = 0; i < 8; i++) plate(0.08, 0.04, 0.053, 0.756, 0x833b2d, "plain", (i - 3.5) * 0.692);
}

// A seated bronze study with a folded robe and a hand scroll. The face
// deliberately stays generic. Positions are local to the low stone base.
function figure(b: Builder) {
  const x = g.bronzeX,
    z = g.bronzeZ;
  const f = facade(b, x, z, pi / 2);
  const patina = 0x66533c,
    shadow = 0x443829,
    light = 0x887254;
  const cast = (u: number, v: number, y: number, w: number, h: number, d: number, color = patina) =>
    f("bead", color, u, base + y - h / 2, v, w, h, d, "bronze");
  const fold = (a: number[], c: number[], radius: number, color = patina, depth = radius) => {
    const at = (q: number[]) => [x + q[1]!, base + q[2]!, z - q[0]!];
    b.beam("bead", color, at(a), at(c), radius, depth, "bronze");
  };
  // The stone under the seat is mostly hidden. Keep it inside the pot ring.
  f("column", 0x7c7064, 0, base, 0, 1.1, 0.14, 0.86, "stone");
  f("block", shadow, 0, base + 0.13, -0.108, 0.75, 0.54, 0.56, "bronze");
  cast(0, -0.13, 1, 0.75, 0.91, 0.51);
  cast(0, -0.17, 1.26, 0.78, 0.285, 0.38);
  cast(0, -0.119, 1.39, 0.215, 0.21, 0.216, shadow);
  cast(0, -0.095, 1.58, 0.286, 0.371, 0.316);
  cast(0, -0.032, 1.5, 0.236, 0.244, 0.265);
  cast(0, 0.094, 1.551, 0.049, 0.112, 0.066, light);
  cast(0, 0.063, 1.402, 0.142, 0.164, 0.096, shadow);
  cast(0, 0.042, 1.727, 0.205, 0.043, 0.133, light);
  cast(0, 0.025, 0.742, 0.852, 0.37, 0.83);
  for (const side of [-1, 1]) {
    cast(side * 0.138, -0.073, 1.548, 0.05, 0.103, 0.062);
    cast(side * 0.061, 0.065, 1.591, 0.087, 0.026, 0.028, light);
    cast(side * 0.059, 0.065, 1.566, 0.068, 0.018, 0.021, shadow);
    cast(side * 0.048, 0.089, 1.491, 0.104, 0.036, 0.035, shadow);
    fold([side * 0.29, -0.16, 1.31], [side * 0.446, -0.086, 0.826], 0.283);
    fold([side * 0.423, -0.061, 0.911], [side * 0.347, 0.281, 0.859], 0.223);
    cast(side * 0.406, -0.063, 0.911, 0.232, 0.24, 0.216);
    cast(side * 0.375, 0.188, 0.839, 0.221, 0.173, 0.224, shadow);
    const wrist = side > 0 ? 0.237 : 0.345;
    cast(side * wrist, 0.312, 0.875, 0.151, 0.123, 0.165, light);
    fold([side * 0.2, 0.34, 0.813], [side * 0.245, 0.395, 0.14], 0.358);
    cast(side * 0.218, 0.375, 0.199, 0.21, 0.112, 0.332, shadow);
    fold([side * 0.092, -0.014, 1.395], [side * 0.268, 0.117, 1.016], 0.037, light);
    for (let k = 0; k < 3; k++) {
      const y = 0.773 - k * 0.116;
      fold([side * 0.361, 0.42, y], [0, 0.486, y - 0.16], 0.04, light, 0.049);
    }
  }
  b.beam(
    "column",
    light,
    [x + 0.34, base + 0.898, z - 0.303],
    [x + 0.315, base + 0.872, z + 0.133],
    0.082,
    0.082,
    "bronze",
  );
  clockPlanters(b);
  for (let i = 0; i < 22; i++) {
    const a = (i * pi) / 11;
    for (let k = 0; k < 2; k++) {
      const t = a + (k * pi) / 22;
      f(
        "block",
        0xf2eee2,
        0.78 * Math.cos(t),
        base + 0.013,
        0.651 * Math.sin(t),
        0.051,
        0.156,
        0.044,
      );
    }
  }
}
export function clockExhibit(b: Builder) {
  cabinets(b, facade(b, g.wallX, g.wallZ, pi / 2));
  figure(b);
}
