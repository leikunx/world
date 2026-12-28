import { portal } from "./annex-portal";
import { paintTheaterPlaques, plaquePixels, type PortalBeam } from "./annex-portal-details";
import { annexReturns, trackWallDepth } from "./annex-plan";
import { annexBrick, annexPlaster, annexWall, trackWindowRecess } from "./annex-wall";
import { pitchY } from "./field-plan";
import type { Builder } from "./kit";
import { facade } from "./kit";
import { offset, track } from "./fixtures";
import { label } from "./materials";
import { annexStreetRecess, base, supports, wings, westBack, endBay } from "./south-bend";
import { laterBend, revisedGround } from "./edition";
import { northSkin, northStand } from "./stand-shape";
import { standStreetWall } from "./stand-canopy";
import { towerDeck, towerLattice } from "./stand-plan";

const ash = 0xece4da,
  brick = 0xc58068,
  brow = 0xcfc8b7,
  dark = 0x655445,
  pane = 0x748894,
  shadow = 0x4e5359;
let theaterLettering: ReturnType<typeof label> | undefined;

// In the field frame, the seating is three metres below the street.
// The continuous rear elevation and two taller pergolas sit between
// the last row of seats and the trees on the public pavement.
export function trackFrontage(b: Builder) {
  standFrontage(b);
  if (laterBend) {
    const end = b.beginFeature("track-annex");
    southBlock(b);
    end();
  }
}

export function standFrontage(b: Builder) {
  const f = facade(b, ...track);
  const u = westBack,
    face = u - 0.535;
  f("block", 0xc0b8ac, face - 1.62, 0.01, 0, 3.3, 0.066, 151, "paving");
  if (revisedGround) standStreetWall(f);
  else legacyStreetWall(b, f, u, face);
  for (const side of [-1, 1]) {
    const z = side * endBay;
    const north = revisedGround && side < 0;
    const floor = north ? pitchY : 3.44;
    const skin = north ? northSkin : 0;
    f(
      "block",
      brick,
      -55.09 - skin / 2,
      floor,
      z,
      11.27 - skin,
      north ? 10.87 - floor : 7.43,
      13.79,
      "brick",
    );
    for (const y of revisedGround ? [3.38, 6.63, 10.59] : [3.38, 6.63, 10.59, 12.78]) {
      const inset = north && y < 10 ? 0.44 : 0;
      f("block", ash, -55.09 - inset / 2, y, z, 11.49 - inset, 0.243, 13.91);
    }
    for (let i = -2; i <= 2; i++) {
      const v = z + i * 3.32;
      f("block", ash, -60.65, 0.08, v, 0.352, 13.02, 0.39);
      if (!north) f("block", ash, -49.55, 0.08, v, 0.352, 13.02, 0.39);
      if (i === 2) continue;
      for (const y of [4.9, 8.14]) {
        for (const x of north ? [-60.759] : [-60.759, -49.407]) {
          f("block", brow, x, y - 0.096, v + 1.66, 0.143, 1.912, 2.69);
          f(
            "block",
            pane,
            x + (x < -55 ? -0.081 : 0.081),
            y,
            v + 1.66,
            0.049,
            1.748,
            2.45,
            "glass",
          );
          f("block", ash, x, y + 0.856, v + 1.66, 0.245, 0.076, 2.48);
        }
      }
    }
    for (let i = -1; i <= 1; i++) {
      f("block", ash, -55.09 + 4.51 * i, 3.45, z + side * 6.82, 0.56, 9.56, 0.3);
      for (const y of [4.56, 8.24])
        f("block", pane, -55.09 + 3.7 * i, y, z + side * 6.93, 2.89, 1.97, 0.08, "glass");
    }
    if (revisedGround) {
      f(
        "block",
        0x837770,
        towerDeck.u,
        10.86,
        z,
        towerDeck.width,
        towerDeck.floor - 10.86,
        towerDeck.depth,
        "stone",
      );
      towerLattice(z, (u, v, w, d, bottom, top, tint) =>
        f("block", tint, u, bottom, v, w, top - bottom, d),
      );
    } else {
      for (const x of [-60.42, -49.75]) f("block", dark, x, 13.16, z, 0.39, 0.51, 13.91);
      for (let i = -5; i <= 5; i++) {
        f("block", 0x764639, -55.1, 13.57, z + i * 1.265, 11.57, 0.395, 0.445);
        if (!b.low) f("block", 0xb2714e, -55.1, 13.959, z + i * 1.265, 11.58, 0.046, 0.449);
      }
    }
  }
  if (revisedGround) northStand(b);
}

function legacyStreetWall(b: Builder, f: ReturnType<typeof facade>, u: number, face: number) {
  f("block", brick, u, -2.85, 0, 1.07, 13.01, 151.03, "brick");
  f("block", 0xc2b4a9, u, 0.03, 0, 1.144, 1.18, 151, "stone");
  for (const y of [1.17, 4.49, 7.96, 10.14]) f("block", ash, u - 0.036, y, 0, 1.22, 0.18, 151.12);
  for (let i = 0; i <= 28; i++) {
    const v = -75.5 + (151 * i) / 28;
    f("block", ash, face - 0.26, 0.13, v, 0.72, 10.12, 0.42);
    f("block", 0xc4bcb2, face - 0.32, 0.078, v, 0.87, 0.51, 0.5, "stone");
    if (i === 28) continue;
    const mid = v + 151 / 56,
      portal = i === 0 || i === 27 || i === 2 || i === 25;
    if (portal) {
      f("block", shadow, face - 0.047, 0, mid, 0.121, 2.97, 3.23);
      f("block", ash, face - 0.125, 2.93, mid, 0.224, 0.211, 3.71);
      f("block", brow, face - 0.109, 0.04, mid, 0.13, 2.91, 0.09);
    }
    const bands = [
      [1.52, 1.61],
      [5.29, 1.38],
      [8.44, 1.23],
    ] as const;
    for (const [y, h] of bands) {
      if (portal && y < 2) continue;
      const d = y > 8 ? 4.96 : 3.53;
      f("block", dark, face - 0.035, y, mid, 0.111, h, d);
      for (let j = 0; j < 4; j++)
        f(
          "block",
          pane,
          face - 0.086,
          y + 0.067,
          mid + ((j - 1.5) * d) / 4,
          0.047,
          h - 0.134,
          d / 4 - 0.078,
          "glass",
        );
      f("block", ash, face - 0.087, y - 0.112, mid, 0.177, 0.104, d + 0.29);
      if (!b.low) f("block", dark, face - 0.117, y + h * 0.69, mid, 0.021, 0.069, d);
    }
  }
  for (let j = -7; j <= 7; j++) {
    const v = 10 * j;
    f("block", brow, u + 0.48, 0, v, 0.69, 10.49, 0.46);
    f("block", ash, u + 0.94, 6.9, v, 1.32, 3.59, 0.25);
  }
}

function southBlock(b: Builder) {
  annexStreetRecess((x, z, w, d, hi, lo, yaw) => {
    b.box(annexPlaster, x, lo, z, w, hi - lo, d, yaw, "stone");
  });
  supports((x, z, w, d, hi, lo, yaw) => {
    b.box(ash, x, lo, z, w, hi - lo, d, yaw, "stone");
    b.box(0xafa49a, x, lo, z, w + 0.024, 0.67, d + 0.024, yaw);
  });
  for (const [index, [[x, z], [u, v]]] of annexReturns.entries()) {
    b.box(
      index === 0 ? annexBrick : annexPlaster,
      (x + u) / 2,
      pitchY - 0.12,
      (z + v) / 2,
      Math.hypot(u - x, v - z),
      base - pitchY + 0.12,
      trackWallDepth,
      -Math.atan2(v - z, u - x),
      index === 0 ? "brick" : "stone",
    );
  }
  for (const [index, wing] of wings.entries()) {
    const { frame, w, d, height, bays } = wing;
    const f = facade(b, frame[0], frame[1], frame[2]);
    if (index === 0) {
      theaterLettering ??= label(...plaquePixels, paintTheaterPlaques);
      theaterLettering.alphaTest = 0.42;
      const position = ([u, y, v]: Parameters<PortalBeam>[1]) => {
        const [x, z] = offset(frame, u, v);
        return [x, y, z];
      };
      portal(
        f,
        b.low,
        (color, a, c, width) => b.beam("block", color, position(a), position(c), width),
        theaterLettering,
      );
      continue;
    }
    const levels = 2;
    const course = (height - base) / levels;
    f(
      "block",
      0xe1ded7,
      0,
      base,
      trackWindowRecess / 2,
      w,
      height - base,
      d - trackWindowRecess,
      "stone",
    );
    f(
      "block",
      brow,
      0,
      base - 0.019,
      0.09 + trackWindowRecess / 2,
      w + 0.21,
      0.28,
      d + 0.03 - trackWindowRecess,
    );
    annexWall(f, b.low, wing, index === 2);
    // 080 · 俯25. Equipment positions are approximate.
    const deck = index === 1 ? 0xa29a8c : 0xb9b4a8;
    f("block", deck, 0, height + index * 0.01, 0, w + 0.24, 0.137, d + 0.24);
    for (const sign of [-1, 1]) {
      f("block", ash, 0, height + 0.13, sign * d * 0.5, w + 0.184, 0.424, 0.19);
      f("block", ash, sign * w * 0.5, height + 0.13, 0, 0.19, 0.433, d + 0.19);
    }
    const face = d * 0.5 + 0.034;
    // 8a06b8304d55 shows blank plaster on both upper levels beside the west tower.
    const firstStreetBay = revisedGround && index === 1 ? 2 : 0;
    for (let j = 0; j < levels; j++) {
      const y = base + j * course;
      f("block", 0xb9b9b6, 0, y + 0.376, face, w, 0.106, 0.175);
      for (let i = firstStreetBay; i < bays; i++) {
        const u = ((i + 0.5 - bays / 2) * w) / bays;
        const ww = (w / bays) * 0.684;
        f("block", shadow, u, y + 1.044, face, ww, 1.481, 0.108);
        f("block", pane, u, y + 1.103, face + 0.052, ww - 0.088, 1.32, 0.053, "glass");
        f("block", brow, u, y + 0.946, face, ww + 0.192, 0.094, 0.21);
        f("block", ash, u, y + 1.051, face + 0.074, 0.046, 1.463, 0.031);
        if (!b.low) f("block", ash, u, y + 2.046, face + 0.071, ww, 0.055, 0.042);
      }
    }
    // Keep the centre of the roof clear. A pair of lines crosses the decks,
    // with a cluster of units on the street side, not a second full row.
    const y = height + 0.137 + index * 0.01;
    for (const side of [-1, 1]) f("block", 0x807a72, side * 2.15, y, 0, 0.15, 0.12, d - 0.54);
    f("block", 0xcac4bb, 0, y, d * 0.19, w - 0.33, 0.139, 0.18);
    for (let i = -1; i <= 1; i++) {
      const u = i * 3.69;
      f("block", 0xe2ded4, u, y, d * 0.29, 1.51, 0.74, 1.13);
      f("column", 0x696865, u, y + 0.735, d * 0.29, 0.82, 0.037, 0.82);
    }
  }
}
