import { courtFace, insetRoof } from "./school-eaves";
import { artSquare, artReturn } from "./arts-square";
import { edition as comparisonEdition, laterBend, revisedGround } from "./edition";
import { middleCourt } from "./west-court-plan";
import { schoolOf } from "./school-plan";
import { middleWingRoof, splitGable } from "./middle-wing";
import { dacaiRoof } from "./dacai-roof";
import { ceiling, opening, rearBays } from "./shuren-plan";
import { shurenCanopy } from "./shuren-shell";
import { coveredWalk } from "./covered-walk";
import { doorHalf, sideDoors, wallRuns } from "./covered-plan";
import { artFoyer, artRoom } from "./hall-art";
import { artCeiling } from "./hall-plan";
import { residenceCeiling, residenceStorey } from "./dorm-plan";
import { teachingWing, chengdeBridge } from "./school-shell";
import { diningShell } from "./dining";
import { diningRoof } from "./dining-roof";
import { diningCeiling } from "./dining-plan";
import { libraryRoof } from "./library-roof";
import {
  librarySouthBrickWindows,
  librarySouthEntrance,
  librarySouthPortal,
  librarySouthUpperWindows,
} from "./library-entrance";
import {
  libraryBrickBand,
  libraryLowerBays,
  libraryPorchColumns,
  librarySouth,
} from "./library-entrance-plan";
import { facadePlan, gallery as gPlan, linkSection, porchPlan } from "./gallery-plan";
import { residenceEnd } from "./north-residence";
import { residenceGable, residenceGableSides } from "./residence-end";
import { residenceRoof } from "./residence-roof";
import { dormShell, gallerySide, porchCore } from "./gallery";
import { connections, linkSupports, southGate } from "./fixtures";
import { facade, type Builder, type Facade, pi } from "./kit";
import { inscription } from "./materials";
import { diningStorey, wings, seeded, type Wing } from "./site";
const porcelain = 0xf7eedc,
  grey = 0x706f6c,
  frame = 0x694f44,
  red = 0xc87855;
// Identify neighbouring wings that share or obscure a face. Their joint gets a
// single return instead of windows in the party wall.
function visible(idx: number, x: number, z: number) {
  for (const [i, [, u, v, w, d]] of wings.entries()) {
    if (i !== idx && Math.abs(x - u) < w / 2 + 0.09 && Math.abs(z - v) < d / 2 + 0.09) return false;
  }
  return true;
}

// Keep each ridge, end wall and bargeboard in the same section as its eaves.
function pitchedRoof(
  b: Builder,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  rise: number,
  gable: number,
  outer = true,
  steppedEnds: readonly number[] = [],
  roofTint = 0x969498,
) {
  b.box(0x876d59, x, h - 0.16, z, w + 0.79, 0.21, d + 1.23);
  b.box(porcelain, x, h + 0.03, z, w + 1.39, 0.41, d + 1.57);
  b.add("gable", roofTint, x, h + 0.42, z, w + 0.62, rise, d + 1.01, 0, "roof");
  b.add("roofRidge", 0x77767b, x, h + rise + 0.38, z, w + 0.91, 0.28, 0.43);
  for (const side of outer ? [-1, 1] : [1]) {
    if (steppedEnds.includes(side)) continue;
    const u = x + side * w * 0.5;
    b.add(
      "gable",
      gable,
      u,
      h + 0.41,
      z,
      0.7,
      rise,
      d - 0.15,
      0,
      gable === porcelain ? "plain" : "brick",
    );
    for (const end of [-1, 1])
      b.beam(
        "block",
        porcelain,
        [u + side * 0.41, h + 0.51, z + end * (d * 0.5 + 0.52)],
        [u + side * 0.41, h + 0.46 + rise, z],
        0.24,
        0.28,
      );
  }
}

// Pair the reading room casements under a dark transom. 四箴堂 has narrower
// openings in the brickwork and deeper lintels on the opposite side of the square.
function plazaBay(
  f: Facade,
  library: boolean,
  x: number,
  y: number,
  span: number,
  glass: number,
  top: boolean,
  low: boolean,
) {
  const w = span * (library ? 0.68 : 0.57);
  const sill = y + (library ? 0.76 : 0.86);
  const h = top ? 2.23 : library ? 2.16 : 1.98;
  f("block", 0x5d433a, x, sill - 0.084, -0.319, w + 0.24, h + 0.19, 0.18);
  f("block", glass, x, sill, -0.204, w, h, 0.121, "glass");
  f("block", 0xa69682, x, sill - 0.152, -0.18, w + 0.44, 0.15, 0.52);
  f("block", 0x776457, x, sill + h - 0.54, -0.115, w, 0.062, 0.067);
  f("block", 0x514640, x, sill, -0.116, 0.089, h, 0.085);
  if (library && !low) {
    for (const end of [-1, 1])
      f("block", 0x76675a, x + end * w * 0.26, sill, -0.12, 0.048, h, 0.061);
  }
  if (!library) f("block", 0xdbc6b0, x, sill + h + 0.07, -0.168, w + 0.4, 0.159, 0.47);
}

export function classroom(b: Builder, wing: Wing, index: number) {
  const [name, x, z, w, d, n, kind] = wing;
  const dorm = kind === "dorm",
    hall = kind === "hall";
  const fh = dorm ? residenceStorey : hall ? diningStorey : 3.65,
    h = fh * n + 0.33;
  const brick = kind === "art" ? 0xa34e3a : dorm ? 0xb8644c : red;
  const g = seeded(100 + index * 97);
  const library = name === "图书馆",
    decorated = library || name === "四箴堂";
  const { bays, home, photoHall } = facadePlan(wing);
  const span = w / bays;
  const libraryPortal = library && revisedGround;
  const brickBandFloor = 2 * fh + 0.34;
  const brickBandSoffit = brickBandFloor - libraryBrickBand.soffitOffset;
  const annex = library ? span * libraryLowerBays : 0;
  const step = w / 2 - annex;
  const eastHeight = library ? h - fh : h;
  const rise = Math.max(1.2, Math.min(2.3, d * 0.129));
  const steppedEnds = laterBend && home ? residenceGableSides(name, revisedGround) : [];
  if (kind === "class") {
    teachingWing(b, wing);
    if (laterBend && name === "达材楼") {
      dacaiRoof(b, x, z, w, d, h, rise);
    } else if (laterBend && name === middleCourt) {
      const p = schoolOf(wing);
      if (revisedGround) middleWingRoof(b, p);
      else {
        const inset = 2.37;
        pitchedRoof(
          b,
          x + inset / 2,
          (p.face + p.rear) / 2,
          w - inset,
          p.rear - p.face,
          h,
          1.2,
          brick,
          false,
        );
      }
      splitGable(b, p);
    } else if (courtFace(schoolOf(wing))) {
      const roof = insetRoof(schoolOf(wing));
      pitchedRoof(b, x, roof.z, w, roof.depth, h, rise, brick);
    } else
      pitchedRoof(b, x, z, w, d, h, rise, revisedGround && name === "国际部" ? porcelain : brick);
    return;
  }
  const dining = name === "膳食堂";
  const art = kind === "art";
  const bottom = dining ? diningCeiling : art ? artCeiling : dorm ? residenceCeiling : 0.48;
  const balcony = dorm;
  const depth = balcony ? gPlan.recess + 0.18 : 0.47;
  if (dining) {
    diningShell(b);
    b.box(
      brick,
      x,
      bottom + 0.3,
      z,
      w - 0.72,
      eastHeight - bottom - 0.3,
      d - depth * 2,
      0,
      "brick",
    );
  } else if (home) {
    b.box(
      brick,
      x,
      residenceCeiling + 0.23,
      z,
      w - 0.72,
      eastHeight - residenceCeiling - 0.23,
      d - depth * 2,
      0,
      "brick",
    );
    dormShell(b, home, brick);
  } else if (decorated) {
    porchCore(b, wing, eastHeight, brick, bottom);
  } else if (art) {
    artRoom(b, name === "弼时艺术馆西厅");
    b.box(brick, x, bottom + 0.29, z, w - 0.72, eastHeight - bottom - 0.29, d - 0.94, 0, "brick");
  }
  if (library) {
    b.box(brick, x - annex / 2, eastHeight, z, w - annex - 0.12, fh, d - depth * 2, 0, "brick");
    b.box(porcelain, x + step, eastHeight, z, 0.48, fh, d - 0.11);
  }
  if (art) {
    b.box(0xc5c1b8, x, h - 0.28, z, w + 0.29, 0.69, d + 0.37, 0, "stone");
    b.box(0xf2e6d3, x, h + 0.39, z, w + 0.54, 0.16, d + 0.59);
    if (!comparisonEdition) b.box(0x736c5e, x, h + 0.546, z, w - 0.32, 0.013, d - 0.28, 0, "roof");
  } else if (dining && laterBend) diningRoof(b, h);
  else if (library && !comparisonEdition) libraryRoof(b, wing, annex, h, eastHeight, rise);
  else {
    pitchedRoof(
      b,
      x - annex / 2,
      z,
      w - annex,
      d,
      h,
      rise,
      decorated ? porcelain : brick,
      true,
      steppedEnds,
      // The aerials show a cooler gray. Light gives the two slopes their contrast.
      revisedGround && name === "教师公寓" ? 0x999ca1 : undefined,
    );
    if (library)
      pitchedRoof(b, x + step + annex / 2, z, annex, d, eastHeight, rise, porcelain, false);
  }
  for (const side of [-1, 1]) {
    const f = facade(b, x + side * w * 0.5, z, side * pi * 0.5);
    if (art && !comparisonEdition && name === "弼时艺术馆东厅" && side === -1) {
      artReturn(b, false);
      continue;
    }
    const sideDoor =
      decorated && side < 0 ? (library ? sideDoors.library : sideDoors.sizhen) : undefined;
    const sill = sideDoor ? porchPlan.soffit : bottom;
    if (laterBend && side === 1 && name === "学生宿舍北楼") {
      residenceEnd(b, x + w / 2, z, d, h, n);
      continue;
    }
    const endHeight = side === 1 ? eastHeight : h;
    f("block", brick, 0, sill, -0.24, d, endHeight - sill, 0.61, "brick");
    for (const sign of [-1, 1])
      f("block", porcelain, sign * (d * 0.5 - 0.32), 0, 0.07, 0.47, endHeight, 0.44);
    if (steppedEnds.includes(side)) {
      residenceGable(b, wing, h, rise, side);
      continue;
    }
    // Lake reading terrace and open stairs on the plaza wings.
    if (decorated && side === 1) {
      // The library has two offset viewing decks over the water. Keep
      // the inner wall and terrace attachments clear of the bridge.
      if (library) {
        f("block", 0x988d7e, 0, 0, 0, d, 1.5, 0.23, "stone");
        f("block", 0xc0af99, 0, 1.48, 0.129, d, 0.13, 0.17);
      }
      for (const k of library ? [2, 3] : [1, 2, 3]) {
        const half = (library ? 0.349 : 0.26) * d;
        const end = library ? (k === 2 ? 4.39 : 3.34) : 2.5;
        const y = fh * k;
        f("block", porcelain, 0, y - 0.16, end / 2, 2 * half + 0.35, 0.39, end + 0.55);
        f(
          "block",
          library ? porcelain : brick,
          0,
          y,
          end,
          2 * half + 0.39,
          library ? 0.53 : 0.86,
          0.4,
          library ? "stone" : "brick",
        );
        for (const e of [-1, 1]) {
          f("block", porcelain, e * half, y, end / 2, 0.33, library ? 0.53 : 0.86, end, "stone");
          if (library) {
            f("block", frame, e * half, y + 0.99, end / 2, 0.084, 0.071, end + 0.16);
            for (let j = 0; j <= 4; j++)
              f("block", grey, e * half, y + 0.51, (j * end) / 4, 0.07, 0.51, 0.078);
          }
        }
        if (library) {
          f("block", frame, 0, y + 0.99, end, 2 * half + 0.09, 0.07, 0.085);
          for (let j = -8; j <= 8; j++)
            f("block", grey, (half * j) / 9, y + 0.51, end, 0.063, 0.5, 0.066);
          f("block", 0x8c9ca7, 0, y + 0.21, 0.16, 2.92, 2.49, 0.26, "glass");
          f("block", frame, 0, y + 0.21, 0.32, 0.1, 2.49, 0.104);
          for (const j of [-1, 1]) {
            f("block", porcelain, j * 4.56, y - 0.23, end / 2, 0.28, 0.14, end);
            if (k === 2) {
              f("block", brick, j * 4.52, y + 0.2, 0.88, 4.64, 2.51, 1.79, "brick");
              f("block", 0x657884, j * 4.52, y + 0.73, 1.82, 3.89, 1.64, 0.17, "glass");
              f("coping", porcelain, j * 4.52, y + 2.68, 1.08, 4.96, 0.24, 2.19);
            }
          }
        } else {
          f("coping", porcelain, 0, y + 0.85, end, 2 * half + 0.47, 0.13, 0.46);
        }
      }
    }
    if (!(library && side === 1) && visible(index, x + side * (0.6 + w / 2), z)) {
      const count = dining ? 8 : d > 13 ? 3 : 2;
      for (let j = 0; j < count; j++) {
        const u = ((j - (count - 1) * 0.5) * d) / (count + 1);
        for (let k = dining || dorm || art ? 1 : 0; k < n; k++) {
          if (k === 0 && sideDoor && Math.abs(z + u - sideDoor.z) < doorHalf + 1.1) continue;
          f("block", 0x91a4aa, u, 1.13 + fh * k, 0.098, 1.66, fh * 0.55, 0.14, "glass");
          f("block", porcelain, u, 1 + fh * k, 0.172, 1.89, 0.14, 0.34);
          f("block", frame, u, 1.07 + fh * k, 0.184, 0.075, fh * 0.58, 0.09);
        }
      }
    }
  }
  for (const side of [-1, 1]) {
    const f = facade(b, x, z + (side * d) / 2, side === 1 ? 0 : pi);
    if (dorm) {
      gallerySide(b, wing, side, brick, g);
      continue;
    }
    if (art && !comparisonEdition && name === "弼时艺术馆西厅" && side === 1) {
      artReturn(b, true);
      continue;
    }
    const facing = decorated && (library ? side === 1 : side === -1);
    const entryOffset = facing && library ? librarySouth.offset : 0;
    // The porch opening replaces its overlapping bays at ground level.
    for (let i = 0; i < bays; i++) {
      const t = (i + 0.5) * span - w / 2;
      if (!visible(index, x + t * side, z + side * (d / 2 + 0.3))) continue;
      const hue = [0x9cb5bf, 0x899ba8, 0xb3c4bb, 0x788c99, 0x9fadb0];
      const recess = -0.38;
      const centre =
        photoHall && (Math.abs(t) < span * 1.25 || (!facing && t > 0 && t < span * 2.25));
      const half = centre ? opening : porchPlan.half;
      const lobby = facing && Math.abs(t - entryOffset) - span / 2 < half;
      const base = centre ? ceiling : lobby ? porchPlan.soffit : bottom;
      const lower = t * side > step;
      const brickBay = library && facing && lower && x + t < libraryBrickBand.east;
      const bayHeight = lower ? eastHeight : h;
      const post = t - span / 2 + 0.14;
      f("block", brick, t, base, recess - 0.17, span, bayHeight - base, 0.34, "brick");
      if (libraryPortal && facing && Math.abs(post - entryOffset) <= span + 0.15) {
        // Let the continuous upper glazing span both bays. Retain the
        // outer jambs where the ordinary posts overlap the adjoining bays.
        for (const [a, end] of wallRuns(
          post - 0.27,
          post + 0.27,
          entryOffset,
          span - libraryBrickBand.jambInset,
        )) {
          if (end <= a) continue;
          f(
            "block",
            0xc9bdad,
            (a + end) / 2,
            brickBandSoffit,
            0.04,
            end - a,
            bayHeight - brickBandSoffit,
            0.61,
          );
        }
      } else {
        const start =
          photoHall && Math.abs(post) < 4.48
            ? ceiling
            : dining || art
              ? bottom
              : facing && Math.abs(post - entryOffset) < 3
                ? 4.5
                : 0;
        f(
          "block",
          decorated ? 0xc9bdad : porcelain,
          post,
          start,
          0.04,
          decorated ? 0.54 : 0.35,
          bayHeight - start,
          0.61,
        );
      }
      for (let floor = dining || art ? 1 : 0; floor < (lower ? n - 1 : n); floor++) {
        const y = floor * fh + 0.34;
        const ww = span - 0.74;
        const glass = hue[Math.floor(g() * hue.length)]!;
        if (centre && floor === 1) continue;
        if (centre && !facing && floor === 0) {
          // A tall open light well ends the east side of the inner arcade.
          const gap = t > 0;
          f("block", 0xefe4d3, t, 0, -0.29, span, gap ? 2.3 : ceiling, 0.56, "stone");
          if (gap) {
            f("block", frame, t, 2.28, 0.012, span, 0.09, 0.15);
            for (const q of [-1, 0, 1])
              f("block", frame, t + q * (span / 2 - 0.05), 2.32, 0.01, 0.058, ceiling - 2.32, 0.08);
          }
          continue;
        }
        if (lobby && floor === 0) {
          // Close just the sides of the bay. The glass leaves sit in the void.
          if (libraryPortal && brickBay) continue;
          for (const [a, b] of wallRuns(t - span / 2, t + span / 2, entryOffset, half)) {
            const remnant = b - a;
            if (remnant <= 0) continue;
            const u = (a + b) / 2;
            f(
              "block",
              0xa9937f,
              u,
              0,
              -0.14,
              remnant,
              centre ? ceiling : porchPlan.soffit,
              0.83,
              "stone",
            );
            if (remnant > 1.3) {
              f("block", frame, u, 0.56, 0.29, remnant - 0.33, 2.67, 0.122);
              f("block", 0x718991, u, 0.69, 0.367, remnant - 0.52, 2.38, 0.071, "glass");
              f("block", frame, u, 2.49, 0.415, remnant - 0.49, 0.067, 0.074);
            }
          }
          continue;
        }
        if (libraryPortal && brickBay && floor > 0) continue;
        if (brickBay && floor === 2) {
          // Shallow red reading bay on the stepped wing in the plaza panorama.
          f("block", 0xaf533d, t, y - 0.18, 0.014, span, 3.49, 0.787, "brick");
          f("block", porcelain, t, y - 0.33, 0.171, span, 0.21, 0.55);
          for (const offset of [-1, 1]) {
            const at = t + offset * 0.25 * span;
            f("block", 0x745045, at, y + 0.37, 0.413, 0.943, 2.37, 0.057);
            f("block", 0x82929d, at, y + 0.45, 0.447, 0.79, 2.21, 0.036, "glass");
          }
          continue;
        }
        if (decorated) {
          plazaBay(f, library, t, y, span, glass, floor === (lower ? n - 2 : n - 1), b.low);
          continue;
        }
        const paneY = y + 0.73;
        f("block", glass, t, paneY, recess + 0.046, ww, fh - 0.73 - 0.51, 0.13, "glass");
        f("block", porcelain, t, paneY - 0.145, recess + 0.13, ww + 0.33, 0.15, 0.37);
        f("block", frame, t, paneY + fh - 1.91, recess + 0.14, ww, 0.062, 0.06);
        for (let j = -1; j <= 1; j++)
          f("block", 0x5d554c, t + j * ww * 0.253, paneY, recess + 0.135, 0.067, fh - 1.24, 0.08);
      }
    }
    f("block", porcelain, w / 2 - 0.13, 0, 0.04, 0.38, side === 1 ? eastHeight : h, 0.61);
    for (let k = 1; k < n; k++) {
      const offset = k === n - 1 ? annex : 0;
      if (libraryPortal && facing && (k === 1 || k === 3)) {
        // Leave the portal and its upper glazing clear of the floor bands.
        for (const [a, end] of wallRuns(-w / 2, w / 2, entryOffset, span))
          f("block", 0xb9a897, (a + end) / 2, k * fh + 0.2, -0.08, end - a, 0.16, 0.66);
        continue;
      }
      if (photoHall && k === 1) {
        for (const sign of [-1, 1]) {
          const inset = !facing && sign > 0 ? span * rearBays : span;
          f(
            "block",
            0xb9a897,
            sign * (w / 2 + inset) * 0.5,
            k * fh + 0.2,
            -0.08,
            w / 2 - inset,
            0.16,
            0.66,
          );
        }
        continue;
      }
      f(
        "block",
        decorated ? 0xb9a897 : 0xecd3b9,
        (-side * offset) / 2,
        k * fh + 0.2,
        -0.08,
        w - offset,
        0.16,
        0.66,
      );
    }
    if (facing) {
      if (photoHall) shurenCanopy(b);
      else {
        const entrance = entryOffset ? facade(b, librarySouth.x, librarySouth.face, 0) : f;
        if (libraryPortal) {
          const entranceSpan = libraryBrickBand.east - libraryBrickBand.west;
          librarySouthBrickWindows(entrance, entranceSpan, brickBandFloor);
          librarySouthUpperWindows(entrance, entranceSpan, eastHeight);
          librarySouthPortal(entrance, entranceSpan, brickBandSoffit, b.low);
        }
        porch(b, entrance, name);
      }
      // Recessed drainpipes at the edge of the terminal piers.
      for (const e of [-1, 1]) {
        const u = e * (w / 2 - 0.73);
        const top = (u * side > step ? eastHeight : h) - 0.08;
        f("column", 0x796e60, u, 0.28, 0.052, 0.118, top - 0.28, 0.118);
        if (!b.low)
          for (let j = 0.49; j < top; j += fh) {
            f("column", 0x584a41, u, j, 0.052, 0.175, 0.125, 0.175);
            f("block", 0x625546, u, j + 0.01, -0.139, 0.076, 0.084, 0.417);
          }
      }
    }
  }
  if (home) residenceRoof(b, home, z, d, h, rise);
}
function porch(b: Builder, f: Facade, name: string) {
  const library = name === "图书馆";
  const libraryPortal = library && revisedGround;
  const plaque = inscription(name, library ? "#784231" : "#3d4239", "#f9d891");
  if (!libraryPortal) porchFront(b, f, library, plaque);
  const door = library ? sideDoors.library : sideDoors.sizhen;
  const west = facade(b, door.x, door.z, -pi / 2);
  west("block", 0xb4884b, 0, 2.787, 0.13, 1.32, 0.51, 0.098);
  west("block", 0xffffff, 0, 2.816, 0.19, 1.26, 0.452, 0.032, plaque);
  const { steps, rise, width, floor } = porchPlan;
  for (const [i, v] of steps.entries()) {
    f("block", 0xd1c8ba, 0, floor - (steps.length - i) * rise, v / 2, width, rise, v, "stone");
  }
}
function porchFront(
  b: Builder,
  f: Facade,
  library: boolean,
  plaque: ReturnType<typeof inscription>,
) {
  const { offsets, front } = libraryPorchColumns;
  for (const side of [-1, 1]) {
    for (const col of offsets) {
      f(
        "pillar",
        library ? porcelain : 0xb46b50,
        col * side,
        0.12,
        front,
        0.66,
        4.39,
        0.66,
        library ? "stone" : "brick",
      );
      f("coping", porcelain, col * side, 4.02, front, 0.85, 0.39, 0.85);
      f("block", 0xbfb19c, col * side, 0.54, front, 0.76, 0.145, 0.76);
      f("coping", grey, col * side, 0.13, front, 0.88, 0.44, 0.87);
    }
  }
  const photoEntrance = library && !comparisonEdition;
  if (photoEntrance) librarySouthEntrance(f, b.low);
  else {
    f("block", porcelain, 0, 4.4, 1, 15, 0.55, 4.6, "stone");
    if (library) {
      f("hip", 0x67676c, 0, 4.92, 1, 15.63, 1.28, 4.91, "roof");
      f("roofRidge", 0x535860, 0, 6.17, 1, 10.1, 0.19, 0.29);
      for (let i = -5; i <= 5; i++) f("block", 0x814a33, i * 1.32, 4.157, 1, 0.093, 0.246, 4.63);
    } else {
      f("coping", porcelain, 0, 4.93, 1, 15.41, 0.23, 4.77);
      f("block", 0x8b4d3e, 0, 5.14, 1, 14.87, 0.6, 4.4, "brick");
      f("block", porcelain, 0, 5.71, 1, 15.1, 0.16, 4.61);
    }
    const y = library ? 4.06 : 4.64;
    f("block", 0x99643e, 0, y - 0.08, 3.44, 4.55, 1.13, 0.21);
    f("block", 0xffffff, 0, y, 3.56, 4.34, 1, 0.085, plaque);
  }
  for (const side of [-1, 1])
    f("coping", 0xfcecd4, side * 2.97, 4.29, 1.31, 0.64, 0.14, 0.64, "lantern");
}
export function joinWings(b: Builder) {
  const bridgeEnd = b.beginFeature("chengde");
  chengdeBridge(b);
  bridgeEnd();
  for (const link of connections) {
    const [x, z, w, d, h] = link;
    const { deck, clearance, levels, rise, residential } = linkSection(link);
    // Only the clock tower has connectors north of the campus origin.
    const end = residential ? undefined : b.beginFeature(z < 0 ? "clock" : "arts");
    const soffit = deck - (residential ? 0.217 : 0.074);
    b.box(0xb66850, x, deck, z, w, h - deck, d, 0, "brick");
    b.box(porcelain, x, h, z, w + 0.65, 0.44, d + 0.7);
    // Carry the soffit to the edge of the adjoining gallery at both ends.
    b.box(0xfffdf6, x, soffit, z, w + 0.014, deck - soffit + 0.044, d + 0.26);
    for (const [u, v] of linkSupports(link)) {
      b.box(0xb9674a, u, 0.03, v, 0.471, deck - 0.004, 0.471, 0, "brick");
      b.box(0xaaa193, u, 0.036, v, 0.574, 0.533, 0.574, 0, "stone");
      b.box(porcelain, u, clearance - 0.165, v, 0.601, 0.249, 0.601);
    }
    for (const a of [-1, 1]) {
      b.box(
        porcelain,
        x,
        clearance,
        z + a * (d / 2 - 0.972),
        w + 0.11,
        deck - clearance + 0.022,
        0.41,
      );
      b.add(
        "column",
        0xfff7d8,
        x,
        soffit - 0.076,
        z + a * d * 0.222,
        0.329,
        0.09,
        0.329,
        0,
        "lantern",
      );
    }
    for (const axis of [0, 1, 2, 3]) {
      // The ends terminate inside the two adjoining residential galleries.
      if (residential && axis % 2 === 0) continue;
      const side = axis % 2 ? w : d;
      const span = axis % 2 ? d : w;
      const f = facade(b, x, z, (axis * pi) / 2);
      const groups = Math.ceil(span / 4.4),
        pitch = span / groups;
      const plane = side / 2;
      for (let j = 0; j <= groups; j++) {
        const v = (j - groups * 0.5) * pitch;
        f("block", 0xbcbab3, v, deck - 0.11, plane, 0.261, h - deck + 0.11, 0.294, "stone");
        if (j === groups) continue;
        const mid = v + pitch / 2,
          width = pitch - 0.55;
        for (let k = 0; k < levels; k++) {
          const y = deck + k * rise + 0.803,
            height = rise - 1.31;
          f("block", 0x685846, mid, y, plane + 0.037, width + 0.093, height + 0.085, 0.118);
          f(
            "block",
            k % 2 ? 0x97aeaf : 0x9fb7b3,
            mid,
            y + 0.049,
            plane + 0.107,
            width,
            height - 0.025,
            0.049,
            "glass",
          );
          f("block", 0xebe5db, mid, y - 0.101, plane + 0.077, width + 0.308, 0.119, 0.327);
          for (const n of [-1, 0, 1])
            f("block", 0xb2a991, mid + width * n * 0.25, y, plane + 0.134, 0.056, height, 0.069);
          f("block", 0xb6ae9c, mid, y + height - 0.427, plane + 0.138, width, 0.064, 0.077);
        }
      }
      for (let j = 0; j < levels; j++)
        f(
          "block",
          0xc9c6be,
          0,
          deck - (residential ? 0.217 : 0.14) + rise * j,
          plane + 0.056,
          span + 0.336,
          0.222,
          0.288,
        );
    }
    end?.();
  }
  coveredWalk(b);
}

export function artsAndSouth(b: Builder) {
  const foyerEnd = b.beginFeature("arts");
  artFoyer(b);
  if (!comparisonEdition) artSquare(b);
  foyerEnd();
  // Preserve the original northern arcade beside the teaching walk.
  const plaza = facade(b, 13, 37, pi);
  plaza("block", 0xe3d7be, 0, 0.02, 1.3, 35, 0.116, 8, "paving");
  const arcadeEnd = b.beginFeature("arts");
  for (const a of [-1, 1]) {
    plaza("pillar", 0xf5e7ce, 6.69 * a, 0.02, 1.78, 0.41, 3.9, 0.41);
    plaza("block", 0x654333, 6.69 * a, 1.16, 2.06, 0.55, 2.49, 0.15);
  }
  plaza("block", 0xcbbcad, 0, 3.9, 0.83, 15.04, 0.59, 3.16, "stone");
  for (let i = -3; i <= 3; i++) {
    const u = i * 1.73;
    plaza("block", 0x785343, u, 1.09, -0.14, 1.72, 2.55, 0.15);
    plaza("block", 0x80929a, u, 1.19, -0.061, 1.58, 2.31, 0.117, "glass");
    plaza("block", 0xd4c3ad, u, 2.97, 0.002, 1.62, 0.062, 0.074);
  }
  arcadeEnd();
  const gateEnd = b.beginFeature("south");
  // Southwest gate, with the arts frontage visible through the opening.
  // The tiled canopy, four rooftop signs and folding leaves load with the west.
  const gate = facade(b, ...southGate);
  // Keep the gate paving behind the school-side edge of Baoziling Road.
  const streetEdge = revisedGround ? 1.46 : 5.05;
  gate(
    "block",
    0xaaa294,
    0,
    -0.036,
    (streetEdge - 5.05) / 2,
    14.8,
    0.131,
    streetEdge + 5.05,
    "paving",
  );
  for (const dir of [-1, 1]) {
    gate("block", 0xb56749, dir * 5.37, 0, 0, 1.28, 5.09, 1.68, "brick");
    gate("block", 0xbdb4a4, dir * 5.37, 0, 0, 1.31, 0.154, 1.72, "stone");
  }
  gate("block", 0xb76746, -9.11, 0, 0, 6.2, 5.09, 1.68, "brick");
  gate("block", 0xb76746, 6.91, 0, 0, 1.8, 5.09, 1.68, "brick");
  gate("block", 0xb76746, -2.2, 5.06, 0, 20.02, 1.84, 1.68, "brick");
  gate("block", 0xbfad90, -2.2, 5.075, 0, 20.09, 0.193, 1.76);
  gate("block", 0x8b482f, -2.2, 6.865, 0, 20.03, 0.073, 1.69);
  gate("block", 0x413633, 0, 4.35, 0, 9.5, 0.737, 1.66);
  gateEnd();
}
