// Furniture and window bands from the 2023 south reading room photographs.
// The library has no georeferenced floor plan. This portion of the existing
// south hall is a provisional placement and the access end stays open.
const west = -21.9;
const east = -9.4;
const south = -0.99;
const north = -5.86;
const center = (north + south) / 2;
const length = east - west;
const roomWidth = south - north;
const wall = 0.144;
const fromOpenEnd = (fraction: number) => east - (fraction / 2.3284) * length;

const windowWalls = (
  [
    {
      v: south,
      inside: -1,
      bands: [
        [0.035, 0.2539],
        [0.4003, 0.6203],
        [0.731, 0.9481],
        [1.0325, 1.2676],
        [1.4437, 1.691],
        [1.7437, 2.0043],
        [2.0961, 2.3012],
      ],
    },
    {
      v: north,
      inside: 1,
      bands: [
        [0.5463, 0.7997],
        [0.8654, 1.1774],
        [1.5656, 1.6904],
        [2.0256, 2.304],
      ],
    },
  ] as const
).map(({ v, inside, bands }) => ({
  v,
  inside,
  windows: bands.map(([start, end]) => [fromOpenEnd(end), fromOpenEnd(start)] as const),
}));

export const southReadingRoom = {
  west,
  east,
  south,
  north,
  center,
  length,
  roomWidth,
  wall,
  windowWalls,
  rack: { u: west + 0.41, v: center + 0.48, w: 0.46, d: 3.12, h: 2.05 },
  cabinet: { u: west + 0.36, v: center - 1.72, w: 0.34, d: 0.95, h: 0.79 },
  tables: [1.84, 0, -1.84].flatMap((offset) =>
    (
      [
        [west + 2.68, 2.91],
        [west + 6.28, 3.11],
        [west + 10.02, 3.2],
      ] as const
    ).map(([u, w]) => ({ u, v: center + offset, w, d: offset === 0 ? 0.78 : 0.65 })),
  ),
  duct: {
    mains: [fromOpenEnd(0.7413), fromOpenEnd(1.927)],
    crop: east - 0.33,
    branches: [center + 0.1794 * roomWidth, center - 0.2618 * roomWidth],
    y: 2.93,
    height: 0.234,
    mainWidth: 0.36,
    branchWidth: 0.34,
  },
};

export const southTableHeight = 0.772;
export const southChairSize = { w: 0.34, d: 0.3, h: 0.835 };
type SouthTable = (typeof southReadingRoom.tables)[number];
export function southTableChairs({ u, v, d }: SouthTable) {
  return [-1, 1].flatMap((side) =>
    [-0.96, -0.32, 0.32, 0.96].map((offset) => ({
      u: u + offset,
      v: v + (side * d) / 2,
      side,
    })),
  );
}

export function overlapsSouthReadingRoom({
  u,
  v,
  w,
  d,
}: {
  u: number;
  v: number;
  w: number;
  d: number;
}) {
  return (
    u + w / 2 > west - wall / 2 &&
    u - w / 2 < east &&
    v + d / 2 > north - wall / 2 &&
    v - d / 2 < south + wall / 2
  );
}

const { duct } = southReadingRoom;
export const southDuctBranches = duct.branches.flatMap((v) => [
  { u: duct.crop, v, length: 0.66 },
  ...duct.mains.flatMap((u) =>
    [-1, 1].map((side) => {
      const length = side > 0 ? 0.67 : 0.56;
      return { u: u + (side * (duct.mainWidth + length)) / 2, v, length };
    }),
  ),
]);

type Solid = (u: number, v: number, w: number, d: number, hi: number, lo?: number) => void;

export function southReadingSolids(solid: Solid, floor: number, soffit: number) {
  const { rack, cabinet, tables } = southReadingRoom;
  // The sills, frames and glazing form a single collision boundary on each
  // side. The photographed end wall closes the rack end.
  for (const { v } of windowWalls) solid((west + east) / 2, v, length, wall, soffit, floor);
  solid(west, center, wall, roomWidth + wall, soffit, floor);
  for (const { u, v, w, d, h } of [rack, cabinet]) solid(u, v, w, d, floor + h, floor);
  for (const table of tables) {
    solid(table.u, table.v, table.w, table.d, floor + southTableHeight, floor);
    for (const { u, v } of southTableChairs(table)) {
      const { w, d, h } = southChairSize;
      solid(u, v, w, d, floor + h, floor);
    }
  }

  const ductBottom = duct.y - 0.025;
  const ductTop = duct.y + duct.height;
  for (const u of duct.mains) solid(u, center, duct.mainWidth, roomWidth - 0.29, ductTop, duct.y);
  for (const { u, v, length } of southDuctBranches)
    solid(u, v, length, duct.branchWidth, ductTop, ductBottom);
}
