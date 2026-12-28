import type { Point } from "./game";

type HaiyunEdgeStop = {
  readonly walk: Readonly<Point>;
  readonly look: Readonly<Point>;
  readonly pitch: number;
};

// Each stop sits on open ground outside the corresponding model. The look
// point frames a landmark without sending the walker onto a porch or court.
const stops: ReadonlyMap<string, HaiyunEdgeStop> = new Map([
  [
    "osm-693346273",
    {
      walk: { x: 1503.07, z: 441.11 },
      look: { x: 1508.49, z: 444.23 },
      pitch: -0.06,
    },
  ],
  [
    "osm-693346274",
    {
      walk: { x: 1470, z: 469.63 },
      look: { x: 1473.75, z: 462.84 },
      pitch: -0.06,
    },
  ],
  [
    "osm-693346275",
    {
      walk: { x: 1470.05, z: 409.29 },
      look: { x: 1475.05, z: 411.6 },
      pitch: -0.08,
    },
  ],
  [
    "osm-693346276",
    {
      walk: { x: 1412.25, z: 398.25 },
      look: { x: 1417.61, z: 397 },
      pitch: -0.06,
    },
  ],
  [
    "osm-693346277",
    {
      walk: { x: 1390.2, z: 411.1 },
      look: { x: 1396.45, z: 412.08 },
      pitch: -0.07,
    },
  ],
  [
    "osm-693346280",
    {
      walk: { x: 1527.6, z: 482.9 },
      look: { x: 1540.51, z: 480.77 },
      pitch: -0.07,
    },
  ],
  [
    "osm-1289670438",
    {
      walk: { x: 1542.25, z: 610.4 },
      look: { x: 1557.96, z: 616.23 },
      pitch: -0.055,
    },
  ],
]);

export function haiyunEdgeStop(key: string) {
  return stops.get(key);
}

export function haiyunEdgeApproach(key: string) {
  const stop = haiyunEdgeStop(key);
  if (!stop) return;
  return {
    walk: [stop.walk.x, stop.walk.z] as [number, number],
    look: [stop.look.x, stop.look.z] as [number, number],
    pitch: stop.pitch,
  };
}

// Only identify the short approach from a verified exterior stop to the
// visible landmark. These observations do not establish a property boundary.
export function haiyunEdgeKeyAt(x: number, z: number) {
  for (const [key, { walk, look }] of stops) {
    const dx = look.x - walk.x,
      dz = look.z - walk.z;
    const t = Math.max(
      0,
      Math.min(1, ((x - walk.x) * dx + (z - walk.z) * dz) / (dx * dx + dz * dz)),
    );
    if (Math.hypot(x - walk.x - t * dx, z - walk.z - t * dz) < 4) return key;
  }
}
