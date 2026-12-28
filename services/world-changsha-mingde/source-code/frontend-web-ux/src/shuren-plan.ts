import { edition, revisedGround } from "./edition";

// World X increases towards the left of the north entrance as seen from the square.
export const hallX = 110,
  northFace = 1.15;
const previousSteps = { front: -2.19, base: 0.095, rise: 0.166, run: 0.33, count: 8 };
// 9c8fc605229c shows a shallow flight, with a landing under the glass
// bay continuing west to the low lobby's end pier. Dimensions are estimates.
export const northLanding = {
  west: 103.1,
  east: 115.7,
  apron: -4.99,
  front: -3.15,
  base: 0.15,
  rise: 0.145,
  run: 0.42,
  count: 3,
};
export const galleryLevel = 0.35;
export const halfLanding = 5.67,
  opening = 4.62,
  ceiling = 5.94;
export const deckHalf = 9.1,
  returnRun = 0.34;
const returnCount = 7;
function stairPlan(steps: typeof previousSteps) {
  const level = steps.base + steps.rise * steps.count;
  const returnRise = (level - galleryLevel) / returnCount;
  const northStairs = Array.from({ length: steps.count }, (_, i) => ({
    edge: steps.front + i * steps.run,
    top: steps.base + (i + 1) * steps.rise,
  }));
  const returnStairs = Array.from({ length: returnCount }, (_, i) => ({
    edge: deckHalf + i * returnRun,
    top: level - (i + 1) * returnRise,
  }));
  return { level, returnRise, northStairs, returnStairs };
}
const highStairs = stairPlan(previousSteps);
const lowStairs = stairPlan(northLanding);
const currentStairs = revisedGround ? lowStairs : highStairs;
export const { level: hallLevel, northStairs, returnStairs } = currentStairs;
export const returnLength = returnCount * returnRun;
// The oblique rail beside the west end pier is visible. Its lower
// termination is screened by a car, so the approach length is estimated.
export const northRamp = {
  west: 97.9,
  east: northLanding.west,
  front: northLanding.front + (northLanding.count - 1) * northLanding.run,
  back: -0.78,
  rail: 0.9,
} as const;
export function northRampTop(x: number, level = hallLevel) {
  return (
    northLanding.base +
    ((x - northRamp.west) / (northRamp.east - northRamp.west)) * (level - northLanding.base)
  );
}
export function shurenGround(x: number, z: number, lowLanding = revisedGround) {
  const u = Math.abs(x - hallX);
  const stairs = lowLanding ? lowStairs : highStairs;
  if (z < northFace - 1e-6) {
    if (!lowLanding) {
      if (u > halfLanding || z < previousSteps.front) return;
    } else {
      if (x >= northRamp.west && x < northRamp.east && z >= northRamp.front && z <= northRamp.back)
        return northRampTop(x, stairs.level);
      if (x < northLanding.west || x > northLanding.east || z < northLanding.apron) return;
      if (z < northLanding.front) return northLanding.base;
    }
    for (let i = stairs.northStairs.length - 1; i >= 0; i--)
      if (z >= stairs.northStairs[i]!.edge) return stairs.northStairs[i]!.top;
    return;
  }
  if (lowLanding) {
    const down = Math.min(1, Math.max(0, (u - deckHalf) / returnLength));
    return stairs.level - (stairs.level - galleryLevel) * down;
  }
  for (const s of stairs.returnStairs) if (u < s.edge) return s.top + stairs.returnRise;
  return galleryLevel;
}

type Solid = (
  x: number,
  z: number,
  w: number,
  d: number,
  hi: number,
  lo?: number,
  yaw?: number,
) => void;
export const letterX = [-2.798, -1.048, 0.699, 2.438] as const;
export const letterZ = -1.26,
  letterY = 4.939;
export const alcove = { x: 105.135, front: 2.16, end: 4.95, back: 5.194 };
// The same wall and pitch locate the display cases, toe kicks and their
// reflections on the entry floor.
export const relief = { x: 107.74, z: 15.06, width: 12.68 };
// Front of the timber lip, shared with the walk collision.
export const caseFront = 14.497;
export const memorial = { x: 111.08, z: 13.15 };
export const fence = Array.from({ length: 29 }, (_, i) => {
  const angle = (i / 28 - 0.5) * Math.PI * 0.944;
  return {
    x: memorial.x + 1.1 * Math.sin(angle),
    z: memorial.z - 0.092 - 0.873 * Math.cos(angle),
    yaw: -Math.atan2(0.873 * Math.sin(angle), 1.1 * Math.cos(angle)),
  };
});
// The newspaper view separates three piers in front of the rear window.
// Positions and bay widths are estimates shared with the collision model.
export const arcadePosts = [8.29, 13.2, 17.85] as const;
export const rearBays = 2.5;
export const arcadeX = 116.05;
export const arcadeMid = (arcadePosts[0] + arcadePosts[2]) / 2;
export const arcadeLength = arcadePosts[2] - arcadePosts[0];
// Both pendants must clear the return of the soffit in the wider
// doorway photograph. The panels hang off the fronts of the first piers.
export const endPost = [0.721, 1.59] as const;
export const postOffset = 4.88;
export const pendantZ = endPost[0] - 0.322;
export const lipWidth = 7.446;
export const blueStand = { x: 111.43, z: 8.96 };
// The doorway stays on the R12 landing. The extension to its east gives
// the window and honour wall their observed position left of the entrance.
const transomRise = 2.29;
const previousNorthLobbyEave = 6.14;
const northLobbyRoofRise = 0.69;
// The overall north view fixes the high masonry below this roof.
const northLobbyEave = revisedGround ? 7.9 : previousNorthLobbyEave;
export const northLobby = {
  west: 103.3,
  east: 124.8,
  face: -1.16,
  rear: 1.16,
  head: 4.72,
  eave: northLobbyEave,
  ridge: northLobbyEave + northLobbyRoofRise,
  halfBay: 4.55,
  glazing: 0.53,
  transom: hallLevel + transomRise,
  sideLight: 2.29,
  sideLightWidth: 1.08,
};

export function previousShurenEntranceSolids(solid: Solid) {
  for (const sign of [-1, 1]) {
    const postX = hallX + sign * postOffset;
    for (const z of endPost) solid(postX, z, 0.624, 0.624, ceiling);
    solid(postX, pendantZ - 0.005, 0.565, 0.136, 4.545, 1.931);
    solid(hallX + sign * 6.63, -1.02, 0.71, 0.68, ceiling);
  }
  solid(hallX, -0.09, lipWidth, 2.74, 4.143, 3.94);
  solid(hallX, -0.09, 8.43, 2.74, 4.483, 4.143);
  solid(hallX, -0.09, 15.38, 2.74, 6.19, 4.483);
  solid(hallX, -0.09, 13.12, 2.74, 7.4, 6.19);
}

function northLobbyRoofSolids(solid: Solid, eave: number) {
  const { west, east, face, rear, head } = northLobby;
  const ridge = eave + northLobbyRoofRise;
  const x = (west + east) / 2;
  const z = (face + rear) / 2;
  const depth = rear - face;
  solid(x, z, east - west, depth, eave + 0.1, head);
  solid(x, z, east - west + 0.46, depth + 0.5, ridge, eave + 0.1);
  solid(x, face, east - west + 0.46, 0.49, eave + 0.1, eave - 0.25);
}

export function previousNorthLobbyRoofSolids(solid: Solid) {
  northLobbyRoofSolids(solid, previousNorthLobbyEave);
}

function northLobbySolids(solid: Solid, level: number) {
  const { west, east, face, rear, head, halfBay, glazing, sideLight, sideLightWidth } = northLobby;
  const transom = level + transomRise;
  const z = (face + rear) / 2;
  const depth = rear - face;
  const eastWall = hallX + halfBay;
  const westJamb = hallX - halfBay;
  solid((eastWall + east) / 2, face, east - eastWall, 0.37, head);
  solid(east - 0.24, z, 0.48, depth + 0.28, head);
  solid(west + 0.24, z, 0.48, depth + 0.28, head);
  solid((west + westJamb) / 2, 0.91, westJamb - west, 0.36, head);
  solid(hallX, glazing, halfBay * 2, 0.19, head, transom);
  for (const sign of [-1, 1]) {
    solid(hallX + sign * sideLight, glazing, sideLightWidth, 0.18, transom, level);
    solid(
      hallX + sign * (sideLight - sideLightWidth / 2),
      glazing + 0.58,
      0.12,
      1.16,
      transom,
      level,
    );
  }
}

function northLandingSolids(solid: Solid, level: number) {
  const { west, east, front } = northLanding;
  const { front: rampFront, back: rampBack } = northRamp;
  for (const [x, end] of [
    [west - 0.12, rampFront],
    [east + 0.12, northFace],
  ] as const)
    solid(x, (front + end) / 2, 0.23, end - front, level + 0.035);
  // Keep both approach ends open and prevent stepping off the raised sides.
  const length = northRamp.east - northRamp.west;
  for (let i = 0; i < 5; i++) {
    const from = northRamp.west + (length * i) / 5;
    const to = northRamp.west + (length * (i + 1)) / 5;
    for (const z of [rampFront, rampBack])
      solid((from + to) / 2, z, to - from, 0.06, northRampTop(to, level) + northRamp.rail + 0.025);
  }
}

export function shurenSolids(
  solid: Solid,
  entrance = solid,
  lowLanding = revisedGround,
  roof = entrance,
) {
  const { level } = lowLanding ? lowStairs : highStairs;
  if (!lowLanding) {
    for (const sign of [-1, 1]) {
      // Stepped cheeks prevent a sideways fall from the high landing.
      solid(hallX + sign * (halfLanding + 0.12), -0.51, 0.23, 3.36, level + 0.2);
    }
  } else northLandingSolids(entrance, level);
  if (edition) previousShurenEntranceSolids(solid);
  else {
    northLobbyRoofSolids(roof, lowLanding ? northLobby.eave : previousNorthLobbyEave);
    northLobbySolids(entrance, level);
  }
  solid(hallX, 2.05, 10.06, 1.89, ceiling, 4.13);
  solid(114.43, 2.61, 0.28, 3.13, ceiling);
  solid(alcove.x, (alcove.back + northFace) / 2, 0.33, alcove.back - northFace, ceiling);
  // Match the post width so a player sliding along the handrail clears each pier.
  solid(arcadeX, arcadeMid, 0.38, arcadeLength, level + 1.08);
  for (const z of arcadePosts) solid(arcadeX, z, 0.38, 0.39, ceiling);
  solid(114.39, 15.138, 0.367, 0.21, ceiling);
  solid(115.91, 18.412, 6.88, 0.225, level + 0.931);
  solid(113.67, 18.44, 0.28, 0.357, ceiling);
  solid(relief.x, relief.z + 0.08, relief.width + 0.254, 0.2, ceiling);
  // The inclined cases, their fence, the bust and the notice stand were
  // photographed at the clock tower. Keep their collisions with the old model.
  if (!edition) return;
  solid(relief.x, (caseFront + relief.z) / 2, relief.width, relief.z - caseFront, level + 2.11);
  solid(blueStand.x, blueStand.z, 1.01, 0.42, 3.61);
  solid(memorial.x, memorial.z - 0.07, 1.64, 1.14, level + 2.19);
  // Each panel spans two bays of the low fence. Match its local tangent
  // so an axis-aligned corner cannot snag a passing shoulder.
  for (let i = 1; i < fence.length; i += 2) {
    const a = fence[i - 1]!,
      b = fence[i + 1]!;
    const { x, z, yaw } = fence[i]!;
    solid(x, z, Math.hypot(b.x - a.x, b.z - a.z) + 0.052, 0.071, level + 0.28, level, yaw);
  }
}
