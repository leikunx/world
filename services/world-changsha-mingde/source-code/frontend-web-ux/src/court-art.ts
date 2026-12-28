import { LatheGeometry, Vector2 } from "three";
import { memorialWall, offset } from "./fixtures";
import { originalPlan, laterBend, revisedGround } from "./edition";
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
  wallBridgeApproach,
  wallCrossing,
  wallCrossingRamp,
  wallOuterCurb,
  wallRoad,
} from "./wall-plan";
import { facade, pi, type Builder, type Tint, type KitName, type Facade } from "./kit";
import { label, tiled } from "./materials";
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
  // Keep the flags below the wall and the adjoining ground at its ends.
  f("block", 0xe3e3de, 0, 0.027, 1.58, length, 0.067, 2.44, "paving");
  if (!laterBend) {
    for (let i = 0; i < 32; i++)
      b.box(0xcccac4, 72 + i, 0.056, -103.63, 0.992, 0.066, 0.153, 0, "stone");
  }
}

function memorialAsphalt(b: Builder, { west, east, north, south }: typeof wallCrossing) {
  b.box(
    0x888785,
    (west + east) / 2,
    wallRoad.top - 0.025,
    (north + south) / 2,
    east - west,
    0.025,
    south - north,
    0,
    "asphalt",
  );
}

export function memorialCrossing(b: Builder) {
  memorialAsphalt(b, wallCrossing);
  memorialAsphalt(b, wallBridgeApproach);
  const { north, south, top, curbWidth } = wallRoad;
  const { west: rampWest, east: rampEast } = wallCrossingRamp;
  const { west, east, top: curbTop, rampTop } = wallOuterCurb;
  function edge(from: number, to: number, z: number, height: number) {
    b.box(0xc3b494, (from + to) / 2, 0.071, z, to - from, height - 0.071, curbWidth, 0, "stone");
  }
  const near = north - curbWidth / 2;
  const far = south + curbWidth / 2;
  for (const z of [near, far]) {
    edge(west, rampWest, z, curbTop);
    edge(rampWest, rampEast, z, rampTop);
  }
  edge(rampEast, wallRoad.west, near, curbTop);
  edge(wallRoad.east, east, near, curbTop);
  edge(rampEast, east, far, curbTop);
  function line(from: number, to: number, z: number) {
    b.box(0xf4f1e9, (from + to) / 2, top, z, to - from, 0.003, 0.105, 0, "mark");
  }
  line(west, wallRoad.west, north + 0.337);
  line(wallRoad.east, east, north + 0.337);
  line(west, east, south - 0.337);
  // c42d8c7c0202 shows short faded transverse bars on the east side of the portal.
  for (let i = 0; i < 6; i++)
    b.box(0xd9c48a, rampEast + 0.44, top, north + 0.61 + i * 0.54, 0.29, 0.003, 0.082, 0, "mark");
}

export function memorialFrontage(b: Builder) {
  const { west, east, north, top, curbWidth, curbTop, walkNorth, walkTop } = wallRoad;
  const span = east - west;
  const center = (west + east) / 2;
  const walkEdge = north - curbWidth;
  const curb = north - curbWidth / 2;
  const drain = north + 0.123;
  const capHeight = 0.008;
  // 光26 (949e8371a887, 94b99081112a). The narrow gutter and the white
  // line sit on the road below the stone edge, clear of both junctions.
  memorialAsphalt(b, wallRoad);
  b.box(
    0xe3e3de,
    center,
    0.027,
    (walkNorth + walkEdge) / 2,
    span,
    walkTop - 0.027,
    walkEdge - walkNorth,
    0,
    "paving",
  );
  b.box(0xb3afa7, center, top, curb, span, curbTop - top - capHeight, curbWidth, 0, "stone");
  b.box(0xf4f1e9, center, top, north + 0.337, span, 0.003, 0.105, 0, "mark");
  const slots = b.low ? 4 : 9;
  for (let i = 0; i < span; i++) {
    const x = west + i + 0.5;
    b.box(0xcccac4, x, curbTop - capHeight, curb, 0.993, capHeight, curbWidth, 0, "stone");
    b.box(0x434542, x, top - 0.009, drain, 0.993, 0.011, 0.21);
    for (const rail of [drain - 0.092, drain + 0.092])
      b.box(0x909392, x, top + 0.002, rail, 0.991, 0.004, 0.022);
    for (let j = 0; j < slots; j++)
      b.box(0x92928a, x + (j + 0.5) / slots - 0.5, top + 0.002, drain, 0.039, 0.004, 0.171);
  }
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
const bookFrame = [99, -34, pi / 2] as const;

function earlierBookProps(f: Facade) {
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

function bookRockwork(b: Builder) {
  const finish = tiled(
    "bookStone",
    0.56,
    (p, random) => {
      p.fillStyle = "#e4ded4";
      p.fillRect(0, 0, 256, 256);
      const flecks = ["#70625934", "#fff2d986", "#433e3a40", "#f4eee06e"];
      for (let i = 0; i < 1440; i++) {
        const size = 1 + random() * (i % 7 ? 6 : 16);
        p.fillStyle = flecks[i % flecks.length]!;
        p.fillRect(random() * 256, random() * 256, size, size * (0.32 + random() * 0.63));
      }
    },
    44,
  );
  // 门23 (1be4d4e2242f): a low broken apron grips the holder, then
  // adjoining slanted faces climb into the back of the book.
  for (const [u, v, y, w, h, d, yaw, tilt, roll, tint] of [
    [-1.96, 0.24, 0.49, 0.52, 0.41, 0.63, -0.24, 0.12, -0.31, 0x847b6d],
    [-1.69, 0.49, 0.49, 0.46, 0.5, 0.57, 0.41, -0.15, -0.28, 0x8a7f70],
    [-1.91, -0.18, 0.49, 0.48, 0.63, 0.69, 0.51, 0.28, 0.17, 0x686158],
    [-1.43, -0.19, 0.48, 0.57, 0.73, 0.83, -0.42, -0.21, 0.2, 0x675f54],
    [-1.31, 0.34, 0.49, 0.4, 0.53, 0.54, 0.1, 0.17, -0.27, 0x756b5b],
    [-1.1, 0.27, 0.49, 0.55, 0.64, 0.62, -0.32, -0.15, -0.24, 0x877a68],
    [-1.04, -0.13, 0.48, 0.65, 1.02, 0.75, 0.28, 0.2, -0.38, 0x72665a],
    [-0.82, 0.28, 0.48, 0.5, 0.8, 0.59, 0.12, -0.25, -0.37, 0x908273],
    [-0.67, -0.15, 0.47, 0.72, 1.26, 0.85, -0.21, 0.18, -0.42, 0x7a6f61],
    [-0.5, 0.11, 0.48, 0.59, 1.02, 0.55, 0.56, -0.16, -0.3, 0x817463],
    [-0.28, -0.34, 0.46, 0.69, 1.43, 0.82, 0.46, 0.18, -0.31, 0x6e6458],
    [0.07, -0.39, 0.46, 0.62, 1.34, 0.67, -0.64, 0.16, -0.29, 0x756a5e],
  ] as const) {
    const [x, z] = offset(bookFrame, u, v);
    b.add("lionFacet", tint, x, y, z, w, h, d, bookFrame[2] + yaw, finish, tilt, roll);
  }
}

function bookBrushHolder(b: Builder, f: Facade) {
  const v = 0.214;
  f("column", 0x3a332b, -1.58, 0.52, v, 0.65, 0.81, 0.65, "bronze");
  f("column", 0x7d6d56, -1.58, 1.3, v, 0.727, 0.055, 0.727, "bronze");
  f("column", 0x352e27, -1.58, 1.355, v, 0.634, 0.006, 0.634, "bronze");

  // The tall shaft sits over the existing narrow collision volume.
  f("branch", 0x71604b, -1.672, 1.31, v, 0.126, 1.13, 0.126, "bronze");
  f("column", 0x69563f, -1.672, 2.388, v, 0.169, 0.092, 0.169, "bronze");
  if (revisedGround) {
    if (!b.lib.geometry.has("brushTip")) {
      // 门23 and 窗24 show a low, rounded shoulder tapering to one point.
      const profile = [
        [0, -0.5],
        [0.34, -0.5],
        [0.44, -0.465],
        [0.5, -0.35],
        [0.46, -0.23],
        [0.37, -0.05],
        [0.25, 0.16],
        [0.13, 0.36],
        [0, 0.5],
      ] as const;
      b.lib.geometry.set(
        "brushTip",
        new LatheGeometry(
          profile.map(([radius, y]) => new Vector2(radius, y)),
          12,
        ),
      );
    }
    f("brushTip", 0x948268, -1.672, 2.452, v, 0.198, 0.515, 0.198, "bronze");
  } else {
    f("bead", 0x948268, -1.672, 2.452, v, 0.211, 0.515, 0.211, "bronze");
  }

  // Frontal photos show the slim point and the lower, rounded end about
  // one-third and one-fifth as high above the rim as the tall brush.
  // Their identities remain uncertain.
  function point(u: number, y: number, depth: number) {
    const [x, z] = offset(bookFrame, u, depth);
    return [x, y, z];
  }
  b.beam(
    "bead",
    0x8e7c61,
    point(-1.55, 1.31, 0.25),
    point(-1.413, 1.85, 0.224),
    0.081,
    0.074,
    "bronze",
  );
  b.beam(
    "bead",
    0x82745e,
    point(-1.5, 1.31, 0.15),
    point(-1.268, 1.71, 0.118),
    0.156,
    0.142,
    "bronze",
  );
}

export function openBook(b: Builder) {
  const f = facade(b, ...bookFrame);
  f("folio", 0x3e3430, 0.79, 0.489, 0, 2.67, 1.901, 1.05);
  f("folio", 0xffffff, 0.79, 0.554, 0.077, 2.59, 1.782, 1.08, universityText());
  f("column", 0x5d4934, 0.79, 0.52, 0.36, 0.067, 1.528, 0.067);
  if (!laterBend) {
    earlierBookProps(f);
    return;
  }
  bookRockwork(b);
  bookBrushHolder(b, f);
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
