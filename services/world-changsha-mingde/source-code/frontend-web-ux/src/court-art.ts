import { memorialWall } from "./fixtures";
import { originalPlan } from "./edition";
import {
  bay,
  bustLift,
  bustScale,
  plaqueBottom,
  plaqueHeight,
  panelWidth,
  wallBays,
  wallLength as length,
  wallMargin,
} from "./wall-plan";
import { facade, pi, type Builder, type Tint, type KitName, type Facade } from "./kit";
import { label } from "./materials";
import { verticalPanel } from "./landmark-signs";

// A set of anonymous bronze studies. There is no reliable name-to-bay key
// for this version of the wall. Do not assign these busts to real people.
export function academicReliefs(b: Builder) {
  const [[x1, z1], [x0, z0]] = memorialWall;
  const f = facade(b, (x0 + x1) / 2, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0));
  if (originalPlan) oldWall(f);
  else stoneWall(b, f);
  for (let i = 0; i < wallBays; i++) {
    const u = -length / 2 + wallMargin + (i + 0.5) * bay;
    if (!originalPlan) panel(f, u, i);
    bust(b, f, u, i);
  }
}

function stoneWall(b: Builder, f: Facade) {
  const span = length - 2.11;
  const mid = (span - length) / 2;
  f("block", 0xd6d6d2, mid, 0.12, 0, span, 2.41, 0.62);
  f("coping", 0xe5e4df, mid, 2.526, 0, span, 0.064, 0.664, "stone");
  // Individual blocks with recessed joints and a projecting ledge.
  f("block", 0x888782, mid, 0.09, 0, span, 0.345, 0.802);
  const count = Math.round(span / 0.81),
    width = span / count;
  for (let j = 0; j < count; j++) {
    const x = (j + 0.5) * width - length / 2;
    f(
      "block",
      [0xd7d7d1, 0xcecfca, 0xddddd9, 0xd2d2cc, 0xddddda][j % 5]!,
      x,
      0.092,
      0,
      width - 0.011,
      0.334,
      0.862,
      "stone",
    );
    f("coping", 0xeeeee9, x, 0.426, 0, width - 0.004, plaqueBottom - 0.426, 0.954, "stone");
  }
  // Reuse the free-standing blank's flat face for the new stone. Leave the
  // margins and back bare. Its western edge beds into the return of the wall.
  f("historyRock", 0xf5eeea, length / 2 - 1.555, 0.086, 0.029, 2.546, 2.734, 1.01, "wallStone");
  // The wall is slightly oblique to the road. Tuck the flags under the old
  // paving, with a straight curb on the road side and clear ends at both paths.
  f("block", 0xe3e3de, 0, 0.027, 1.58, length, 0.067, 2.44, "paving");
  for (let i = 0; i < 32; i++)
    b.box(0xcccac4, 71.5 + i + 0.5, 0.056, -103.63, 0.992, 0.066, 0.153, 0, "stone");
}

function panel(f: Facade, u: number, i: number) {
  const width = panelWidth;
  const bottom = plaqueBottom + plaqueHeight;
  f("block", 0x474344, u, plaqueBottom, 0.383, width, plaqueHeight - 0.005, 0.146, "wallCast");
  const crest = 2.252 + 0.093 * Math.sin(i * 2.4) + 0.04 * Math.cos(i * 3.65);
  f(
    "castPanel",
    0x695949,
    u,
    bottom,
    0.348,
    width,
    crest - bottom,
    0.123,
    "wallCast",
    i % 3 === 1 ? pi : 0,
  );
}

function oldWall(f: Facade) {
  f("block", 0x995440, 0, 0.08, 0, length + 0.04, 2.42, 0.62, "brick");
  f("block", 0xede5d5, 0, 2.42, 0, length + 0.04, 0.19, 0.78);
  f("block", 0x8b8379, 0, 0.074, 0, length, 0.419, 0.878, "stone");
  f("coping", 0xd2c7b2, 0, 0.493, 0, length, 0.095, 0.91, "stone");
  const backing = label(192, 236, (ctx, w, h) => {
    ctx.fillStyle = "#473e35";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#998263";
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.strokeStyle = "#786348";
    ctx.lineWidth = 1;
    ctx.strokeRect(9, 9, w - 18, h - 18);
    const grad = ctx.createRadialGradient(102, 83, 35, 102, 88, 96);
    grad.addColorStop(0, "#937a54");
    grad.addColorStop(1, "#4b4035");
    ctx.fillStyle = grad;
    ctx.fillRect(11, 11, w - 22, h - 22);
  });
  for (let i = 0; i < wallBays; i++) {
    const u = -length / 2 + wallMargin + (i + 0.5) * bay;
    f("block", 0x403932, u, 0.59, 0.321, bay - 0.035, 1.737, 0.105);
    f("block", 0xffffff, u, 0.625, 0.378, bay - 0.098, 1.663, 0.032, backing);
    f("block", 0xb3a47c, u, 0.59, 0.411, bay - 0.22, 0.245, 0.08, "stone");
  }
  // Bed the tapered title stone inside the wall. Its widest back corner
  // stays inside the 310 mm brick return even at the foot of the loft.
  f("plinth", 0xc8ba9b, length / 2 - 1.672, 0.22, 0.078, 3.04, 2.6, 0.72, "stone");
  f(
    "block",
    0xffffff,
    length / 2 - 1.75,
    0.37,
    0.448,
    2.49,
    2.097,
    0.111,
    verticalPanel(["院士摇篮"], "#caba9b", "#1d583e", true),
  );
}

function bust(b: Builder, f: Facade, u: number, i: number) {
  const offset = (((i * 7) % 5) - 2) * 0.017;
  const center = u + offset;
  function cast(
    shape: KitName,
    color: Tint,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    f(
      shape,
      color,
      u + (x - u) * bustScale,
      bustLift + y * bustScale,
      0.409 + (z - 0.409) * bustScale,
      w * bustScale,
      h * bustScale,
      d * bustScale,
      "bronze",
    );
  }
  const bronze = [0x918264, 0x967e5d, 0x927d60, 0x938062][i % 4]!;
  cast("bead", 0x79684e, u, 0.873, 0.409, 1.186, 0.74, 0.192);
  cast("block", 0x655641, u, 1.036, 0.488, 0.138, 0.359, 0.058);
  for (const side of [-1, 1]) {
    cast("bead", 0x71614c, u + side * 0.425, 0.875, 0.434, 0.36, 0.524, 0.176);
    cast("bead", 0x79694e, center + side * 0.259, 1.681, 0.459, 0.095, 0.147, 0.125);
    cast("bead", 0x766348, center + side * 0.111, 1.812, 0.518, 0.121, 0.039, 0.031);
    if (!b.low) {
      cast("bead", 0x6f5d43, center + side * 0.11, 1.891, 0.511, 0.161, 0.044, 0.044);
      cast("bead", 0x8a7152, u + side * 0.148, 1.134, 0.493, 0.159, 0.344, 0.058);
    }
  }
  const hair = 0x564837;
  const hairline = i % 3 === 1 ? 2.014 : 1.977;
  cast("bead", hair, center, hairline, 0.461, 0.498, 2.17 - hairline, 0.111);
  cast("bead", bronze, center, 1.505, 0.43, 0.519, 0.621, 0.198);
  cast("block", 0x775e43, center, 1.351, 0.44, 0.311, 0.32, 0.114);
  if (!b.low) {
    cast("bead", 0x978260, center, 1.717, 0.527, 0.083, 0.141, 0.07);
    cast("bead", 0x69523b, center, 1.647, 0.51, 0.138, 0.029, 0.026);
  }
}

// The inscription follows the curvature of the folio's actual mesh. This
// selection from 大学 is illustrative: the photograph does not resolve every line.
function universityText() {
  return label(864, 576, (ctx, w, h) => {
    ctx.fillStyle = "#685648";
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = 'bold 41px "Kaiti SC", STKaiti, KaiTi, STSong, serif';
    ctx.fillStyle = "#ffdf93";
    ctx.shadowColor = "#281a10";
    ctx.shadowBlur = 2;
    ctx.shadowOffsetY = 3;
    const lines = [
      "大学之道在明明德",
      "在亲民在止于至善",
      "知止而后有定",
      "定而后能静",
      "静而后能安",
      "安而后能虑",
      "虑而后能得",
      "物有本末",
      "事有终始",
      "知所先后",
      "则近道矣",
      "大学",
    ];
    for (const [j, line] of lines.entries()) {
      const x = (j < 6 ? w : w / 2) - 55 - (j % 6) * 62;
      for (const [i, letter] of [...line].entries()) ctx.fillText(letter, x, 116 + i * 51);
    }
    ctx.fillStyle = "#973b27";
    ctx.fillRect(43, 271, 47, 47);
    ctx.fillStyle = "#f0cd80";
    ctx.font = 'bold 33px "Kaiti SC", serif';
    ctx.fillText("德", 66, 296);
  });
}
export function openBook(b: Builder) {
  const f = facade(b, 99, -34, pi / 2);
  f("folio", 0x3e3430, 0.79, 0.489, 0, 2.67, 1.901, 1.05);
  f("folio", 0xffffff, 0.79, 0.554, 0.077, 2.59, 1.782, 1.08, universityText());
  f("column", 0x5d4934, 0.79, 0.52, 0.36, 0.067, 1.528, 0.067);
  for (let i = 0; i < 7; i++) {
    f(
      "plinth",
      i % 2 === 0 ? 0x5e5146 : 0x76604e,
      -1.9 + i * 0.34,
      0.5,
      -0.16 + (i % 3) * 0.126,
      0.746,
      0.36 + i * 0.135,
      0.92,
      "stone",
      i * 0.712,
    );
  }
  f("column", 0x332b2a, -1.58, 0.57, 0.214, 0.686, 0.814, 0.686);
  for (const y of [0.58, 1.287]) f("column", 0xa78051, -1.58, y, 0.214, 0.724, 0.084, 0.724);
  for (const [u, h] of [
    [-1.672, 1.13],
    [-1.453, 0.636],
  ] as const) {
    f("column", 0x8d6a41, u, 1.34, 0.214, 0.144, h, 0.144);
    f("column", 0x55402e, u, 1.34 + h - 0.186, 0.214, 0.196, 0.189, 0.196);
    f("branch", 0xbd9a60, u, 1.34 + h, 0.214, 0.266, 0.505, 0.266);
  }
}
export function roundel(b: Builder) {
  // Concentric inlays. The central inscription sits on a square in the
  // innermost disc. The whole bed is 8 mm above the adjacent paving.
  for (const [i, d] of [9.33, 9.06, 8.68, 8.49, 7.53, 7.29].entries()) {
    b.add(
      "column",
      i % 2 ? 0xc7caca : i === 2 ? 0x91999d : 0x828c90,
      117,
      0.144 + i * 0.001,
      -34,
      d,
      0.001,
      d,
      0,
      "paving",
    );
  }
  const ink = label(384, 384, (p, w, h) => {
    p.fillStyle = "#c7caca";
    p.fillRect(0, 0, w, h);
    p.translate(w / 2, h / 2);
    p.rotate(-pi / 2);
    p.fillStyle = "#52626a";
    p.textAlign = "center";
    p.font = "bold 128px STSong,serif";
    p.fillText("明德", 0, 16);
    p.font = "49px Georgia,serif";
    p.fillText("1 9 0 3", 0, 98);
  });
  b.add("panel", 0xffffff, 117, 0.15, -34, 4.95, 0.003, 4.95, 0, ink);
}
