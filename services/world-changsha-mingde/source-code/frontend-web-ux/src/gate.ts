import { laterBend, revisedGround } from "./edition";
import { eastName, gateCouplets, streetDisplay } from "./east-inscription";
import { eastRails } from "./fixtures";
import { guardian } from "./east-lions";
import { type Builder, facade, pi, type Facade } from "./kit";
import { inscription, label } from "./materials";
import { gilt } from "./shuren-finish";
import { towerFront } from "./tower-front";
const ivory = 0xfaf1df,
  tile = 0x646871,
  claret = laterBend ? 0x593d45 : 0x803632,
  vermilion = laterBend ? 0x694950 : 0x9b4839;
const hallBrick = 0xc8896d;
function gateHouse(f: Facade, sign: number) {
  const a = sign * 14.4;
  f("block", 0xbf6248, a, 0, 0, 10.5, 4.6, 6.7, "brick");
  f("coping", ivory, a, 4.47, 0, 11, 0.35, 7.3);
  f("hip", tile, a, 4.8, 0, 11, 0.9, 7.35, "roof");
  f("block", 0xbcafa0, a, 0, 0, 10.6, 0.59, 6.85, "stone");
  f("block", 0xb59e80, a, 0.58, 0, 10.65, 0.09, 6.96);
  f("block", 0x744839, a, 4.36, 0, 10.69, 0.115, 7.02);
  for (const side of [-1, 1])
    for (let j = -1; j <= 1; j++) {
      const x = a + j * 3;
      if (side < 0 && j === 0) {
        f("block", 0x694232, x, 0.09, -3.45, 1.97, 3.36, 0.16);
        f("block", 0x8fabb5, x, 0.32, -3.54, 1.76, 2.99, 0.11, "glass");
        f("block", 0x643522, x, 0.13, -3.62, 0.073, 3.28, 0.065);
        f("block", 0x643522, x, 2.63, -3.62, 1.82, 0.13, 0.071);
        for (const j of [-1, 1])
          f("block", 0xd1ad62, x + j * 0.137, 0.95, -3.69, 0.044, 0.52, 0.069);
        f("coping", ivory, x, 3.47, -3.78, 2.79, 0.189, 1.13);
        continue;
      }
      // The end of each brick lodge has a four-light vent.
      if (side > 0 && j === sign) {
        for (const u of [-0.38, 0.38])
          for (const y of [1.68, 2.51]) {
            f("block", 0x6a382d, x + u, y, 3.37, 0.54, 0.59, 0.11);
            f("block", 0x4c6b74, x + u, y + 0.057, 3.435, 0.44, 0.48, 0.05, "glass");
            f("block", 0xb8a591, x + u, y - 0.043, 3.41, 0.63, 0.062, 0.21);
          }
        continue;
      }
      f("block", 0x4f3029, x, 1.04, side * 3.4, 1.31, 2.57, 0.14);
      f("block", 0x92afbd, x, 1.13, side * 3.47, 1.12, 2.39, 0.05, "glass");
      f("block", ivory, x, 0.96, side * 3.43, 1.52, 0.16, 0.36);
      f("block", 0x734234, x, 1.08, side * 3.51, 0.046, 2.51, 0.06);
      f("block", 0x734234, x, 2.84, side * 3.51, 1.21, 0.07, 0.07);
    }
}
export function entrance(b: Builder) {
  const f = facade(b, 155, -34, pi / 2);
  for (const side of [-1, 1]) {
    gateHouse(f, side);
    guardian(b, side);
    f("block", 0x472526, side * 9.078, 3.41, 1.76, 0.32, 0.21, 0.58);
    f("coping", 0xffedc4, side * 9.043, 3.36, 1.76, 0.34, 0.12, 0.49, "lantern");
    for (const a of [4.93, 8.32]) {
      for (const d of [-1, 1]) {
        const x = side * a,
          z = d * 1.85;
        f("pillar", claret, x, 0, z, 0.94, 8.7, 0.94, "lacquer");
        f("pillar", 0x877a71, x, 0, z, 1.12, 0.46, 1.12, "stone");
        f("coping", 0xb3a18f, x, 0.43, z, 1.17, 0.19, 1.17);
        f("block", laterBend ? 0x63444a : 0xa96146, x, 7.95, z, 1.23, 0.35, 1.25);
        f("cantilever", claret, x, 6.61, z + d * 0.66, 0.96, 0.79, 0.61, "lacquer", (d * pi) / 2);
        f("cantilever", vermilion, x, 7.74, z + d * 0.37, 1.2, 0.69, 0.55, "lacquer", (d * pi) / 2);
        f("block", laterBend ? 0x493139 : 0x64312b, x, 7.6, z, 0.98, 0.09, 0.99);
      }
      f("block", claret, side * a, 6.75, 0, 0.65, 0.89, 5.34);
    }
    f("block", claret, 0, 6.64, side * 1.85, 18.5, 0.72, 0.8, "lacquer");
    f("block", laterBend ? 0x3c2c38 : 0x5e241d, 0, 8.04, side * 1.88, 20, 0.31, 0.52);
    f("block", laterBend ? 0x563e45 : 0x65271e, 0, 6.14, side * 2.37, 10.01, 0.22, 0.48);
    f("block", laterBend ? 0x593e46 : 0x5b231d, 0, 7.46, side * 2.37, 10.13, 0.22, 0.48);
    f("block", laterBend ? 0xe1e3e5 : ivory, 0, 6.35, side * 2.39, 9.67, 1.1, 0.21);
    f("block", claret, 0, 8.95, side * 1.36, 10.1, 1.2, 0.48, "lacquer");
    for (let j = -2; j <= 2; j += 4)
      f(
        "cantilever",
        vermilion,
        j * 2.33,
        9.26,
        side * 1.65,
        0.49,
        0.68,
        0.76,
        "plain",
        (side * pi) / 2,
      );
    f("block", laterBend ? 0x402b32 : 0x59251d, 0, 9.48, side * 1.64, 10.39, 0.109, 0.167);
    for (let j = -4; j <= 4; j++) {
      f(
        "block",
        laterBend ? 0x482f37 : 0x68281e,
        j * 1.053,
        8.99,
        side * 1.606,
        0.03,
        1.014,
        0.045,
      );
      for (const y of [6.16, 7.47])
        f("block", laterBend ? 0x38212a : 0x491e17, j * 1.1, y, side * 2.617, 0.016, 0.185, 0.024);
    }
    for (const h of [6.35, 7.41])
      f("block", laterBend ? 0x5d4245 : 0xd4914c, 0, h, side * 2.51, 9.5, 0.046, 0.025);
  }
  if (laterBend) {
    eastName(f);
    gateCouplets(f);
    approachRails(f);
  } else originalName(f);
  // A fixed display hangs below the name tablet. Its two faces read
  // independently from the street and the forecourt.
  for (const side of [-1, 1]) {
    f("pillar", 0x473936, side * 3, 5.44, 0.24, 0.079, 1.36, 0.079);
    f("block", 0x70534a, side * 3, 5.35, 0.24, 0.172, 0.17, 0.2);
  }
  f("block", 0x312a29, 0, 4.57, 0.24, 8.24, 0.89, 0.19);
  for (const side of [-1, 1]) {
    const display = label(
      1024,
      96,
      (ctx, w, h) => {
        ctx.fillStyle = side === 1 ? "#201e22" : "#251f22";
        ctx.fillRect(0, 0, w, h);
        ctx.font = "bold 72px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#ff4942";
        ctx.shadowColor = "#ff3c27";
        ctx.shadowBlur = 8;
        if (laterBend && side === 1) streetDisplay(ctx, w, h);
        else {
          const text = side === 1 ? "长沙市明德中学" : "坚苦真诚";
          for (const [i, glyph] of [...text].entries())
            ctx.fillText(glyph, w / 2 + (i - (text.length - 1) / 2) * 111, h * 0.54);
        }
        ctx.fillStyle = "#12090745";
        for (let j = 4; j < h; j += 4) ctx.fillRect(0, j, w, 1);
        for (let i = 4; i < w; i += 4) ctx.fillRect(i, 0, 1, h);
      },
      false,
    );
    f(
      "block",
      0xffffff,
      0,
      4.636,
      0.24 + side * 0.11,
      8.09,
      0.76,
      0.05,
      display,
      side === 1 ? 0 : pi,
    );
  }
  // The bronze school sign is on the far right, one bay outside the red couplet.
  // Only the school name is used. Temporary examination banners are omitted.
  const signX = laterBend ? 8.32 : 4.93;
  f("block", 0xb69458, signX, 1.37, 2.342, 0.53, 2.88, 0.052);
  f(
    "block",
    0xffffff,
    signX,
    1.391,
    2.38,
    0.492,
    2.841,
    0.036,
    label(156, 900, (ctx, w) => {
      ctx.fillStyle = "#342824";
      ctx.fillRect(0, 0, w, 900);
      ctx.fillStyle = "#f7d698";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold 71px STKaiti, KaiTi, STSong, serif";
      for (const [i, char] of [..."长沙市"].entries()) ctx.fillText(char, w / 2, 82 + i * 81);
      ctx.font = "bold 122px STKaiti, KaiTi, STSong, serif";
      for (const [i, char] of [..."明德中学"].entries()) ctx.fillText(char, w / 2, 392 + i * 136);
    }),
  );
  for (const sign of [-1, 1]) {
    if (laterBend) {
      if (sign === 1) f("block", 0xe4dbc9, 0, 8.108, 0, 19, 0.198, 5.48);
      for (const u of [1.87, 4.71, 7.84])
        f("block", 0xd9cabc, sign * u, 7.932, 0, 0.14, 0.182, 4.6);
    } else
      for (let n = 0; n < 7; n++) {
        f("block", 0x55251e, sign * (0.43 + n * 0.59), 7.91, 0, 0.08, 0.21, 4.35);
      }
    for (const x of [4.93, 8.32])
      for (let i = 1; i < 6; i++) {
        f(
          "block",
          laterBend ? 0x3c272f : 0x5b2924,
          sign * x,
          i * 1.02 + 0.28,
          2.324,
          0.88,
          0.016,
          0.012,
        );
      }
  }
  f(
    "block",
    0xffffff,
    0,
    6.39,
    -2.54,
    7.3,
    0.99,
    0.06,
    inscription("坚苦真诚", "#75241b", "#ffdfa2", 188),
    pi,
  );
  for (const [y, w, d, h] of [
    [8.4, 21.4, 6.52, 0.96],
    [10.05, 12.01, 4.66, 0.63],
  ] as const) {
    f("block", 0xe6d5bd, 0, y - 0.08, 0, w - 0.16, 0.11, d - 0.16);
    f("block", ivory, 0, y, 0, w, 0.21, d);
    f("hip", tile, 0, y + 0.21, 0, w + 0.16, h, d + 0.22, "roof");
    f("roofRidge", 0x51545d, 0, y + h + 0.17, 0, w * 0.7, 0.19, 0.28);
    for (let j = 0; j < Math.floor(w / 0.3); j++)
      for (const side of [-1, 1])
        f(
          "column",
          0x585b62,
          -w * 0.5 + j * 0.3 + 0.18,
          y + 0.15,
          side * (d / 2 + 0.095),
          0.116,
          0.118,
          0.143,
        );
  }
  // The folded leaves stay inside the original obstruction envelopes.
  // 廊23 shows the control ends inboard, with individual casters below.
  const frame = laterBend ? 0x858a8e : 0xb0a99a;
  const cap = laterBend ? 0xbcc1c4 : 0xd0ba86;
  const brace = laterBend ? 0xa9afb1 : 0xb9ac97;
  for (const side of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const x = side * (2.96 + i * 0.174);
      f("pillar", frame, x, 0.1, 1.35, 0.057, 1.38, 0.18);
      f("block", cap, x, 1.407, 1.35, 0.117, 0.091, 0.25);
      if (laterBend) {
        f("block", 0x4d5155, x, 0.191, 1.35, 0.096, 0.068, 0.241);
        for (const face of [-1, 1]) {
          const wheel = 156.35 + face * 0.125;
          const z = -34 - x;
          b.beam("column", 0x45484b, [wheel - 0.024, 0.163, z], [wheel + 0.024, 0.163, z], 0.119);
          const hub = wheel + face * 0.026;
          b.beam("column", cap, [hub - 0.006, 0.163, z], [hub + 0.006, 0.163, z], 0.053);
        }
      } else f("block", 0x535558, x, 0.12, 1.35, 0.103, 0.136, 0.24);
      if (i === 0) {
        f("pillar", laterBend ? 0x55585a : 0x9c8860, x, 0.12, 1.35, 0.207, 1.42, 0.34);
        f("block", laterBend ? 0xdaddd6 : 0xe4ddc6, x, 0.24, 1.535, 0.137, 1.09, 0.022);
        if (laterBend) f("block", 0xb64633, x, 1.18, 1.55, 0.139, 0.064, 0.017);
      }
      if (i > 0)
        for (const tilt of [-1, 1]) {
          b.beam(
            "column",
            brace,
            [156.493, tilt === 1 ? 0.34 : 1.32, -34 - x],
            [156.493, tilt === 1 ? 1.32 : 0.34, -34 - x + side * 0.174],
            0.035,
          );
        }
    }
}
function originalName(f: Facade) {
  for (const [i, glyph] of [..."明德中学"].entries()) {
    f("block", 0xd4a766, (i - 1.5) * 1.66 - 0.35, 6.36, 2.54, 1.11, 1.08, 0.09);
    f(
      "block",
      0xffffff,
      (i - 1.5) * 1.66 - 0.35,
      6.38,
      2.61,
      1.065,
      1.04,
      0.06,
      inscription(glyph, "#72291e", "#ffe7a3", 204),
    );
  }
  f("block", 0x773426, 3.16, 6.361, 2.54, 0.465, 1.066, 0.117);
  f("block", 0xd8ad64, 3.16, 6.445, 2.604, 0.168, 0.16, 0.018);
  for (const sign of [-1, 1])
    f("rosette", 0xd8ad64, 3.16, 6.91 + sign * 0.14, 2.612, 0.218, 0.211, 0.033);
}

// Freestanding yellow safety rails straddle the east entrance. The posts
// stand behind the walking edge, clear of the two folding gate leaves.
export function approachRails(f: Facade, sign = safetyNotice()) {
  const yellow = 0xf4b52c;
  for (const { x, z, span, depth, top } of eastRails) {
    const centre = -34 - z,
      offset = x - 155;
    for (const i of [-1, 0, 1]) {
      const u = centre + (i * span) / 2;
      f("column", yellow, u, 0.102, offset, 0.104, top - 0.24, 0.104);
      f("bead", yellow, u, top - 0.16, offset, 0.16, 0.16, 0.16);
      f("block", 0x36332d, u, 0.102, offset, 0.127, 0.043, depth);
      f("block", yellow, u, 0.146, offset, 0.104, 0.038, depth - 0.02);
    }
    for (const y of [0.262, 0.82]) {
      f("block", yellow, centre, y, offset, span + 0.12, 0.065, 0.06);
      for (let i = 0; i < 12; i++)
        f(
          "block",
          0x343333,
          centre + span * ((i + 0.5) / 12 - 0.5),
          y - 0.001,
          offset,
          span / 24,
          0.067,
          0.064,
        );
    }
    // The road-facing transfer has a plain metal back on the campus side.
    f("block", yellow, centre, 0.496, offset + 0.056, 0.9, 0.378, 0.054);
    f("block", 0xffffff, centre, 0.51, offset + 0.085, 0.87, 0.35, 0.026, sign);
  }
}
function safetyNotice() {
  return label(320, 128, (ctx, w, h) => {
    ctx.fillStyle = "#efbb33";
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#352d21";
    ctx.font = "bold 51px sans-serif";
    ctx.fillText("校园安全", w / 2, 36);
    ctx.fillText("人人有责", w / 2, 94);
  });
}

// The clock is fixed at 10:58 in this daylight study. Separate applied hour
// markers sit on the cladding, so the face stays visible even in a CAD export.
function clockFace(b: Builder, f: Facade) {
  const y = 19.49,
    iron = 0x2e3134;
  function bar(a: number, start: number, end: number, width: number, offset: number) {
    const point = (t: number) => [79 + offset, y + Math.cos(a) * t, -34 - Math.sin(a) * t];
    b.beam("block", iron, point(start), point(end), width);
  }
  for (let i = 0; i < 12; i++) bar((i * pi) / 6, 0.95, 1.33, 0.158, 5.152);
  bar(((10 + 58 / 60) * pi) / 6, -0.23, 0.78, 0.142, 5.244);
  bar(-pi / 15, -0.17, 1.07, 0.089, 5.324);
  f("curl", iron, 0, y - 0.105, 5.38, 0.215, 0.21, 0.15);
}
const windowColor = 0x879eae;
// Ground arcade along the two sides of the clock. The plaza view shows
// a fanlight over a brick sill. The two open bays and cross routes are inferred.
function fanlight(b: Builder, f: Facade, a: number) {
  const frame = 0xb9b7ac;
  f("block", 0xb36951, a, 0.11, -3.81, 4.43, 0.841, 0.294, "brick");
  f("block", ivory, a, 0.927, -3.81, 4.49, 0.102, 0.393);
  f("block", 0xb1c8c6, a, 1.028, -3.81, 4.25, 1.413, 0.029, "clear");
  f("block", frame, a, 2.396, -3.81, 4.33, 0.093, 0.092);
  f("archband", frame, a, 2.44, -3.81, 4.28, 2.14, 0.093);
  for (let i = -2; i <= 2; i++) {
    f("block", frame, a + i * 0.751, 1.012, -3.81, 0.051, 1.414, 0.068);
    const angle = (i * Math.PI) / 6;
    b.beam(
      "block",
      frame,
      [75.19, 2.44, -34 - a],
      [75.19, 2.44 + 2.092 * Math.cos(angle), -34 - a - 2.092 * Math.sin(angle)],
      0.059,
    );
  }
}

// The east-facing fascia sits behind the stone portal and above the existing
// 6.94 m collision ceiling. Its ends disappear into the vault shoulders.
function towerPorch(f: Facade) {
  const face = -1.05;
  const span = 6.04;
  const soffit = 7.05;
  const stone = 0xd6cebf;
  const rail = 0x625950;
  const plaque = revisedGround
    ? { width: 0.412, height: 0.419, base: 7.206 }
    : { width: 0.473, height: 0.479, base: 7.176 };
  f("block", stone, 0, 7.15, face - 0.32, span, 0.56, 0.64);
  f("block", 0xe7dfd1, 0, 7.083, face, span + 0.05, 0.071, 0.22);
  f("block", 0xaca9a6, 0, soffit, face - 0.67, span, 0.041, 1.56);
  f("block", 0xbebbb2, 0, 7.151, face + 0.003, span, 0.023, 0.03);
  if (revisedGround) {
    // The gray course spans about a quarter of the plaque face in the photos.
    // Set it slightly higher on the fascia to account for the plaques' stand-off.
    const courseHeight = plaque.height * 0.255;
    const courseBottom = plaque.base + plaque.height * 0.61 - courseHeight / 2;
    f("block", 0xacaaa2, 0, courseBottom, face + 0.002, span, courseHeight, 0.01);
  } else f("block", 0xbdb3a3, 0, 7.438, face + 0.002, span, 0.012, 0.01);
  for (let i = -3; i <= 3; i++)
    f("block", 0xc2b8a7, i * 0.84 + 0.27, 7.174, face + 0.003, 0.012, 0.535, 0.009);

  f("block", rail, 0, 7.82, face - 0.052, 4.85, 0.047, 0.046);
  for (let i = -4; i <= 4; i++) f("block", rail, i * 0.58, 7.7, face - 0.052, 0.038, 0.133, 0.039);

  // The front views show gaps of about 1.7 board widths. Keep the four
  // plaque centres aligned with the existing panels below the soffit.
  // Local X increases from the plaza viewer's left.
  for (const [i, glyph] of [..."人树德明"].entries()) {
    const x = (i - 1.5) * 1.11;
    f("block", 0x49261c, x, plaque.base, face + 0.036, plaque.width, plaque.height, 0.076);
    if (typeof document !== "undefined")
      f(
        "block",
        0xffffff,
        x,
        plaque.base + 0.005,
        face + 0.079,
        plaque.width - 0.014,
        plaque.height - 0.012,
        0.014,
        gilt(glyph, revisedGround),
      );
    f("block", 0x56534e, x, 7.014, face - 0.54, 0.342, 0.041, 0.342);
    // Retain the existing pale panel finish. The photo does not establish its function.
    f("block", 0xdbd8cb, x, 7.001, face - 0.54, 0.259, 0.017, 0.259, "lantern");
  }

  if (revisedGround) {
    // The front photo b38cb0528a05 shows five round lights on each side
    // of the strip with four pale rectangular panels.
    f("block", 0x66645e, 0, soffit - 0.02, face - 0.54, span, 0.022, 0.42);
    const rows = [
      { depth: face - 0.22, spacing: 1.13, diameter: 0.134 },
      { depth: face - 1.13, spacing: 0.91, diameter: 0.112 },
    ];
    for (const { depth, spacing, diameter } of rows) {
      for (let i = -2; i <= 2; i++) {
        const x = i * spacing;
        const lens = diameter * 0.78;
        f("column", 0xdedbd2, x, soffit - 0.024, depth, diameter, 0.024, diameter);
        f("column", 0xfff7ea, x, soffit - 0.032, depth, lens, 0.008, lens, "lantern");
      }
    }
  }
}

export function tower(b: Builder) {
  const f = facade(b, 79, -34, pi / 2);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const a = side * (14.8 + j * 5.2);
      f("arch", ivory, a, 0.15, -3.76, 5.21, 5.02, 0.99, "stone");
      if (j % 2 === 0) fanlight(b, f, a);
      f("block", 0xdcd7c9, a, 0.011, -8.64, 5.2, 0.139, 11.37, "gallery");
      f("block", 0xf6efe2, a, 4.888, -9.265, 5.2, 0.28, 10.18);
      f("block", 0xe7e2d5, a - side * 2.6, 4.47, -9.27, 0.396, 0.427, 10.16);
      f("block", 0xb36850, a - side * 2.6, 0.15, -11.85, 0.68, 4.82, 0.82, "brick");
      f("block", 0xc2baaa, a - side * 2.6, 0.094, -11.85, 0.775, 0.59, 0.888, "stone");
      if (j === 4) f("block", 0xb36850, a + side * 2.6, 0.15, -11.85, 0.68, 4.82, 0.82, "brick");
      for (const offset of [-7, -10.9]) {
        f("column", 0xa49e90, a, 4.81, offset, 0.385, 0.088, 0.385);
        f("column", 0xfffadd, a, 4.763, offset, 0.333, 0.055, 0.333, "lantern");
      }
      f("pillar", ivory, a - side * 2.396, 0.03, -3.35, 0.56, 5.39, 0.61, "stone");
      f("block", 0xb87559, a, 5.16, -8.8, 5.21, 13.92, 11.08, "brick");
      // Long piers with high cross-pieces along the plaza-facing bays.
      const post = a + side * 2.42;
      f("block", 0xe5ded4, post, 5.12, -2.625, 0.77, 11.95, 0.32, "stone");
      f("block", ivory, post, 14.56, -2.418, 1.19, 0.32, 0.27);
      f("block", ivory, post, 13.26, -2.408, 0.235, 2.14, 0.3);
      for (let k = 1; k <= 3; k++)
        f("block", 0x908779, post, 5.11 + 3.445 * k, -2.43, 0.69, 0.044, 0.108);
      for (let floor = 0; floor < 4; floor++) {
        const y = 5.9 + floor * 3.42;
        f("block", windowColor, a, y, -3.17, 4.81, 2.17, 0.24, "glass");
        f("block", windowColor, a, y, -14.36, 4.83, 2.14, 0.24, "glass");
        f("block", ivory, a, y - 0.18, -14.47, 5.21, 0.19, 0.63);
        f("block", ivory, a, y + 0.08, -14.73, 5.21, 0.56, 0.16);
        f("block", 0x675448, a, y + 0.85, -14.81, 5.21, 0.075, 0.16);
        if (!floor) f("pillar", ivory, a + side * 2.43, 0.07, -14.48, 0.37, 19.16, 0.84);
        f("block", ivory, a, y - 0.18, -3, 5.18, 0.19, 0.67);
        if (!floor) f("pillar", 0xeeeadd, a + side * 2.44, 4.97, -3.11, 0.42, 14.49, 0.84);
        for (let m = 1; m <= 5; m++)
          f("block", 0x76655d, a - 2.48 + m * 0.816, y, -3, 0.052, 2.14, 0.11);
        f("block", 0x918579, a, y + 1.63, -3, 4.9, 0.063, 0.1);
        f("block", 0xb6a593, a, y + 2.17, -3.03, 4.94, 0.11, 0.35);
      }
    }
    f("block", ivory, side * 25.24, 19.05, -8.7, 26.2, 0.43, 12.98);
    f("gable", tile, side * 25.24, 19.46, -8.7, 26.9, 1.82, 13.6, "roof");
  }
  // Glazed rear gallery above all three vaults.
  for (let i = -2; i <= 2; i++) {
    const y = 9.76;
    f("block", 0xede3d0, i * 4.69, y, -12.19, 0.39, 11.55, 0.74);
    for (let n = 0; n < 3; n++) {
      f("block", 0x94a6b2, i * 4.69, y + n * 3.82 + 0.5, -12.05, 4.09, 2.48, 0.23, "glass");
      f("block", ivory, i * 4.69, y + n * 3.82 + 0.37, -12.23, 4.58, 0.19, 0.51);
    }
  }
  // The eastern vault gives way to a lower, flat-ceilinged gallery. Its
  // side bays are open to light. Keep the full vault in the older models.
  for (const z of [-11.72, 4.52]) f("arch", 0xeae3d6, 0, 0, z, 9.6, 9.6, 0.56, "stone");
  if (revisedGround) {
    f("arch", 0x9c948a, 0, 0, 0.595, 9.6, 9.6, 7.29, "stone");
    f("arch", 0x9c948a, 0, 0, -9.89, 9.6, 9.6, 3.1, "stone");
  } else f("arch", 0x9c948a, 0, 0, -3.6, 9.6, 9.6, 15.68, "stone");
  const innerPorchRib = -1.57;
  for (const z of revisedGround
    ? [-10.87, innerPorchRib, 3.08]
    : [-10.87, -6.22, innerPorchRib, 3.08]) {
    f("archband", 0xc4bbac, 0, 4.36, z, 7.99, 4.04, 0.247, "stone");
    if (revisedGround && z === innerPorchRib) continue;
    for (const side of [-1, 1]) {
      f("block", 0xb6a992, side * 3.723, 0.04, z, 0.223, 4.414, 0.266, "stone");
      f("coping", 0x65584a, side * 3.619, 2.87, z, 0.18, 0.53, 0.25);
      f("block", 0xf8e7c8, side * 3.511, 2.95, z, 0.094, 0.37, 0.203, "lantern");
    }
  }
  f("archband", ivory, 0, 4.29, 4.87, 8.54, 4.29, 0.37);
  if (laterBend) towerPorch(f);
  for (const side of [-1, 1]) {
    // A rectangular frame fronts a recessed arcade, visible in the plaza photograph.
    if (revisedGround) {
      f("arch", 0xe4dfd6, side * 8.22, 0, -1.235, 6.9, 5.62, 3.63, "stone");
      f("arch", 0xe4dfd6, side * 8.22, 0, -9.74, 6.9, 5.62, 2.8, "stone");
      f("block", 0xe6e0d5, side * 8.22, 4.13, -5.695, 6.9, 1.49, 5.29, "stone");
    } else f("arch", 0xe4dfd6, side * 8.22, 0, -5.28, 6.9, 5.62, 11.72, "stone");
    f("block", 0xd39372, side * 8.22, 5.59, -5.28, 6.9, 15.75, 11.72, "brick");
    f("block", 0x8292a2, side * 8.22, 5.79, 0.73, 4.68, 1.46, 0.34, "glass");
    for (const j of [-1, 0, 1])
      f("block", 0x87786a, side * 8.22 + j * 1.18, 5.75, 0.95, 0.067, 1.48, 0.093);
    f("block", hallBrick, side * 8.22, 7.36, 2.19, 6.9, 13.98, 3.32, "brick");
    f("block", ivory, side * 8.22, 7.25, 2.41, 6.9, 0.37, 4.02, "stone");
    f("block", ivory, side * 8.22, 17.88, 3.99, 6.93, 3.55, 1.04, "stone");
    // The plaza-facing pier feet have a shallow stone course along the paving.
    const pier = side * 5.24;
    const pierBase = laterBend ? 0.15 : 0.02;
    if (revisedGround) {
      // A shallow plinth and cap stand proud of the vertical stonework.
      for (const [u, v] of [
        [pier, 4.35],
        [side * 11.25, 3.87],
      ] as const) {
        f("block", 0xa29c91, u, 0.092, v, 1.49, 0.404, 1.53, "stone");
        f("block", 0xddd4c1, u, 0.487, v, 1.54, 0.079, 1.55);
        f("block", 0x827c71, u, 0.097, v, 1.56, 0.1, 1.55);
      }
    }
    f("block", ivory, pier, pierBase, 4.35, 1.32, 21.47 - pierBase, 1.4, "stone");
    if (laterBend) f("block", 0xf2eee5, pier, 0.02, 4.375, 1.32, 0.13, 1.45, "stone");
    f("block", ivory, side * 11.25, 0.02, 3.87, 1.26, 21.45, 1.4, "stone");
    for (let k = 0; k < 3; k++) {
      const y = 8.44 + k * 3.55;
      f("block", windowColor, side * 8.33, y, 3.99, 4.51, 2.13, 0.37, "glass");
      f("block", ivory, side * 8.33, y - 0.19, 4.15, 4.9, 0.22, 0.56);
      f("block", 0x776f66, side * 8.33, y + 1.71, 4.2, 4.6, 0.087, 0.12);
      for (let j = -1; j <= 1; j++)
        f("block", 0x615850, side * 8.33 + j * 1.15, y, 4.2, 0.09, 2.2, 0.09);
    }
  }
  f("block", hallBrick, 0, 9.57, -3.68, 9.54, 11.9, 16.56, "brick");
  for (const side of [-1, 1]) {
    f("block", 0xf5f1e9, side * 4.77, 7.37, 4.99, 1.31, 13.98, 0.33, "stone");
    f("block", hallBrick, side * 3.59, 9.5, 4.66, 0.99, 8.88, 0.37, "brick");
  }
  for (const y of revisedGround ? [15.87] : [10.78, 15.87]) {
    f("block", 0x8399a4, 0, y, 4.665, 6.2, 2.08, 0.15, "glass");
    f("block", 0xe7d6c8, 0, y - 0.17, 4.77, 6.35, 0.2, 0.52);
    for (let i = -4; i <= 4; i++) f("block", 0x514842, i * 0.758, y, 4.775, 0.063, 2.12, 0.09);
    f("block", 0x63544d, 0, y + 1.56, 4.794, 6.22, 0.071, 0.117);
    f("block", 0x866853, 0, y + 2.04, 4.815, 6.4, 0.075, 0.27);
  }
  f("block", 0xf5f1e9, 0, 17.96, 4.74, 10.32, 3.39, 0.67, "stone");
  clockFace(b, f);
  f("block", ivory, 0, 14.96, 4.85, 8.42, 0.79, 0.73, "stone");
  f("block", 0x978674, 0, 14.94, 4.96, 8.44, 0.096, 0.79);
  if (revisedGround) towerFront(f);
  else {
    for (const [i, t] of [...(laterBend ? "樂誠堂" : "乐诚堂")].entries()) {
      const px = (i - 1) * 2.13;
      f("block", 0xecdfcc, px, 13.23, 4.996, 1.68, 1.75, 0.62, "stone");
      f("block", 0x42271b, px, 13.32, 5.26, 1.455, 1.55, 0.179);
      f(
        "block",
        0xffffff,
        px,
        13.394,
        5.366,
        1.315,
        1.406,
        0.051,
        inscription(t, "#6f3227", "#ffe5b1", 187),
      );
    }
    f("block", ivory, 0, 8.67, 4.69, 8.51, 0.89, 0.77, "stone");
    for (let i = -3; i <= 3; i++) f("block", 0xf1ebe1, i * 1.11, 8.95, 5.14, 0.59, 0.47, 0.41);
  }
  f("block", ivory, 0, 21.28, -3.55, 25.02, 0.42, 18.03);
  f("hip", tile, 0, 21.68, -3.55, 25.23, 1.97, 18.22, "roof");
  f("block", 0x333436, 0, 22.08, -4.33, 10.5, 3.08, 9.12);
  for (const side of [-1, 1]) {
    for (const z of [4.1, -9.85]) {
      f("pillar", ivory, side * 4.95, 21, z, 1.45, 4.3, 1.48, "stone");
      f("coping", ivory, side * 4.95, 24.65, z, 1.89, 0.5, 1.88, "stone");
    }
    f("block", 0xbbb5a9, 0, 21.16, -3.55 + side * 9.02, 25.34, 0.19, 0.23);
    f("block", 0xd9d3c4, 0, 24.89, -2.8 + side * 7.96, 14.65, 0.14, 0.36);
  }
  f("block", 0x686359, 0, 24.86, -2.84, 10.37, 0.128, 13.41);
  for (let i = -3; i <= 3; i++) f("block", 0x504941, i * 1.2, 24.62, -2.88, 0.22, 0.39, 15.43);
  for (let j = -2; j <= 2; j++) f("block", 0x45454b, 1.68 * j, 22.36, 0.42, 0.103, 2.56, 0.14);
  f("block", ivory, 0, 25, -2.8, 14.61, 0.51, 16.12);
  f("hip", tile, 0, 25.5, -2.8, 14.77, 1.54, 16.35, "roof");
  f("roofRidge", 0x485263, 0, 27, -2.8, 9.9, 0.21, 0.28);
}
