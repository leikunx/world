import type { Game } from "./game";
import type { WalkSurfaces } from "./walk-surfaces";

export type SceneryItem = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  string,
  number,
  number,
  number,
];
export type AreaShape = {
  positions: number[];
  indices?: number[];
};
export type Region = {
  key: string;
  tile: { i: number; j: number; dx: number; dz: number };
  obstacles: Game["obstacles"];
  walls: Game["walls"];
  areas: Game["areas"];
  items: SceneryItem[];
  customShapes?: AreaShape[];
  walks: ReturnType<WalkSurfaces["region"]>;
  crowns: [number, number, number, number, number, number, number, number][];
};

// Shared by the browser, the build verifier and the standalone packager.
// The frame starts with a little-endian offset, then the survey grid,
// followed by the local collision and graphics tables as UTF-8 JSON.
export function readRegion(key: string, payload: Uint8Array) {
  const end = new DataView(payload.buffer, payload.byteOffset, payload.byteLength).getUint32(
    0,
    true,
  );
  const region: Region = JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(payload.subarray(end)),
  );
  const { i, j, dx, dz } = region.tile;
  if (
    region.key !== key ||
    !/^-?\d+,-?\d+$/.test(key) ||
    ![i, j, dx, dz].every(Number.isSafeInteger) ||
    i < 0 ||
    j < 0 ||
    dx <= 0 ||
    dz <= 0 ||
    end !== 4 + (dx + 1) * (dz + 1) * 4 ||
    (region.customShapes !== undefined && !Array.isArray(region.customShapes)) ||
    ![
      region.obstacles,
      region.areas,
      region.walls,
      region.items,
      region.crowns,
      region.walks.decks.rows,
      region.walks.rooms.rows,
      region.walks.barriers.rows,
    ].every(Array.isArray)
  )
    throw Error("附近地形数据不完整");
  const heights = new Float32Array(payload.buffer, payload.byteOffset + 4, (end - 4) / 4);
  return { region, heights };
}
