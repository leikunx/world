import { type Builder, facade, pi, type Facade } from "./kit";
import { inscription, paint, decal } from "./materials";
const ivory = 0xfaf1df,
  tile = 0x646871,
  claret = 0x803632,
  vermilion = 0x9b4839;
const hallBrick = 0xc8896d;
// The entrance photos show seated stone lions on either side of the opening.
// The carving is an interpretation, assembled from watertight Sculta solids.
function guardian(b: Builder, side: number) {
  const f = facade(b, 159.25, -34 + side * 9.83, pi / 2 + side * 0.18);
  const granite = 0xc4b8a6,
    shade = 0xaa9d8c,
    lip = 0xd9ccbb;
  f("coping", shade, 0, 0.09, 0, 1.25, 0.16, 1.51, "stone");
  f("pillar", granite, 0, 0.23, 0, 1.09, 0.39, 1.32, "stone");
  f("coping", lip, 0, 0.57, 0, 1.21, 0.12, 1.44);
  f("coping", granite, 0, 0.67, 0, 1.26, 0.127, 1.48);
  f("rail", shade, 0, 0.28, 0.663, 0.93, 0.253, 0.037);
  f("rosette", lip, 0, 0.301, 0.698, 0.26, 0.216, 0.05);
  f("lionBody", granite, 0, 0.777, -0.105, 0.88, 1, 1.01);
  f("lionMask", granite, 0, 1.56, 0.137, 1.02, 0.918, 0.92);
  f("curl", shade, 0, 1.47, -0.055, 1.08, 0.95, 0.87);
  for (let i = 0; i < 16; i++) {
    const a = (2 * pi * i) / 16;
    f(
      "curl",
      i % 2 ? granite : shade,
      0.482 * Math.sin(a),
      1.871 + 0.442 * Math.cos(a),
      0.06,
      0.257,
      0.237,
      0.251,
    );
    f("rosette", lip, 0.487 * Math.sin(a), 1.912 + 0.443 * Math.cos(a), 0.177, 0.147, 0.15, 0.073);
  }
  for (const s of [-1, 1]) {
    f("curl", granite, 0.344 * s, 0.786, -0.281, 0.386, 0.55, 0.654);
    f("branch", granite, 0.259 * s, 0.819, 0.271, 0.205, 0.738, 0.301);
    f("curl", lip, 0.246 * s, 0.787, 0.37, 0.32, 0.209, 0.494);
    for (let j = -1; j <= 1; j++)
      f("curl", granite, 0.246 * s + j * 0.097, 0.788, 0.55, 0.111, 0.149, 0.184);
    f("curl", granite, 0.339 * s, 2.129, 0.067, 0.347, 0.342, 0.234);
    f("curl", shade, 0.338 * s, 2.168, 0.159, 0.185, 0.208, 0.071);
    f("curl", shade, 0.184 * s, 1.938, 0.557, 0.221, 0.196, 0.069);
    f("curl", lip, 0.184 * s, 1.969, 0.59, 0.146, 0.139, 0.066);
    f("curl", 0x837b6d, 0.178 * s, 2.014, 0.626, 0.069, 0.078, 0.043);
    f("curl", lip, 0.211 * s, 2.075, 0.538, 0.388, 0.127, 0.143);
    f("curl", lip, 0.127 * s, 1.789, 0.609, 0.287, 0.192, 0.221);
    f("curl", granite, 0.16 * s, 1.733, 0.619, 0.061, 0.09, 0.069);
  }
  f("curl", shade, 0, 1.537, 0.338, 0.662, 0.171, 0.529);
  f("curl", granite, 0, 1.634, 0.494, 0.48, 0.157, 0.259);
  f("curl", 0x746858, 0, 1.739, 0.578, 0.361, 0.104, 0.077);
  f("curl", shade, 0, 1.898, 0.675, 0.269, 0.139, 0.179);
  f("bead", lip, 0, 1.263, 0.429, 0.186, 0.239, 0.154);
}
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
        f("block", 0xa96146, x, 7.95, z, 1.23, 0.35, 1.25);
        f("cantilever", claret, x, 6.61, z + d * 0.66, 0.96, 0.79, 0.61, "lacquer", (d * pi) / 2);
        f("cantilever", vermilion, x, 7.74, z + d * 0.37, 1.2, 0.69, 0.55, "lacquer", (d * pi) / 2);
        f("block", 0x64312b, x, 7.6, z, 0.98, 0.09, 0.99);
      }
      f("block", claret, side * a, 6.75, 0, 0.65, 0.89, 5.34);
    }
    f("block", claret, 0, 6.64, side * 1.85, 18.5, 0.72, 0.8, "lacquer");
    f("block", 0x5e241d, 0, 8.04, side * 1.88, 20, 0.31, 0.52);
    f("block", 0x65271e, 0, 6.14, side * 2.37, 10.01, 0.22, 0.48);
    f("block", 0x5b231d, 0, 7.46, side * 2.37, 10.13, 0.22, 0.48);
    f("block", ivory, 0, 6.35, side * 2.39, 9.67, 1.1, 0.21);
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
    f("block", 0x59251d, 0, 9.48, side * 1.64, 10.39, 0.109, 0.167);
    for (let j = -4; j <= 4; j++) {
      f("block", 0x68281e, j * 1.053, 8.99, side * 1.606, 0.03, 1.014, 0.045);
      for (const y of [6.16, 7.47])
        f("block", 0x491e17, j * 1.1, y, side * 2.617, 0.016, 0.185, 0.024);
    }
    for (const h of [6.35, 7.41]) f("block", 0xd4914c, 0, h, side * 2.51, 9.5, 0.046, 0.025);
  }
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
  // A narrow bronze plaque on the inner right post, as seen from 书香路.
  // Only the school name is used. Temporary examination banners are omitted.
  f("block", 0xb69458, 4.93, 1.37, 2.342, 0.53, 2.88, 0.052);
  f(
    "block",
    0xffffff,
    4.93,
    1.391,
    2.38,
    0.492,
    2.841,
    0.036,
    decal(
      paint(156, 900, (ctx, w) => {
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
    ),
  );
  f("block", 0x773426, 3.16, 6.361, 2.54, 0.465, 1.066, 0.117);
  f("block", 0xd8ad64, 3.16, 6.445, 2.604, 0.168, 0.16, 0.018);
  for (const sign of [-1, 1])
    f("rosette", 0xd8ad64, 3.16, 6.91 + sign * 0.14, 2.612, 0.218, 0.211, 0.033);
  for (const sign of [-1, 1]) {
    for (let n = 0; n < 7; n++) {
      f("block", 0x55251e, sign * (0.43 + n * 0.59), 7.91, 0, 0.08, 0.21, 4.35);
    }
    for (const x of [4.93, 8.32])
      for (let i = 1; i < 6; i++) {
        f("block", 0x5b2924, sign * x, i * 1.02 + 0.28, 2.324, 0.88, 0.016, 0.012);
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
  // Pair of open, folded gate leaves at the inner jambs.
  for (const side of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const x = side * (2.96 + i * 0.174);
      f("pillar", 0xb0a99a, x, 0.1, 1.35, 0.057, 1.38, 0.18);
      f("block", 0xd0ba86, x, 1.407, 1.35, 0.117, 0.091, 0.25);
      f("block", 0x535558, x, 0.12, 1.35, 0.103, 0.136, 0.24);
      if (i === 0) {
        f("pillar", 0x9c8860, x, 0.12, 1.35, 0.207, 1.42, 0.34);
        f("block", 0xe4ddc6, x, 0.24, 1.535, 0.137, 1.09, 0.022);
      }
      if (i > 0)
        for (const tilt of [-1, 1]) {
          b.beam(
            "column",
            0xb9ac97,
            [156.493, tilt === 1 ? 0.34 : 1.32, -34 - x],
            [156.493, tilt === 1 ? 1.32 : 0.34, -34 - x + side * 0.174],
            0.035,
          );
        }
    }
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
  // Clock house. Keep the central vault open all the way to the courtyard.
  // Clad the ends in stone and use a darker soffit in the long barrel vault.
  for (const z of [-11.72, 4.52]) f("arch", 0xeae3d6, 0, 0, z, 9.6, 9.6, 0.56, "stone");
  f("arch", 0x9c948a, 0, 0, -3.6, 9.6, 9.6, 15.68, "stone");
  for (const z of [-10.87, -6.22, -1.57, 3.08]) {
    f("archband", 0xc4bbac, 0, 4.36, z, 7.99, 4.04, 0.247, "stone");
    for (const side of [-1, 1]) {
      f("block", 0xb6a992, side * 3.723, 0.04, z, 0.223, 4.414, 0.266, "stone");
      f("coping", 0x65584a, side * 3.619, 2.87, z, 0.18, 0.53, 0.25);
      f("block", 0xf8e7c8, side * 3.511, 2.95, z, 0.094, 0.37, 0.203, "lantern");
    }
  }
  f("archband", ivory, 0, 4.29, 4.87, 8.54, 4.29, 0.37);
  for (const side of [-1, 1]) {
    // A rectangular frame fronts a recessed arcade, visible in the plaza photograph.
    f("arch", 0xe4dfd6, side * 8.22, 0, -5.28, 6.9, 5.62, 11.72, "stone");
    f("block", 0xd39372, side * 8.22, 5.59, -5.28, 6.9, 15.75, 11.72, "brick");
    f("block", 0x8292a2, side * 8.22, 5.79, 0.73, 4.68, 1.46, 0.34, "glass");
    for (const j of [-1, 0, 1])
      f("block", 0x87786a, side * 8.22 + j * 1.18, 5.75, 0.95, 0.067, 1.48, 0.093);
    f("block", hallBrick, side * 8.22, 7.36, 2.19, 6.9, 13.98, 3.32, "brick");
    f("block", ivory, side * 8.22, 7.25, 2.41, 6.9, 0.37, 4.02, "stone");
    f("block", ivory, side * 8.22, 17.88, 3.99, 6.93, 3.55, 1.04, "stone");
    f("block", ivory, side * 5.24, 0.02, 4.35, 1.32, 21.45, 1.4, "stone");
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
  for (const y of [10.78, 15.87]) {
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
  for (const [i, t] of [..."乐诚堂"].entries()) {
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
