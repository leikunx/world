import { gallery } from "./gallery-plan";
import { facade, pi, type Builder, type Facade } from "./kit";
import { internationalSouthRecess, levelY, slab, storey, wall, type School } from "./school-plan";

const brick = 0xb16650;
const concrete = 0xc9c7be;
const aluminium = 0x8d9494;
const reveal = 0x604638;

// Estimates mapped from the south elevation to the existing game footprint.
const eastPanes = [
  [-9.05, 2.55],
  [-4.9, 2.85],
  [-1.03, 2.8],
  [2.71, 2.78],
  [6.42, 2.82],
  [10.05, 2.83],
  [13.72, 2.9],
  [17.28, 2.7],
] as const;
const westPanes = [
  [-17.83, 1.56],
  [-12.54, 1.6],
] as const;
const piers = [-18.94, -11.27, -7.05, -3.18, 0.65, 4.46, 12.02, 15.64, 18.94] as const;

type Opening = {
  x: number;
  width: number;
  sill: number;
  height: number;
  backing?: { z: number; depth: number; returnWidth: number };
};

// Closed masonry runs form the reveals. The deep west slot terminates in a
// shadowed backing within the shell, short of the existing teaching rooms.
function masonry(
  f: Facade,
  start: number,
  end: number,
  base: number,
  height: number,
  openings: Opening[],
  low: boolean,
) {
  const solid = (a: number, c: number, bottom: number, h: number) => {
    if (c > a && h > 0) f("block", brick, (a + c) / 2, bottom, -0.07, c - a, h, 0.34, "brick");
  };
  let cursor = start;
  for (const { x, width, sill, height: opening, backing } of openings) {
    const a = x - width / 2;
    const c = x + width / 2;
    const bottom = base + sill;
    solid(cursor, a, base, height);
    solid(a, c, base, sill);
    solid(a, c, bottom + opening, height - sill - opening);
    cursor = c;
    if (backing) {
      const { returnWidth } = backing;
      f("block", reveal, x, bottom, backing.z, width, opening, backing.depth, "brick");
      for (const side of [-1, 1])
        f(
          "block",
          reveal,
          x + side * ((width + returnWidth) / 2),
          bottom,
          -0.82,
          returnWidth,
          opening,
          1.22,
          "brick",
        );
      f("block", brick, x, bottom - 0.075, -0.81, width, 0.075, 1.25, "brick");
      f("block", concrete, x, bottom + opening, -0.81, width, 0.075, 1.25);
      continue;
    }
    f("block", 0x768a8c, x, bottom, -0.215, width, opening, 0.055, "glass");
    f("block", aluminium, x, bottom + opening * 0.75, -0.18, width, 0.052, 0.085);
    const divisions = !low && width > 2 ? 4 : 2;
    for (let i = 0; i <= divisions; i++)
      f(
        "block",
        aluminium,
        x + width * (i / divisions - 0.5),
        bottom,
        -0.181,
        0.051,
        opening,
        0.086,
      );
    f("block", concrete, x, bottom - 0.12, -0.01, width + 0.13, 0.12, 0.43);
  }
  solid(cursor, end, base, height);
}

function entryCanopy(b: Builder, p: School, scale: number) {
  const x = p.x + 7.54 * scale;
  const z = p.rear;
  const width = 7.03 * scale;
  const bottom = levelY(1) - 0.36;
  b.box(0x637a80, x, bottom, z + 1.19, width, 0.17, 2.48, 0, "glass");
  b.box(concrete, x, bottom - 0.015, z + 2.37, width, 0.21, 0.15);
  for (const side of [-1, 1]) {
    b.box(concrete, x + side * (width / 2 - 0.065), bottom - 0.015, z + 1.18, 0.13, 0.21, 2.44);
    b.beam(
      "column",
      concrete,
      [p.x + (8.24 + side * 0.105) * scale, bottom + 1.86, z + 0.06],
      [p.x + (8.24 + side * 0.625) * scale, bottom + 0.13, z + 2.26],
      0.07,
    );
  }
  if (!b.low) {
    for (let i = 1; i < 5; i++)
      b.box(aluminium, x + (i / 5 - 0.5) * width, bottom + 0.17, z + 1.18, 0.052, 0.027, 2.29);
  }
}

export function internationalSouth(b: Builder, p: School) {
  const f = facade(b, p.x, p.rear, 0);
  const scale = p.width / 38.4;
  const half = p.width / 2;
  const inner = p.back + wall;
  // Retain the model's ground-level deck, piers and access to its existing stairs.
  b.box(
    0xb9b2a6,
    p.x,
    0.015,
    p.rear + (gallery.step + gallery.edge) / 2,
    p.width,
    gallery.tread - 0.015,
    gallery.step - gallery.edge,
    0,
    "stone",
  );
  for (let i = 0; i <= p.bays; i++)
    f("block", concrete, -half + i * p.pitch, levelY(0), 0, 0.455, storey, 0.493, "stone");

  for (let k = 0; k < p.n; k++) {
    const base = levelY(k);
    const edge = k ? 0.16 : gallery.edge;
    const depth = p.rear - inner + edge;
    b.box(concrete, p.x, base - slab, inner + depth / 2, p.width, slab, depth, 0, "gallery");
    if (k === 0) continue;
    const openings: Opening[] = [...westPanes, ...eastPanes].map(([x, width]) => ({
      x: x * scale,
      width: width * scale,
      sill: 0.91,
      height: 2.14,
    }));
    const recess = internationalSouthRecess(p, k);
    if (recess) openings.splice(1, 0, recess);
    masonry(f, -half, half, base - 0.035, storey, openings, b.low);
    f("block", concrete, 0, base - 0.09, 0.075, p.width, 0.24, 0.3);
  }
  for (const x of piers)
    f(
      "block",
      concrete,
      x * scale,
      levelY(1),
      0.078,
      x === -11.27 ? 0.56 : 0.36,
      levelY(p.n) - levelY(1),
      0.29,
    );
  entryCanopy(b, p, scale);
}

export function internationalEnds(b: Builder, p: School) {
  const west = facade(b, p.left, p.z, -pi / 2);
  const east = facade(b, p.right, p.z, pi / 2);
  const north = p.z - p.face;
  const south = p.rear - p.z;
  const base = levelY(0);
  // At grade, retain the modeled access around the existing classroom wall.
  masonry(west, p.front - p.z - wall, p.back - p.z + wall, base, storey, [], b.low);
  for (let k = 1; k < p.n; k++) {
    const y = levelY(k);
    masonry(
      west,
      -north,
      south,
      y,
      storey,
      [{ x: -0.18, width: 0.86, sill: 1.29, height: 1.38 }],
      b.low,
    );
    west("block", concrete, 0, y - 0.09, 0.07, north + south, 0.24, 0.26);
    const top = k === p.n - 1;
    masonry(
      east,
      -south,
      north,
      y,
      storey,
      top ? [{ x: 0.1, width: 0.78, sill: 1.07, height: 1.61 }] : [],
      b.low,
    );
    east("block", concrete, (0.87 - south) / 2, y - 0.09, 0.07, south + 0.87, 0.24, 0.26);
    if (top) break;
    // Rear half only. The floor, brick rail and next deck leave an open exterior face.
    east("block", concrete, 4.23, y - 0.18, 0.83, 6.72, 0.22, 1.63);
    east("block", brick, 4.23, y + 0.04, 1.55, 6.72, 0.91, 0.2, "brick");
  }
  const cap = levelY(p.n - 1);
  east("block", concrete, 4.23, cap - 0.22, 0.83, 6.72, 0.23, 1.63);
  east("block", concrete, 1.16, levelY(1) - 0.18, 0.86, 0.58, cap - levelY(1) + 0.17, 1.62);
}
