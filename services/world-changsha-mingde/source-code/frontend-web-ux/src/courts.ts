import { CatmullRomCurve3, Vector3 } from "three";
import { revisedGround, laterBend } from "./edition";
import { gardenIsland } from "./forecourt-garden";
import { inscribedStones } from "./inscribed-stones";
import { academicReliefs, memorialCrossing, openBook, roundel } from "./court-art";
import { bridge, laneLights, libraryCrossing, libraryEndPost, libraryBeds } from "./fixtures";
import { type Builder, pi, facade } from "./kit";
import { walks, walkPost, walkBench, wallPortalPost } from "./covered-plan";
import { beds, yards } from "./plantings";
import {
  courtyardBenches,
  crossesNorthCourt,
  northCourtApproach,
  northCourtEastBed,
  northCourtEastEdge,
  northCourtPaving,
  northCourtPlanting,
  northCourtSoil,
  northCourtTop,
  northCourtZ,
} from "./north-court-plan";
import { seeded } from "./site";
import { wallRoad } from "./wall-plan";
import { shrub } from "./grove";
import { paint, decal, inscription } from "./materials";
const edge = 0xc9bcab;
const dark = 0x4a4940;
export function bench(b: Builder, x: number, z: number, facing: number) {
  const f = facade(b, x, z, facing);
  for (const a of [-1, 1]) {
    f("pillar", dark, 0.89 * a, 0.1, 0, 0.115, 0.48, 0.48);
    f("block", dark, 0.89 * a, 0.16, -0.21, 0.11, 0.84, 0.09);
  }
  for (let i = -2; i <= 2; i++) f("block", 0xaa6542, 0, 0.55, i * 0.121, 2.32, 0.068, 0.116);
  for (let i = 0; i < 3; i++) f("block", 0xbb7650, 0, 0.69 + i * 0.122, -0.23, 2.32, 0.115, 0.088);
}
function lamp(b: Builder, x: number, z: number, high: boolean) {
  const h = high ? 7.1 : 3.74;
  b.add("column", dark, x, 0.05, z, 0.129, h, 0.129);
  b.add("branch", 0x746858, x, 0.05, z, 0.37, 0.81, 0.37);
  b.add("column", 0x987d53, x, h - 0.26, z, 0.22, 0.37, 0.22);
  for (const k of high ? [-1, 0, 1] : [0]) {
    const y = h + (k === 0 ? 0.33 : 0),
      v = z + k * 0.48;
    b.beam("column", 0x84734d, [x, h - 0.45, z], [x, y, v], 0.062);
    b.add("coping", 0x786344, x, y, v, 0.29, 0.08, 0.29);
    b.add("pillar", 0xffefd3, x, y + 0.078, v, 0.246, 0.49, 0.246, 0, "lantern");
    for (const side of [-1, 1]) b.box(dark, x + 0.11 * side, y + 0.07, v, 0.044, 0.512, 0.263);
    b.add("hip", dark, x, y + 0.57, v, 0.364, 0.16, 0.382);
  }
}
// The square has tapering light clusters on tall steel masts. Place the
// rings around one shaft to keep the same footprint as the path obstacles.
function plazaLamp(b: Builder, x: number, z: number) {
  const steel = 0x858278;
  b.add("column", dark, x, 0.14, z, 0.209, 7.18, 0.209);
  b.add("branch", steel, x, 0.14, z, 0.38, 0.86, 0.38);
  for (let j = 0; j < 3; j++) {
    const y = 4.86 + j * 1.11;
    const r = 0.665 - 0.149 * j;
    b.add("column", steel, x, y, z, 2 * r, 0.08, 2 * r);
    const count = b.low ? 4 : 6;
    for (let i = 0; i < count; i++) {
      const angle = (i * 2 * pi) / count + j * 0.38;
      const u = x + Math.sin(angle) * r,
        v = z + Math.cos(angle) * r;
      b.beam("column", dark, [x, y - 0.88, z], [u, y, v], 0.058);
      b.add("column", steel, u, y, v, 0.114, 0.134, 0.114);
      b.add("pillar", 0xffefd3, u, y + 0.124, v, 0.087, 0.411, 0.087, angle, "lantern");
    }
  }
}
// Leave both 4.6 m crosswalks unobstructed all the way to the west curb.
// The last circular bed previously put a crown at eye level in the crossing.
export function libraryBorder(b: Builder, direction: number, r: () => number) {
  const planters = libraryBeds(direction);
  for (let j = 0; j < 28; j++) {
    const z = -34 + direction * (11.9 + j * 0.891);
    if (j > 5 && Math.abs(z - libraryCrossing(direction)) >= 4.1)
      shrub(b, 82.29, 0.094, z, 0.97, 0.85, 0x617534);
  }
  // Reserve the old random rotations of the inscribed stone and the end
  // post, so changing the hedge never changes the rest of the forecourt.
  r();
  for (const { postX, postZ } of planters)
    b.add("plinth", 0x928169, postX, 0.08, postZ, 1.2, 1.21, 1.45, r(), "stone");
  r();
  const post = libraryEndPost(direction);
  b.add(
    "plinth",
    0x928169,
    post.x,
    post.bottom,
    post.z,
    post.width,
    post.top - post.bottom,
    post.depth,
    0,
    "stone",
  );
  for (const { x, z, radius, crown } of planters) {
    b.add("column", edge, x, 0.08, z, 2 * radius, 0.22, 2 * radius, 0, "stone");
    if (revisedGround)
      b.add(
        "column",
        0x627838,
        x,
        0.295,
        z,
        2 * radius - 0.24,
        0.035,
        2 * radius - 0.24,
        0,
        "grass",
      );
    else shrub(b, x, 0.25, z, crown, 2.51, 0x3c692d);
  }
}
function forecourt(b: Builder) {
  const r = seeded(8824);
  for (const { x, z, direction } of beds) {
    if (laterBend) gardenIsland(b, x, z, direction, r);
    else {
      b.add("coping", edge, x, 0.119, z, 18.74, 0.16, 10.73, 0, "stone");
      b.box(0x93ad52, x, 0.27, z, 18.23, 0.081, 10.27, 0, "grass");
      // Overlapping planted crescents pull the corners in towards the square.
      for (let i = 0; i < 33; i++) {
        const a = (i / 32) * 2 * pi;
        const u = x + 7.41 * Math.cos(a),
          v = z + direction * (3.57 * Math.sin(a) + 0.6 * Math.cos(a * 3));
        // Leave a low, clear foreground in front of the library inscription.
        const low = u > 135.4 && v > -51.8 && v < -45;
        shrub(
          b,
          u,
          0.343,
          v,
          0.72 + r() * 0.38,
          (0.61 + r() * 0.18) * (low ? 0.32 : 1),
          low ? 0x843e39 : i % 6 < 4 ? 0x51812b : 0x6a8b2a,
        );
      }
      for (let i = 0; i < 9; i++) {
        const a = (i * pi) / 4.5;
        shrub(
          b,
          x + 2.8 * Math.sin(a),
          0.35,
          z + 2.4 * Math.cos(a),
          1.35,
          0.87,
          i % 2 ? 0x863938 : 0x702427,
        );
      }
    }
    plazaLamp(b, x - 8.74, z - 5.07 * direction);
    bench(b, x + 3.7, z - 6.12 * direction, direction === 1 ? pi : 0);
  }
  // The freestanding board angles towards the centre of the square.
  // Show the school motto in place of a date-specific announcement.
  const display = facade(b, 93.5, -52.4, pi * 0.25);
  display("pillar", 0x706c68, 0, 0.31, 0, 0.66, 2.14, 0.61);
  display("coping", 0xada497, 0, 0.3, 0, 1.41, 0.29, 0.9, "stone");
  display("block", 0xc5c5bd, 0, 1.54, 0, 6.88, 3.61, 0.434);
  display("block", 0x3f3935, 0, 1.75, 0.239, 6.51, 3.23, 0.106);
  const screen = decal(
    paint(576, 280, (ctx, w, h) => {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#4e403d");
      bg.addColorStop(1, "#231c1a");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "40px STSong, serif";
      ctx.fillStyle = "#d38d64";
      ctx.fillText("明 德 中 学", w / 2, 65);
      for (const x of [64, 405]) ctx.fillRect(x, 64, 107, 2);
      ctx.font = "bold 99px STSong,serif";
      ctx.fillStyle = "#d97854";
      ctx.fillText("坚 苦 真 诚", w / 2, 174);
      ctx.fillStyle = "#13080477";
      for (let i = 0; i < h; i += 4) ctx.fillRect(0, i, w, 1);
      for (let i = 0; i < w; i += 4) ctx.fillRect(i, 0, 1, h);
    }),
    false,
  );
  display("block", 0xffffff, 0, 1.83, 0.306, 6.3, 3.064, 0.044, screen);
  display("block", 0x877f76, 0, 1.55, -0.228, 6.45, 3.36, 0.118);
  for (const direction of [-1, 1]) {
    b.box(0xd1c4af, 109, 0.06, libraryCrossing(direction), 62, 0.047, 4.6, 0, "paving");
    for (let i = 0; i < 8; i++)
      b.box(
        0xf2ede0,
        113 + i * 1.11,
        0.074,
        libraryCrossing(direction) - direction * 3.08,
        0.68,
        0.014,
        6.15,
      );
    libraryBorder(b, direction, r);
  }
  inscribedStones(b);
  // A book and a low planter on the central axis, as seen from the main gate.
  const bookEnd = b.beginFeature("book");
  b.add("coping", edge, 99, 0.14, -34, 3.24, 0.19, 5.33, 0, "stone");
  b.add("coping", 0x625348, 99, 0.33, -34, 2.49, 0.19, 4.65, 0, "stone");
  openBook(b);
  for (let i = 0; i < 19; i++) {
    const z = -36.32 + i * 0.26;
    shrub(b, 100.39, 0.28, z, 0.26, 0.34, 0x4f762f);
    for (let j = 0; j < 3; j++)
      b.add(
        "bead",
        i % 3 ? 0xf49b67 : 0xfce1c5,
        100.4 + r() * 0.21,
        0.52 + r() * 0.14,
        z + r() * 0.17,
        0.109,
        0.088,
        0.11,
      );
  }
  bookEnd();
  if (!laterBend) roundel(b);
}
// The two aerial views show a red ring with a west-facing notch and
// lower green planting around it. The east curve passes under the tree.
const northCourtRing = new CatmullRomCurve3(
  [
    [37.05, -55.85],
    [36.55, -57.15],
    [37, -58.35],
    [38.35, -58.85],
    [40, -58.75],
    [41.65, -58.25],
    [43.05, -57.35],
    [43.65, -55.85],
    [42.85, -54.15],
    [41.55, -53.1],
    [39.9, -52.5],
    [38.2, -52.5],
    [36.9, -53.05],
    [36.55, -54.25],
  ].map(([x, z]) => new Vector3(x, 0, z)),
  true,
);

function northCourtShrubs(b: Builder) {
  const count = Math.ceil(northCourtRing.getLength() / 0.53);
  for (let i = 0; i < count; i++) {
    const u = i / count;
    const { x, z } = northCourtRing.getPointAt(u);
    const tangent = northCourtRing.getTangentAt(u);
    const red = i % 3 ? 0x793b41 : 0x703239;
    const green = i % 3 ? 0x829a3e : 0x748d36;
    shrub(b, x, northCourtSoil, z, 0.5, 0.46, red, red);
    shrub(b, x + 0.98 * tangent.z, northCourtSoil, z - 0.98 * tangent.x, 0.72, 0.36, green, green);
  }
}

function restoredNorthCourt(b: Builder) {
  const grassInset = 0.15;
  for (const { west, east, north, south } of northCourtPaving)
    b.box(
      0xb8bab9,
      (west + east) / 2,
      northCourtTop - 0.13,
      (north + south) / 2,
      east - west,
      0.13,
      south - north,
      0,
      "paving",
    );
  for (const { west, east, north, south, height } of northCourtPlanting) {
    const x = (west + east) / 2,
      z = (north + south) / 2,
      width = east - west,
      depth = south - north;
    const rim = northCourtSoil - 0.025;
    b.box(0xbcb8aa, x, 0.05, z, width, rim - 0.05, depth, 0, "stone");
    b.box(
      0x769544,
      x,
      rim,
      z,
      width - 2 * grassInset,
      northCourtSoil - rim,
      depth - 2 * grassInset,
      0,
      "grass",
    );
    const hedgeBase = northCourtSoil - 0.02;
    for (const edgeZ of [north + 0.37, south - 0.37])
      b.box(0x647d3e, x, hedgeBase, edgeZ, width - 0.36, height - hedgeBase, 0.38, 0, "leaves");
    for (const edgeX of [west + 0.37, east - 0.37]) {
      const start = north + 0.56;
      const end =
        edgeX === east - 0.37 &&
        east === northCourtEastEdge.west &&
        north < northCourtEastEdge.north &&
        south > northCourtEastEdge.north
          ? northCourtEastEdge.north
          : south - 0.56;
      b.box(
        0x647d3e,
        edgeX,
        hedgeBase,
        (start + end) / 2,
        0.38,
        height - hedgeBase,
        end - start,
        0,
        "leaves",
      );
    }
  }
  northCourtShrubs(b);
  const rim = northCourtSoil - 0.025;
  for (const { west, east, north, south } of northCourtEastBed) {
    const x = (west + east) / 2;
    const z = (north + south) / 2;
    // Cover the old rim where the two stretches of the same bed join.
    const join = west === northCourtEastEdge.west ? grassInset : 0;
    b.box(0xbcb8aa, x, 0.05, z, east - west, rim - 0.05, south - north, 0, "stone");
    b.box(
      0x769544,
      x - join / 2,
      rim,
      z,
      east - west + join,
      northCourtSoil - rim,
      south - north,
      0,
      "grass",
    );
  }
  const { west, east, north, south } = northCourtEastEdge;
  const hedgeBase = northCourtSoil - 0.02;
  const hedgeHeight = northCourtEastBed[0]!.height - hedgeBase;
  b.box(
    0x647d3e,
    (west + east) / 2,
    hedgeBase,
    south - 0.19,
    east - west,
    hedgeHeight,
    0.38,
    0,
    "leaves",
  );
  b.box(
    0x647d3e,
    east - 0.19,
    hedgeBase,
    (north + south - 0.38) / 2,
    0.38,
    hedgeHeight,
    south - north - 0.38,
    0,
    "leaves",
  );
}
export function quadrangle(b: Builder, z: number) {
  if (revisedGround && z === northCourtZ) {
    restoredNorthCourt(b);
    return;
  }
  const paving = 0xe1d2ba;
  const { west, east, north, courtEdge, south, top } = northCourtApproach;
  const bedWidth = 45.79;
  const bedWest = 30 - bedWidth / 2;
  const bedEast = 30 + bedWidth / 2;
  function slab(x0: number, x1: number, z0: number, z1: number, tint = paving) {
    b.box(tint, (x0 + x1) / 2, top - 0.13, (z0 + z1) / 2, x1 - x0, 0.13, z1 - z0, 0, "paving");
  }
  if (crossesNorthCourt(z, -1)) {
    // ad330a4c531a and 76f289611266 show continuous grey slabs from
    // the gallery, through the planting beds, to the central walk.
    slab(west, east, north, south, 0xb8bab9);
    slab(1, west, courtEdge, south);
    slab(east, 69, courtEdge, south);
    slab(1, 69, south, z + 11);
  } else {
    slab(1, 69, z - 11, z + 11);
  }
  b.box(0xd9cdb7, 35, 0.091, z, 67, 0.056, 4, 0, "stone");
  for (const side of [-1, 1]) {
    const v = z + side * 6.64;
    const opening = crossesNorthCourt(z, side);
    const plots: [number, number][] = opening
      ? [
          [bedWest, west],
          [east, bedEast],
        ]
      : [[bedWest, bedEast]];
    for (const [a, c] of plots) {
      const center = (a + c) / 2;
      const width = c - a;
      b.add("coping", edge, center, 0.09, v, width, 0.143, 7.89, 0, "stone");
      b.box(0x8aab53, center, 0.193, v, width - 0.4, 0.072, 7.48, 0, "grass");
    }
    const edgingZ = z + side * 1.79;
    if (opening) {
      b.box(0xb29479, (2 + west) / 2, 0.133, edgingZ, west - 2, 0.03, 0.122);
      b.box(0xb29479, (east + 68) / 2, 0.133, edgingZ, 68 - east, 0.03, 0.122);
    } else {
      b.box(0xb29479, 35, 0.133, edgingZ, 66, 0.03, 0.122);
    }
    for (let i = 0; i < 13; i++) {
      const u = 9.7 + i * 3.31;
      if (opening && u + 1.65 > west && u - 1.65 < east) continue;
      shrub(b, u, 0.22, v + side * 1.62, 1.24, 0.84 + (i % 3) * 0.25, i % 3 ? 0x527737 : 0x6d933a);
    }
    for (const x of courtyardBenches(z, side)) {
      bench(b, x, z + side * 2.21, side > 0 ? pi : 0);
      lamp(b, x + 1.94, z + side * 2.46, false);
    }
  }
}
function memorialWalk(b: Builder) {
  // Inner faces of the covered walk. The wood panels carry the school's motto.
  const motto = [..."坚苦真诚"].map((g) => inscription(g, "#462b23", "#cfab71"));
  for (const { x, z, step: d, half, bays } of walks) {
    for (let i = 0; i < bays; i++) {
      const v = z + i * d;
      for (const side of [-1, 1]) {
        if (!walkPost(d > 0, side, i)) continue;
        const a = x + side * half;
        if (wallPortalPost(d > 0, i) === undefined) {
          b.box(0x653a2e, a - side * 0.271, 1.16, v, 0.051, 1.82, 0.41);
          for (const [j, mat] of motto.entries())
            b.box(
              0xffffff,
              a - side * 0.305,
              2.48 - j * 0.392,
              v,
              0.31,
              0.33,
              0.027,
              (-side * pi) / 2,
              mat,
            );
        }
        if (walkBench(d > 0, side, i)) {
          const cx = a - 0.07 * side,
            cz = v + d * 0.5;
          b.box(0xb5a88e, cx, 0.585, cz, 0.47, 0.11, 2.48, 0, "stone");
          b.add("panel", 0xffffff, cx, 0.132, cz, 1.24, 0.003, 3.33, 0, "shadow");
          for (const s of [-1, 1]) {
            const foot = cz + s * 0.88;
            b.add("coping", 0x92836c, cx, 0.13, foot, 0.403, 0.458, 0.225, 0, "stone");
            if (!b.low) {
              b.box(0x746956, cx, 0.132, foot, 0.448, 0.059, 0.291);
              b.box(0x84745e, cx, 0.527, foot, 0.442, 0.061, 0.297);
            }
          }
        }
      }
    }
  }
}
// In view well before the visitor reaches the lake. The edge of the
// path and its solid wall must still be visible if the lake kit is slow.
function northWalk(b: Builder) {
  const { start, z } = bridge;
  if (laterBend) memorialCrossing(b);
  else b.path(0xd3d1c8, [start + 1, z], [66, z], 3.92, 0.097, 0.124, "path");
  const pavilionStart = laterBend ? wallRoad.north - wallRoad.curbWidth : z;
  b.path(0xd3d1c8, [109, pavilionStart], [108.5, -110.4], 3.2, 0.098, 0.14, "path");
  const reliefsEnd = b.beginFeature("academicians");
  academicReliefs(b);
  reliefsEnd();
}

export function courts(b: Builder) {
  forecourt(b);
  memorialWalk(b);
  for (const z of yards) quadrangle(b, z);
  b.box(0xe6d6be, 68.3, 0.042, -34, 32, 0.086, 22.8, 0, "paving");
  b.box(0xd8ccb8, 60.58, 0.03, -34, 9, 0.09, 47, 0, "paving");
  b.box(0xe6d7c0, 69, 0.07, -34, 11, 0.062, 76, 0, "paving");
  for (const [x, z, high] of laneLights) lamp(b, x, z, high);
  northWalk(b);
}
export function avenues(b: Builder) {
  for (let i = 0; i < 11; i++) if (i !== 4) lamp(b, 165, -135 + i * 25, true);
}
