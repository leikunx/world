import { clockFloor, clockGallery, galleryObstacles } from "./clock-gallery-plan";
import { courtFrontSolids } from "./gym-court-plan";
import { bedStrips } from "./forecourt-plan";
import {
  masts,
  plinth,
  planters,
  flagReliefParts,
  middleCourt,
  onCourtKerb,
  kerbTop,
  westLaneJoinSurface,
} from "./west-court-plan";
import { endHardware, floodlights } from "./court-hardware";
import {
  previousNorthLobbyRoofSolids,
  previousShurenEntranceSolids,
  shurenSolids,
} from "./shuren-plan";
import { annexStairGuardSolids, southVolumes } from "./south-bend";
import { annexStepRise } from "./annex-plan";
import {
  beforeStand,
  edition,
  revisedGround,
  laterBend,
  originalPlan,
  landscapeRevision,
  arcadeRevision,
  northCourtRevision,
  flagWallRevision,
  galleryRevision,
  treeRevision,
  entryWallsRevision,
  poetryWallRevision,
  previousGround,
  libraryEntryRevision,
  interiorCollisionRevision,
  sizhenRoofRevision,
  libraryTrial,
} from "./edition";
import { bollardFoot, bollardDiameter, bollardTop, eastBollards } from "./east-street";
import { stepSurface } from "./exercise-deck";
import { exerciseSolids, exerciseSurface } from "./exercise-plan";
import { displaced } from "./saved-terrain";
import { hallSolids, hallSurface, rostrumSolids, rostrumSurface } from "./hall-plan";
import { stepRise } from "./apron";
import {
  courtColumns,
  courtRows,
  drop,
  previousSouthStairGuard,
  southStairGuards,
  sportSurface,
  northFieldBootRegion,
  terraceSolids,
  lowerGround,
} from "./field-plan";
import {
  bridge,
  basketball,
  connections,
  laneLights,
  linkSupports,
  lionPlinth,
  eastRails,
  libraryEndPost,
  libraryBeds,
  forecourtStones,
  memorialWall,
  isVerseSection,
  offset,
  perimeter,
  southGate,
  track,
  type Frame,
} from "./fixtures";
import { addDiningSolids, diningSurface, previousDiningCore, returnToDining } from "./dining-plan";
import { chengdeBankSolids, chengdeBankSurface } from "./chengde-bank-plan";
import { diningSouthRoofExtension } from "./dining-roof";
import { lakeLocation, lakeStation } from "./lake-location";
import { lakeSolids, pavilionSurface, returnToLake } from "./lake-plan";
import {
  bridgeAt,
  bridgeSolids,
  chengdeEntry,
  chengdeEntryParapets,
  chengdeEntryReveals,
  chengdePorch,
  chengdeTerraceSolids,
  formerEntryRails,
  levelY,
  storey,
  doorHeight,
  stairProfile,
  wall,
  schoolBridge,
  recoverChengde,
  schoolAt,
  schools,
  schoolGround,
  northGallery,
  northGalleryGround,
  schoolOf,
  schoolSolids,
  support,
  onStairs,
} from "./school-plan";
import { gym, gymGround, gymSolids, returnToAisle } from "./gym-plan";
import { southGymSolids } from "./gym-south-plan";
import { gymWalkBootRegion, gymWalkSurface } from "./gym-walk";
import { southDoor } from "./south-door";
import { addGallerySolids, gallery, galleryFloor, linkSection } from "./gallery-plan";
import { libraryPorchColumns, librarySouth, previousLibrarySouth } from "./library-entrance-plan";
import {
  walks,
  walkBench,
  walkPost,
  links,
  linkPiers,
  newShelter,
  walkRoofRuns,
  wallPortalPost,
} from "./covered-plan";
import { artsSideRoof } from "./arts-side-shelter";
import { planterRadius } from "./sports-canopy";
import { artCorner, artRadius, squareSolids } from "./arts-square-plan";
import { artFloor, artCeiling } from "./hall-plan";
import { poetryWallGapTrees } from "./campus-rows";
import {
  trees,
  beds,
  yards,
  bambooBeds,
  lakeBeds,
  lakeWarning,
  archTrees,
  previousNorthCourtTrees,
  northCourtEastTrees,
  northCourtTrees,
} from "./plantings";
import {
  courtyardBenches,
  northCourtEastBed,
  northCourtPaving,
  northCourtPavingAt,
  northCourtPlanting,
  northCourtZ,
  previousNorthCourtPavingAt,
} from "./north-court-plan";
import {
  diningLevels,
  diningStorey,
  inside,
  pond,
  places,
  east,
  rad,
  wings,
  type Place,
} from "./site";
import { wallOuterCurbSurface, wallPortal, wallRoadSurface } from "./wall-plan";
import { onSite, streetMap } from "./district/extent";
export type State = {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  altitude: number;
  rise: number;
  flying: boolean;
  dusk: boolean;
  visited: string[];
};
export function initial(place: Place = east): State {
  return {
    x: place.x,
    z: place.z,
    yaw: place.heading * rad,
    pitch: place.pitch * rad,
    altitude: 0,
    rise: place.rise ?? 0,
    flying: false,
    dusk: false,
    visited: [],
  };
}
export type Solid = {
  x: number;
  z: number;
  rx: number;
  rz: number;
  lo: number;
  hi: number;
  c: number;
  s: number;
};
export const obstacles: Solid[] = [];
const cell = 12;
const grid = new Map<number, Solid[]>();
const key = (i: number, j: number) => (i + 40) * 128 + j + 40;
const bucket = (x: number) => Math.floor(x / cell);
function volume(x: number, z: number, w: number, d: number, hi: number, lo = 0, yaw = 0) {
  return {
    x,
    z,
    rx: w / 2 + 0.31,
    rz: d / 2 + 0.31,
    hi,
    lo,
    c: Math.cos(yaw),
    s: Math.sin(yaw),
  };
}
function intersects(b: Solid, x: number, z: number, feet: number) {
  return (
    feet < b.hi &&
    feet + 1.8 > b.lo &&
    Math.abs((x - b.x) * b.c - (z - b.z) * b.s) < b.rx &&
    Math.abs((x - b.x) * b.s + (z - b.z) * b.c) < b.rz
  );
}
function solid(x: number, z: number, w: number, d: number, hi: number, lo = 0, yaw = 0) {
  const b = volume(x, z, w, d, hi, lo, yaw);
  const ex = Math.abs(b.c) * b.rx + Math.abs(b.s) * b.rz;
  const ez = Math.abs(b.c) * b.rz + Math.abs(b.s) * b.rx;
  obstacles.push(b);
  for (let i = bucket(x - ex); i <= bucket(x + ex); i++)
    for (let j = bucket(z - ez); j <= bucket(z + ez); j++) {
      const k = key(i, j);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k)!.push(b);
    }
  return b;
}
function placed(origin: Frame, base = 0) {
  return (u: number, v: number, width: number, depth: number, top: number, bottom = 0) => {
    const [x, z] = offset(origin, u, v);
    return solid(x, z, width, depth, top + base, bottom + base, origin[2]);
  };
}
// Keep references to the new axis-aligned volumes so the saved-flight
// recovery uses the exact same bounds as the movement grid.
const lowerCeilings: { box: Solid; previous: number; lastLayout: number }[] = [];
const gallerySolids = new Set<Solid>();
const clockForecourtSolids = new Set<Solid>();
if (revisedGround) {
  for (const part of galleryObstacles) {
    const box = solid(...part);
    gallerySolids.add(box);
    if (box.x > clockGallery.front) clockForecourtSolids.add(box);
  }
}
const internationalGallerySolids = new Set<Solid>();
const northGallerySolids = new Set<Solid>();
if (revisedGround)
  for (const { x, z, width, depth, top } of northGallery.rails)
    northGallerySolids.add(solid(x, z, width, depth, top, levelY(0)));
const diningSouthRoofSolids = new Set<Solid>();
const librarySolids = new Set<Solid>();
const previousLibrarySolids: Solid[] = [];
const fittedInteriors = new Set<Solid>();
const formerInteriors: Solid[] = [];
// The ground 6/7 porch has a deeper and wider canopy than ground 8.
const preArcadeLibraryCanopy = volume(
  previousLibrarySouth.x,
  previousLibrarySouth.face + 1.05,
  15.69,
  4.95,
  6.25,
  4.37,
);
for (const wing of wings) {
  if (wing[0] === "膳食堂") {
    lowerCeilings.push({ box: addDiningSolids(solid), previous: 16.92, lastLayout: 2 });
    if (revisedGround)
      diningSouthRoofExtension(
        (_color, x, y, z, w, h, d) => diningSouthRoofSolids.add(solid(x, z, w, d, y + h, y)),
        diningLevels * diningStorey + 0.33,
      );
    continue;
  }
  if (wing[6] === "class") {
    schoolSolids(schoolOf(wing), solid, false, (...part) =>
      internationalGallerySolids.add(solid(...part)),
    );
    continue;
  }
  if (libraryEntryRevision && wing[0] === "图书馆") {
    addGallerySolids(wing, (...part) => librarySolids.add(solid(...part)), librarySouth, {
      added: (...part) => {
        const box = solid(...part);
        librarySolids.add(box);
        fittedInteriors.add(box);
      },
      removed: (...part) => formerInteriors.push(volume(...part)),
    });
    addGallerySolids(
      wing,
      (...part) => previousLibrarySolids.push(volume(...part)),
      previousLibrarySouth,
    );
    continue;
  }
  if (addGallerySolids(wing, solid)) continue;
  const [, x, z, w, d, n, style] = wing;
  const high = n * (style === "hall" ? 4.38 : 3.65) + 3.4;
  solid(x, z, w + 0.34, d + 0.39, high);
  solid(x, z, w + 1.4, d + 1.6, high, high - 4);
}
bridgeSolids(solid);
for (const sign of [-1, 1]) {
  // Three clear vaults and the narrower arcade. Retain a gap between the tower
  // and the wing for the turn into the courts behind it.
  solid(75.4, -34 + sign * 4.82, 17.6, 2.42, 24);
  solid(75, -34 + sign * 11.23, 17, 1.71, 24);
  solid(75, -34 + sign * 8.3, 16, 5.03, 24, 4.08);
  solid(70.57, -34 + sign * 25.2, 12.2, 26.47, 22, 4.46);
  for (let j = 0; j < 5; j++) {
    // Two clear transverse entrances between the low fanlight sills.
    if (j % 2 === 0) solid(75.19, -34 + sign * (14.8 + 5.2 * j), 0.32, 4.8, 4.95);
  }
  solid(155, -34 + sign * 14.4, 6.91, 10.57, 5.93);
  solid(155, -34 + sign * 30, 0.68, 23, 2.36);
  solid(156.36, -34 + sign * 3.65, 0.38, 1.62, 1.56);
  const lion = lionPlinth(sign);
  placed(lion.frame)(0, 0, 1.14 * lion.scale, 1.26 * lion.scale, lion.base + 2.58 * lion.scale);
  for (const side of [4.93, 8.32])
    for (const x of [153.15, 156.85]) solid(x, -34 + sign * side, 1.14, 1.11, 9.46);
  for (let i = 0; i <= 5; i++) {
    const z = -34 + sign * (12.2 + i * 5.2);
    solid(75.26, z, 1.24, 1.24, 5.21);
    solid(67.15, z, 0.86, 0.68, 5.21);
  }
  for (let j = 0; j < 5; j++) solid(64.52, -34 + sign * (17.23 + j * 5.2), 0.84, 0.37, 19.23);
  for (const { x, z, radius, postX, postZ } of libraryBeds(sign)) {
    solid(postX, postZ, 1.69, 1.7, 1.29);
    solid(x, z, 2 * radius, 2 * radius, 2.76);
  }
  const post = libraryEndPost(sign);
  solid(post.x, post.z, post.width, post.depth, post.top);
  if (originalPlan)
    for (const x of libraryPorchColumns.offsets) solid(110 + x * sign, -0.96, 0.86, 0.86, 4.52);
}
for (const { frame, width, height, bottom, depth } of forecourtStones)
  placed(frame)(0, 0, width, depth, bottom + height);
// Projections above the paths also obstruct vertical take-off and landing.
solid(75.55, -34, 17.82, 9.5, 21.35, 6.94);
solid(75.45, -34, 18.35, 25.34, 23.65, 21.15);
solid(76.2, -34, 16.35, 14.77, 27.4, 22.08);
solid(136.9, -84, 4.81, 14.96, 12.1, 7.07);
solid(142.95, 10.2, 2.89, 9.93, 11.95, 3.46);
if (originalPlan) solid(110, -0.06, 15.69, 4.95, 6.25, 4.37);
solid(155, -34, 7, 21, 11.1, 6.1);
solid(155.24, -34, 0.3, 8.24, 6.1, 4.57);
solid(99, -34, 3.3, 5.33, 2.51);
solid(99.21, -32.33, 0.28, 0.28, 2.98, 2.51);
if (laterBend) southGymSolids(solid);
else solid(-44, 56.6, 63, 11, 16);
gymSolids(solid);
for (const link of connections) {
  const [x, z, w, d, h] = link;
  const { clearance, residential } = linkSection(link);
  const box = solid(x, z, w + 0.65, d + 0.7, h + 0.44, clearance);
  if (residential) lowerCeilings.push({ box, previous: 3.63, lastLayout: 4 });
  for (const [u, v] of linkSupports(link)) solid(u, v, 0.581, 0.581, 3.88);
}
const gate = placed(southGate);
for (const side of [-1, 1]) {
  gate(5.37 * side, 0, 1.28, 1.68, 5.28);
  for (const face of [-1, 1]) gate(5.37 * side, face * 0.964, 0.47, 0.25, 1.77);
}
gate(-9.11, 0, 6.2, 1.94, 5.1);
gate(6.91, 0, 1.8, 1.68, 5.1);
gate(-2.2, 0, 20.09, 1.76, 6.94, 5.06);
gate(0, 0, 9.55, 2.09, 5.09, 4.32);
gate(0, 1.45, 12.2, 1.42, 6.55, 5.1);
for (const i of [-1.5, -0.5, 0.5, 1.5]) gate(i * 2.62, -0.2, 1.04, 0.68, 8.64, 6.9);
// Queue the two changed frontages until the save migration table exists.
const newArts: Solid[] = [];
hallSolids(solid, (...p) => newArts.push(solid(...p)));
const newRim: Solid[] = [];
const annexRim: Solid[] = [];
terraceSolids(
  (...args) => {
    const wall = solid(...args);
    if (laterBend && wall.x < -120 && wall.z > 10) newRim.push(wall);
  },
  (...args) => annexRim.push(solid(...args)),
);
const newSouthStairGuards = new Set<Solid>();
const oldSouthStairGuards: Solid[] = [];
if (revisedGround) {
  southStairGuards((...args) => newSouthStairGuards.add(solid(...args)));
  previousSouthStairGuard((...args) => oldSouthStairGuards.push(volume(...args)));
}
// Normalize the lowered kit once. A player passing over the retaining
// wall stays at the same world altitude even while the support surface
// changes beneath them. The rim itself already uses world coordinates.
rostrumSolids((x, z, w, d, hi, lo = 0, yaw) => solid(x, z, w, d, hi - drop, lo - drop, yaw));
const field = placed(track, -drop);
for (const sign of [-1, 1]) {
  field(0, sign * 54, 7.45, 0.13, 2.67);
  field(0, sign * 53, 7.45, 2, 2.67, 2.55);
  for (const side of [-1, 1]) {
    field(3.66 * side, sign * 52, 0.134, 0.134, 2.67);
    field(33 * side, sign * 52, 0.07, 0.07, 1.65);
    const lamp = side > 0 && sign > 0 ? 44 : sign * 57;
    field(46.5 * side, lamp, 0.36, 0.36, 18);
    field(46.5 * side, lamp, 0.65, 3.7, 19.04, 17.6);
  }
}
for (const [x, z, high] of laneLights) solid(x, z, 0.37, 0.37, high ? 8.16 : 4.8);
solid(13, 35.29, 15, 3.3, 5.5, 3.7);
for (const a of [-1, 1]) solid(13 + 6.69 * a, 35.2, 0.52, 0.52, 3.7);
const newPortalPiers: Solid[] = [];
for (const walk of walks) {
  const { x, z, step: d, half: s, bays } = walk;
  for (const [from, to] of walkRoofRuns(walk, 0.615))
    solid(x, (from + to) / 2, 5.27, to - from, 5.52, 3.69);
  if (laterBend && d < 0) {
    const { north, south, width, beamBottom, beamTop } = wallPortal;
    solid(x, (north + south) / 2, 5.23, south - north + width + 0.09, beamTop, beamBottom);
  }
  for (let i = 0; i <= bays; i++)
    for (const a of [-1, 1]) {
      if (walkPost(d > 0, a, i)) {
        const portal = wallPortalPost(d > 0, i);
        if (portal === undefined) solid(x + s * a, z + i * d, 0.65, 0.66, 4.14);
        else {
          const { width, beamBottom } = wallPortal;
          newPortalPiers.push(solid(x + s * a, portal, width, width, beamBottom));
        }
      }
      if (i < bays && walkBench(d > 0, a, i))
        solid(x + (s - 0.07) * a, z + (i + 0.5) * d, 0.48, 2.48, 0.7);
    }
}
for (const [left, right, north, south] of links)
  solid((left + right) / 2, (north + south) / 2, right - left, south - north, 3.94, 3.32);
for (const [x, z] of linkPiers) solid(x, z, 0.64, 0.64, 3.78);
const artsRoof = laterBend
  ? solid(
      artsSideRoof.x,
      artsSideRoof.z,
      artsSideRoof.length,
      artsSideRoof.width,
      artsSideRoof.top,
      artsSideRoof.beamBottom,
      artsSideRoof.yaw,
    )
  : undefined;
for (const wall of [...perimeter, memorialWall]) {
  const [[ax, az], [bx, bz]] = wall;
  const poems = isVerseSection(...wall);
  solid(
    (ax + bx) / 2,
    (az + bz) / 2,
    Math.hypot(ax - bx, az - bz) + 0.04,
    wall === memorialWall ? 1.1 : poems ? 0.78 : 0.68,
    wall === memorialWall ? 2.82 : poems ? 2.2 : 2,
    0,
    -Math.atan2(az - bz, ax - bx),
  );
}
const additions: Solid[] = [];
// Only a newly occupied footprint can displace a valid earlier save.
const landscapeChanges = new Map<Solid, number>();
if (laterBend) courtFrontSolids((...p) => landscapeAddition(solid(...p), arcadeRevision));
for (const pier of newPortalPiers) landscapeAddition(pier, arcadeRevision);
for (const { x, z, span, depth, top } of eastRails) {
  const rail = solid(x, z, depth, span + 0.12, top);
  additions.push(rail);
  landscapeChanges.set(rail, 7);
}
for (const { x, z } of eastBollards) {
  const post = solid(x, z, bollardDiameter, bollardDiameter, bollardTop, bollardFoot);
  additions.push(post);
  landscapeChanges.set(post, 7);
}
const newShore = new Set<Solid>();
// The east-bank work also moved two existing beds and their warning sign.
// Their old positions can overlap the new wall, so keep their collision bounds
// for saves without a landscape version.
const previousShore = [
  volume(138.38, -106.76, 1.22, 4.96, 0.58, 0, -0.16),
  volume(139.86, -111.69, 1.16, 5.45, 0.63, 0, -0.39),
  volume(138.73, -107.99, 1.03, 0.105, 1.47, 0.78, 1.02),
];
function shoreAddition(box: Solid) {
  additions.push(box);
  landscapeChanges.set(box, 7);
  newShore.add(box);
}
lakeSolids(solid, (...p) => shoreAddition(solid(...p)));
const chengdeRefit = new Set<Solid>();
const chengdeEntrySolids = new Set<Solid>();
const chengdeCanopy = volume(...chengdePorch[0]);
chengdeTerraceSolids((...p) => chengdeRefit.add(solid(...p)));
chengdeBankSolids((...p) => chengdeRefit.add(solid(...p)));
if (revisedGround)
  for (const [x, z, w, d, high, low] of [...chengdeEntryReveals, ...chengdeEntryParapets]) {
    const box = solid(x, z, w, d, high, low);
    chengdeEntrySolids.add(box);
    chengdeRefit.add(box);
  }
const formerChengdeSolids = formerEntryRails.map(([x, north, south]) =>
  volume(x, (north + south) / 2, 0.096, south - north, chengdeEntry.top + 0.98),
);
const annexStreetRecessSolids = new Set<Solid>();
southVolumes(
  (...p) => additions.push(solid(...p)),
  (...p) => fieldAddition(solid(...p)),
  (...p) => landscapeAddition(solid(...p), 7),
  (...p) => {
    const box = solid(...p);
    annexStreetRecessSolids.add(box);
    landscapeAddition(box, entryWallsRevision);
  },
);
const annexStairGuards: Solid[] = [];
annexStairGuardSolids((...p) => {
  const guard = solid(...p);
  annexStairGuards.push(guard);
  landscapeAddition(guard, 8);
});
const sizhenEntrance = new Set<Solid>();
const sizhenPlanSolids = new Set<Solid>();
const sizhenRoof = new Set<Solid>();
const previousSizhenRoof: Solid[] = [];
const previousSizhenEntrance: Solid[] = [];
const ground8SizhenSolids: Solid[] = [];
if (!originalPlan) {
  const addSizhen = (...p: Parameters<typeof solid>) => {
    const box = solid(...p);
    sizhenPlanSolids.add(box);
    return box;
  };
  const addEntrance = (...p: Parameters<typeof solid>) => {
    const box = addSizhen(...p);
    sizhenEntrance.add(box);
    return box;
  };
  shurenSolids(
    (...p) => additions.push(addSizhen(...p)),
    addEntrance,
    revisedGround,
    (...p) => sizhenRoof.add(addEntrance(...p)),
  );
}
if (!edition) previousShurenEntranceSolids((...p) => previousSizhenEntrance.push(volume(...p)));
if (revisedGround) {
  const addOldSizhen = (...p: Parameters<typeof volume>) => ground8SizhenSolids.push(volume(...p));
  shurenSolids(addOldSizhen, addOldSizhen, false);
  previousNorthLobbyRoofSolids((...p) => previousSizhenRoof.push(volume(...p)));
}
function fieldAddition(box: Solid) {
  landscapeAddition(box, 6);
}
function landscapeAddition(box: Solid, revision: number) {
  additions.push(box);
  if (laterBend) landscapeChanges.set(box, revision);
}
// Only *previously free* positions qualify. An unversioned save inside
// one of the permanent wings cannot use the front to bypass its walls.
if (!edition) newArts.forEach(fieldAddition);
squareSolids((...p) => fieldAddition(solid(...p)), artCeiling, artFloor);
if (masts.length) {
  fieldAddition(solid(plinth.x, plinth.z, plinth.w, plinth.d, plinth.y));
  for (const pole of masts) fieldAddition(solid(pole.x, pole.z, 0.15, 0.15, pole.height));
  for (const bed of planters) fieldAddition(solid(bed.x, bed.z, bed.w, bed.d, 0.78));
  const gable = schoolOf(wings.find((w) => w[0] === middleCourt)!);
  const center = (gable.face + gable.rear) / 2;
  fieldAddition(solid(gable.left - 0.415, center, 0.355, 13.32, 4.86, 3.72));
  for (const dz of [-6.73, -0.3, 2.02, 6.73])
    fieldAddition(solid(gable.left - 0.115, center + dz, 0.4, 0.4, 18.57));
}
for (const { x, y, z, w, h, d, yaw } of flagReliefParts)
  landscapeAddition(solid(x, z, w, d, y + h, y, yaw), flagWallRevision);
newRim.forEach(fieldAddition);
annexRim.forEach((box) => landscapeAddition(box, 7));
if (!originalPlan) exerciseSolids((...params) => fieldAddition(solid(...params)));
for (const { x, z, width, depth, height } of bambooBeds) {
  const bed = solid(x, z, width, depth, height);
  additions.push(bed);
  landscapeChanges.set(bed, 4);
}
function lakeAddition(box: Solid) {
  additions.push(box);
  landscapeChanges.set(box, 5);
}
for (const { x, z, width, depth, height, yaw } of lakeBeds) {
  shoreAddition(solid(x, z, width, depth, height, 0, yaw));
}
if (lakeBeds.length) {
  const { x, z, yaw } = lakeWarning;
  shoreAddition(solid(x, z, 1.03, 0.105, 1.47, 0.78, yaw));
}
// A new trunk can intersect a former visitor above the top of a planter.
// Classify the stems with the new beds, preserving the prior obstacle list.
const northCourtBlockers = new Set<Solid>();
const recentTrunkRevisions = new Map<Solid, number>();
function newTrunk(box: Solid, landscape: number) {
  return landscape < (recentTrunkRevisions.get(box) ?? 0);
}
for (const tree of trees) {
  const {
    x,
    z,
    h,
    y,
    plot,
    bank,
    number,
    northGarden,
    willow,
    arts,
    eastBank,
    campusRow,
    movedToVerge,
    movedToWallVerge,
    poetryVerge,
    courtTree,
    recentTrunk,
  } = tree;
  const inCourtyard = northCourtTrees.includes(tree) || northCourtEastTrees.includes(tree);
  const stem = solid(
    x,
    z,
    h * 0.053,
    h * 0.053,
    h * 0.77 + (plot || courtTree || inCourtyard ? y : 0),
    Math.min(0, y),
  );
  if (inCourtyard) northCourtBlockers.add(stem);
  if (archTrees.includes(tree)) clockForecourtSolids.add(stem);
  if (recentTrunk)
    recentTrunkRevisions.set(
      stem,
      poetryWallGapTrees.includes(tree) ? poetryWallRevision : treeRevision,
    );
  if (plot || bank || northGarden) additions.push(stem);
  if (laterBend && plot === "Q" && number !== undefined) landscapeChanges.set(stem, 6);
  if (bank) landscapeChanges.set(stem, 2);
  if (plot === "A" && number === 9) landscapeChanges.set(stem, 3);
  if (northGarden) landscapeChanges.set(stem, 4);
  if (eastBank) shoreAddition(stem);
  else if (willow) lakeAddition(stem);
  if (arts) fieldAddition(stem);
  if (campusRow || movedToVerge) {
    additions.push(stem);
    landscapeChanges.set(stem, 7);
  }
  if (movedToWallVerge || poetryVerge || courtTree) landscapeAddition(stem, arcadeRevision);
  if (plot === "SW") {
    for (let i = 0; i < 4; i++)
      additions.push(solid(x, z, 2 * planterRadius, 0.58, y + 0.03, y - 0.47, (i * Math.PI) / 4));
  }
}
// Angled display above the planting outside the library.
solid(93.5, -52.4, 5.6, 6.35, 5.2, 1.46);
for (const { x, z, direction } of beds) {
  if (laterBend) {
    for (const [u, v, w, d] of bedStrips(x, z, direction)) solid(u, v, w, d, 1.06);
  } else solid(x, z, 18.3, 10.36, 1.06);
  solid(x + 3.7, z - 6.12 * direction, 2.38, 0.6, 1.17);
  solid(x - 8.74, z - 5.07 * direction, 0.29, 0.29, 7.73);
}
const preArcadeNorthCourtBlockers: Solid[] = [];
const previousNorthCourtBlockers = previousNorthCourtTrees.map(({ x, z, h }) =>
  volume(x, z, h * 0.053, h * 0.053, h * 0.77),
);
if (revisedGround) {
  for (const { west, east, north, south, height } of [...northCourtPlanting, ...northCourtEastBed])
    northCourtBlockers.add(
      solid((west + east) / 2, (north + south) / 2, east - west, south - north, height),
    );
}
for (const v of yards)
  for (const s of [-1, 1]) {
    const benches = courtyardBenches(v, s);
    for (const x of courtyardBenches(v, s, true)) {
      const bench = [x, v + s * 2.21, 2.35, 0.61, 1.05] as const;
      const lamp = [x + 1.94, v + s * 2.46, 0.26, 0.26, 4] as const;
      const keptByArcade = benches.includes(x);
      if (revisedGround && v === northCourtZ) {
        const history = keptByArcade ? previousNorthCourtBlockers : preArcadeNorthCourtBlockers;
        history.push(volume(...bench), volume(...lamp));
      } else if (keptByArcade) {
        solid(...bench);
        solid(...lamp);
      }
    }
  }
const court = placed(basketball);
court(-18.48, 0, 0.08, 119, 3.9);
for (const u of courtColumns)
  for (const center of courtRows)
    for (const sign of [-1, 1]) {
      const { foot, glass, depth, shared, buildBase, reach } = endHardware(center, sign);
      if (buildBase) court(u, foot, 1.26, depth, shared ? 2.7 : 3.54);
      if (shared) {
        fieldAddition(court(u, foot - sign * 0.99, 0.22, 1.32, 3.55, 2.47));
        fieldAddition(court(u, (foot + glass) / 2 - sign * 0.77, 0.17, reach - 1.47, 3.56, 3.36));
      } else court(u, foot - sign * 1.11, 0.14, 2.42, 3.54, 3.38);
      court(u, glass - sign * 0.05, 1.82, 0.76, 4.21, 2.7);
    }
for (const { x, z, height } of floodlights) {
  const [u, v] = offset(basketball, x, z);
  fieldAddition(solid(u, v, 0.4, 0.4, height, 0, basketball[2]));
  fieldAddition(solid(u - 0.04, v, 0.44, 2.12, height, height - 1.14, basketball[2]));
}
// Painted steps, bridge and floor sampling use the same metre grid as the renderers.
export { bridge };
export function surface(x: number, z: number) {
  return groundSurface(x, z);
}
// Foot samples inherit the player's connected storey, including the treads
// represented by a smooth rise in the movement controller.
export function bootSurface(x: number, z: number, rise: number) {
  const level = support(x, z, rise, true);
  if (level === undefined) return;
  return level ? levelY(0) + level : surface(x, z);
}

const streetLevel = 0.095;

// These regions are on the west sports grounds, away from the bridge,
// pavilion, wall approach, clock gallery and Chengde surfaces. The school
// wing test also covers the International Department at the north edge.
export function bootSurfaceRegion(
  west: number,
  east: number,
  north: number,
  south: number,
  rise: number,
) {
  if (!revisedGround || rise !== 0 || east >= -52) return;
  if (
    schools.some(
      (p) =>
        east >= p.left &&
        west <= p.right &&
        south >= p.face - gallery.step &&
        north <= p.rear + gallery.step,
    )
  )
    return;
  return (
    gymWalkBootRegion(west, east, north, south, streetLevel) ??
    northFieldBootRegion(west, east, north, south)
  );
}

function groundSurface(
  x: number,
  z: number,
  courtRevision = landscapeRevision,
  entry = librarySouth,
  currentChengde = revisedGround,
  lowSizhenLanding = revisedGround,
) {
  if (x > bridge.start && x < bridge.end && Math.abs(z - bridge.z) < 2.05) return bridge.top(x);
  const pavilion = pavilionSurface(x, z);
  if (pavilion !== undefined) return pavilion;
  const frontage = laterBend ? wallRoadSurface(x, z) : undefined;
  if (frontage !== undefined) return frontage;
  const gym = gymGround(x, z) ?? (laterBend ? gymWalkSurface(x, z) : undefined);
  if (gym !== undefined) return gym;
  if (courtRevision >= galleryRevision) {
    const floor = clockFloor(x, z);
    if (floor !== undefined) return floor;
  }
  const teaching = schoolGround(x, z, currentChengde, courtRevision >= entryWallsRevision);
  if (teaching !== undefined) return teaching;
  const bank = currentChengde ? chengdeBankSurface(x, z) : undefined;
  if (bank !== undefined) return bank;
  // Five 5.2 m bays on either side of the tower. Use the rendered edge here
  // so the feet also follow the lower connecting stone at the last bay.
  if (x >= 64.675 && x <= 76.045 && Math.abs(z + 34) >= 12.2 && Math.abs(z + 34) <= 38.2)
    return 0.15;
  if (!originalPlan && x < -128 && z > 20) {
    const pad = exerciseSurface(x, z);
    if (pad !== undefined) return pad;
  }
  const stand = rostrumSurface(x, z);
  if (stand !== undefined) return stand - drop;
  const level =
    sportSurface(x, z) ??
    hallSurface(x, z) ??
    diningSurface(x, z) ??
    galleryFloor(x, z, entry, lowSizhenLanding);
  if (level !== undefined) return level;
  const courtyard =
    courtRevision >= northCourtRevision
      ? northCourtPavingAt(x, z)
      : courtRevision === arcadeRevision
        ? previousNorthCourtPavingAt(x, z)
        : undefined;
  if (courtyard !== undefined) return courtyard;
  if (yards.some((v) => Math.abs(z - v) > 2.9 && Math.abs(z - v) < 10.38) && x > 7.3 && x < 52.7)
    return 0.265;
  if (x >= 85 && x < 146 && z >= -63 && z < -5) return 0.15;
  const westJoin = westLaneJoinSurface(x, z);
  if (westJoin !== undefined) return westJoin;
  if (onCourtKerb(x, z)) return kerbTop;
  return streetLevel;
}
// Airspace and the ground-level guide have no implicit way through a stairwell.
// Walkers use an independent floor offset so reloading a landing never implies flight.
export const airBase = 0.12;
export const cruiseAltitude = 11;
export const manualLiftSpeed = 15;
export function allowed(x: number, z: number, altitude = 0) {
  if (altitude > 0 && altitude < 21.8 && (schoolAt(x, z, 0.31) || bridgeAt(x, z))) return false;
  if (!altitude && support(x, z, 0) !== 0) return false;
  return free(x, z, altitude, altitude > 0);
}
export function headroom(x: number, z: number, hop: number) {
  return free(x, z, hop);
}
export function canStand(x: number, z: number, rise: number) {
  const expected = support(x, z, rise);
  return expected !== undefined && Math.abs(expected - rise) < 0.00001 && free(x, z, rise);
}
function free(
  x: number,
  z: number,
  altitude = 0,
  flying = false,
  previous?: {
    library?: boolean;
    chengde?: boolean;
    chengdeEntry?: boolean;
    trunks?: number;
    northGallery?: boolean;
    interiors?: boolean;
  },
) {
  if (!Number.isFinite(x + z + altitude) || altitude < 0 || altitude > 130) return false;
  if (!onSite(x, z)) {
    const map = streetMap();
    if (!map || !map.clear(x, z, altitude)) return false;
    if (x < -208 || x > 197 || Math.abs(z) > 193) return true;
  }
  if (altitude > 32) return true;
  if (southDoor.blocks(x, z, altitude)) return false;
  if (altitude < 1 && inside(x, z, pond) && Math.abs(z - bridge.z) > 1.62) return false;
  const ground = groundSurface(
    x,
    z,
    previous?.northGallery ? treeRevision : undefined,
    previous?.library ? previousLibrarySouth : librarySouth,
    revisedGround && !previous?.chengde,
  );
  const feet = altitude + (flying ? airBase : ground);
  if (flying && feet < ground) return false;
  for (const b of grid.get(key(bucket(x), bucket(z))) ?? []) {
    if (
      previous &&
      ((previous.library && librarySolids.has(b)) ||
        (previous.chengde && chengdeRefit.has(b)) ||
        (previous.chengdeEntry && chengdeEntrySolids.has(b)) ||
        (previous.trunks !== undefined && newTrunk(b, previous.trunks)) ||
        (previous.northGallery && northGallerySolids.has(b)) ||
        (previous.interiors && fittedInteriors.has(b)))
    )
      continue;
    if (intersects(b, x, z, feet)) return false;
  }
  return (
    (!previous?.library || previousLibrarySolids.every((b) => !intersects(b, x, z, feet))) &&
    (!previous?.chengde || formerChengdeSolids.every((b) => !intersects(b, x, z, feet))) &&
    (!previous?.interiors || formerInteriors.every((b) => !intersects(b, x, z, feet)))
  );
}
// Move only poses displaced by a new Chengde solid or its raised stone floor.
// Checking the previous geometry preserves valid low flights without rescuing a wall or water save.
function restoreChengdeApproach(x: number, z: number, altitude: number, previousLibrary: boolean) {
  if (!revisedGround || x < 105 || x > 117 || z < -129 || z > -103.9) return;
  const flying = altitude > 0;
  if (flying && (schoolAt(x, z, 0.31) || bridgeAt(x, z))) return;
  if (!flying && support(x, z, 0) !== 0) return;
  const ground = surface(x, z);
  const feet = flying ? altitude + airBase : ground;
  if (feet >= ground && !Array.from(chengdeRefit).some((b) => intersects(b, x, z, feet))) return;
  if (!free(x, z, altitude, flying, { library: previousLibrary, chengde: true })) return;
  // Leave room to cross the canopy when a school wall blocks its nearer edge.
  const maxRadius =
    flying && intersects(chengdeCanopy, x, z, feet)
      ? 2 * Math.min(chengdeCanopy.rx, chengdeCanopy.rz)
      : 1.21;
  for (let radius = 0.08; radius <= maxRadius; radius += 0.08) {
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * i) / 6;
      const u = x + radius * Math.cos(angle);
      const v = z + radius * Math.sin(angle);
      if (allowed(u, v, altitude)) return { x: u, z: v, altitude };
    }
  }
  const raised = ground - airBase + 0.015;
  if (flying && feet < ground && allowed(x, z, raised)) return { x, z, altitude: raised };
}
export function jump(state: State, p: Place) {
  Object.assign(state, initial(p), { dusk: state.dusk, visited: state.visited });
}
function clearVertical(state: State, height = state.altitude) {
  if (!allowed(state.x, state.z)) return false;
  const bottom = Math.max(0, surface(state.x, state.z) - airBase);
  for (let i = Math.floor(bottom * 2) + 1; i <= Math.ceil(height * 2); i++)
    if (!allowed(state.x, state.z, Math.min(height, i / 2))) return false;
  return true;
}
export function landOrFly(state: State) {
  if (state.rise > 0) return false;
  if (state.flying) {
    if (!clearVertical(state)) return false;
    state.flying = false;
    state.altitude = 0;
    state.pitch = 0.04;
  } else {
    if (!clearVertical(state, cruiseAltitude)) return false;
    state.flying = true;
    state.altitude = cruiseAltitude;
    state.pitch = -0.22;
  }
  return true;
}
// Manual and guided locomotion both advance in short steps against the
// same floor profile, wall thicknesses and stair/handrail clearances.
export function footstep(st: State, x: number, z: number) {
  const lift = support(x, z, st.rise);
  if (lift === undefined || Math.abs(lift - st.rise) > 0.25 || !free(x, z, lift)) return false;
  st.x = x;
  st.z = z;
  st.rise = lift;
  return true;
}
export function move(
  st: State,
  dt: number,
  forward: number,
  right: number,
  lift: number,
  run = false,
) {
  const school = !st.flying && schoolAt(st.x, st.z);
  const stair =
    school &&
    (onStairs(school, st.x, st.z) ||
      (Math.abs(st.x - school.stair.x) < school.pitch / 2 &&
        st.z > school.front - 0.1 &&
        st.z < school.back));
  const speed = (st.flying ? 19 : stair ? 2.65 : 5.2) * (run ? 1.85 : 1),
    step = (Math.min(dt, 0.1) * speed) / Math.max(1, Math.hypot(forward, right));
  const dirX = Math.sin(st.yaw),
    dirZ = -Math.cos(st.yaw);
  const dx = step * (dirX * forward - dirZ * right),
    dz = step * (dirZ * forward + dirX * right);
  const dy = st.flying ? Math.min(0.1, dt) * lift * manualLiftSpeed : 0;
  const count = Math.max(
    1,
    Math.ceil(Math.max(Math.abs(dx), Math.abs(dz), Math.abs(dy)) / (st.flying ? 0.36 : 0.18)),
  );
  const advance = (x: number, z: number) => {
    if (!st.flying) footstep(st, x, z);
    else if (allowed(x, z, st.altitude)) {
      st.x = x;
      st.z = z;
    }
  };
  for (let i = 0; i < count; i++) {
    if (dy) {
      const h = Math.min(130, Math.max(1, st.altitude + dy / count));
      if (allowed(st.x, st.z, h)) st.altitude = h;
    }
    if (dx) advance(st.x + dx / count, st.z);
    if (dz) advance(st.x, st.z + dz / count);
  }
}
export const distance = (st: State, x: number, z: number) => Math.hypot(st.x - x, st.z - z);
export function nearest(st: State) {
  if (!st.flying && !st.rise && lakeLocation(st.x, st.z)) return lakeStation;
  let best = places[0]!,
    d = Infinity;
  for (const p of places) {
    const v = Math.min(distance(st, p.pin[0], p.pin[2]), distance(st, p.x, p.z));
    if (v < d) {
      best = p;
      d = v;
    }
  }
  return best;
}
export function explore(st: State) {
  for (const p of places) {
    if (st.visited.includes(p.id)) continue;
    const d = distance(st, p.x, p.z),
      at = distance(st, p.pin[0], p.pin[2]);
    const arrived =
      p.id === "gate"
        ? !st.flying && st.x <= p.pin[0] && st.x >= p.pin[0] - 7 && Math.abs(st.z - p.pin[2]) < 8
        : st.altitude < 25 && (d < 6 || at < 13);
    if (arrived) {
      st.visited.push(p.id);
      return p;
    }
  }
}
// The first v1 client had no stair elevation. Some previously walkable
// points now meet a pier, a window sill or a side wall. Recover only old
// poses in those rebuilt spans, never a bad floor or a malformed save.
function recoverLegacy(x: number, z: number, altitude: number, beforeStairs: boolean) {
  // Old low flights could inherit the stair height a second time.
  // Lift an affected save above the actual tread without moving it sideways.
  const tread = altitude > 0 ? gymGround(x, z) : undefined;
  if (tread !== undefined && altitude + airBase < tread) {
    const height = tread - airBase + 0.15;
    if (allowed(x, z, height)) return { x, z, altitude: height };
  }
  const shelter = newShelter(x, z, altitude);
  const rebuilt = displaced(x, z, altitude) || shelter;
  const affected =
    rebuilt ||
    (beforeStairs &&
      (schoolAt(x, z, 2.4) ||
        bridgeAt(x, z, 0.6) ||
        (Math.abs(x - gym.x) < gym.span / 2 + 1 && z > gym.start - 1 && z < gym.back) ||
        (Math.abs(x - 70.5) < 7 && Math.abs(z + 34) < 39.2) ||
        connections.some(
          ([u, v, w, d]) => Math.abs(x - u) < w / 2 + 1 && Math.abs(z - v) < d / 2 + 1,
        )));
  if (!affected || !onSite(x, z) || altitude < 0 || altitude > 32) return;
  // Include vertical clearance in the same search for old flight poses.
  const radius = altitude > 0 || rebuilt ? 12 : 3;
  for (let distance = 0.25; distance <= radius; distance += 0.25) {
    // A new canopy may occupy only the space above the traveller. Check
    // beneath it before sending a low flight several metres to the side.
    if (shelter && altitude - distance >= 1 && allowed(x, z, altitude - distance))
      return { x, z, altitude: altitude - distance };
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8;
      const u = x + distance * Math.cos(angle),
        v = z + distance * Math.sin(angle);
      if (allowed(u, v, altitude)) return { x: u, z: v, altitude };
    }
    if (altitude > 0 && allowed(x, z, altitude + distance))
      return { x, z, altitude: altitude + distance };
  }
}

// Earlier flights could pass beneath the former fourth dining floor and
// the two higher dormitory bridges. Retain the horizontal pose and keep
// 4 cm of headroom. The solid core still rejects impossible indoor saves.
function underOldCeiling(x: number, z: number, altitude: number, layout = 1) {
  const head = altitude + airBase + 1.8;
  for (const { box, previous, lastLayout } of lowerCeilings) {
    if (layout > lastLayout || head > previous || head <= box.lo) continue;
    if (Math.abs(x - box.x) >= box.rx || Math.abs(z - box.z) >= box.rz) continue;
    const below = box.lo - airBase - 1.8 - 0.04;
    const above = box.hi - airBase + 0.04;
    // Keep the player below a bridge. At the lowered dining roof the sky
    // can be closer, but never lift a pose from inside the old solid core.
    if (!allowed(x, z, below)) continue;
    if (above - altitude < altitude - below && allowed(x, z, above))
      return { x, z, altitude: above };
    return { x, z, altitude: below };
  }
}

// Earlier layouts could save a valid position where a tree, planter, or
// piece of exercise equipment now stands. Only move such a pose when the
// new object itself covers it. Retain facing, travel mode and all stamps.
function clearAddition(x: number, z: number, altitude: number, landscape = 0) {
  const ground = surface(x, z);
  const feet = altitude ? airBase + altitude : ground;
  if (
    (landscape > 0 || !streetMap()?.additionalStem?.(x, z, altitude)) &&
    !additions.some((b) => {
      if (landscape >= (landscapeChanges.get(b) ?? 1)) return false;
      if (!landscape && newArts.includes(b)) return false;
      if (!intersects(b, x, z, feet)) return false;
      if (annexStreetRecessSolids.has(b)) {
        // Only relocate visitors who previously cleared the original posts and shell.
        const nearby = grid.get(key(bucket(x), bucket(z)));
        return (
          feet >= ground &&
          !nearby?.some(
            (part) => !annexStreetRecessSolids.has(part) && intersects(part, x, z, feet),
          )
        );
      }
      if (landscapeChanges.get(b) === flagWallRevision) {
        // The original flag terrace was flat here. The wall is the only
        // obstruction that can justify moving an earlier valid save.
        const nearby = grid.get(key(bucket(x), bucket(z)));
        return (
          feet >= ground &&
          !(altitude && schoolAt(x, z, 0.31)) &&
          !nearby?.some(
            (part) =>
              landscapeChanges.get(part) !== flagWallRevision && intersects(part, x, z, feet),
          )
        );
      }
      if (!newShore.has(b)) return true;
      if ((!landscape || altitude < 1) && inside(x, z, pond)) return false;
      if (landscape) return true;
      const nearby = grid.get(key(bucket(x), bucket(z)));
      return (
        feet >= ground &&
        !previousShore.some((box) => intersects(box, x, z, feet)) &&
        !nearby?.some((box) => !newShore.has(box) && intersects(box, x, z, feet))
      );
    })
  )
    return;
  // At the court wing a flyer may now intersect the solid brick panel
  // above the stairs. Moving out over the previous tread keeps absolute
  // flight altitude. A stair's change of walking floor is irrelevant in air.
  if (
    laterBend &&
    altitude &&
    Math.abs(x - gym.x) < gym.span / 2 + 0.31 &&
    Math.abs(z - gym.frame) < 0.59
  ) {
    for (const step of [0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2])
      if (allowed(x, z - step, altitude)) return { x, z: z - step, altitude };
  }
  const displacedByGuard = annexStairGuards.some((guard) => intersects(guard, x, z, feet));
  return moveBeyondAddition(x, z, altitude, ground, displacedByGuard);
}

function moveBeyondAddition(
  x: number,
  z: number,
  altitude: number,
  ground: number,
  displacedByGuard = false,
  clearPath?: (u: number, v: number) => boolean,
) {
  for (let radius = 0.2; radius <= 3; radius += 0.2) {
    for (let j = 0; j < 16; j++) {
      const u = x + Math.cos((j * Math.PI) / 8) * radius;
      const v = z + Math.sin((j * Math.PI) / 8) * radius;
      if (onSite(x, z) !== onSite(u, v)) continue;
      // The gap along the inside of the new retaining wall is narrower
      // than a capsule. Its nearest usable spot may be both steps up.
      // Never hop over the wall to the adjoining street.
      const tolerance =
        !displacedByGuard && lowerGround(x, z) && lowerGround(u, v)
          ? Math.max(2 * stepRise, annexStepRise(u, v)) + 1e-6
          : 0.2;
      if (Math.abs(surface(u, v) - ground) > tolerance) continue;
      if (allowed(u, v, altitude) && (!clearPath || clearPath(u, v)))
        return { x: u, z: v, altitude };
    }
  }
}

// Layout 6 saves can predate the recessed entry. Retain the same height and
// move only a pose that was clear of the retained walls, canopy and rails.
function restoreChengdeEntry(x: number, z: number, altitude: number) {
  if (!revisedGround || x < 105 || x > 111 || z < -128 || z > -122) return;
  const ground = surface(x, z);
  const flying = altitude > 0;
  const feet = flying ? altitude + airBase : ground;
  if (!Array.from(chengdeEntrySolids).some((box) => intersects(box, x, z, feet))) return;
  const clear = (u: number, v: number) =>
    (flying || support(u, v, 0) === 0) && free(u, v, altitude, flying, { chengdeEntry: true });
  if (!clear(x, z)) return;
  return moveBeyondAddition(x, z, altitude, ground, false, (u, v) => {
    const steps = Math.ceil(Math.hypot(u - x, v - z) / 0.12);
    for (let i = 1; i < steps; i++)
      if (!clear(x + ((u - x) * i) / steps, z + ((v - z) * i) / steps)) return false;
    return true;
  });
}

// Move only poses displaced by a new stem. Check the previous opening and
// the path to the new pose against all retained geometry, including walls.
function restoreRecentTrunk(
  x: number,
  z: number,
  altitude: number,
  landscape: number,
  previousLibrary: boolean,
) {
  const ground = surface(x, z);
  const flying = altitude > 0;
  const feet = flying ? altitude + airBase : ground;
  if (
    !grid
      .get(key(bucket(x), bucket(z)))
      ?.some((box) => newTrunk(box, landscape) && intersects(box, x, z, feet))
  )
    return;
  const previous = { trunks: landscape };
  const clear = (u: number, v: number) =>
    (flying ? !schoolAt(u, v, 0.31) && !bridgeAt(u, v) : support(u, v, 0) === 0) &&
    free(u, v, altitude, flying, previous);
  if (!clear(x, z)) return;
  if (previousLibrary && !free(x, z, altitude, flying, { ...previous, library: true })) return;
  return moveBeyondAddition(x, z, altitude, ground, false, (u, v) => {
    const steps = Math.ceil(Math.hypot(u - x, v - z) / 0.12);
    for (let i = 1; i < steps; i++) {
      if (!clear(x + ((u - x) * i) / steps, z + ((v - z) * i) / steps)) return false;
    }
    return true;
  });
}

// The old southeast corner was a solid wall. Its footprint overlaps the
// new foyer, and some locations on the teaching side were already indoors.
// Test the old hall and floor before considering any relocation. Build this
// private, unregistered list only for a displaced save near the museum.
let earlierHall: Solid[] | undefined;
function blockedInEarlierHall(x: number, z: number, altitude: number) {
  if (edition || x < -1 || x > 54 || z < 30 || z > 81) return false;
  const floor = hallSurface(x, z, true) ?? 0.095;
  const feet = altitude ? airBase + altitude : floor;
  if (feet < floor) return true;
  if (!earlierHall) {
    const boxes: Solid[] = [];
    const put = (...params: Parameters<typeof volume>) => boxes.push(volume(...params));
    hallSolids(put, put, true);
    earlierHall = boxes;
  }
  return earlierHall.some((b) => intersects(b, x, z, feet));
}

// The stair turn moved a guard into previously open ground. Check the old
// flight and all retained solids before displacing a saved pose.
function restoreSouthStairPose(x: number, z: number, altitude: number) {
  const level = surface(x, z);
  const feet = altitude ? altitude + airBase : level;
  const nearby = grid.get(key(bucket(x), bucket(z))) ?? [];
  const againstNewGuard = nearby.some(
    (wall) => newSouthStairGuards.has(wall) && intersects(wall, x, z, feet),
  );
  if (!againstNewGuard && (!altitude || feet >= level)) return;
  const earlierLevel = sportSurface(x, z, true);
  if (
    earlierLevel === undefined ||
    (!againstNewGuard && earlierLevel === sportSurface(x, z)) ||
    (altitude > 0 && feet < earlierLevel)
  )
    return;
  const earlierFeet = altitude ? feet : earlierLevel;
  if (
    oldSouthStairGuards.some((wall) => intersects(wall, x, z, earlierFeet)) ||
    nearby.some((wall) => !newSouthStairGuards.has(wall) && intersects(wall, x, z, earlierFeet))
  )
    return;
  for (let radius = 0.2; radius <= 1.21; radius += 0.2)
    for (let j = 0; j < 16; j++) {
      const angle = (j * Math.PI) / 8;
      const u = x + Math.cos(angle) * radius;
      const v = z + Math.sin(angle) * radius;
      if (allowed(u, v, altitude)) return { x: u, z: v, altitude };
    }
  if (altitude && feet < level && allowed(x, z, 1)) return { x, z, altitude: 1 };
}

// The new public foyer lifts the floor by 0.84 m. A low flight used to
// clear bare ground here, and some flights now hit a roof. Restrict the
// correction to previous layouts of this corner. Prefer the same X/Z.
function previousFoyer(x: number, z: number, altitude: number) {
  if (edition || !altitude) return;
  if (x > artCorner.x || z < artCorner.z) {
    // The two level shoulders of the straightened east return raise
    // only a few old stair treads. No change outside this stair envelope.
    if (
      x >= 29.75 &&
      x < 44.35 &&
      z >= 37.15 &&
      z < 53.25 &&
      altitude + airBase < surface(x, z) &&
      allowed(x, z, 1)
    )
      return { x, z, altitude: 1 };
    return;
  }
  if (x < 7.64 || z > 72.22) return;
  if (artRadius(x, z) > 19.12 && !(x >= 7.64 && x <= 10.22 && z <= 63.94)) return;
  const lower = Math.max(1, surface(x, z) - airBase + 0.05);
  const below = artCeiling - airBase - 1.84,
    above = 9.24 - airBase + 0.05;
  const choices = [lower, below, above].sort(
    (a, b) => Math.abs(altitude - a) - Math.abs(altitude - b),
  );
  for (const h of choices) {
    if (Math.abs(altitude - h) > 4.12) continue;
    if (allowed(x, z, h)) return { x, z, altitude: h };
    for (let distance = 0.2; distance <= 2.01; distance += 0.2)
      for (let n = 0; n < 16; n++) {
        const a = (n * Math.PI) / 8,
          u = x + Math.cos(a) * distance,
          v = z + Math.sin(a) * distance;
        if (allowed(u, v, h)) return { x: u, z: v, altitude: h };
      }
  }
}

const groundSaveKey =
  "world-changsha-mingde." + (edition ? edition + "." : previousGround ? "ground8." : "");
const previousLibrarySaveKey = groundSaveKey + "walk.v1";
export const saveKey = groundSaveKey + (libraryTrial ? libraryEntryRevision + "." : "") + "walk.v1";
export function savedWalk(storage: Pick<Storage, "getItem">) {
  return (
    storage.getItem(saveKey) ?? (libraryTrial ? storage.getItem(previousLibrarySaveKey) : null)
  );
}

// Verify old occupancy against the entrance used since ground 6. Outside
// this wing, allow other ground migrations to restore their own poses.
function fromPreviousEntry(saved: {
  layout?: number;
  landscape?: number;
  libraryEntry?: string;
  x: number;
  z: number;
}) {
  if (!libraryEntryRevision || saved.libraryEntry !== undefined || saved.layout !== 6) return false;
  const { landscape } = saved;
  // An unmarked save from an earlier ground elsewhere must run the local
  // migration first. It may be standing in a wall that did not exist then.
  if (landscape === landscapeRevision) return true;
  if (
    !revisedGround ||
    typeof landscape !== "number" ||
    !Number.isInteger(landscape) ||
    landscape < 6 ||
    landscape >= landscapeRevision
  )
    return false;
  const nearby = grid.get(key(bucket(saved.x), bucket(saved.z)));
  // A removed porch can leave an entire grid cell outside the current wall.
  const within = ({ x, z, rx, rz }: Solid) =>
    Math.abs(saved.x - x) < rx && Math.abs(saved.z - z) < rz;
  return (
    !!nearby?.some((solid) => librarySolids.has(solid)) ||
    previousLibrarySolids.some(within) ||
    (landscape < arcadeRevision && within(preArcadeLibraryCanopy))
  );
}

// Restoring the previous save and choosing an initial view are separate.
// Keep the nearest safe side of the sealed door. Only a returning walker
// facing directly into the new wall needs to look along the approach.
export function faceLibraryApproach(
  st: State,
  saved?: { x: number; z: number; layout?: number; landscape?: number; libraryEntry?: string },
) {
  if (
    !saved ||
    !fromPreviousEntry(saved) ||
    st.flying ||
    st.rise ||
    (saved.x === st.x && saved.z === st.z) ||
    Math.abs(saved.x - previousLibrarySouth.x) > 2 ||
    Math.abs(saved.z - previousLibrarySouth.face) > 1.4
  )
    return false;
  const clearStep = (yaw: number) => {
    for (let i = 1; i <= 10; i++)
      if (!canStand(st.x + (Math.sin(yaw) * i) / 10, st.z - (Math.cos(yaw) * i) / 10, 0))
        return false;
    return true;
  };
  if (clearStep(st.yaw)) return false;
  const to = st.z >= librarySouth.face ? librarySouth.approach : librarySouth.interior;
  const heading = Math.atan2(to[0] - st.x, st.z - to[1]);
  if (!clearStep(heading)) return false;
  st.yaw = heading;
  return true;
}

function restoreLibraryEntrance(x: number, z: number, altitude: number) {
  const flying = altitude > 0;
  const ground = surface(x, z);
  const feet = flying ? altitude + airBase : ground;
  const nearby = grid.get(key(bucket(x), bucket(z))) ?? [];
  const blockers = nearby.filter(
    (b) => librarySolids.has(b) && !fittedInteriors.has(b) && intersects(b, x, z, feet),
  );
  if (!blockers.length && feet >= ground) return;

  let pose: { x: number; z: number; altitude: number } | undefined;
  let nearest = Infinity;
  const tryPose = (u: number, v: number, h: number) => {
    const distance = Math.hypot(u - x, v - z, h - altitude);
    if (flying !== h > 0 || distance >= nearest || !allowed(u, v, h)) return;
    nearest = distance;
    pose = { x: u, z: v, altitude: h };
  };
  if (flying) {
    tryPose(x, z, ground - airBase + 0.02);
    for (const b of blockers) {
      tryPose(x, z, b.hi - airBase + 0.02);
      if (b.lo > airBase + 1.82) tryPose(x, z, b.lo - airBase - 1.82);
    }
  }
  for (let i = 1; i <= 30 && i * 0.1 < nearest; i++) {
    const distance = i * 0.1;
    for (let j = 0; j < 24; j++) {
      const angle = (j * Math.PI) / 12;
      tryPose(x + Math.sin(angle) * distance, z + Math.cos(angle) * distance, altitude);
    }
  }
  return pose;
}

function restoreSizhenEntrance(x: number, z: number, altitude: number, landscape?: number) {
  const nearby = grid.get(key(bucket(x), bucket(z)));
  if (!nearby?.some((b) => sizhenEntrance.has(b))) return;
  const ground = surface(x, z);
  const feet = altitude ? altitude + airBase : ground;
  const blockers = nearby.filter((b) => intersects(b, x, z, feet));
  if (!blockers.some((b) => sizhenEntrance.has(b))) return;
  const lowLanding = revisedGround && landscape !== undefined && landscape >= northCourtRevision;
  if (lowLanding) {
    // Grounds 9–14 shared the landing, walls and surrounding building.
    // Only the older roof profile can make an otherwise blocked flight valid.
    if (
      !altitude ||
      feet < ground ||
      blockers.some((b) => !sizhenRoof.has(b)) ||
      previousSizhenRoof.some((b) => intersects(b, x, z, feet))
    )
      return;
  } else if (revisedGround && landscape === arcadeRevision) {
    // Ground 8 already had the photo-based lobby, on the high landing.
    const oldGround = groundSurface(x, z, arcadeRevision, librarySouth, revisedGround, false);
    const oldFeet = altitude ? feet : oldGround;
    if (
      oldFeet < oldGround ||
      ground8SizhenSolids.some((b) => intersects(b, x, z, oldFeet)) ||
      nearby.some((b) => !sizhenPlanSolids.has(b) && intersects(b, x, z, oldFeet))
    )
      return;
  } else if (
    feet < ground ||
    blockers.some((b) => !sizhenEntrance.has(b)) ||
    previousSizhenEntrance.some((b) => intersects(b, x, z, feet))
  )
    return;

  // Keep the old elevation and move clear of the infill or onto the forecourt.
  for (let i = 1; i <= 20; i++) {
    const distance = i * 0.15;
    const next = [
      [x, z - distance],
      [x - distance, z],
      [x + distance, z],
      [x, z + distance],
    ] as const;
    for (const [u, v] of next) {
      if (!altitude && Math.abs(surface(u, v) - ground) > 0.17) continue;
      if (allowed(u, v, altitude)) return { x: u, z: v, altitude };
    }
  }
}

function restoreArtsRoofFlight(x: number, z: number, altitude: number) {
  const feet = altitude + airBase;
  if (!artsRoof || !intersects(artsRoof, x, z, feet) || feet < surface(x, z)) return;
  const nearbySolids = grid.get(key(bucket(x), bucket(z)));
  if (nearbySolids?.some((box) => box !== artsRoof && intersects(box, x, z, feet))) return;
  const below = artsRoof.lo - airBase - 1.84;
  const above = artsRoof.hi - airBase + 0.04;
  for (const height of [below, above].sort(
    (a, b) => Math.abs(a - altitude) - Math.abs(b - altitude),
  ))
    if (allowed(x, z, height)) return { x, z, altitude: height };
}

function restoreDiningRoofFlight(x: number, z: number, altitude: number) {
  // Keep the old horizontal position if only the added roof catches the flight.
  const feet = altitude + airBase;
  const roof = [...diningSouthRoofSolids].filter((box) => intersects(box, x, z, box.lo));
  if (!roof.some((box) => intersects(box, x, z, feet)) || feet < surface(x, z)) return;
  const nearby = grid.get(key(bucket(x), bucket(z)));
  if (nearby?.some((box) => !diningSouthRoofSolids.has(box) && intersects(box, x, z, feet))) return;
  const below = Math.min(...roof.map((box) => box.lo)) - airBase - 1.84;
  const above = Math.max(...roof.map((box) => box.hi)) - airBase + 0.04;
  for (const h of [below, above].sort((a, b) => Math.abs(a - altitude) - Math.abs(b - altitude)))
    if (allowed(x, z, h)) return { x, z, altitude: h };
}

// A new bed can cover a full-width stretch of the old path. Find the
// closest legal paved point, including saves deeper than the 3 m search
// used for individual additions elsewhere. Direct upgrades from before
// the arcade apron must clear the former bench, lamp and ground too.
function restoreNorthCourt(x: number, z: number, altitude: number, landscape: number) {
  const oldGround = groundSurface(x, z, landscape);
  const feet = altitude ? airBase + altitude : oldGround;
  const newFeet = altitude ? feet : surface(x, z);
  const nearby = grid.get(key(bucket(x), bucket(z)));
  if (!nearby?.some((b) => northCourtBlockers.has(b) && intersects(b, x, z, newFeet))) return;
  if (
    feet < oldGround ||
    support(x, z, 0) !== 0 ||
    nearby.some((b) => !northCourtBlockers.has(b) && intersects(b, x, z, feet)) ||
    previousNorthCourtBlockers.some((b) => intersects(b, x, z, feet)) ||
    (landscape < arcadeRevision &&
      preArcadeNorthCourtBlockers.some((b) => intersects(b, x, z, feet)))
  )
    return;

  let closest = Infinity;
  let pose: { x: number; z: number; altitude: number } | undefined;
  const margin = 0.42;
  for (const { west, east, north, south } of northCourtPaving) {
    if (east - west < 2 * margin || south - north < 2 * margin) continue;
    const u = Math.max(west + margin, Math.min(east - margin, x));
    const v = Math.max(north + margin, Math.min(south - margin, z));
    const distance = Math.hypot(u - x, v - z);
    if (distance >= closest || !allowed(u, v, altitude)) continue;
    closest = distance;
    pose = { x: u, z: v, altitude };
  }
  return pose;
}

// Only a genuinely clear point in the earlier vault may be relocated.
// The older stone piers, clock soffit and flag bed still reject invalid saves.
// Low-altitude visitors keep flight mode. Check the nearest free point on
// their own floor first, then a short displacement along the same aisle.
function restoreClockGallery(x: number, z: number, altitude: number) {
  const gallery = clockGallery;
  if (
    x < gallery.back ||
    x > gallery.front ||
    Math.abs(z - gallery.axis) > gallery.width / 2 ||
    altitude > 6.95
  )
    return;
  const previous = groundSurface(x, z, flagWallRevision);
  const foot = altitude ? airBase + altitude : previous;
  if (
    foot < previous ||
    grid
      .get(key(bucket(x), bucket(z)))
      ?.some((b) => !gallerySolids.has(b) && intersects(b, x, z, foot))
  )
    return;
  const nearby = (u: number, v: number) => {
    if (Math.abs(v - gallery.axis) > 3.2 || u < gallery.back - 0.1 || u > gallery.front + 0.1)
      return;
    if (!altitude) return allowed(u, v) ? { x: u, z: v, altitude } : undefined;
    const floor = Math.max(0.04, surface(u, v) + 0.05 - airBase);
    const height = Math.max(floor, altitude);
    if (allowed(u, v, height)) return { x: u, z: v, altitude: height };
    // Formerly open headroom is now occupied by the flat soffit.
    const below = Math.max(
      floor,
      Math.min(altitude, gallery.ceiling - 0.16 - 1.8 - airBase - 0.04),
    );
    if (allowed(u, v, below)) return { x: u, z: v, altitude: below };
  };
  for (let d = 0; d <= 2.41; d += 0.15) {
    for (let i = 0; i < (d ? 16 : 1); i++) {
      const theta = (i * Math.PI) / 8,
        pose = nearby(x + d * Math.cos(theta), z + d * Math.sin(theta));
      if (pose) return pose;
    }
  }
}

// The exterior pots and stems were added alongside the gallery. The old
// stone piers and round beds still count when checking the saved pose.
function restoreClockForecourt(x: number, z: number, altitude: number, landscape: number) {
  const nearby = grid.get(key(bucket(x), bucket(z)));
  if (!nearby) return;
  const ground = surface(x, z);
  const feet = altitude ? airBase + altitude : ground;
  if (!nearby.some((box) => clockForecourtSolids.has(box) && intersects(box, x, z, feet))) return;

  const oldGround = groundSurface(x, z, landscape);
  const oldFeet = altitude ? feet : oldGround;
  if (
    oldFeet < oldGround ||
    (altitude ? schoolAt(x, z, 0.31) || bridgeAt(x, z) : support(x, z, 0) !== 0) ||
    nearby.some((box) => !clockForecourtSolids.has(box) && intersects(box, x, z, oldFeet))
  )
    return;
  return moveBeyondAddition(x, z, altitude, ground);
}

function restoreInternationalGallery(x: number, z: number, rise: number) {
  const expected = support(x, z, rise);
  if (expected === undefined || Math.abs(expected - rise) >= 0.00001) return;
  const feet = surface(x, z) + rise;
  let insideEdge = Infinity;
  for (const b of grid.get(key(bucket(x), bucket(z))) ?? []) {
    if (!intersects(b, x, z, feet)) continue;
    // A pose that also met an existing wall or pier was already invalid.
    if (!internationalGallerySolids.has(b)) return;
    insideEdge = Math.min(insideEdge, b.z - b.rz);
  }
  if (!Number.isFinite(insideEdge)) return;
  // Keep the visitor on the same floor and just inside the masonry.
  const clearZ = insideEdge - 0.015;
  if (canStand(x, clearZ, rise)) return { x, z: clearZ, altitude: 0 };
}

function restoreNorthGallery(x: number, z: number, altitude: number) {
  const ground = surface(x, z);
  const flying = altitude > 0;
  const feet = flying ? altitude + airBase : ground;
  const nearby = grid.get(key(bucket(x), bucket(z)));
  const cutsRail = nearby?.some((b) => northGallerySolids.has(b) && intersects(b, x, z, feet));
  if (!cutsRail && !(feet < ground && northGalleryGround(x, z) !== undefined)) return;
  if (flying && schoolAt(x, z, 0.31)) return;
  if (!free(x, z, altitude, flying, { northGallery: true })) return;
  return moveBeyondAddition(x, z, altitude, ground, true);
}

// An untagged pose from the same landscape predates these furniture and
// window solids. Keep its floor and view, and require a continuous path
// under the earlier collision rules to the nearest current standing point.
function restoreInteriorFittings(x: number, z: number, altitude: number) {
  const ground = surface(x, z);
  const flying = altitude > 0;
  const feet = flying ? altitude + airBase : ground;
  if (
    !grid
      .get(key(bucket(x), bucket(z)))
      ?.some((box) => fittedInteriors.has(box) && intersects(box, x, z, feet))
  )
    return;
  const clearPreviously = (u: number, v: number) =>
    surface(u, v) === ground &&
    (flying
      ? altitude >= 21.8 || (!schoolAt(u, v, 0.31) && !bridgeAt(u, v))
      : support(u, v, 0) === 0) &&
    free(u, v, altitude, flying, { interiors: true });
  if (!clearPreviously(x, z)) return;
  return moveBeyondAddition(x, z, altitude, ground, false, (u, v) => {
    if (surface(u, v) !== ground) return false;
    const steps = Math.ceil(Math.hypot(u - x, v - z) / 0.12);
    for (let i = 1; i < steps; i++)
      if (!clearPreviously(x + ((u - x) * i) / steps, z + ((v - z) * i) / steps)) return false;
    return true;
  });
}

export function readSave(
  raw: string | null,
  options?: { adjustLibraryHeading?: boolean },
): State | undefined {
  if (!raw) return;
  try {
    const d = JSON.parse(raw);
    const rise = d?.rise === undefined ? 0 : d.rise;
    if (
      d?.v !== 1 ||
      (d.libraryEntry !== undefined && d.libraryEntry !== libraryEntryRevision) ||
      (d.interiors !== undefined && d.interiors !== interiorCollisionRevision) ||
      (d.sizhenRoof !== undefined && d.sizhenRoof !== sizhenRoofRevision) ||
      ![d.x, d.z, d.yaw, d.pitch, d.altitude].every(Number.isFinite) ||
      Math.abs(d.pitch) > 1.5 ||
      typeof d.flying !== "boolean" ||
      typeof d.dusk !== "boolean" ||
      d.flying !== d.altitude > 0 ||
      Math.abs(d.yaw) > Math.PI * 4 ||
      !Number.isFinite(rise) ||
      rise < 0 ||
      rise > 14.61 ||
      d.altitude < 0 ||
      (d.flying && rise !== 0) ||
      !Array.isArray(d.visited) ||
      d.visited.length > places.length ||
      !d.visited.every((id: unknown) => places.some((p) => p.id === id)) ||
      new Set(d.visited).size !== d.visited.length
    )
      return;
    // Layout 2 had a fourth floor. Its core was never flyable, even where
    // the recessed terrace is clear today. Flights under the eaves migrate below.
    if (
      d.layout === 2 &&
      d.flying &&
      intersects(volume(...previousDiningCore), d.x, d.z, d.altitude + airBase)
    )
      return;
    const legacyLibrarySave = !rise && fromPreviousEntry(d);
    const priorInteriors =
      interiorCollisionRevision !== undefined &&
      d.interiors === undefined &&
      d.layout === 6 &&
      d.landscape === landscapeRevision;
    const valid = d.flying ? allowed(d.x, d.z, d.altitude) : canStand(d.x, d.z, rise);
    let pose = valid ? { x: d.x, z: d.z, altitude: d.altitude } : undefined;
    const unversionedLandscape =
      d.landscape === undefined && [undefined, 2, 3, 4, 5, 6].includes(d.layout);
    const priorLayout =
      d.layout === 6 &&
      Number.isInteger(d.landscape) &&
      d.landscape > 0 &&
      d.landscape < landscapeRevision;
    if (!pose && rise && internationalGallerySolids.size)
      pose = restoreInternationalGallery(d.x, d.z, rise);
    if (
      !pose &&
      !rise &&
      revisedGround &&
      (unversionedLandscape || (priorLayout && d.landscape < entryWallsRevision))
    )
      pose = restoreNorthGallery(d.x, d.z, d.altitude);
    if (
      !pose &&
      !rise &&
      d.layout === 6 &&
      Number.isInteger(d.landscape) &&
      d.landscape >= galleryRevision &&
      d.landscape <= landscapeRevision
    )
      pose = restoreChengdeEntry(d.x, d.z, d.altitude);
    const beforeGallery =
      revisedGround &&
      (d.layout === undefined || d.layout === 6) &&
      (d.landscape === undefined ||
        (Number.isInteger(d.landscape) && d.landscape > 0 && d.landscape < galleryRevision));
    if (!pose && !rise && beforeGallery) {
      pose =
        restoreClockGallery(d.x, d.z, d.altitude) ??
        (d.layout === 6 && d.landscape >= 6
          ? restoreClockForecourt(d.x, d.z, d.altitude, d.landscape)
          : undefined) ??
        restoreSouthStairPose(d.x, d.z, d.altitude) ??
        restoreChengdeApproach(d.x, d.z, d.altitude, legacyLibrarySave) ??
        (d.flying ? restoreDiningRoofFlight(d.x, d.z, d.altitude) : undefined);
    }
    if (!pose && !rise && recentTrunkRevisions.size && (unversionedLandscape || priorLayout))
      pose = restoreRecentTrunk(d.x, d.z, d.altitude, d.landscape ?? 0, legacyLibrarySave);
    if (
      !pose &&
      !rise &&
      d.sizhenRoof === undefined &&
      (unversionedLandscape ||
        priorLayout ||
        (revisedGround && d.layout === 6 && d.landscape === landscapeRevision))
    )
      pose = restoreSizhenEntrance(d.x, d.z, d.altitude, d.landscape);
    if (legacyLibrarySave && (valid || !pose)) {
      if (!free(d.x, d.z, d.altitude, d.flying, { library: true })) return;
      if (
        d.flying &&
        d.landscape < arcadeRevision &&
        intersects(preArcadeLibraryCanopy, d.x, d.z, d.altitude + airBase)
      )
        return;
    }
    if (!pose && !rise && priorInteriors) pose = restoreInteriorFittings(d.x, d.z, d.altitude);
    if (!pose && !rise) {
      if (legacyLibrarySave) pose = restoreLibraryEntrance(d.x, d.z, d.altitude);
      if (d.layout === 6 && !(d.landscape >= 6) && blockedInEarlierHall(d.x, d.z, d.altitude))
        return;
      // The 2012 edition predates the film evidence. An earlier visitor may
      // have saved in the footprint of the raised exercise platform.
      const oldDeck =
        beforeStand && d.landscape === 1 && d.layout === 6 && stepSurface(d.x, d.z) !== undefined;
      if (
        !pose &&
        revisedGround &&
        d.layout === 6 &&
        (d.landscape === arcadeRevision || d.landscape === arcadeRevision - 1)
      )
        pose = restoreNorthCourt(d.x, d.z, d.altitude, d.landscape);
      if (
        !pose &&
        d.flying &&
        (unversionedLandscape ||
          (d.layout === 6 &&
            Number.isInteger(d.landscape) &&
            d.landscape > 0 &&
            d.landscape < arcadeRevision))
      )
        pose = restoreArtsRoofFlight(d.x, d.z, d.altitude);
      if (!pose && (oldDeck || unversionedLandscape)) pose = clearAddition(d.x, d.z, d.altitude);
      else if (!pose && priorLayout) pose = clearAddition(d.x, d.z, d.altitude, d.landscape);
      if (laterBend && !pose && d.flying && d.layout === 6 && d.landscape === arcadeRevision - 1) {
        const curb = wallOuterCurbSurface(d.x, d.z);
        if (curb !== undefined && d.altitude + airBase < curb) {
          const altitude = curb - airBase + 0.03;
          if (allowed(d.x, d.z, altitude)) pose = { x: d.x, z: d.z, altitude };
        }
      }
      if (
        !pose &&
        d.flying &&
        d.layout === 6 &&
        Number.isInteger(d.landscape) &&
        d.landscape > 0 &&
        d.landscape < 6
      )
        pose = previousFoyer(d.x, d.z, d.altitude);
      if (!pose && d.flying && [undefined, 2, 3, 4].includes(d.layout))
        pose = underOldCeiling(d.x, d.z, d.altitude, d.layout);
      if (!pose && [undefined, 2, 3, 4, 5].includes(d.layout)) {
        const feet = d.flying ? airBase + d.altitude : surface(d.x, d.z);
        pose =
          recoverChengde(d.x, d.z, d.altitude, allowed) ??
          returnToDining(d.x, d.z, feet, d.altitude, allowed) ??
          returnToLake(d.x, d.z, feet, d.altitude, allowed);
      }
      // Recover poses displaced by the arena refit only if they cleared the old layout.
      const beforeRacks = d.layout === undefined || d.layout === 2 || d.layout === 3;
      const beforeGymRefit =
        [4, 5, 6].includes(d.layout) &&
        (d.landscape === undefined ||
          (Number.isInteger(d.landscape) && d.landscape > 0 && d.landscape < 7));
      if (!pose && (beforeRacks || beforeGymRefit))
        pose = returnToAisle(
          d.x,
          d.z,
          d.flying ? airBase + d.altitude : surface(d.x, d.z),
          d.altitude,
          allowed,
          !beforeRacks,
        );
      if (!pose && (d.layout === undefined || (d.layout === 2 && newShelter(d.x, d.z, d.altitude))))
        pose = recoverLegacy(d.x, d.z, d.altitude, d.rise === undefined);
    }
    if (!pose) return;
    const resumed: State = {
      ...pose,
      yaw: d.yaw,
      pitch: d.pitch,
      rise,
      flying: d.flying,
      dusk: d.dusk,
      visited: d.visited,
    };
    if (options?.adjustLibraryHeading) faceLibraryApproach(resumed, d);
    return resumed;
  } catch {
    return;
  }
}

// The orbit camera is smaller than a walking capsule. Check all elevated
// obstacles in the same spatial grid and the roofs above school passages.
export function cameraBlocked(x: number, y: number, z: number) {
  if (y < surface(x, z) + 0.22) return true;
  if (y > 34 && onSite(x, z)) return false;
  if (!onSite(x, z) && streetMap() && !streetMap()!.clear(x, z, Math.max(0, y - 0.25))) return true;
  if (southDoor.blocks(x, z, y)) return true;
  const p = schoolAt(x, z);
  if ((p || bridgeAt(x, z)) && y < levelY(p?.n ?? schoolBridge.n)) {
    // A rigid storey plane would cut across the middle of every flight. Use
    // the real half-landing profile and reserve room for nosings and soffits.
    const stair = p && onStairs(p, x, z);
    const base = stair ? stairProfile(p.stair, x, z) : 0;
    const h = y - levelY(0) - base;
    const above = h - Math.floor(h / storey) * storey;
    if (above < (stair ? 0.31 : 0.17) || above > storey - 0.47) return true;
    if (p && Math.abs(z - (p.front - wall / 2)) < wall / 2 + 0.15 && above > doorHeight - 0.15) {
      const bay = p.sections.find((s) => s.a < x && x < s.b);
      if (bay?.type === "room" || (bay?.type === "under" && h >= storey)) return true;
    }
  }
  for (const b of grid.get(key(bucket(x), bucket(z))) ?? []) {
    if (y > b.hi + 0.15 || y < b.lo - 0.14) continue;
    const u = x - b.x,
      v = z - b.z;
    if (Math.abs(u * b.c - v * b.s) < b.rx - 0.12 && Math.abs(u * b.s + v * b.c) < b.rz - 0.12)
      return true;
  }
  return false;
}
