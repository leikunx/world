export type Point = { x: number; z: number };
type Lane = readonly [x: number, z: number, u: number, v: number, count: number];
export type Footpath = Point & { u: number; v: number; count: number; length: number; yaw: number };

// Keep the approach test independent of Three.js and the optional crowd.
export function walkingPaths(lanes: readonly Lane[]) {
  const footpaths: Footpath[] = lanes.map(([x, z, u, v, count]) => {
    const length = Math.hypot(u - x, v - z);
    return { x, z, u, v, count, length, yaw: Math.atan2(u - x, z - v) };
  });
  function nearPath(p: Point, range: number) {
    return footpaths.some(
      ({ x, z, u, v }) =>
        p.x >= Math.min(x, u) - range &&
        p.x <= Math.max(x, u) + range &&
        p.z >= Math.min(z, v) - range &&
        p.z <= Math.max(z, v) + range,
    );
  }
  return { footpaths, nearPath };
}
