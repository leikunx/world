import {
  endCanopies,
  courtShutters,
  courtLintel,
  courtGrilleTop,
  courtRails,
  courtFace,
  shutterDepth,
  courtVerge,
} from "./gym-court-plan";
import { gym as g } from "./field-plan";
import type { Builder } from "./kit";

export const northGymBrick = 0x996052;
export const northGymConcrete = 0xa0a39c;
const brickShadow = 0x8c554b;
const trim = 0xb8bdba;
const glass = 0x435359;
const roof = 0x6193bd;

function roofAndServiceDeck(b: Builder, west: number, east: number) {
  const serviceWidth = 2.88;
  const roofWest = west + 0.17;
  const roofEast = east - serviceWidth;
  const z = (g.frame + g.back) / 2;
  const depth = g.back - g.frame - 0.22;
  b.box(roof, (roofWest + roofEast) / 2, g.height, z, roofEast - roofWest, 0.12, depth, 0, "roof");
  b.box(0x878581, east - serviceWidth / 2, g.height, z, serviceWidth, 0.1, depth);
  b.box(
    trim,
    (roofWest + roofEast) / 2,
    g.height - 0.13,
    g.frame + 0.075,
    roofEast - roofWest,
    0.25,
    0.15,
  );
  b.box(trim, roofEast, g.lintel, g.frame + 0.075, 0.21, g.height - g.lintel + 0.14, 0.15);
  // The aerial views show the outdoor units grouped on the brick end beside the blue roof.
  for (const dx of [0.63, 1.75]) {
    for (const dz of [0, 1.15, 2.3]) {
      const x = roofEast + dx;
      const z = g.door + 0.55 + dz;
      b.box(0x747977, x, g.height + 0.1, z, 0.86, 0.11, 0.76);
      b.box(0xc3c5bd, x, g.height + 0.21, z, 0.8, 0.59, 0.71);
      if (!b.low) {
        b.add("column", 0x666d6e, x, g.height + 0.8, z, 0.48, 0.018, 0.48);
      }
    }
  }
}

function wingReturns(b: Builder, west: number, east: number) {
  for (const [x, side] of [
    [west, -1],
    [east, 1],
  ] as const) {
    b.box(trim, x + side * 0.03, 0.43, g.frame + 0.18, 0.12, g.height - 0.43, 0.36);
    b.box(
      trim,
      x + side * 0.025,
      g.height - 0.23,
      (g.frame + g.back) / 2,
      0.105,
      0.34,
      g.back - g.frame,
    );
    for (const z of [g.door + 0.95, g.door + 4.75]) {
      for (const y of [4.05, 8.23]) {
        b.box(trim, x + side * 0.033, y, z, 0.096, 1.46, 2.83);
        b.box(glass, x + side * 0.073, y + 0.11, z, 0.072, 1.18, 2.58, 0, "glass");
        b.box(trim, x + side * 0.12, y + 0.11, z, 0.07, 1.18, 0.072);
      }
    }
  }
}

function hallFront(b: Builder, left: number, right: number) {
  const width = right - left;
  const x = (left + right) / 2;
  const z = g.back - 0.08;
  const head = 11.25;
  // Clad the existing wall face behind the wing so the apron stays clear.
  b.box(northGymBrick, x, 0.52, z, width, head - 0.52, 0.18, 0, "brick");
  b.box(brickShadow, x, 0, z, width, 0.52, 0.18);
  b.box(trim, x, head - 0.32, z - 0.14, width, 0.32, 0.15);
  for (const y of [3.95, 8.18]) {
    b.box(glass, x, y, z - 0.107, width - 0.78, 1.36, 0.11, 0, "glass");
    b.box(trim, x, y - 0.11, z - 0.16, width - 0.72, 0.11, 0.18);
  }
  for (let i = 0; i <= 4; i++) {
    const pier = left + 0.16 + ((width - 0.32) * i) / 4;
    b.box(trim, pier, 0.49, z - 0.165, i === 0 || i === 4 ? 0.32 : 0.15, head - 0.49, 0.17);
  }
}

export function gymNorthWing(b: Builder, left: number, right: number) {
  const west = g.x - g.span / 2;
  const east = g.x + g.span / 2;
  roofAndServiceDeck(b, west, east);
  wingReturns(b, west, east);
  hallFront(b, left, west);
  hallFront(b, east, right);

  courtElevation(b);
}

function courtElevation(b: Builder) {
  const panelTop = g.height - 1.64,
    z = courtFace,
    face = z - shutterDepth / 2;
  const width = g.glass;
  b.box(
    northGymBrick,
    g.x,
    courtLintel,
    z,
    width,
    panelTop - courtLintel,
    shutterDepth,
    0,
    "brick",
  );
  b.box(trim, g.x, panelTop, g.frame - 0.02, g.span + 0.16, g.height - panelTop, 0.15);
  // A continuous low brick sill ends over a narrow grey plinth. Looking
  // across the track, the steel grille is visible near the west corner.
  const sill = courtGrilleTop;
  for (const { x, w } of courtShutters) {
    b.box(northGymBrick, x, sill, z, w, courtLintel - sill, shutterDepth, 0, "brick");
    b.box(0xb4b6b1, x, 0, z, w, sill, shutterDepth);
    b.box(0x81766b, x, sill - 0.19, face - 0.09, w, 0.17, 0.23);
    b.box(0xada592, x, sill - 0.034, face - 0.15, w, 0.061, 0.37);
    const vent = w * (Math.abs(x - g.x) > 9 ? 0.65 : 0.51);
    b.box(0x494e4a, x, 2.13, face - 0.031, vent, 1.13, 0.072);
    for (const side of [-1, 1])
      b.box(0x68665c, x + (side * vent) / 2, 2.1, face - 0.084, 0.081, 1.2, 0.074);
    const slats = b.low ? 6 : 11;
    for (let j = 0; j <= slats; j++)
      b.box(0x92958b, x, 2.13 + (j * 1.11) / slats, face - 0.083, vent, 0.04, 0.058);
    b.box(0x989388, x, 2.12, face - 0.121, 0.051, 1.13, 0.051);
  }
  // Shallow returns to the recessed approach. No glass entrance on the court elevation.
  b.box(0x5e5048, g.x, courtLintel, face - 0.061, width, 0.09, 0.166);
  b.box(0x97826c, g.x, courtLintel + 0.09, face - 0.109, width, 0.065, 0.289);
  const side = (g.span - width) / 2;
  for (const s of [-1, 1]) {
    const x = g.x + (s * (width + side)) / 2;
    b.box(trim, x, 0.48, g.frame - 0.045, side + 0.1, panelTop - 0.48, 0.21);
    const bay = g.x + s * (width / 2 - 2.5);
    for (const y of [4.98, 8.96]) {
      b.box(0x584b47, bay, y, face - 0.046, 4.28, 2.04, 0.11);
      b.box(glass, bay, y + 0.075, face - 0.115, 4.12, 1.88, 0.055, 0, "glass");
      for (const i of [-1, 0, 1])
        b.box(0x898d86, bay + i * 1.03, y + 0.075, face - 0.155, 0.056, 1.88, 0.053);
      b.box(0x848c88, bay, y + 1.49, face - 0.16, 4.14, 0.052, 0.05);
    }
    if (!b.low)
      for (let i = 1; i < 11; i++)
        b.box(0x858884, x, 0.48 + i, g.frame - 0.159, side + 0.07, 0.024, 0.024);
  }
  // End canopies (日26, 跑23). The opening below each is visible only in
  // part, so use a closed service door rather than inferring through access.
  for (const { x, z } of endCanopies) {
    b.box(x < g.x ? 0xbab9b0 : 0x624739, x, 3.34, z, 2.94, 0.18, 1.92);
    b.box(x < g.x ? 0xd6d3c9 : 0xb78956, x, 3.445, z - 0.946, 2.94, 0.052, 0.04);
    b.box(0x65483b, x, 0.08, g.frame - 0.169, 2.14, 3.27, 0.07);
    for (const s of [-1, 1])
      b.box(0x803e32, x + s * 0.472, 0.108, g.frame - 0.211, 0.927, 2.98, 0.035);
  }
  // Low mesh fence between the ball court and the narrow tree-lined path.
  // The path continues behind it from the school drive to the track.
  for (const { x, w, z, d, top } of courtRails) {
    const posts = Math.ceil(w / 2.55);
    const green = 0x315f4d;
    const start = x - w / 2;
    for (let j = 0; j <= posts; j++)
      b.box(green, start + (j * w) / posts, 0.095, z, 0.07, top - 0.095, d);
    for (const y of [0.17, top - 0.078]) b.box(0x416e5a, x, y, z, w, 0.057, 0.066);
    const divisions = posts * (b.low ? 6 : 12);
    for (let j = 1; j < divisions; j++)
      b.box(0x527b66, start + (j * w) / divisions, 0.2, z, 0.014, top - 0.24, 0.015);
    const rows = b.low ? 4 : 8;
    for (let j = 1; j < rows; j++)
      b.box(0x517962, x, 0.2 + (j * (top - 0.24)) / rows, z, w, 0.015, 0.015);
  }
  // Match the stepped support to the surrounding concrete. Render the
  // court-side greenery seen in 日26 and 跑23 without the raised bed rims.
  for (const { x, w, z, d, top } of courtVerge) {
    b.box(northGymConcrete, x, 0, z, w, top, d);
    b.box(0x546e40, x, top, z, w, 0.43, d);
  }
  if (!b.low)
    for (let i = -9; i <= 9; i++)
      b.box(0x899392, g.x + i * 1.75, panelTop, g.frame - 0.103, 0.024, g.height - panelTop, 0.024);
}
