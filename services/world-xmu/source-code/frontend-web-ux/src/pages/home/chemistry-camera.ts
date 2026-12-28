import { MathUtils } from "three";
import { linkGuardU } from "./chemistry-link-plan";
import { chemistryLinkFooting, linkForward } from "./chemistry-link-status";
import { hallFrame, hallLocal, hallPoint } from "./chemistry-plan";
import { chemistryMasonry } from "./chemistry-plinth";
import type { Game } from "./game";
import { luFrame, luPoint } from "./lu-approach";
import { terrainHeight } from "./relief";
import { sightBounds } from "./slope-camera";
import type { Support } from "./walk-surfaces";

type LinkView = Pick<Game, "player" | "roomView" | "view">;

export function chemistryLinkEye(game: LinkView, support: Support | undefined) {
  if (!game.roomView || support?.floor !== 2) return;
  const location = chemistryLinkFooting(game.player, support);
  const easeStart = linkGuardU - 4.05;
  if (!location || location.u <= easeStart) return;
  const facing = Math.cos(game.view - linkForward);
  const weight = MathUtils.smoothstep(facing, 0.36, 0.94);
  if (!weight) return;
  // Keep the sign and approach rails in the walking eye view at the closed
  // end. Shifting along the deck preserves the player's chosen look angle.
  const { u, v } = location;
  const approach = Math.min(1, u - easeStart);
  const easedU = easeStart + approach * (1 - approach / 2);
  return hallPoint(MathUtils.lerp(u, easedU, weight), v);
}

// A saved position can install its local terrain after this module loads.
// Remeasure the bounds if the full survey changes the supporting elevation.
function boundsAtElevation(make: (height: number) => ReturnType<typeof sightBounds>) {
  let cached: { height: number; bounds: ReturnType<typeof sightBounds> } | undefined;
  return (height: number) => {
    if (!cached || cached.height !== height) cached = { height, bounds: make(height) };
    return cached.bounds;
  };
}

const [luX, luZ, luYaw] = luFrame;
const luSight = boundsAtElevation((base) => {
  function box(u: number, y: number, v: number, width: number, height: number, depth: number) {
    const { x, z } = luPoint(u, v);
    return [x, base + y, z, width, height, depth, luYaw] as const;
  }
  return sightBounds([
    box(0, 2.5, 2.55, 4.9, 3.2, 0.5),
    ...[-1, 1].flatMap((side) => [
      box(side * 6.55, 4.6, 1.94, 8.2, 9.2, 2.56),
      box(side * 2.45, 3.06, 3.42, 0.27, 4.32, 0.34),
      box(side * 1.57, 3.06, 3.66, 0.27, 4.32, 0.34),
    ]),
  ]);
});

// The shrubs along the east stone apron are checked together with the
// apron edge. At the south stair, bound each crossed canopy card so the
// empty corner between the planter and door pier leaves room for the boom.
const eastYaw = chemistryMasonry[0].yaw;
const southYaw = chemistryMasonry[1].yaw;
const eastShrubs = [
  [-1062.569, 8.743, -354.887, eastYaw],
  [-1061.019, 8.684, -358.32, eastYaw],
  [-1059.469, 8.725, -361.754, eastYaw],
] as const;
const southShrubs = [
  [-1097.475, 8.719, -360.542, southYaw],
  [-1091.146, 8.734, -357.47, southYaw],
  [-1084.818, 8.759, -354.399, southYaw],
  [-1081.654, 8.78, -352.863, southYaw],
] as const;

const hallSight = sightBounds([
  ...chemistryMasonry.map(
    ({ x, z, yaw, width, depth, height, top }) =>
      [x, top - height / 2, z, width, height, depth, yaw] as const,
  ),
  ...eastShrubs.map(([x, y, z, yaw]) => [x, y, z, 4.35, 1.75, 1.27, yaw] as const),
  // Enclose the width and depth added to each card by its roll and pitch.
  ...southShrubs.flatMap(([x, y, z, yaw]) =>
    [-1, 0, 1].map(
      (card) =>
        [
          x + card * 1.01 * Math.cos(yaw),
          y,
          z - card * 1.01 * Math.sin(yaw),
          2.34,
          1.76,
          0.2,
          yaw + card * 0.43,
        ] as const,
    ),
  ),
  // Stone door piers on the south facade of OSM 156412908.
  [-1089.592, 9.283, -356.763, 0.372, 3.45, 0.468, southYaw],
  [-1086.335, 9.283, -355.183, 0.372, 3.45, 0.468, southYaw],
]);

const platformBounds = boundsAtElevation((top) =>
  sightBounds([
    ...[-10.985, -3.36, 3.36, 10.985].map((u) => {
      const { x, z } = hallPoint(u, -0.21);
      return [x, top + 1.565, z, 0.48, 3.13, 0.54, hallFrame.yaw] as const;
    }),
    [hallFrame.x, top + 3.27, hallFrame.z, 22.45, 0.28, 2.1, hallFrame.yaw],
  ]),
);

export function chemistrySightAt(x: number, z: number) {
  if (x > -1057 && x < -1045 && z > -402 && z < -374) {
    const { u, v } = hallLocal(x, z);
    if (Math.abs(u) <= 12 && v >= -1.1 && v <= 4.3) return platformBounds(hallFrame.top);
  }
  if (Math.abs(x - luX) < 11 && z < luZ && z > luZ - 8.8) return luSight(terrainHeight(luX, luZ));
  if (x > -1103 && x < -1051 && z > -369 && z < -346) return hallSight;
}

export function chemistryLensBlocked(
  bounds: ReturnType<typeof sightBounds>,
  x: number,
  y: number,
  z: number,
  radius: number,
) {
  return bounds.some((box) => {
    if (y < box.bottom - radius || y > box.top + radius) return false;
    const dx = x - box.x;
    const dz = z - box.z;
    return (
      Math.abs(dx * box.c - dz * box.s) < box.halfWidth + radius &&
      Math.abs(dx * box.s + dz * box.c) < box.halfDepth + radius
    );
  });
}
