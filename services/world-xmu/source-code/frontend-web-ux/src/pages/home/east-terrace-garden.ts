import { coastalVerges } from "./coastal-verges";
import type { Campus } from "./campus";
import { GradedPaving } from "./graded-paving";
import { hedge, palm, shadeTree } from "./postcard-garden";
import { terrainHeight } from "./relief";
import { eastTwentyFive } from "./east-plan";
import { eastTerrace } from "./residence-lines";

// From the lane, perpendicular bays separate the climbing wall from
// the asphalt. Leave a clear apron for the stairs and a gap at the bend.
export function terraceGarden(c: Campus) {
  const { ox, oz, axis, lot, base, rooftop, finishKey } = c;
  c.lot = "";
  c.rooftop = false;
  c.finishKey = "";
  const start = c.game.obstacles.length;
  const { x, z, width, landing, count, run } = eastTerrace;
  const toe = z + landing + count * run;
  const yard = new GradedPaving(c);
  c.place(x, toe, -0.011);
  yard.box(0, 0.008, 0.935, width + 0.41, 0.057, 1.89, "#b8ad96", true);
  yard.box(0, 0.045, 0.22, width + 0.4, 0.021, 0.116, "#857d68");
  const pitch = 2.58;
  const first = 1.92;
  yard.box(first + pitch * 6, 0.007, 1.14, pitch * 12 + 0.21, 0.05, 4.95, "#a39e81", true);
  for (let i = 0; i <= 12; i++) {
    const u = first + i * pitch;
    yard.box(u, 0.041, 1.14, 0.089, 0.016, 4.91, "#e5dfc8");
    if (i === 12) break;
    for (const side of [-1, 1]) {
      const lane = u + pitch / 2 + side * 0.751;
      yard.box(lane, 0.04, 1.14, 0.44, 0.009, 4.89, "#a9a78e");
    }
    yard.box(u + pitch / 2, 0.08, -0.88, 1.53, 0.107, 0.16, "#867e6a");
  }
  // One paved lane behind the whole of East 25 connects the three
  // landings. Do not turn the parking apron into through traffic.
  const [cx, cz, yaw, w, d] = eastTwentyFive;
  c.place(cx, cz, yaw);
  const north = -d / 2;
  const lane = "#83827d";
  yard.box(0, -0.006, north - 3.31, w + 12.5, 0.056, 6.72, lane);
  yard.box(0, 0.021, north - 6.58, w + 12.5, 0.095, 0.23, "#b0a695");
  yard.box(0, 0.024, north - 1.19, w, 0.038, 2.42, "#b4a78f", true);
  yard.box(0, 0.027, north - 2.52, w, 0.042, 0.165, "#716b61");
  yard.box(-w / 2 - 2.52, 0.001, north + 3.73, 4.84, 0.048, 7.52, lane);
  yard.box(w / 2 + 3.12, -0.008, north + 9.85, 6.27, 0.055, 19.82, lane);
  // Close the end of the OSM road at the corner of 30. Keep the
  // trees on the stone side of the gutter, clear of the parking bays.
  yard.box(20.67, -0.006, 14.86, 29.25, 0.051, 8.05, lane);
  yard.box(20.61, 0.016, 19.48, 29, 0.046, 1.24, "#afaa9c", true);
  yard.box(17.58, 0.018, 10.81, 22.42, 0.05, 2.55, "#88905a");
  yard.box(17.58, 0.048, 12.11, 22.42, 0.096, 0.148, "#b9ad94");
  yard.finish();

  c.place();
  for (let i = 0; i < 12; i++) {
    const east = 620.2 + i * 6.22;
    const south = 171.22 + i * 0.273;
    c.base = terrainHeight(east, south - 2.4);
    shadeTree(c, east, south - 2.4, 1.6 + 0.42 * Math.cos(i * 2.101));
    c.base = terrainHeight(east + 2.62, south - 6.04);
    shadeTree(c, east + 2.62, south - 6.04, 1.91 + 0.44 * Math.sin(i * 1.29));
    // Keep the hedge on the uphill side of the rail. The walking
    // camera backs into the strip between the rail and the kerb.
    c.base = terrainHeight(east, south - 0.92);
    hedge(c, east - 2.5, south - 1.04, 5.25, 0.23, 0.88 + 0.19 * Math.cos(i * 1.88), "#556932");
  }
  // High foliage over the mesh first becomes visible at the back
  // of the parking spaces. Keep trunks uphill of the stone and place
  // smaller trees at the gaps, so the stone remains readable below.
  for (let i = 0; i < 30; i++) {
    const east = 403.42 + 6.84 * i + 0.932 * Math.sin(i * 5.28);
    const south = 192.43 - (east - 400) * 0.0056 + 1.431 * Math.cos(i * 2.182);
    c.base = terrainHeight(east, south);
    shadeTree(c, east, south, 1.58 + 0.39 * Math.sin(i * 4.63));
    const x = east + 2.06,
      z = south - 5.2;
    c.base = terrainHeight(x, z);
    if (i % 4 !== 1) shadeTree(c, x, z, 1.83 + 0.55 * Math.cos(i * 2.85));
    const v = 195.92 - (east - 400) * 0.0056;
    c.base = terrainHeight(east, v);
    hedge(c, east - 3.12, v, 6.48, -0.045, 1.03 + 0.28 * Math.sin(i * 0.97), "#547331");
  }
  for (const [east, south, size] of [
    [300.81, 162.93, 1.19],
    [309.7, 162.28, 1.33],
    [337.41, 162.8, 1.14],
    [347.03, 172.6, 1.18],
    [317.76, 185.15, 1.2],
    [302.3, 200.08, 1.06],
    [353.73, 173.55, 1.17],
    [436.12, 220.04, 1.33],
    [501.6, 232.88, 1.23],
    [552.32, 237.7, 1.36],
    [589.6, 218, 1.29],
    [617.65, 194.2, 1.32],
    [614.23, 187, 1.66],
    [620.23, 183.9, 1.54],
    [609.8, 195.35, 1.36],
    [594.2, 194.1, 1.65],
    [693.2, 181.4, 1.26],
    [694.7, 188.2, 1.52],
    [695.1, 193.17, 1.77],
    [694.4, 201.38, 1.62],
    [702.2, 195.41, 1.78],
    [346.28, 226.8, 1.43],
    [345.5, 239.23, 1.33],
    [359.16, 251.4, 1.22],
  ] as const) {
    c.base = terrainHeight(east, south);
    shadeTree(c, east, south, size);
  }
  for (const [east, south, height] of [
    [315.73, 181.17, 6.24],
    [344.86, 183.15, 6.45],
    [440.53, 219.39, 6.26],
    [481.04, 216.15, 5.98],
    [551.38, 217.35, 6.83],
    [585.06, 217.73, 5.77],
    [587.23, 218.86, 6.48],
    [596.3, 217.82, 6.73],
    [600.12, 191.63, 7.86],
    [665.04, 198.12, 7.4],
    [668.3, 198.02, 6.8],
    [671.7, 198.24, 6.9],
    [679.6, 198.24, 7.04],
    [651.2, 217.7, 7.2],
  ] as const) {
    c.base = terrainHeight(east, south);
    palm(c, east, south, height);
  }
  for (const [east, south, length] of [
    [298.04, 162.48, 7.81],
    [328.54, 162.76, 9.32],
    [312.75, 199.45, 6.17],
    [439.9, 219.84, 3.18],
    [497.62, 224, 10.11],
    [584.3, 219.24, 5.72],
    [593.23, 219.61, 6.42],
  ] as const) {
    c.base = terrainHeight(east, south);
    hedge(c, east, south, length, 0, 0.78, "#608339");
  }
  for (const [east, south, length] of [
    [357.93, 206, 12.6],
    [346.18, 204.2, 9.3],
    [357.94, 235.6, 5.79],
  ] as const) {
    const bays = Math.ceil(length / 2.4);
    for (let i = 0; i < bays; i++) {
      const v = south + (i * length) / bays;
      c.base = terrainHeight(east, v + length / (2 * bays));
      hedge(c, east, v, 0, length / bays, 0.49, "#799340");
    }
  }
  coastalVerges(c);
  c.markMovedObstacles(start);
  c.place(ox, oz, axis);
  c.lot = lot;
  c.base = base;
  c.rooftop = rooftop;
  c.finishKey = finishKey;
}
