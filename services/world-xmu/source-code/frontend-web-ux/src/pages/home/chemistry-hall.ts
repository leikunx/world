import { type Campus, disk, roof } from "./campus";
import { doors } from "./college-kit";
import { hallDisplay, hallGlazing, hallPlaster } from "./chemistry-hall-finishes";
import { walks } from "./walk-surfaces";

export type ChemistryHallPlan = {
  width: number;
  depth: number;
  top: number;
  recess: number;
};

const brick = "#a16f5d";
const concrete = "#e7ddce";
const foundation = "#b6aca0";
const metal = "#394447";
const upperGlass = ["#386064", "#43656a", "#39585e", "#4c7173"];
const lowerGlass = ["#354b4d", "#3c5255", "#30464c"];
const eaves = 6.42;
const canopy = 3.27;
const pierWidth = 0.48;
const pierZ = -0.21;
const pierDepth = 0.54;

// The frame's +Z faces the forecourt. `top` is the shared world-space
// threshold level, and the front skin of the glass is at local -recess.
export function buildChemistryHall(c: Campus, { width, depth, top, recess }: ChemistryHallPlan) {
  if (c.scene.userData.recordLot) return;
  const { base, lot, rooftop } = c;
  c.base = 0;
  c.lot = "";
  c.rooftop = false;
  const glassZ = -recess;
  const bodyDepth = depth - recess - 0.13;
  const opening = width * 0.26;
  const facadeWidth = width - 1.55;
  const upperBottom = canopy + 0.23;
  const upperHeight = eaves - upperBottom - 0.22;
  const survey = c.scene.userData.localSurvey;
  const plaster = survey ? c.block : hallPlaster;
  function glaze(x: number, y: number, z: number, w: number, h: number, tint: string) {
    if (!survey) c.add(hallGlazing, x, y, z + 0.003, w - 0.012, h - 0.012, 1, tint);
  }

  c.support(0, top - 0.42, -depth / 2, width, 0.59, depth, foundation);
  walks(c).wall(c, 0, -depth / 2, width, depth, 0, top - 0.125);
  c.box(0, top + eaves / 2, -depth + bodyDepth / 2, width, eaves, bodyDepth, brick);
  // The handles project 11.1 cm beyond their glass. The closed shell starts
  // ahead of them, leaving the full passage between the actual piers open.
  const closedDepth = depth - recess + 0.12;
  c.solid(0, -depth + closedDepth / 2, width, closedDepth, eaves + 5, true, top + eaves);

  c.add(plaster, 0, top + canopy, (glassZ + 0.26) / 2, facadeWidth, 0.28, recess + 0.26, concrete);
  for (const x of [-width * 0.24, 0, width * 0.24])
    c.add(disk, x, top + canopy - 0.145, glassZ * 0.43, 0.17, 0.041, 0.17, "#f7ead1");
  hallDisplay(c, top + 3.57, facadeWidth - 0.74);

  c.box(
    0,
    top + upperBottom + upperHeight / 2,
    glassZ - 0.061,
    facadeWidth,
    upperHeight,
    0.12,
    metal,
  );
  const paneWidth = facadeWidth / 12;
  const paneHeight = upperHeight / 2;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 12; col++) {
      const x = (col - 5.5) * paneWidth;
      const y = top + upperBottom + (row + 0.5) * paneHeight;
      const w = paneWidth - 0.085;
      const h = paneHeight - 0.08;
      const tint = upperGlass[(row * 3 + col) % upperGlass.length]!;
      c.box(x, y, glassZ + 0.018, w, h, 0.038, tint);
      glaze(x, y, glassZ + 0.037, w, h, tint);
    }
  }

  const doorHeight = canopy - 0.15;
  const doorWidth = opening * 0.36;
  const sidelights = (facadeWidth - opening) / 2;
  for (const side of [-1, 1]) {
    const window = (side * (opening + sidelights)) / 2;
    c.box(window, top + doorHeight / 2, glassZ - 0.074, sidelights, doorHeight, 0.12, metal);
    for (let col = -1; col <= 1; col++) {
      const x = window + (col * sidelights) / 3;
      const y = top + doorHeight / 2;
      const w = sidelights / 3 - 0.073;
      const h = doorHeight - 0.14;
      const tint = lowerGlass[col + 1]!;
      c.box(x, y, glassZ - 0.014, w, h, 0.028, tint);
      glaze(x, y, glassZ, w, h, tint);
    }
    c.box(window, top + 2.45, glassZ + 0.022, sidelights, 0.079, 0.042, metal);
    c.box(
      (side * (opening + doorWidth * 2)) / 4,
      top + doorHeight / 2,
      glassZ - 0.04,
      opening / 2 - doorWidth,
      doorHeight,
      0.08,
      lowerGlass[2]!,
    );
    const pair = (side * doorWidth) / 2;
    const leafHeight = doorHeight - 0.32;
    doors(c, pair, top, glassZ - 0.157, doorWidth, leafHeight);
    for (const leaf of [-1, 1])
      glaze(
        pair + (leaf * doorWidth) / 4,
        top + leafHeight * 0.4,
        glassZ,
        doorWidth / 2 - 0.114,
        leafHeight * 0.797,
        "#31515b",
      );
    for (const x of [opening / 2 + pierWidth / 2, facadeWidth / 2 - pierWidth / 2]) {
      c.add(
        plaster,
        side * x,
        top + (canopy - 0.14) / 2,
        pierZ,
        pierWidth,
        canopy - 0.14,
        pierDepth,
        concrete,
      );
      c.solid(side * x, pierZ, pierWidth, pierDepth, canopy + 5, true, top + canopy - 0.14);
      c.add(
        plaster,
        side * x,
        top + (eaves + canopy) / 2,
        glassZ + 0.085,
        0.4,
        eaves - canopy,
        0.22,
        concrete,
      );
    }
    for (const z of [-depth * 0.27, -depth * 0.51, -depth * 0.75]) {
      for (const y of [top + 1.66, top + 4.62]) {
        c.box(side * (width / 2 + 0.04), y, z, 0.14, 1.43, 1.64, upperGlass[0]!);
        c.box(side * (width / 2 + 0.125), y, z, 0.11, 1.43, 0.07, metal);
        c.box(side * (width / 2 + 0.09), y - 0.75, z, 0.24, 0.12, 1.94, concrete);
      }
    }
  }
  c.box(0, top + doorHeight - 0.165, glassZ - 0.025, doorWidth * 2, 0.33, 0.11, lowerGlass[0]!);
  c.box(0, top + 1.1, glassZ + 0.022, doorWidth * 2, 0.046, 0.028, "#375782");

  const roofDepth = depth + 0.82;
  const roofWidth = width + 0.92;
  const roofRise = Math.min(3.06, depth * 0.148);
  c.rooftop = true;
  c.box(0, top + eaves, -depth / 2, roofWidth, 0.23, roofDepth, "#c6b7a6");
  c.add(
    roof,
    0,
    top + eaves + roofRise / 2 + 0.1,
    -depth / 2,
    roofWidth / 2,
    roofRise,
    roofDepth / 2,
    "#b86548",
  );
  c.rooftop = rooftop;
  c.base = base;
  c.lot = lot;
}
