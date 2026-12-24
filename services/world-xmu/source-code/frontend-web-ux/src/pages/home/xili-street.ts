import type { Campus } from "./campus";
import { GradedPaving } from "./graded-paving";
import { shadeTree, palm, hedge } from "./postcard-garden";
import { terrainHeight } from "./relief";
import { xiliSteps, xiliPoint, xiliYaw, xiliSouth } from "./xili-plan";

// Blue-green pavers and the yellow tactile course turn together at
// the junction. Use the road shoulder and the wall as separate guides.
export function xiliStreet(c: Campus) {
  const { base, lot, ox, oz, axis, rooftop } = c;
  const first = c.game.obstacles.length;
  c.lot = "";
  c.rooftop = false;
  const p = new GradedPaving(c);
  const tile = "#789c9c",
    rib = "#d6b26c",
    curb = "#c3bdaa",
    asphalt = "#626367";
  c.place(...xiliPoint(0, 0), xiliYaw);
  // The pale path on the ground map is still the pedestrian route.
  // Only its photographed street section has a dark carriageway.
  p.box(50, 0.001, 9.72, 94, 0.025, 6.88, asphalt);
  p.box(39.8, 0.006, 5.06, 114, 0.042, 2.55, "#817f7a");
  p.box(39.8, 0.01, 1.87, 114, 0.054, 3.87, tile);
  p.box(39.8, 0.042, 3.81, 114, 0.026, 0.186, curb);
  p.box(39.8, 0.037, 1.45, 114, 0.024, 0.38, rib);
  p.box(39.8, 0.012, -2.51, 114, 0.019, 5.07, "#b2b0a5");
  for (const [u, w] of [
    [61.12, 3.36],
    [88.35, 8.3],
  ] as const) {
    p.box(u, 0.023, -2.49, w, 0.023, 4.95, "#b56853");
    p.box(u, 0.029, 0.575, w, 0.031, 1.27, "#bf6b50");
  }
  for (let i = 0; i < 56; i++) p.box(-17 + 2 * i, 0.037, 1.84, 0.023, 0.012, 3.63, "#648688");
  const paved = (corners: [number, number][], top: number, color: string) => {
    p.polygon(corners, top, color);
    if (c.high) (c.scene.userData.pavedAreas ??= []).push(corners);
  };
  const local = (points: [number, number][]) => points.map(([u, v]) => xiliPoint(u, v));
  paved(
    local([
      [-26, 5.1],
      [-26.5, 9.84],
      [3, 13.16],
      [3, 6.28],
      [-17.25, 5.98],
    ]),
    0.013,
    asphalt,
  );
  const localBend: [number, number][] = [
    [-17.2, 3.805],
    [-21.5, 3.36],
    [-25.2, 2],
    [-26.38, -0.27],
    [-26, -5.6],
    [-24.59, -15.28],
  ];
  const side: [number, number][] = [
    [-20.25, -41.31],
    [-18.68, -49.39],
    [-16.76, -58.5],
    [-14.47, -72.01],
    [-12.98, -79.83],
  ];
  const line = local([...localBend, ...side]);
  const inner = xiliSouth.filter((p) => p !== xiliSteps.edges[1] && p !== xiliSteps.edges[2]);
  paved([...line, ...inner, xiliPoint(-17.2, -4.91)], 0.037, tile);
  const inset = line.map(([x, z], i): [number, number] => {
    const a = line[Math.max(i - 1, 0)]!,
      b = line[Math.min(i + 1, line.length - 1)]!;
    const amount = 0.15 / Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [x + (a[1] - b[1]) * amount, z + (b[0] - a[0]) * amount];
  });
  p.polygon([...line, ...inset.reverse()], 0.051, curb);
  // Keep the warning strip parallel to the kerb at the rounded end.
  const edges: [number, number][] = [
    [-17.14, 1.44],
    [-21.62, 1.18],
    [-23.74, -0.26],
    [-24.46, -1.62],
    [-24.64, -5.5],
    [-23.61, -15.26],
    [-19.15, -41.3],
    [-17.62, -49.21],
    [-15.42, -58.41],
    [-13.17, -71.79],
    [-11.6, -79.85],
  ];
  const trace = edges.map(([u, v], i): [number, number] => (i < 2 ? [u, v - 0.38] : [u + 0.36, v]));
  p.polygon(local([...edges, ...trace.reverse()]), 0.053, rib);
  p.box(38, 0.007, -16.54, 81, 0.024, 1.94, "#9b978d");
  // Leave both stair approaches and the red parking apron unobstructed.
  for (const u of [
    -12.6, -6.3, 0, 6.3, 12.6, 18.9, 25.2, 31.5, 37.8, 44.1, 50.4, 56.7, 65, 71.3, 77.6, 82.7, 94.4,
  ]) {
    c.base = terrainHeight(...xiliPoint(u, 2.94));
    p.box(u, 0.039, 2.94, 1.16, 0.02, 1.12, "#695e4e");
    shadeTree(c, u, 2.94, 1.08 + 0.14 * Math.sin(2.69 * u), 0.9);
  }
  // The cluster beside the driveway appears in the Xili sequence.
  for (const [u, v, h] of [
    [-6, -84, 7.8],
    [-5, -80.8, 6.6],
    [-7.2, -66.8, 7.1],
    [-8.8, -61, 6.8],
    [-9.2, -55.6, 7.9],
    [-11.4, -51.3, 6.78],
    [-9.8, -45.3, 7.6],
  ] as const) {
    c.base = terrainHeight(...xiliPoint(u, v));
    palm(c, u, v, h);
  }
  c.base = undefined;
  hedge(c, -10.3, -69, -4.7, 21, 0.94);
  p.finish();
  c.markMovedObstacles(first);
  c.base = base;
  c.lot = lot;
  c.rooftop = rooftop;
  c.place(ox, oz, axis);
}
