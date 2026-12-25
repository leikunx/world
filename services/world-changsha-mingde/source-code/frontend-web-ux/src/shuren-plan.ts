// World X increases towards the left of the north entrance as seen from
// the square. The photo fixes the rise count. All lengths are estimates.
export const hallX = 110,
  northFace = 1.15;
export const porchFront = -2.19,
  northRise = 0.166,
  run = 0.33,
  count = 8;
export const galleryLevel = 0.35,
  hallLevel = 0.095 + northRise * count;
export const halfLanding = 5.67,
  opening = 4.62,
  ceiling = 5.94;
export const deckHalf = 9.1,
  returnRun = 0.34,
  returnCount = 7;
export const returnRise = (hallLevel - galleryLevel) / returnCount;
export const northStairs = Array.from({ length: count }, (_, i) => ({
  edge: porchFront + i * run,
  top: 0.095 + (i + 1) * northRise,
}));
export const returnStairs = Array.from({ length: returnCount }, (_, i) => ({
  edge: deckHalf + i * returnRun,
  top: hallLevel - (i + 1) * returnRise,
}));
export function shurenGround(x: number, z: number) {
  const u = Math.abs(x - hallX);
  if (z < northFace - 1e-6) {
    if (u > halfLanding || z < porchFront) return;
    for (let i = count - 1; i >= 0; i--) if (z >= northStairs[i]!.edge) return northStairs[i]!.top;
  } else {
    for (const s of returnStairs) if (u < s.edge) return s.top + returnRise;
    return galleryLevel;
  }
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
export function shurenSolids(solid: Solid) {
  for (const sign of [-1, 1]) {
    // Stepped cheeks prevent a sideways fall from the high landing.
    solid(hallX + sign * (halfLanding + 0.12), -0.51, 0.23, 3.36, hallLevel + 0.2);
    const postX = hallX + sign * postOffset;
    for (const z of endPost) solid(postX, z, 0.624, 0.624, ceiling);
    solid(postX, pendantZ - 0.005, 0.565, 0.136, 4.545, 1.931);
    solid(hallX + sign * 6.63, -1.02, 0.71, 0.68, ceiling);
  }
  solid(hallX, -0.09, lipWidth, 2.74, 4.143, 3.94);
  solid(hallX, -0.09, 8.43, 2.74, 4.483, 4.143);
  solid(hallX, -0.09, 15.38, 2.74, 6.19, 4.483);
  solid(hallX, -0.09, 13.12, 2.74, 7.4, 6.19);
  solid(hallX, 2.05, 10.06, 1.89, ceiling, 4.13);
  solid(114.43, 2.61, 0.28, 3.13, ceiling);
  solid(alcove.x, (alcove.back + northFace) / 2, 0.33, alcove.back - northFace, ceiling);
  // Match the post width so a player sliding along the handrail clears each pier.
  solid(arcadeX, arcadeMid, 0.38, arcadeLength, hallLevel + 1.08);
  for (const z of arcadePosts) solid(arcadeX, z, 0.38, 0.39, ceiling);
  solid(114.39, 15.138, 0.367, 0.21, ceiling);
  solid(115.91, 18.412, 6.88, 0.225, hallLevel + 0.931);
  solid(113.67, 18.44, 0.28, 0.357, ceiling);
  solid(relief.x, relief.z + 0.08, relief.width + 0.254, 0.2, ceiling);
  solid(relief.x, (caseFront + relief.z) / 2, relief.width, relief.z - caseFront, hallLevel + 2.11);
  solid(blueStand.x, blueStand.z, 1.01, 0.42, 3.61);
  solid(memorial.x, memorial.z - 0.07, 1.64, 1.14, hallLevel + 2.19);
  // Each panel spans two bays of the low fence. Match its local tangent
  // so an axis-aligned corner cannot snag a passing shoulder.
  for (let i = 1; i < fence.length; i += 2) {
    const a = fence[i - 1]!,
      b = fence[i + 1]!;
    const { x, z, yaw } = fence[i]!;
    solid(x, z, Math.hypot(b.x - a.x, b.z - a.z) + 0.052, 0.071, hallLevel + 0.28, hallLevel, yaw);
  }
}
