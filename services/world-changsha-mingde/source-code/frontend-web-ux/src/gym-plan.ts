import { laterBend } from "./edition";
import { offset, type Frame } from "./fixtures";
import type { Builder } from "./kit";
import { gymPavingDepth, gymStairPaving } from "./gym-walk";
import { gym as g, gymTreads, summit, threshold, upperStart } from "./field-plan";
import { southGymGround } from "./gym-south-plan";
import { gymNorthWing, northGymBrick, northGymConcrete } from "./gym-north-wing";
import { gymRoofSolids } from "./gym-roof";
export { g as gym, gymTreads, summit, threshold, upperStart };

function gymNorthPaving(b: Builder) {
  for (const { x, z, length, width, top, angle, roll } of gymStairPaving) {
    // Keep the top edge fixed as the slab rolls up to the field landing.
    b.add(
      "block",
      0xd3d1c8,
      x + (gymPavingDepth / 2) * Math.sin(roll),
      top - (gymPavingDepth / 2) * (1 + Math.cos(roll)),
      z,
      length,
      gymPavingDepth,
      width,
      angle,
      "path",
      0,
      roll,
    );
  }
}

export function gymGround(x: number, z: number) {
  if (laterBend && z > g.back) return southGymGround(x, z);
  if (Math.abs(x - g.x) > g.half || z < g.start || z > g.door) return;
  // The final tread in each run continues as a level landing.
  for (let i = gymTreads.length - 1; i >= 0; i--) {
    if (z >= gymTreads[i]!.from) return gymTreads[i]!.top;
  }
}
// Threshold, lobby and competition floor share a single datum. The closed
// portion of the rear wing remains behind the hall at z=51.05.
export const playingFloor = { left: -85.85, right: -12.55, end: 51.05, clear: 2.4 };
export const gameCenter = { x: (playingFloor.left + playingFloor.right) / 2, z: 36 };
export const rowDepth = 0.62;
export const seatWidth = 9.04;
export const rowRise = 0.318;
type Equipment = { x: number; z: number; w: number; d: number; bottom: number; top: number };
type SeatBank = Equipment & { yaw: number; rows: number; firstStep: number; red: boolean };
const earlierOffsets = [-21.2, -10.7, 10.7, 21.2];
const sides = [-1, 1];

function sideStands(
  side: number,
  offsets: number[],
  rows: number,
  firstStep: number,
  red: boolean,
) {
  const depth = rows * rowDepth;
  return offsets.map((dx) => ({
    x: gameCenter.x + dx,
    z: (side < 0 ? g.back : playingFloor.end) - side * (0.39 + depth / 2),
    side,
    yaw: side < 0 ? 0 : Math.PI,
    w: seatWidth,
    d: depth,
    rows,
    firstStep,
    red,
    bottom: 0,
    top: firstStep + (rows - 1) * rowRise + 0.675,
  }));
}

const earlierStands = sides.flatMap((side) => sideStands(side, earlierOffsets, 5, 0.123, false));
// The red long-side seats face the stage. The blue banks fill the short
// ends and return along its flanks, leaving the north portal clear.
export const stands = laterBend
  ? [
      ...sideStands(-1, [-31.7, ...earlierOffsets, 31.7], 7, 0.56, true),
      ...sideStands(1, [-25.9, 25.9], 5, 0.56, false),
    ]
  : earlierStands;

const endRows = 7;
const endDepth = endRows * rowDepth;
export const endStands: SeatBank[] = laterBend
  ? sides.flatMap((end) =>
      sides.map((side) => ({
        x: (end < 0 ? playingFloor.left : playingFloor.right) - end * (0.415 + endDepth / 2),
        z: gameCenter.z + side * (seatWidth / 2 + 0.85),
        yaw: (-end * Math.PI) / 2,
        w: endDepth,
        d: seatWidth,
        rows: endRows,
        firstStep: 0.56,
        red: false,
        bottom: 0,
        top: 0.56 + (endRows - 1) * rowRise + 0.675,
      })),
    )
  : [];
// The wheeled baskets and the playing-floor datum are common to the layouts.
export const rackOffset = 16.48;
export const rackWidth = 1.35;
export const rackLength = 2.52;
export const rackCenters = [-1, 1].map((side) => ({
  x: gameCenter.x + side * rackOffset,
  z: gameCenter.z,
  side,
}));
export const speakerOffset = 10.22;
const earlierStage: Frame = [playingFloor.left, gameCenter.z, Math.PI / 2];
// Keep the north passage open. The evidence places the stage on a long side.
export const stageFrame: Frame = laterBend
  ? [gameCenter.x, playingFloor.end, Math.PI]
  : earlierStage;
// Keep a clear passage across the south baseline when the stage is in use.
export const stageDeck = { width: 18.8, height: 0.76, back: 0.29, front: 2.4 };
export const stageTrim = { span: 20.82, top: 8.8, front: 0.88 };
function displays(current: boolean) {
  return sides.map((side) => ({
    frame: current
      ? ([gameCenter.x + side * 14.7, playingFloor.end, Math.PI] as const)
      : ([gameCenter.x + side * 18.42, g.back, 0] as const),
    w: current ? 5.5 : 7.61,
    h: current ? 3.17 : 4.395,
    bottom: 2.72,
  }));
}
const earlierDisplays = displays(false);
export const courtDisplays = laterBend ? displays(true) : earlierDisplays;
export const doorClearance = 3.04;
// Lowest flashing is at 13.02. Leave a gap above the default flight
// camera (12.81) for the near plane, including the orbit camera margin.
export const courtCeiling = 13;
const previousCeiling = 12.95;
export const windowBeam = {
  x: gameCenter.x,
  z: g.back + 0.492,
  w: 68.87,
  d: 0.453,
  bottom: 6.937,
  top: 7.387,
};
function fixture(
  frame: Frame,
  u: number,
  v: number,
  w: number,
  d: number,
  bottom: number,
  top: number,
) {
  const [x, z] = offset(frame, u, v);
  const end = frame[2] === Math.PI / 2;
  return { x, z, w: end ? d : w, d: end ? w : d, bottom, top };
}

function stageVolumes(frame: Frame, current: boolean) {
  return [
    ...sides.map((side) => fixture(frame, side * speakerOffset, 1.15, 1, 0.94, 6.04, 9.5)),
    fixture(frame, 0, 1.01, 22.32, 0.29, 9.32, 9.5),
    ...(current
      ? [
          fixture(frame, 0, stageTrim.front / 2, stageTrim.span, stageTrim.front, 0, stageTrim.top),
          fixture(
            frame,
            0,
            (stageDeck.back + stageDeck.front) / 2,
            stageDeck.width,
            stageDeck.front - stageDeck.back,
            0,
            stageDeck.height,
          ),
        ]
      : [fixture(frame, 0, 0.43, 18.8, 0.86, 0, 8.78)]),
  ];
}

function displayVolumes(layout: typeof courtDisplays) {
  return layout.map(({ frame, w, h, bottom }) =>
    fixture(frame, 0, 0.86, w, 0.38, bottom, bottom + h),
  );
}

const sharedFurniture: Equipment[] = [
  // The curtain rods reach 0.563 m into the room and the top beam a
  // little further. Preserve the full walk-through opening below them.
  {
    x: gameCenter.x,
    z: g.back + 0.285,
    w: windowBeam.w,
    d: 0.57,
    bottom: doorClearance,
    top: courtCeiling - threshold,
  },
  windowBeam,
  ...rackCenters.map(({ x, z }) => ({ x, z, w: rackLength, d: rackWidth, bottom: 0, top: 3.55 })),
  // The backboard and cantilever have clearance for pedestrians.
  ...rackCenters.map(({ side, z }) => ({
    x: gameCenter.x + side * 13.91,
    z,
    w: 3.52,
    d: 1.8,
    bottom: 2.5,
    top: 4,
  })),
];
const refitFurniture = [
  ...stands,
  ...endStands,
  ...stageVolumes(stageFrame, laterBend),
  ...displayVolumes(courtDisplays),
];
const furniture = [...sharedFurniture, ...refitFurniture];
const earlierFurniture = laterBend
  ? [
      ...sharedFurniture,
      ...earlierStands,
      ...stageVolumes(earlierStage, false),
      ...displayVolumes(earlierDisplays),
    ]
  : furniture;
// Recover only previously valid poses obstructed by the new fittings.
// Keep a flyer's altitude and a walker's floor. The old north wall has
// open ground on the other side, so checking just 'allowed' is insufficient.
export function returnToAisle(
  x: number,
  z: number,
  feet: number,
  altitude: number,
  free: (x: number, z: number, h: number) => boolean,
  onlyRefit = false,
) {
  // Older saves could fly closer to the wall at the recessed lintel.
  // Outside the portal the prior solid wall still excludes these poses.
  const atLintel =
    Math.abs(x - g.x) <= playingFloor.clear - 0.31 && feet + 1.8 > threshold + doorClearance;
  const oldInnerEdge = g.back + (atLintel ? 0.57 / 2 - 0.15 : 0.68 / 2) + 0.31;
  if (
    x < playingFloor.left + 0.685 ||
    x > playingFloor.right - 0.685 ||
    z < oldInnerEdge ||
    z > playingFloor.end - 0.58 ||
    feet < threshold ||
    // The pre-refit arena had already raised its ceiling. Saves from
    // before the racks still need to clear the original lower slab.
    feet + 1.8 > (onlyRefit ? courtCeiling : previousCeiling)
  )
    return;
  const dx = Math.abs(x - gameCenter.x),
    dz = Math.abs(z - gameCenter.z);
  if (feet < threshold + 2.45 && Math.abs(dx - 19) < 1.325 + 0.31 && dz < 2.9 + 0.31) return;
  const overlaps = (p: Equipment) =>
    feet < threshold + p.top &&
    feet + 1.8 > threshold + p.bottom &&
    Math.abs(x - p.x) < p.w / 2 + 0.31 &&
    Math.abs(z - p.z) < p.d / 2 + 0.31;
  if (onlyRefit && (!laterBend || earlierFurniture.some(overlaps))) return;
  const exits: { x: number; z: number; altitude: number }[] = [];
  for (const p of onlyRefit ? refitFurniture : furniture) {
    if (!overlaps(p)) continue;
    for (const s of [-1, 1])
      exits.push(
        { x: p.x + s * (p.w / 2 + 0.34), z, altitude },
        { x, z: p.z + s * (p.d / 2 + 0.34), altitude },
      );
  }
  const distance = (p: { x: number; z: number }) => Math.hypot(x - p.x, z - p.z);
  return exits
    .sort((a, b) => distance(a) - distance(b))
    .find(
      (p) =>
        p.x > playingFloor.left &&
        p.x < playingFloor.right &&
        p.z > g.back &&
        p.z < playingFloor.end &&
        free(p.x, p.z, altitude),
    );
}
export const gymDoors = [
  [-8.1, 0.9],
  [0, 1.8],
  [8.1, 0.9],
] as const;
export function courtFloor(x: number, z: number) {
  if (z < g.door || z > playingFloor.end) return;
  if (
    z < g.back
      ? Math.abs(x - g.x) <= g.glass / 2
      : x >= playingFloor.left && x <= playingFloor.right
  )
    return threshold;
}
export function courtReturns() {
  const { left, right, clear } = playingFloor;
  return [
    [left, g.x - clear],
    [g.x + clear, right],
  ] as const;
}

export type GymSolid = (
  x: number,
  z: number,
  w: number,
  d: number,
  hi: number,
  lo?: number,
) => void;
export function gymSolids(solid: GymSolid) {
  const edge = (g.span - g.glass) / 2;
  const room = playingFloor;
  const width = room.right - room.left,
    depth = room.end - g.back;
  const x = (room.left + room.right) / 2,
    z = (g.back + room.end) / 2;
  if (laterBend) gymRoofSolids(solid, courtCeiling);
  else solid(x, 36, width + 1.05, 2 * (15.915 + 0.31 + 0.16), 18.67, courtCeiling);
  for (const x of [room.left, room.right]) solid(x, z, 0.75, depth, 15);
  solid(x, room.end, width, 0.54, 15);
  for (const [a, b] of courtReturns()) solid((a + b) / 2, g.back, b - a, 0.68, 15);
  solid(g.x, g.back - 0.15, 2 * room.clear, 0.57, 15, threshold + doorClearance);
  const dz = g.back - g.door;
  solid(g.x, (g.door + g.back) / 2, g.span, dz, g.height + 0.12, g.shade + 0.03);
  for (const s of [-1, 1]) {
    solid(g.x + (s * (g.glass + edge)) / 2, (g.door + g.back) / 2, edge, dz, g.lintel);
    for (const bay of [3, 6]) solid(g.x + s * bay * 1.8, g.door + 2.58, 0.44, 0.61, g.lintel);
  }
  for (const p of furniture) solid(p.x, p.z, p.w, p.d, threshold + p.top, threshold + p.bottom);
  let a = -g.glass / 2;
  for (const [u, half] of gymDoors) {
    const end = u - half;
    solid(g.x + (a + end) / 2, g.door, end - a, 0.42, g.lintel);
    solid(g.x + u, g.door, 2 * half, 0.22, g.lintel, threshold + 2.52);
    for (const s of [-1, 1])
      solid(g.x + u + s * (half - 0.045), g.door + 0.41, 0.12, 0.9, threshold + 2.52);
    a = u + half;
  }
  solid(g.x + (a + g.glass / 2) / 2, g.door, g.glass / 2 - a, 0.42, g.lintel);
  solid(g.x, (g.frame + g.door) / 2, g.glass, g.door - g.frame, g.height + 0.12, g.lintel - 0.055);
  solid(g.x, (g.canopy + g.door) / 2, g.overhang, g.door - g.canopy, g.lintel, g.shade - 0.103);
  for (const sign of [-1, 1]) {
    solid(
      g.x + (sign * (g.glass + edge)) / 2,
      (g.frame + g.door) / 2,
      edge,
      g.door - g.frame,
      g.height + 0.12,
    );
    const side = g.glass / 2 - g.half - g.cheek;
    solid(
      g.x + (sign * (g.glass - side)) / 2,
      (g.frame + g.door) / 2,
      side,
      g.door - g.frame,
      threshold,
    );
    solid(
      g.x + sign * (g.half + g.cheek / 2),
      (g.start + g.door) / 2,
      g.cheek,
      g.door - g.start,
      threshold + 0.54,
    );
    solid(
      g.x + sign * g.bed,
      (upperStart + summit) / 2,
      g.bedWidth,
      summit - upperStart,
      threshold + 0.78,
    );
  }
}

// The same shell is used by the base-kit placeholder and the detailed lobby.
// A recess behind the glass leaves room for light, walls and a mezzanine.
export function gymShell(b: Builder) {
  const edge = (g.span - g.glass) / 2;
  const z = (g.frame + g.back) / 2;
  const depth = g.back - g.frame;
  const finish = laterBend ? "brick" : "plain";
  for (const sign of [-1, 1]) {
    b.box(
      laterBend ? northGymBrick : 0xac3d31,
      g.x + (sign * (g.glass + edge)) / 2,
      0,
      z,
      edge,
      g.lintel,
      depth,
      0,
      finish,
    );
  }
  b.box(
    laterBend ? northGymBrick : 0xb84433,
    g.x,
    g.lintel,
    z,
    g.span,
    g.height - g.lintel,
    depth,
    0,
    finish,
  );
  b.box(0x6b7374, g.x, 0, (g.door + g.back) / 2, g.glass, threshold, g.back - g.door, 0, "stone");
  for (const sign of [-1, 1])
    b.box(
      0x866d5a,
      g.x + (sign * (g.glass / 2 + playingFloor.clear)) / 2,
      threshold,
      g.back - 0.16,
      g.glass / 2 - playingFloor.clear,
      g.lintel - threshold,
      0.32,
    );
  b.box(
    0x755943,
    g.x,
    threshold + doorClearance,
    g.back - 0.16,
    2 * playingFloor.clear,
    g.lintel - threshold - doorClearance,
    0.32,
  );
  b.box(0xafa391, g.x, g.shade, (g.canopy + g.door) / 2, g.overhang, g.fascia, g.door - g.canopy);
  for (const t of gymTreads) {
    b.box(
      laterBend ? northGymConcrete : 0xded6c3,
      g.x,
      0,
      (t.from + t.to) / 2,
      2 * g.half,
      t.top,
      t.to - t.from,
      0,
      "stone",
    );
  }
  if (laterBend) {
    gymNorthPaving(b);
    gymNorthWing(b, playingFloor.left, playingFloor.right);
  }
}
export function gymPreview(b: Builder) {
  gymShell(b);
  b.box(0x4a5d64, g.x, threshold, g.door + 0.04, g.glass, g.lintel - threshold, 0.08, 0, "glass");
}
