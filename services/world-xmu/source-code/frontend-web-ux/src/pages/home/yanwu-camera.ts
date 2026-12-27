import { map, span } from "./geography";
import { terrainHeight } from "./relief";
import { shoulderTurns, sightBounds } from "./slope-camera";

function facingWall(id: number, edge: number, floors: number, count: number) {
  const [, height, outline] = map.buildings.find(([key]) => key === id)!;
  const [ax, az] = outline[edge]!;
  const [bx, bz] = outline[(edge + 1) % outline.length]!;
  const x = (ax + bx) / 2;
  const z = (az + bz) / 2;
  const length = Math.hypot(bx - ax, bz - az);
  const yaw = Math.atan2(az - bz, bx - ax);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const centre = span(outline);
  const base = terrainHeight(centre.x, centre.z);
  const storey = height / floors;
  const bays = Array.from({ length: count }, (_, i) => ((i + 0.5) * length) / count - length / 2);
  const variant = Math.abs(Math.trunc(x - z)) % 3;
  const box = (u: number, y: number, v: number, w: number, h: number, d: number, turn = 0) =>
    [x + u * c + v * s, base + y, z - u * s + v * c, w, h, d, yaw + turn] as const;
  return {
    x,
    z,
    length,
    c,
    s,
    boxes: [
      box(0, (height - 2) / 2, -0.24, length, height + 2, 0.9),
      ...Array.from({ length: floors - 1 }, (_, i) => (i + 1) * storey).flatMap((y) => [
        box(0, y, 0, length + 0.04, 1.33, 0.41),
        box(0, y + 0.61, 0, length + 0.07, 0.132, 0.74),
      ]),
      ...bays.flatMap((u, i) => {
        const sills = [
          box(u, 1.15, 0.26, 2.16, 0.116, 0.515),
          box(u, 2.97, 0.26, 2.127, 0.099, 0.439),
        ];
        const style = i + variant;
        if (style % 4 === 1) return sills;
        // Use the three leaves from sideBay separately to leave the gaps open.
        const y = 0.594 + 0.053 * Math.sin(style + u);
        return [
          ...sills,
          ...[-1, 0, 1].map((card) => box(u + card * 1.01, y, 0.72, 2.34, 1.76, 0.2, card * 0.43)),
        ];
      }),
    ],
  };
}

// Facing walls of the two model lots. Keep the window sills and floor
// bands separate so the camera can follow the lane below their overhang.
function laneGeometry() {
  const walls = [facingWall(1110997838, 0, 5, 14), facingWall(409154038, 2, 4, 12)];
  return { walls, bounds: sightBounds(walls.flatMap(({ boxes }) => boxes)) };
}

let lane: ReturnType<typeof laneGeometry> | undefined;

export function yanwuSightAt(x: number, z: number, reach = 7) {
  if (x < -1475 || x > -1430 || z < -824 || z > -765) return;
  const { walls, bounds } = (lane ??= laneGeometry());
  let nearest = Infinity;
  for (const wall of walls) {
    const dx = x - wall.x;
    const dz = z - wall.z;
    const along = dx * wall.c - dz * wall.s;
    const outside = dx * wall.s + dz * wall.c;
    if (Math.abs(along) > wall.length / 2 + 3 || outside < 0 || outside > 16) return;
    nearest = Math.min(nearest, outside);
  }
  const nearby = bounds.filter(
    (part) =>
      Math.max(Math.abs(x - part.x), Math.abs(z - part.z)) <=
      reach + part.halfWidth + part.halfDepth + 0.2,
  );
  return { bounds: nearby, nearest };
}

// In the last half metre the lens can be behind the player only along the
// wall or a few degrees outside it. Try those bearings before going close.
export const yanwuShoulders = [...shoulderTurns, 1.53, 1.7, 1.9];
