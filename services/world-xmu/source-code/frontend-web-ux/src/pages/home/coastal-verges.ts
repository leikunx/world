import { disk, post, type Campus } from "./campus";
import { GradedPaving } from "./graded-paving";
import { hedge, palm, shadeTree } from "./postcard-garden";
import { walks } from "./walk-surfaces";
import { terrainHeight } from "./relief";

// The street slopes south across both gables. The lawns are behind the
// stonework, above the road, not submerged in the heightfield (056, 057).
// Use one plane for the walking surface and the cladding. Ease the ends
// down to grade before the cross streets on both sides.
function plantedBank(
  c: Campus,
  left: number,
  right: number,
  north: number,
  south: number,
  crest: number,
  descent: number,
) {
  const mid = (left + right) / 2;
  const level = (z: number) => crest - (z - 240) * descent;
  function patch(a: number, b: number, ya: number, yb: number) {
    const length = b - a,
      rise = ya - yb;
    const pitch = Math.atan2(rise, length);
    const thickness = 1.37;
    c.base = (ya + yb) / 2;
    c.box(
      mid,
      (-Math.cos(pitch) * thickness) / 2,
      (a + b) / 2 - (Math.sin(pitch) * thickness) / 2,
      right - left,
      thickness,
      Math.hypot(length, rise),
      "#74873d",
      0,
      0,
      pitch,
    );
    walks(c).slope(c, mid, b, right - left, length, yb, yb - ya, 0);
  }
  patch(north - 3.04, north, terrainHeight(mid, north - 3.04), level(north));
  patch(north, south, level(north), level(south));
  patch(south, south + 3.04, level(south), terrainHeight(mid, south + 3.04));
  c.base = undefined;
}

// East 10–17. The wide verge is *south* of the balconies. On its north
// side the road passes the doors of the next row, with breaks in the low
// hedge for the steps. Dimensions follow the photographed curb, not the
// position of an individual car. Keep the crossing between 12 and 16 open.
export function coastalVerges(c: Campus) {
  c.place();
  c.base = undefined;
  const yard = new GradedPaving(c);
  for (const [left, right, south, dz] of [
    [389.4, 426.1, 252.02, -0.54],
    [434.83, 471.68, 251.39, -0.78],
    [484.6, 520.92, 251.8, -0.29],
    [615.51, 651.86, 250.38, 0.38],
  ] as const) {
    const length = right - left;
    const yaw = Math.atan2(-dz, length);
    c.place(left, south, yaw);
    yard.box(length / 2, 0.024, 0, length, 0.14, 0.21, "#aea997");
    yard.box(length / 2, 0.009, -1.02, length, 0.065, 1.79, "#777e40");
    yard.box(length / 2, 0.012, -2.06, length, 0.063, 0.21, "#ada389");
    c.place();
    for (let i = 0; i < 8; i++) {
      const t = (i + 0.43 + Math.sin(i * 8.31 + left) * 0.08) / 8;
      const x = left + length * t;
      const z = south + dz * t - 0.81 - 0.29 * Math.cos(i * 1.96);
      const seed = x * 2.47 + i;
      c.base = terrainHeight(x, z);
      // Short feather palms (034) and the denser band at the drive (036).
      if ((left < 400 && i !== 2) || i % 3 === 1) palm(c, x, z, 3.28 + 0.33 * Math.sin(seed));
      else shadeTree(c, x, z, 0.88 + 0.11 * Math.cos(seed), 0.74);
      hedge(c, x - 1.38, z + 0.01, 2.62, -0.06, 0.48 + 0.14 * Math.cos(seed * 2), "#657d36");
    }
    c.base = undefined;
  }
  yard.finish();

  // The upper terrace behind the bend in 058–059 has palm trunks in the
  // narrow strip between the parapet and the balcony. The lower edge is a
  // clipped hedge. The paved opening leads through to the next street.
  for (const [x, z, h] of [
    [446.84, 222.3, 4.35],
    [451.29, 222.38, 4.98],
    [459.93, 222.51, 4.5],
    [465.11, 222.63, 5.21],
    [470.77, 222.71, 4.53],
    [475.72, 222.73, 4.91],
    [496.42, 223.67, 5.33],
    [509.24, 223.69, 4.89],
  ] as const) {
    c.base = terrainHeight(x, z);
    palm(c, x, z, h, false, 0.51);
  }
  for (const [x, z, width] of [
    [389.73, 235.51, 13.77],
    [411.4, 235.03, 12.42],
    [436.98, 235.04, 12.6],
    [457.59, 234.65, 12.72],
    [485.12, 235.79, 12.94],
    [507.51, 235.54, 11.89],
    [519.27, 223.58, 13.56],
    [533.14, 223.42, 11.82],
    [615.48, 232.56, 13.85],
    [638.71, 232.83, 11.52],
  ] as const) {
    c.base = undefined;
    hedge(c, x, z, width, -0.16, 0.68, "#749139");
    for (const f of [0.14, 0.73]) {
      const u = x + width * f;
      c.base = terrainHeight(u, z);
      shadeTree(c, u, z, 1.09 + 0.21 * Math.sin(x), 0.65);
    }
  }
  plantedBank(c, 652.88, 654.44, 232.84, 248.27, 33.62, 0.052);
  plantedBank(c, 667.37, 673.64, 232.32, 249.1, 33.16, 0.054);
  // Open grass on the gable ends. Sparse saplings in front of East 29
  // leave the low coping and the taller bank across the lane readable.
  for (const [x, z, size] of [
    [668.82, 235.65, 0.86],
    [671.3, 243.64, 0.48],
    [669.73, 249.23, 1.19],
    [650.3, 249.68, 0.87],
    [645.58, 250.87, 1.12],
    [669, 217.98, 0.87],
    [674.7, 216.97, 1.06],
    [697.13, 250.85, 1.2],
    [684.4, 252.78, 0.93],
  ] as const) {
    c.base = c.game.walks?.sample(x, z)?.y ?? terrainHeight(x, z);
    shadeTree(c, x, z, size, 0.54);
  }
  c.base = undefined;
  for (const [x, z, w] of [
    [668.28, 238.17, 1.94],
    [670.38, 246.11, 2.53],
    [645.6, 248.62, 5.84],
    [648.52, 232.01, 4.01],
  ] as const) {
    c.base = c.game.walks?.sample(x, z)?.y;
    hedge(c, x, z, w, 0.05, 0.59, "#59743c");
  }
  c.base = undefined;
  // On the uphill edge of the lane (050–054) the wire is visible
  // through patches of undergrowth. Keep the tree trunks above the bank.
  for (let j = 0; j < 23; j++) {
    const east = 398.8 + 8.28 * j;
    const south = 198.17 - 0.0056 * (east - 398) + 0.39 * Math.cos(2.38 * j);
    c.base = undefined;
    if (j % 5 !== 1) hedge(c, east, south, 6.8, 0, 0.73 + 0.4 * Math.sin(j * 2.61), "#546c32");
    if (j % 3 === 0 || j === 16) {
      c.base = terrainHeight(east, south - 2.93);
      palm(c, east, south - 2.93, 6.47 + 0.5 * Math.sin(east), false, 0.48);
    }
  }
  // The west end is a fork in the road, with a planted triangle at
  // the tall retaining wall (051). The opposite footway stays open.
  for (const [x, z, k] of [
    [362, 191.12, 1.15],
    [368.3, 191.43, 1.06],
    [375.72, 191.91, 0.88],
    [398.8, 193.92, 1.47],
    [519.84, 194.12, 1.38],
    [543.25, 191.55, 1.57],
    [610.67, 195.48, 1.35],
    [446.94, 233.76, 0.98],
    [465.8, 234.67, 0.87],
  ] as const) {
    c.base = terrainHeight(x, z);
    shadeTree(c, x, z, k, 0.52);
  }
  c.base = undefined;
  for (const [x, z, w, d, k] of [
    [347.7, 166.9, -0.22, 11.32, 0.79],
    [347.85, 180.55, 0.38, 5.4, 0.76],
    [359.3, 191.6, 13.83, 0, 1.23],
    [395.17, 209.7, 0.02, 8.66, 0.74],
    [469.5, 223.18, 10.78, 0.05, 0.72],
    [496.63, 223.63, 12.11, -0.05, 0.81],
    [615, 195, 1.04, -6.8, 1.19],
  ] as const) {
    hedge(c, x, z, w, d, k, "#6c8436");
  }
  // Looking ENE from 058–059, the mirror is ahead on the north side
  // of the lane, just before the west gable of East 17. The reflecting
  // face tilts down toward the approach, clear of the crossing.
  const x = 493.55,
    z = 223.84;
  const yaw = -1.01,
    pitch = 1.671;
  c.base = terrainHeight(x, z);
  c.solid(x, z, 0.117, 0.117, 2.72);
  c.add(post, x, 1.26, z, 0.063, 2.6, 0.063, "#abb2ae");
  c.add(disk, x, 2.64, z, 0.493, 0.097, 0.493, "#b1462d", yaw, 0, pitch);
  c.add(
    disk,
    x + Math.sin(yaw) * 0.064,
    2.634,
    z + Math.cos(yaw) * 0.064,
    0.441,
    0.069,
    0.441,
    "#8c9c9b",
    yaw,
    0,
    pitch,
  );
  c.base = undefined;
}
