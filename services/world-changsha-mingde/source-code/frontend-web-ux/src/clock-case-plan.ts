// Measurements of the playable display. Depth is along +X, towards visitors.
export const clockCase = {
  supports: [-1.95, -0.65, 0.65, 1.95],
  leg: { x: 0.49, width: 0.75, height: 0.76, depth: 0.46 },
  foot: { x: 0.5, width: 0.84, height: 0.077, depth: 0.55 },
  lid: { x: 0.553, y: 0.91, width: 4.9, height: 0.763, depth: 0.108, tilt: -0.94 },
} as const;
