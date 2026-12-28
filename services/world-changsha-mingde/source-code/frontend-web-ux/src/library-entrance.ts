import { porchPlan } from "./gallery-plan";
import { libraryBrickBand, libraryEntrance as p, libraryPlaques } from "./library-entrance-plan";
import type { Facade } from "./kit";
import { inscription } from "./materials";

const tile = 0xb8bdba;
const joint = 0xd6dbd7;
const sash = 0xaeb8b5;

export function librarySouthBrickWindows(f: Facade, span: number, y: number) {
  // The south photo shows five narrow windows across a single projecting band.
  // Carry the old two-bay volume through behind the shallow brick reveals.
  const brick = 0xaf533d;
  const face = 0.4075;
  const recess = 0.06;
  const revealZ = face - recess / 2;
  const base = y - libraryBrickBand.soffitOffset + 0.31;
  const cap = libraryBrickBand.top - 0.27;
  const sill = y + 0.42;
  const head = y + 2.74;
  const width = 0.58;
  const step = span * 0.148;
  f("block", brick, 0, base, -0.016, span, cap - base, 0.727, "brick");
  f("block", brick, 0, base, revealZ, span, sill - base, recess, "brick");
  f("block", brick, 0, head, revealZ, span, cap - head, recess, "brick");
  f("block", 0xb8b8b0, 0, y - libraryBrickBand.soffitOffset, 0.171, span, 0.31, 0.55, "stone");
  f("block", 0xb6bab8, 0, cap, 0.207, span, 0.27, 0.474, "stone");

  let left = -span / 2;
  for (const column of [-2, -1, 0, 1, 2]) {
    const x = column * step;
    const edge = x - width / 2;
    f("block", brick, (left + edge) / 2, sill, revealZ, edge - left, head - sill, recess, "brick");
    f("block", 0x858883, x, sill, face - 0.039, width, head - sill, 0.033);
    f(
      "block",
      0x82929d,
      x,
      sill + 0.055,
      face - 0.024,
      width - 0.105,
      head - sill - 0.11,
      0.024,
      "glass",
    );
    f("block", sash, x, sill + 0.72, face - 0.014, width - 0.105, 0.036, 0.018);
    left = x + width / 2;
  }
  f(
    "block",
    brick,
    (left + span / 2) / 2,
    sill,
    revealZ,
    span / 2 - left,
    head - sill,
    recess,
    "brick",
  );
}

export function librarySouthUpperWindows(f: Facade, span: number, eave: number) {
  const width = span - 2 * libraryBrickBand.jambInset;
  const bottom = libraryBrickBand.top;
  const height = eave - 0.16 - bottom;
  const frame = 0x889896;
  const frameZ = -0.075;
  const rail = 0.073;
  // Five groups observed across the continuous strip. Three groups have
  // an additional sash within the middle row of the Sculta photo study.
  const edges = [0, 0.17, 0.41, 0.58, 0.82, 1];
  const lowerRail = bottom + height * 0.29;
  const upperRail = bottom + height * 0.8;
  f("block", 0x9db4bc, 0, bottom, frameZ - 0.075, width, height, 0.088, "glass");
  for (const y of [bottom, lowerRail, upperRail, bottom + height - rail])
    f("block", frame, 0, y, frameZ, width, rail, 0.1);
  for (const [i, edge] of edges.entries()) {
    const x = (edge - 0.5) * (width - rail);
    f("block", frame, x, bottom, frameZ - 0.012, rail, height, 0.08);
    if (i % 2 === 0 && i + 1 < edges.length) {
      const center = (x + (edges[i + 1]! - 0.5) * (width - rail)) / 2;
      f(
        "block",
        frame,
        center,
        lowerRail + rail,
        frameZ - 0.013,
        0.05,
        upperRail - lowerRail - rail,
        0.075,
      );
    }
  }
}

function libraryPlaque(f: Facade, glyph: string, x: number, y: number, face: number, low: boolean) {
  const { width, height, depth } = p.plaque;
  f("block", 0x634537, x, y, face + 0.05, width, height, 0.1);
  const letter = inscription(glyph, "#784d3c", "#82b384", low ? 139 : 171);
  f(
    "block",
    0xffffff,
    x,
    y + 0.014,
    face + depth - 0.015,
    width - 0.035,
    height - 0.028,
    0.024,
    letter,
  );
}

export function librarySouthPortal(f: Facade, span: number, brickSoffit: number, low: boolean) {
  const opening = p.glassSpan;
  const pier = (span - opening) / 2;
  const front = 0.14;
  const lintelFace = -0.035;
  const lintelBottom = 5.29;
  const lintelTop = 6.46;
  const sill = porchPlan.soffit;
  const head = brickSoffit - 0.12;
  const finish = 0x58696e;

  // The piers and glazing are set into the existing south wall beneath the
  // brick band. Their faces stay inside that wall's collision envelope.
  for (const side of [-1, 1]) {
    const x = (side * (opening + pier)) / 2;
    f("block", tile, x, 0, front - 0.41, pier, brickSoffit, 0.82, "stone");
    for (let y = 0.48; y < brickSoffit; y += 0.48)
      f("block", joint, x, y, front, pier, 0.012, 0.006);
    const sideWidth = opening / 2 - porchPlan.half;
    const sideLight = side * (opening / 2 - sideWidth / 2);
    f("block", finish, sideLight, porchPlan.floor, 0.075, sideWidth, sill - porchPlan.floor, 0.09);
    f(
      "block",
      0x54646a,
      sideLight,
      porchPlan.floor + 0.12,
      0.121,
      sideWidth - 0.12,
      sill - porchPlan.floor - 0.19,
      0.03,
      "glass",
    );
  }
  f("block", tile, 0, head, -0.22, opening, brickSoffit - head, 0.68, "stone");
  const lintelHeight = lintelTop - lintelBottom;
  f("block", tile, 0, lintelBottom, lintelFace - 0.085, opening, lintelHeight, 0.17);
  for (let i = 1; i < 18; i++)
    f(
      "block",
      joint,
      (i / 18 - 0.5) * opening,
      lintelBottom,
      lintelFace,
      0.012,
      lintelHeight,
      0.006,
    );
  for (let row = 1; row < 4; row++)
    f(
      "block",
      joint,
      0,
      lintelBottom + (lintelHeight * row) / 4,
      lintelFace,
      opening,
      0.012,
      0.006,
    );

  for (const [bottom, top] of [
    [sill, lintelBottom],
    [lintelTop, head],
  ] as const) {
    f("block", 0x33464d, 0, bottom, -0.115, opening, top - bottom, 0.07, "glass");
    for (const division of [-1, 0, 1])
      f("block", sash, (division * opening) / 4, bottom, -0.07, 0.055, top - bottom, 0.055);
    for (const y of [bottom, top - 0.06]) f("block", finish, 0, y, -0.07, opening, 0.06, 0.055);
  }
  f("block", sash, 0, 4.34, -0.065, opening, 0.062, 0.06);
  for (const { glyph, x } of libraryPlaques)
    libraryPlaque(f, glyph, x, (lintelBottom + lintelTop - p.plaque.height) / 2, lintelFace, low);
}

export function librarySouthEntrance(f: Facade, low: boolean) {
  f("block", tile, 0, p.soffit, p.middle, p.span, p.sill - p.soffit, p.depth, "stone");
  // Keep the backing behind both glazed openings and the tiled front lintel.
  f("block", 0x767b78, 0, p.sill, p.middle - 0.05, p.upperSpan, p.cap - p.sill, p.depth - 0.1);
  f("block", tile, 0, p.cap, p.middle, p.upperSpan, p.top - p.cap, p.depth);
  const flank = (p.upperSpan - p.glassSpan) / 2;
  for (const side of [-1, 1])
    f(
      "block",
      tile,
      (side * (p.glassSpan + flank)) / 2,
      p.sill,
      p.face - 0.05,
      flank,
      p.cap - p.sill,
      0.1,
    );
  const height = p.clerestory - p.lintel;
  f("block", tile, 0, p.lintel, p.face - 0.05, p.glassSpan, height, 0.1);
  for (let i = 1; i < p.tilesAcross; i++)
    f(
      "block",
      joint,
      (i / p.tilesAcross - 0.5) * p.glassSpan,
      p.lintel,
      p.face,
      0.012,
      height,
      0.006,
    );
  for (let i = 1; i < p.tileRows; i++)
    f(
      "block",
      joint,
      0,
      p.lintel + (height * i) / p.tileRows - 0.006,
      p.face,
      p.glassSpan,
      0.012,
      0.006,
    );

  for (const [bottom, top] of [
    [p.sill, p.lintel],
    [p.clerestory, p.cap],
  ] as const) {
    const h = top - bottom;
    f("block", 0x33464d, 0, bottom, p.face - 0.062, p.glassSpan, h, 0.073, "glass");
    for (const panel of [-1, 0, 1])
      f("block", sash, (panel * p.glassSpan) / 4, bottom, p.face - 0.024, 0.04, h, 0.049);
  }
  for (const { glyph, x, y } of libraryPlaques) libraryPlaque(f, glyph, x, y, p.face, low);
}
