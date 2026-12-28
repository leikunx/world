import type { Campus } from "./campus";
import { apartmentNumbers, apartmentWing, apartmentWings, galleries } from "./east-plan";
import { GradedPaving } from "./graded-paving";
import { terrainHeight } from "./relief";

const frame = "#b5bab4";
const conduit = "#8b8c80";
const courtBrick = "#a46e58";
const courtStone = "#bfbab0";
const pavingJoint = "#8c8881";
// The older court aprons peak at 0.0785 m above grade. Keep these joints
// and courses on the same terrain triangles and clear of the stair treads.
const pavingTop = 0.083;

function courtApron(paving: GradedPaving, number: number, front: number, north: boolean) {
  switch (number) {
    case 1: {
      // Both courses face the existing covered crossing. The return on the
      // south apron is a second cue from the door and the opposite wing.
      const u = north ? -2.75 : 2.75;
      paving.box(u, pavingTop, front + 4.73, 0.43, 0, 3.14, courtBrick);
      for (const v of [3.53, 4.16, 4.79, 5.42, 6.05])
        paving.box(u, pavingTop + 0.002, front + v, 0.43, 0, 0.026, pavingJoint);
      if (!north) paving.box(1.56, pavingTop, front + 6.13, 1.94, 0, 0.43, courtBrick);
      break;
    }
    case 3:
      // Keep the two stone aprons in the same palette. The seams run in
      // opposing directions to make each approach recognizable.
      paving.box(0, pavingTop, front + 5.55, 4.36, 0, 1.65, courtStone);
      if (north) {
        for (const u of [-0.84, 0.84])
          paving.box(u, pavingTop + 0.003, front + 5.55, 0.055, 0, 1.65, pavingJoint);
      } else {
        for (const v of [4.95, 5.55, 6.15])
          paving.box(0, pavingTop + 0.003, front + v, 4.36, 0, 0.055, pavingJoint);
      }
      break;
    case 7:
      for (const side of [-1, 1])
        paving.box(side * 2.45, pavingTop, front + 3.39, 0.43, 0, 2.6, courtBrick);
      break;
    case 8:
      paving.box(0, pavingTop, front + 5.12, 5.4, 0, 0.82, courtStone);
      for (const v of [4.79, 5.45])
        paving.box(0, pavingTop + 0.003, front + v, 5.4, 0, 0.055, pavingJoint);
      for (const u of [-1.78, 0, 1.78])
        paving.box(u, pavingTop + 0.003, front + 5.12, 0.055, 0, 0.82, pavingJoint);
      break;
    case 9:
      // Both sides adjoin the same long shoulder when seen across the court.
      paving.box(north ? -2.75 : 2.75, pavingTop, front + 4.33, 0.32, 0, 3.85, courtStone);
      break;
    case 10:
      for (const v of [4.86, 5.44]) paving.box(0, pavingTop, front + v, 4.32, 0, 0.15, courtBrick);
      break;
  }
}

function galleryApproach(c: Campus, paving: GradedPaving, number: number, width: number) {
  if (number === 1) {
    // The existing walkway here is lower than the aprons by the doors.
    paving.box(0, 0.043, 0, width + 2.3, 0, 0.88, courtBrick);
    for (let u = -2.4; u < 2.5; u += 0.6) paving.box(u, 0.045, 0, 0.028, 0, 0.88, pavingJoint);
  } else if (number === 7) {
    // Carry the brick shoulders across the original passage. Keep the
    // parallel conduits fastened to the underside of its first slab.
    for (const v of [-0.84, 0.84]) paving.box(0, pavingTop, v, width + 1.5, 0, 0.43, courtBrick);
    for (const v of [-0.51, 0.51]) c.box(0, 3.106, v, width * 0.87, 0.063, 0.069, conduit);
    for (const u of [-0.34, 0.34]) c.box(u * width, 3.153, 0, 0.068, 0.082, 1.15, frame);
  } else {
    for (const u of [-width / 2 - 0.55, width / 2 + 0.55]) {
      paving.box(u, pavingTop, 0, 0.92, 0, 2.6, courtStone);
      for (const v of [-0.71, 0, 0.71])
        paving.box(u, pavingTop + 0.003, v, 0.92, 0, 0.055, pavingJoint);
    }
  }
}

function oldParapet(c: Campus, width: number, front: number, north: boolean) {
  // Fit the existing short-wing openings. The adjacent green panels in
  // photo 044 are a local material reference, without a verified wing ID.
  const finish = north ? "#84977d" : "#616a69";
  // Carry the panel finish to the narrow jambs beside the closed doors.
  for (const side of [-1, 1]) {
    const u = side * 2.064;
    c.box(u, 1.56, front + 0.851, 0.25, 2.66, 0.023, finish);
    if (!north) {
      for (const y of [0.74, 1.27, 1.8, 2.33])
        c.box(u, y, front + 0.864, 0.24, 0.029, 0.016, "#909893");
    }
  }
  const bays = 2 * Math.round(width / 7);
  const pitch = (width - 0.48) / bays;
  for (const n of [1.5, 2.5]) {
    const u = (north ? -1 : 1) * n * pitch;
    c.box(u, 0.55, front + 0.072, pitch - 0.19, 0.59, 0.018, finish);
    if (north) {
      c.box(u, 3.77, front + 0.072, pitch - 0.19, 0.59, 0.018, "#a1ad90");
    } else {
      for (const y of [0.44, 0.65])
        c.box(u, y, front + 0.085, pitch - 0.24, 0.021, 0.012, "#909893");
    }
  }
}

function courtyardOpenings(width: number) {
  // Match the inner faces of the existing white grid, reflected from the
  // outward-facing balcony frame. Keep the four central door bays clear.
  const pier = 0.19;
  const bay = (width - pier) / (15 + 7 * 0.49);
  const openings: number[] = [];
  let left = (-width + pier) / 2;
  for (let i = 0; i < 22; i++) {
    const shaft = i % 3 === 2;
    const pitch = bay * (shaft ? 0.49 : 1);
    const u = -(left + pitch / 2);
    if (!shaft && Math.abs(u) > 3.15) openings.push(u);
    left += pitch;
  }
  return openings.sort((a, b) => Math.abs(a) - Math.abs(b));
}

function openingFrame(c: Campus, u: number, v: number, split: boolean) {
  for (const side of [-1, 1]) c.box(u + side * 0.497, 1.56, v, 0.045, 2.39, 0.052, frame);
  for (const y of [0.38, 2.72]) c.box(u, y, v, 1.03, 0.052, 0.052, frame);
  c.box(u, split ? 1.73 : 2.19, v, 1.02, 0.042, 0.054, frame);
  if (split) c.box(u, 1.035, v, 0.037, 1.3, 0.052, frame);
}

function tilePlinth(c: Campus, u: number, v: number) {
  // Dark blockwork below an existing opening, as shown in photo 045.
  c.box(u, 0.31, v, 1.57, 0.59, 0.055, "#656c70");
  for (const y of [0.14, 0.32, 0.5]) c.box(u, y, v + 0.029, 1.54, 0.017, 0.01, "#8f9390");
  for (const offset of [-0.38, 0.38])
    c.box(u + offset, 0.32, v + 0.03, 0.018, 0.56, 0.011, "#8f9390");
  c.box(u, 0.62, v + 0.005, 1.62, 0.061, 0.066, frame);
}

function fixture(c: Campus, u: number, v: number, width: number) {
  c.box(u, 3.145, v, width + 0.09, 0.077, 0.21, "#6d7774");
  c.box(u, 3.084, v, width, 0.047, 0.147, "#e7e5d6");
}

function modernWing(c: Campus, number: number, north: boolean, width: number, front: number) {
  const side = courtyardOpenings(width).filter((u) => (north ? u < 0 : u > 0));
  const openings = side.slice(0, number === 16 ? 2 : 3);
  const v = front - 1.8;
  for (const u of openings) {
    if (number === 16 && north) tilePlinth(c, u, v);
    else openingFrame(c, u, v, number === 16);
  }
  if (number === 16) {
    const finish = north ? "#62696a" : "#c1c7bd";
    for (const side of [-1, 1]) c.box(side * 1.57, 1.53, front - 0.177, 0.087, 2.73, 0.014, finish);
  }
  if (number === 17 && !north) {
    // Keep the canopy runs behind the number plate and turn them at its ends.
    for (const offset of [0.55, 0.74]) c.box(0, 3.302, front + offset, 4.34, 0.064, 0.068, conduit);
    for (const u of [-2.04, 2.04]) {
      c.box(u, 3.302, front + 1.04, 0.068, 0.064, 1.11, conduit);
      c.box(u, 3.321, front + 1.3, 0.14, 0.056, 0.059, frame);
    }
    // Surface runs and their fasteners follow the underside rather than
    // the walking surface. The visible construction comes from photo 046.
    for (const offset of [0.44, 0.67])
      c.box(0.92, 3.05, front - offset, 5.5, 0.064, 0.066, conduit);
    for (const u of [-1.7, 0.9, 3.5]) c.box(u, 3.074, front - 0.55, 0.064, 0.073, 0.37, frame);
  }
}

export function haiyunWingDetails(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const { ox, oz, axis, base, lot, rooftop } = c;
  c.lot = "";
  c.rooftop = false;
  const paving = new GradedPaving(c);
  apartmentWings.forEach(([x, z, yaw, width, depth], index) => {
    const number = apartmentNumbers[index];
    if (number === undefined) return;
    const apron = number === 1 || number === 3 || (number >= 7 && number <= 10);
    if (!apron && number !== 5 && number !== 16 && number !== 17) return;
    c.place(x, z, yaw);
    c.base = terrainHeight(x, z);
    const front = depth / 2;
    const north = apartmentWing(index) === "北翼";
    if (number === 5) oldParapet(c, width, front, north);
    else if (apron) courtApron(paving, number, front, north);
    else modernWing(c, number, north, width, front);
  });
  for (const {
    number,
    sign,
    lot: [x, z, yaw, width],
    origin,
  } of galleries) {
    if (number !== 1 && number !== 7 && number !== 8 && number !== 16 && number !== 17) continue;
    c.place(x, z, yaw);
    c.base = terrainHeight(origin[0], origin[1]);
    if (number === 1 || number === 7 || number === 8) {
      galleryApproach(c, paving, number, width);
      continue;
    }
    const zOffset = number === 16 ? 0.55 : -0.45;
    if (sign < 0) {
      c.box(0, 3.106, zOffset, width * 0.93, 0.061, 0.069, conduit);
      for (const u of [-0.35, 0.35]) c.box(u * width, 3.152, zOffset, 0.065, 0.075, 0.12, frame);
      fixture(c, 0, -zOffset, Math.min(1.7, width * 0.37));
    } else {
      for (const u of [-0.26, 0.26]) fixture(c, u * width, zOffset, Math.min(1.36, width * 0.25));
    }
  }
  paving.finish();
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.rooftop = rooftop;
}
