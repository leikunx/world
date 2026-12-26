import * as T from "three";
import { type Builder, pi, type Material } from "./kit";
import { paint, decal } from "./materials";
import { hallX as x, postOffset, pendantZ } from "./shuren-plan";

// The distant view resolves four turquoise clusters on each board. Keep
// the brush silhouettes and the small colophon distinct from the four
// legible gilded characters. No attribution or transcript is assumed.
function pendant(side: number): Material {
  if (typeof document === "undefined") return "plain";
  return decal(
    paint(152, 720, (p, w, h) => {
      const wood = p.createLinearGradient(0, 0, w, h);
      wood.addColorStop(0, "#271413");
      wood.addColorStop(0.48, "#3d221e");
      wood.addColorStop(1, "#261515");
      p.fillStyle = wood;
      p.fillRect(0, 0, w, h);
      p.fillStyle = "#925f503d";
      for (let i = 3; i < w; i += 9) p.fillRect(i, 1, 1, h - 2);
      p.lineCap = "round";
      // Stroke fragments traced only where the reference is clear.
      const marks =
        side > 0
          ? [
              "M32 12L18 29M32 29L16 50M27 42L25 72M60 8L44 28L76 18M46 34L70 28L65 48L45 49L48 34M60 37L48 41M55 53L39 68M51 57L68 55L53 71L38 77M48 61L75 73",
              "M16 32L75 22M52 8L45 42L46 74M43 32L14 65M47 36L73 60M35 57L58 53",
              "M30 16L19 28M31 35L15 55M26 46L23 78M44 15L35 32M61 9L59 26M36 26L82 18M45 37L73 31L66 48L39 51M54 44L43 59L31 65M61 53L75 61M60 58L61 76L52 73",
              "M20 19L18 62L38 51L39 17L20 26M21 42L36 38M52 15L51 54L38 76M52 17L74 8L68 77L56 69M53 33L67 28M50 49L65 45",
            ]
          : [
              "M12 34L55 16L75 17M36 23L27 59M33 32L51 24L46 47L35 54M56 9L51 57L44 73M59 42L72 51M65 14L70 20",
              "M50 8L56 12M26 24L64 22M31 29L28 56L18 69M41 36L35 49L44 59L34 69M49 34L70 27M60 33L59 58M49 47L73 41M48 62L71 57M35 65L52 72L84 66",
              "M20 23L18 67M22 15L40 12L36 35L21 37M22 25L34 22M54 14L74 8L70 53L68 75L59 68M55 20L69 18M50 31L69 27M33 49L57 43M30 58L61 53M41 47L38 69M53 43L53 72",
              "M35 12L22 25L25 38M45 9L40 27M56 12L64 24M56 34L76 18M15 50L23 40L74 32L68 43M36 48L58 44L46 57L50 76L37 70M25 63L72 52",
            ];
      p.save();
      p.translate(side * 7 + 11, 38);
      p.scale(1.44, 1.49);
      for (const [i, strokes] of marks.entries()) {
        p.save();
        p.translate(-3, 109 * i);
        p.transform(0.94, -0.036, -0.094, 1, 4, 0);
        const path = new Path2D(strokes);
        p.lineJoin = "round";
        p.strokeStyle = "#0c231f";
        p.lineWidth = 5.6;
        p.stroke(path);
        p.strokeStyle = i === 1 ? "#508576" : "#4a9687";
        p.lineWidth = 4.2;
        p.stroke(path);
        p.translate(-0.44, -0.75);
        p.lineWidth = 1.12;
        p.strokeStyle = "#a1bc8a91";
        p.stroke(path);
        p.restore();
      }
      p.restore();
      p.fillStyle = "#987f6490";
      for (let i = 0; i < 17; i++) {
        const sx = side > 0 ? 13 : w - 22;
        p.fillRect(sx, 148 + 19 * i, 7, 2.6);
        p.fillRect(sx + 1 + (i % 4), 144 + 19 * i, 1.6, 12);
      }
    }),
    false,
  );
}

function coupletHangers(b: Builder, boardTop: number) {
  // 光26 at 230.8 s resolves a raised central crest and two open scrolls.
  // The span is approximately a third of the width of the board below.
  const cloud = new T.Shape();
  cloud.moveTo(-0.102, 0);
  cloud.lineTo(0.102, 0);
  cloud.quadraticCurveTo(0.104, 0.031, 0.081, 0.04);
  cloud.quadraticCurveTo(0.049, 0.054, 0.028, 0.082);
  cloud.quadraticCurveTo(0.016, 0.096, 0, 0.096);
  cloud.quadraticCurveTo(-0.016, 0.096, -0.028, 0.082);
  cloud.quadraticCurveTo(-0.049, 0.054, -0.081, 0.04);
  cloud.quadraticCurveTo(-0.104, 0.031, -0.102, 0);
  for (const side of [-1, 1]) {
    const opening = new T.Path();
    opening.absellipse(side * 0.065, 0.022, 0.022, 0.012, 0, 2 * pi, true, -side * 0.28);
    cloud.holes.push(opening);
  }
  const geometry = new T.ExtrudeGeometry(cloud, {
    depth: 0.012,
    bevelEnabled: false,
    curveSegments: 5,
  });
  const pair = new T.InstancedMesh(geometry, b.lib.materials.plain, 2);
  pair.name = "四箴堂 · 竖联卷云挂件";
  const at = new T.Matrix4();
  const color = new T.Color(0x3d3435);
  for (let i = 0; i < pair.count; i++) {
    const postX = x + (i === 0 ? -postOffset : postOffset);
    pair.setMatrixAt(i, at.makeTranslation(postX, boardTop - 0.009, pendantZ - 0.056));
    pair.setColorAt(i, color);
  }
  pair.receiveShadow = true;
  b.root.add(pair);
}

// The overhead recess has a shallow cylindrical vault. Short stone
// voussoirs follow the curve, with seams on the underside and a recessed
// service panel behind them. The railing stays in front of the recess.
export function porticoVault(b: Builder, plaster: Material) {
  const width = 3.664,
    rise = 1.02;
  const arc = (u: number) => 7.227 - rise * (u / width) ** 2;
  const wall = 0x948a80;
  for (let s = -1; s <= 1; s += 2) {
    b.box(0x403f41, x + s * 3.596, 5.445, -0.651, 0.072, 0.792, 0.917);
    b.box(0x755b43, x + s * 3.59, 5.856, -0.731, 0.094, 0.162, 0.736);
    b.box(0xcbc1ae, x + s * 3.572, 5.953, -0.782, 0.069, 0.089, 0.699);
  }
  for (let j = -1; j <= 1; j++) b.box(0x766962, x + j * 2.24, 6.055, -0.419, 0.042, 0.203, 0.512);
  b.box(0x77716c, x, 5.44, 0.77, 9.5, 2.31, 0.22);
  b.box(0x928d88, x, 5.486, 0.47, 8.1, 0.082, 0.72);
  b.box(0xdfd3c2, x, 6.257, -0.039, 7.58, 0.182, 1.79, 0, plaster);
  b.box(0xfffaf0, x, 6.26, -0.99, 7.58, 0.116, 0.28, 0, plaster);
  b.box(0xa0978c, x, 6.201, -1.105, 7.61, 0.053, 0.089);
  const n = b.low ? 16 : 28;
  for (let i = 0; i < n; i++) {
    const a = width * ((2 * i) / n - 1),
      c = a + (2 * width) / n;
    const dy = arc(c) - arc(a),
      len = Math.hypot(c - a, dy);
    const top = (arc(a) + arc(c)) * 0.5;
    const theta = Math.atan2(dy, c - a);
    b.add(
      "block",
      0xbcb0a0,
      x + (a + c) * 0.5,
      top,
      -0.13,
      len + 0.035,
      0.142,
      2.39,
      0,
      plaster,
      0,
      theta,
    );
    b.add(
      "block",
      wall,
      x + (a + c) * 0.5,
      top - 0.021,
      -1.331,
      len + 0.011,
      0.098,
      0.076,
      0,
      "plain",
      0,
      theta,
    );
    const edge = Math.max(arc(a), arc(c)) + 0.056;
    b.box(0x9d8b80, x + (a + c) * 0.5, edge, -1.207, c - a + 0.003, 7.52 - edge, 0.135);
    if (i % (n / 4) === 0 || (!b.low && i % 4 === 0 && Math.abs(a) < 2.6))
      b.box(0x9c9084, x + a, arc(a) - 0.024, -0.13, 0.009, 0.044, 2.381);
  }
  // The five little recessed lamps follow the vault overhead.
  for (let i = -2; i <= 2; i++) {
    const u = i * 1.23;
    const q = arc(u);
    const roll = Math.atan((-2 * rise * u) / (width * width));
    b.add("column", 0x3f3832, x + u, q - 0.028, -0.656, 0.125, 0.071, 0.125, 0, "plain", 0, roll);
    b.add("column", 0xb3ad91, x + u, q - 0.032, -0.656, 0.079, 0.017, 0.085, 0, "lantern", 0, roll);
  }
  const boardBottom = 1.931;
  const boardHeight = 2.558;
  for (const side of [-1, 1]) {
    b.box(0xb8a38f, x + side * 5.35, 5.43, -0.005, 3.32, 1.965, 2.6);
    b.box(0x907252, x + side * 5.35, 6.71, -1.31, 3.32, 0.079, 0.043);
    b.box(0xa68c73, x + side * 3.86, 5.638, -0.782, 0.033, 1.07, 1.137);
    b.box(0x927d6f, x + side * 3.706, 5.51, -0.282, 0.024, 0.68, 1.698);
    const px = x + side * postOffset;
    const z = pendantZ;
    b.box(0x41241e, px, boardBottom, z, 0.565, boardHeight, 0.112);
    b.box(0xffffff, px, 1.952, z - 0.061, 0.538, 2.517, 0.016, pi, pendant(side));
  }
  coupletHangers(b, boardBottom + boardHeight);
}
