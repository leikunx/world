import { readRegion } from "./area-frame";
import { decompress } from "fzstd";
import type * as T from "three";
import { Campus, cube, roof, post, disk, round, ridge, type FoliageMaterials } from "./campus";
import { canopy, leaf } from "./plants";
import { grid, gridHeights } from "./heightmap";
import { WalkSurfaces } from "./walk-surfaces";
import { ground } from "./terrain";
import type { Game } from "./game";

export const shapes = [cube, roof, post, disk, round, ridge, canopy, leaf];

// Heights and colliders retain the exact survey values. Only the temporary
// draw instances use centimetres and milliradians. The full scene takes
// over all graphics and collision arrays at the same frame boundary.
export function unpackRegion(key: string, bytes: Uint8Array) {
  const local = readRegion(key, decompress(bytes));
  const { i, j, dx, dz } = local.region.tile;
  if (i + dx > grid.cols || j + dz > grid.rows) throw Error("附近地形超出测绘范围");
  return local;
}

export function buildVicinity(
  scene: T.Scene,
  game: Game,
  high: boolean,
  roadMap: T.CanvasTexture,
  foliage: FoliageMaterials,
  key: string,
  bytes: ArrayBuffer,
) {
  const { region, heights } = unpackRegion(key, new Uint8Array(bytes));
  const { i, j, dx, dz } = region.tile;
  for (let row = 0; row <= dz; row++) {
    const at = row * (dx + 1);
    gridHeights.set(heights.subarray(at, at + dx + 1), (j + row) * (grid.cols + 1) + i);
  }
  // Register water here, so lakes and their islands keep the actual shared
  // polygon identities used by the walking and boating collision checks.
  ground(scene, game, roadMap, region.tile);
  game.obstacles.push(...region.obstacles);
  game.areas = region.areas;
  game.walks = WalkSurfaces.restore(region.walks);
  game.walls = region.walls;
  const c = Campus.forWorld(scene, game, high);
  c.base = 0;
  for (const [shape, x, y, z, w, h, d, color, yaw, roll, pitch] of region.items)
    c.add(
      shapes[shape]!,
      x / 100,
      y / 100,
      z / 100,
      w / 100,
      h / 100,
      d / 100,
      color,
      yaw / 1000,
      roll / 1000,
      pitch / 1000,
    );
  for (const [ox, oz, yaw, base, x, z, scale, h] of region.crowns) {
    c.place(ox, oz, yaw);
    c.base = base;
    c.crown(x, z, scale, h);
  }
  c.flush(foliage);
}
