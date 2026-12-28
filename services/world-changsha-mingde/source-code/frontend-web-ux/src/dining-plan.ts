import { diningRoofDeck, diningRoofOutline, diningWestBeam } from "./dining-roof";
import { laterBend } from "./edition";
import { westDining } from "./dining-places";
import { diningLevels, diningStorey } from "./site";
import { offset } from "./fixtures";
import type { Solid as CollisionBox } from "./navigation";

// Design study inside the existing 膳食堂 footprint. Local +Z faces out
// through each doorway. The two rooms share a wall at campus Z = 107.
export const diningFloor = 0.21;
export const diningCeiling = 4.08;
export const diningRooms = [
  {
    title: "学生食堂",
    frame: [40, 88, Math.PI],
    half: 17,
    depth: 19,
    opening: 1.8,
    apron: 5.94,
    columns: [3.35, 6.8, 10.25, 13.7],
    rows: [-3.6, -6.7, -9.8, -12.9],
    tableWidth: 2.18,
    tableDepth: 1.76,
    pier: 8.52,
    beams: [-5.15, -11.35],
    stations: 7,
  },
  {
    title: westDining.name,
    frame: [23, 119, -Math.PI / 2],
    half: 12,
    depth: 16,
    opening: 1.32,
    apron: 7.4,
    columns: [3.34, 8.14],
    rows: [-3.35, -6.65, -9.95],
    tableWidth: 2.24,
    tableDepth: 2.24,
    pier: 5.74,
    beams: [-5, -8.3],
    stations: 5,
  },
] as const;
export type DiningRoom = (typeof diningRooms)[number];

// Coordinates are local to the north door. The school photograph places
// two tables along a window, without establishing a floor or compass bearing.
export const birthday = {
  v: -2.94,
  width: 2.22,
  depth: 2.22,
  top: 1.31,
  pots: [-9.27, -9.96, -10.65, -11.34, -12.94, -13.63, -14.32, -15.01, -15.7],
  potRow: -5.36,
  cooler: [-16.31, -1.01, 0.5, 0.66, 2.19],
} as const;
export function birthdaySeat(room: DiningRoom, u: number, v: number) {
  return room === diningRooms[0] && v === room.rows[0] && u <= -room.columns[2];
}

// Remaining enclosed volume behind the west hall and the rear service wall.
export const diningBack = [
  [48, 119, 18, 24],
  [40, 131.5, 34, 1],
] as const;
export const canopy = (room: DiningRoom) => 2 * room.opening + 4;
export const counterFront = (room: DiningRoom) => -room.depth + 2.2;
export function diningSurface(x: number, z: number) {
  if (x >= 23 && x <= 57 && z >= 88 && z <= 132) return diningFloor;
  const [north, west] = diningRooms;
  if (
    (z >= north.frame[1] - north.apron &&
      z < north.frame[1] &&
      Math.abs(x - north.frame[0]) <= canopy(north) / 2) ||
    (x >= west.frame[0] - west.apron &&
      x < west.frame[0] &&
      Math.abs(z - west.frame[1]) <= canopy(west) / 2)
  )
    return 0.12;
}

type Solid = (
  x: number,
  z: number,
  w: number,
  d: number,
  hi: number,
  lo?: number,
  yaw?: number,
) => CollisionBox;
export const previousDiningCore = [
  40,
  110,
  34.34,
  44.39,
  diningLevels * diningStorey + 3.4,
  diningCeiling,
] as const;

function diningShellSolids(solid: Solid, current: boolean) {
  const [x, z, coreWidth, coreDepth, top, ceiling] = previousDiningCore;
  const width = 35.4,
    depth = 45.6;
  const bottom = top - 4;
  const eaves = diningLevels * diningStorey + 0.33;
  solid(x, z, coreWidth, coreDepth, current ? eaves : top, ceiling);
  if (!current) return solid(x, z, width, depth, top, bottom);

  diningRoofDeck((_color, u, y, v, w, h, d) => solid(u, v, w, d, y + h, y), eaves);
  const { east, terraceNorth, terraceSouth } = diningRoofOutline;
  const west = x - width / 2;
  const north = z - depth / 2;
  const south = z + depth / 2;
  const right = x + width / 2;
  const frameEnd = diningWestBeam.x + diningWestBeam.width / 2;
  // Keep the established clearance at the higher roof ends, the west frame
  // and the east eave. Leave the recessed deck open above its own surface.
  const westRoof = solid((west + frameEnd) / 2, z, frameEnd - west, depth, top, bottom);
  const northRoof = solid(x, (north + terraceNorth) / 2, width, terraceNorth - north, top, bottom);
  solid(x, (terraceSouth + south) / 2, width, south - terraceSouth, top, bottom);
  solid((east + right) / 2, z, right - east, depth, top, bottom);
  // The old save recovery still needs the whole former eave footprint.
  return { ...westRoof, x, rx: northRoof.rx };
}

export function addDiningSolids(solid: Solid, current = laterBend) {
  const roof = diningShellSolids(solid, current);
  for (const [x, z, w, d] of diningBack) solid(x, z, w, d, diningCeiling);
  for (const room of diningRooms) {
    const { frame, half, depth, opening, columns, rows, tableWidth, tableDepth, pier, beams } =
      room;
    const put = (u: number, v: number, w: number, d: number, top = diningCeiling, bottom = 0) => {
      const [x, z] = offset(frame, u, v);
      solid(x, z, w, d, top, bottom, frame[2]);
    };
    put(0, -0.17, 2 * opening, 0.48, diningCeiling, 2.9);
    put(0, 1.22, canopy(room), 2.64, 4.06, 3.12);
    // The serving line is closed to visitors, including the end returns.
    put(0, counterFront(room) - 1.1, 2 * half, 2.2);
    for (const side of [-1, 1]) {
      put((side * (half + opening)) / 2, -0.15, half - opening, 0.66);
      put(side * (half - 0.19), -depth / 2, 0.5, depth);
      put(side * opening, -opening / 2, 0.18, opening, 2.9);
      put(side * (opening + 1.47), 1.94, 0.54, 0.54);
      for (const v of beams) put(side * pier, v, 0.52, 0.52);
      // Benches or seats at both edges of each tabletop share its envelope.
      for (const u of columns)
        for (const v of rows) {
          if (birthdaySeat(room, side * u, v))
            put(side * u, birthday.v, birthday.width, birthday.depth, birthday.top);
          else put(side * u, v, tableWidth, tableDepth, 1.18);
        }
    }
    if (room === diningRooms[0]) {
      put(...birthday.cooler);
      for (const u of birthday.pots) put(u, birthday.potRow, 0.54, 0.54, 1.58);
    }
  }
  return roof;
}

// Only poses displaced by the two window tables, plants or air conditioner
// are candidates. Do not turn impossible saves inside a former bench into
// a valid player. Every restored pose stays on the same level, in this hall.
export function returnToDining(
  x: number,
  z: number,
  feet: number,
  altitude: number,
  free: (x: number, z: number, h: number) => boolean,
) {
  const room = diningRooms[0];
  const u = room.frame[0] - x,
    v = room.frame[1] - z;
  if (u < -16.25 || u > -8.65 || v < -5.95 || v > -0.79 || feet < diningFloor || feet > 2.19)
    return;
  const inside = (a: number, c: number, w: number, d: number) =>
    Math.abs(u - a) < w / 2 + 0.31 && Math.abs(v - c) < d / 2 + 0.31;
  if (inside(-room.pier, room.beams[0], 0.52, 0.52)) return;
  if (
    feet < 1.18 &&
    room.columns.some((col) =>
      room.rows.some((row) => inside(-col, row, room.tableWidth, room.tableDepth)),
    )
  )
    return;
  for (let r = 0.05; r < 1.6; r += 0.05) {
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8;
      const nx = x + r * Math.cos(angle),
        nz = z + r * Math.sin(angle);
      if (nz >= 88.8 && nx <= 56.25 && free(nx, nz, altitude)) return { x: nx, z: nz, altitude };
    }
  }
}
