import { edition, libraryEntryRevision } from "./edition";
import { wings, type Point } from "./site";

const [, center, z, width, depth] = wings.find(([name]) => name === "图书馆")!;
const pitch = width / Math.max(4, Math.round(width / 4.7));
export const libraryLowerBays = 4;
const brickBays = 2;
const brickWest = center + width / 2 - libraryLowerBays * pitch;
export const libraryBrickBand = {
  west: brickWest,
  east: brickWest + brickBays * pitch,
  soffitOffset: 0.33,
  jambInset: 0.13,
  // Bounds of the projecting stone and brick above the recessed entrance.
  front: 0.446,
  bottom: 7.31,
  top: 10.95,
};

function southLayout(aligned: boolean) {
  const x = aligned ? (libraryBrickBand.west + libraryBrickBand.east) / 2 : center;
  return {
    x,
    offset: x - center,
    face: z + depth / 2,
    approach: [x, -67] as Point,
    interior: [x, -80.5] as Point,
    aligned,
  };
}
export type LibrarySouthLayout = ReturnType<typeof southLayout>;
export const previousLibrarySouth = southLayout(false);
// The photographs locate the entrance under the low-wing brick band. The
// dimensions and the shelf clearance below are provisional game geometry.
export const alignedLibrarySouth = southLayout(true);
export const librarySouth = libraryEntryRevision ? alignedLibrarySouth : previousLibrarySouth;
export const libraryAisleHalf = 1.55;
export const libraryPorchColumns = { offsets: [3.5, 6.4], front: 2.11, collisionFront: 2.1 };

// Ground 8 retains the flat canopy and its original collision bounds.
export const libraryEntrance = {
  span: 15,
  upperSpan: 13.5,
  depth: 4.6,
  middle: 1,
  face: 3.3,
  soffit: 4.4,
  sill: 4.55,
  lintel: 5.24,
  clerestory: 5.99,
  cap: 6.19,
  top: 6.24,
  glassSpan: 7.9,
  tilesAcross: 32,
  tileRows: 3,
  plaque: { width: 0.69, height: 0.56, depth: 0.13, pitch: 1.13 },
} as const;

const title = [..."黃興圖書館"];
const p = libraryEntrance;
export const libraryPlaques = title.map((glyph, i) => ({
  glyph,
  x: (i - (title.length - 1) / 2) * p.plaque.pitch,
  y: (p.lintel + p.clerestory - p.plaque.height) / 2,
}));

export function libraryEntrySolids(
  x: number,
  face: number,
  solid: (x: number, z: number, w: number, d: number, hi: number, lo: number) => void,
) {
  if (edition) {
    solid(x, face + 1.05, 15.69, 4.95, 6.25, 4.37);
    return;
  }
  solid(x, face + p.middle, p.span, p.depth, p.sill, p.soffit);
  solid(x, face + p.middle, p.upperSpan, p.depth, p.top, p.sill);
  for (const plaque of libraryPlaques)
    solid(
      x + plaque.x,
      face + p.face + p.plaque.depth / 2,
      p.plaque.width,
      p.plaque.depth,
      plaque.y + p.plaque.height,
      plaque.y,
    );
}
