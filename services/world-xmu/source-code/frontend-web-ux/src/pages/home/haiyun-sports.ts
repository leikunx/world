import { drawGoal } from "./football-goal";
import { drawApproach } from "./haiyun-approach";
import { type Campus, post, round } from "./campus";
import { ballScreen, netCourt, courtLight } from "./net-courts";
import { sportsPoint, sportsAxis } from "./haiyun-sports-grade";
import { type Outline, edgeDistance, map, distanceToSegment } from "./geography";
import { GradedPaving } from "./graded-paving";
import { Paving } from "./postcard-paving";
import { terrainHeight } from "./relief";
import recreation from "../../../../../data/osm/recreation.json" with { type: "json" };

const chalk = "#fcf6db",
  steel = "#2e534e";
const pitches = recreation.pitch;
const track = recreation.track.r20294581;
export const fieldOutline = recreation.sports_centre.w1587334089.outer[0] as Outline;
const zone = (north: number, south: number): Outline => [
  sportsPoint(5, north),
  sportsPoint(79, north),
  sportsPoint(79, south),
  sportsPoint(5, south),
];

// The aerial forest fades at eye level. Keep the green north and east
// slopes visible on foot, clear of the service roads and court boundary.
function hillside(c: Campus) {
  const seed = c.seed;
  c.seed = 1587334089;
  const roads = map.roads.filter(([, , , path]) => path.some(([x, z]) => x > 990 && z < -410));
  for (let row = 0; row < 7; row++) {
    const count = row < 4 ? 39 : 24;
    for (let i = 0; i < count; i++) {
      const side = row < 4;
      const u = side ? 105 + row * 14 + c.rnd() * 12 : -66 + i * 8 + c.rnd() * 7;
      const v = side ? -38 + i * 10 + c.rnd() * 9 : -33 - (row - 4) * 12 - c.rnd() * 11;
      const [x, z] = sportsPoint(u, v);
      if (
        c.game.solid(x, z, 3) ||
        roads.some(([, w, , p]) =>
          p.some((b, i) => i > 0 && distanceToSegment(x, z, p[i - 1]!, b) < w / 2 + 3.2),
        )
      )
        continue;
      c.tree(u, v, false, 1.21 + c.rnd() * 1.19);
    }
  }
  c.seed = seed;
}
export function haiyunSports(c: Campus) {
  const { ox, oz, axis, base, lot, rooftop } = c;
  c.base = undefined;
  c.lot = "";
  c.rooftop = false;
  const reset = () => c.place(...sportsPoint(0, 0), sportsAxis);
  reset();
  const paint = new GradedPaving(c);
  const pad = (x: number, z: number, w: number, d: number, color: string, top = 0.016) =>
    paint.box(x, top - 0.003, z, w, 0.006, d, color);
  const line = (x: number, z: number, w: number, d: number) => pad(x, z, w, d, chalk, 0.052);
  const curves = new Paving();
  (c.scene.userData.pavedAreas ??= []).push(fieldOutline);
  // Outside the iron rail a narrow concrete service path follows the
  // northeast edge. The opposite verge and its connections are estimated.
  paint.box(84.14, 0.009, 154, 4.81, 0.052, 312, "#aaa99f");
  for (const u of [81.76, 86.53]) paint.box(u, 0.042, 154, 0.19, 0.105, 312, "#bdb9ab");
  for (let j = 0; j < 68; j++)
    paint.box(84.14, 0.037, j * 4.54 + 0.3, 4.54, 0.008, 0.036, "#78776f");
  // More specific sites first, so the shared paths still have a name.
  c.game.areas.push(
    {
      specificLocation: true,
      name: "海韵学生公寓棒垒球练习场",
      en: "Baseball & Softball",
      outline: zone(0, 96),
      color: "#83b451",
    },
    {
      specificLocation: true,
      name: "海韵北区网球场",
      en: "Haiyun Tennis",
      outline: pitches.w1486219857.outer[0] as Outline,
      color: "#6e81ac",
    },
    {
      specificLocation: true,
      name: "海韵北区篮球场",
      en: "Haiyun Basketball",
      outline: pitches.w1486219856.outer[0] as Outline,
      color: "#528688",
    },
    {
      specificLocation: true,
      name: "海韵北区田径场",
      en: "Haiyun Track",
      outline: track.outer[0] as Outline,
      holes: track.inner as Outline[],
      color: "#b86444",
    },
    {
      specificLocation: true,
      name: "海韵足球场",
      en: "Haiyun Football",
      outline: pitches.w1486219855.outer[0] as Outline,
      color: "#609a54",
    },
    {
      specificLocation: true,
      name: "海韵北区运动场",
      en: "Haiyun Sports Grounds",
      outline: fieldOutline,
    },
  );

  // The practice field is green right up to the foul lines. Only the
  // pitching circle has a worn patch in the available aerial image.
  pad(42, 47.6, 73.2, 91, "#55984a");
  for (let j = 0; j < 10; j++)
    pad(42, 6.9 + j * 9, 71.8, 8.994, j % 2 ? "#539545" : "#569b48", 0.026);
  line(43, 81, 65, 0.16);
  line(10.5, 45.5, 0.16, 71);
  line(43.2, 91.4, 65, 0.135);
  for (const [u, v] of [
    [10.5, 81],
    [10.5, 55],
    [36.5, 55],
    [36.5, 81],
  ] as const)
    c.box(u, 0.069, v, 0.465, 0.1, 0.465, chalk, Math.PI / 4);
  for (const side of [-1, 1]) {
    line(10.5 + side * 0.94, 81 - side * 0.94, 1.18, 0.095);
    line(10.5 + side * 1.5, 81 - side * 0.94, 0.095, 1.62);
  }
  curves.ring(23.45, 68.05, 0.001, 2.72, 0.043, "#ad7b4c");
  curves.ring(23.45, 68.05, 2.72, 3.23, 0.044, "#908143");
  c.box(23.45, 0.067, 68.05, 0.64, 0.062, 0.21, chalk, -Math.PI / 4);
  c.add(round, 23.75, 0.11, 68.23, 0.064, 0.064, 0.064, "#fff9db");
  for (const [u, v] of [
    [10.5, 6],
    [75.2, 81],
  ] as const) {
    c.support(u, 3.95, v, 0.084, 7.95, 0.084, "#ecd641", 0, post);
    c.solid(u, v, 0.19, 0.19, 8);
  }
  ballScreen(c, 42, 3.5, 71, 14, 3.75, true);
  ballScreen(c, 32, 92.2, 50, 10, 4.8, true);
  ballScreen(c, 71, 92.2, 12, 3, 4.8, true);
  // Gaps off the residential road at v=48, 85 and at both ends of
  // the left-hand walkway keep the player outside the neighbouring wall.
  for (const [u, v, w, n, followSlope] of [
    // The existing crest crosses the line between the post tops near v=21.
    [6.35, 23, 39, 8, false],
    [6.35, 65, 37, 8, true],
    [77.6, 47.9, 88.8, 18, true],
  ] as const) {
    c.place(...sportsPoint(u, v), sportsAxis + Math.PI / 2);
    ballScreen(c, 0, 0, w, n, 3.8, followSlope);
  }
  reset();
  // Low covered sideline bench visible on the south-west edge.
  for (const u of [12, 20, 28]) {
    for (const v of [93.5, 96.2]) {
      c.support(u, 1.57, v, 0.083, 3.17, 0.083, steel, 0, post);
      c.solid(u, v, 0.18, 0.18, 3.2);
    }
  }
  c.rooftop = true;
  c.box(20, 3.28, 94.85, 17.32, 0.22, 3.77, "#d6e1df");
  c.rooftop = false;
  c.box(20, 2.9, 96.63, 17.27, 0.55, 0.15, steel);
  c.sign("海 韵   ·   棒 垒 球 练 习 场", 20, 2.9, 96.72, 8.95, 0.55, steel, chalk);
  for (const u of [14, 17.8, 22.2, 26]) {
    c.box(u, 0.54, 95.3, 3.17, 0.159, 0.55, "#a8794b");
    for (const s of [-1, 1]) c.support(u + s * 1.3, 0.24, 95.3, 0.17, 0.54, 0.49, steel);
    c.solid(u, 95.3, 3.17, 0.55, 0.62);
  }

  pad(42, 138, 67.8, 80, "#325e83", 0.014);
  pad(60.25, 158.65, 32, 38.45, "#60926c", 0.016);
  function hoops(u: number, v: number) {
    pad(u, v, 15.1, 28.1, "#69956d", 0.029);
    for (const s of [-1, 1]) {
      line(u + s * 7.5, v, 0.115, 28);
      line(u, v + s * 14, 15.12, 0.115);
      pad(u, v + s * 11.1, 4.9, 5.72, "#41689a", 0.037);
      line(u, v + s * 8.2, 4.9, 0.11);
      for (const side of [-1, 1]) line(u + side * 2.45, v + s * 11.1, 0.107, 5.8);
      curves.ring(u, v + s * 8.2, 1.72, 1.82, 0.054, chalk);
      const a = s > 0 ? Math.PI : 0;
      curves.ring(u, v + s * 12.45, 6.57, 6.695, 0.054, chalk, a - Math.PI / 2, a + Math.PI / 2);
      c.support(u, 1.74, v + s * 14.91, 0.096, 3.48, 0.096, steel, 0, post);
      c.solid(u, v + s * 14.91, 0.26, 0.26, 3.6);
      c.box(u, 3.46, v + s * 14.35, 0.14, 0.14, 1.32, steel);
      c.box(u, 3.5, v + s * 13.63, 1.86, 1.11, 0.102, "#ece7dc");
      c.box(u, 3.34, v + s * 13.564, 0.64, 0.49, 0.048, "#cc5639");
      c.box(u, 3.34, v + s * 13.535, 0.54, 0.39, 0.039, chalk);
      curves.ring(u, v + s * 13.29, 0.227, 0.268, 3.09, "#db5824");
      if (c.high)
        for (let k = 0; k < 7; k++) {
          const r = (k * 2 * Math.PI) / 7;
          c.box(
            u + Math.sin(r) * 0.194,
            2.913,
            v + s * 13.29 + Math.cos(r) * 0.194,
            0.018,
            0.35,
            0.018,
            chalk,
          );
        }
    }
    line(u, v, 15, 0.1);
    curves.ring(u, v, 1.74, 1.84, 0.054, chalk);
  }
  for (const u of [18.8, 34.25, 49.7, 65.15]) hoops(u, 115.3);
  for (const u of [18.8, 34.25]) hoops(u, 158);
  c.place(...sportsPoint(60.7, 158.5), sportsAxis + Math.PI / 2);
  for (const u of [-9.25, 9.25]) {
    paint.box(u, 0.018, 0, 16.5, 0.006, 30.7, "#4d7183");
    netCourt(c, paint, "tennis", u, 0, "#645a85");
  }
  reset();

  // Retain both the surveyed track outline (including the sprint chute)
  // and its actual inner ring. No red surfacing in the infield.
  paint.polygon(track.outer[0] as Outline, 0.012, "#b04d38");
  paint.polygon(track.inner[0] as Outline, 0.019, "#44855a");
  const football = pitches.w1486219855.outer[0] as Outline;
  paint.polygon(football, 0.03, "#6f9e48", (x, z) => {
    const edge = edgeDistance(football, x, z);
    return 1 - 0.12 * Math.min(1, edge / 1.8);
  });
  const mx = 42.23,
    mz = 249.4;
  for (let j = 0; j < 14; j++)
    pad(mx, mz - 39 + 6 * j, 45.14, 5.998, j % 2 ? "#679c44" : "#579041", 0.04);
  for (let j = 0; j <= 6; j++) {
    const r = 24.6 + 1.285 * j;
    for (const s of [-1, 1]) {
      line(mx + s * r, mz, 0.109, 69.9);
      const a = s === -1 ? Math.PI : 0;
      // Keep the curved marking on the same triangles as the straight
      // sections, especially where the sprint chute meets the shoulder.
      const end = mz + s * 34.95;
      const segments = Math.ceil(Math.PI * 5 * Math.ceil((r + 0.057) / 5));
      const point = (i: number, radius: number) => {
        const theta = a - Math.PI / 2 + (i * Math.PI) / segments;
        return sportsPoint(mx + Math.sin(theta) * radius, end + Math.cos(theta) * radius);
      };
      for (let i = 0; i < segments; i++)
        paint.quad(
          [
            point(i, r - 0.057),
            point(i, r + 0.057),
            point(i + 1, r + 0.057),
            point(i + 1, r - 0.057),
          ],
          0.055,
          0,
          chalk,
        );
    }
  }
  for (const s of [-1, 1]) {
    line(mx + s * 22.4, mz, 0.151, 82.17);
    line(mx, mz + s * 41, 44.9, 0.15);
    for (const [width, depth] of [
      [27, 12.8],
      [13.6, 4.38],
    ] as const) {
      line(mx, mz + s * (41 - depth), width, 0.131);
      for (const k of [-1, 1]) line(mx + (k * width) / 2, mz + s * (41 - depth / 2), 0.13, depth);
    }
    c.place(...sportsPoint(mx, mz + s * 41), sportsAxis + (s < 0 ? Math.PI : 0));
    drawGoal(c, 7.32, 2.44, 1.67);
    reset();
    // The sprint lines continue beyond the rubber onto the bare verge.
    // They only need to clear the red surface, not the infield turf.
    if (s === -1)
      for (let j = 0; j <= 6; j++) pad(mx + s * (24.6 + 1.285 * j), 297, 0.12, 24.8, chalk, 0.024);
  }
  line(mx, mz, 44.97, 0.147);
  curves.ring(mx, mz, 6.3, 6.46, 0.056, chalk);
  curves.ring(mx, mz, 0.01, 0.24, 0.056, chalk);

  // All parts of each lamp share the pole footing, including the
  // off-centre luminaires on the crossarm.
  for (const v of [19, 72, 103, 142, 174, 206, 250, 296]) {
    for (const [u, turn] of [
      [5.46, Math.PI / 2],
      [78.44, -Math.PI / 2],
    ] as const) {
      c.base = terrainHeight(...sportsPoint(u, v));
      courtLight(c, u, v, turn);
    }
  }
  c.base = undefined;
  // Face the cut at the service-road verge with a plinth rather than
  // letting the coarse shoulder climb through the side of the courts.
  for (const [u, lo, hi, y] of [
    [76.9, 4, 84, 18.65],
    [7.8, 99, 132.8, 16.99],
    [75.9, 99, 135, 17.04],
    [75.9, 140, 178, 16.74],
  ] as const) {
    const v = (lo + hi) / 2;
    c.base = y;
    c.support(u, -0.39, v, 0.38, 0.78, hi - lo, "#928875");
    c.box(u, 0.045, v, 0.54, 0.1, hi - lo + 0.09, "#cdc2ac");
    c.base = undefined;
    c.solid(u, v, 0.51, hi - lo, 1.32);
  }
  paint.finish();
  curves.finish(c);
  hillside(c);
  drawApproach(c, track.outer[0] as Outline);
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.rooftop = rooftop;
}
