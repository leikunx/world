import { courtSeats } from "./north-quarter";
import { noise, local, wings, type Pose } from "./survey";

// Estimated landscape islands on the flat campus courts. Keep the
// retaining edges, roots, seats and navigable gaps in the same frame.
type Garden = Pose & {
  builtIn?: boolean;
  w: number;
  d: number;
  h: number;
  species: "palm" | "bay" | "laurel" | "topiary";
  count: number;
  size: number;
};
export const plantedBeds: Garden[] = [];
export const seats: Pose[] = [...courtSeats];
export const lamps: Pose[] = [];
function strip(
  p: Pose,
  x: number,
  z: number,
  w: number,
  d: number,
  species: Garden["species"],
  count: number,
  size: number,
  yaw = 0,
  h = 0.21,
) {
  plantedBeds.push({ ...local(p, x, z), yaw: p.yaw + yaw, w, d, species, count, size, h });
}
function bench(p: Pose, x: number, z: number, yaw = 0) {
  seats.push({ ...local(p, x, z), yaw: p.yaw + yaw });
}
function light(p: Pose, x: number, z: number) {
  lamps.push({ ...local(p, x, z), yaw: p.yaw });
}

const gym = wings.find((p) => p.kind === "gym")!;
const across = Math.PI / 2;
for (const s of [-1, 1]) {
  // Short palm rows and light-green hedges wrap the open colonnade in photo 22.
  for (const k of [-1, 1]) {
    // Centre the hedge inside the line of columns, leaving the perimeter
    // walk between the garden edge and the sports road.
    strip(gym, k * 23.86, s * 27.99, 27.27, 1.44, "palm", 4, 3.72);
    light(gym, k * 6.03, s * 31.83);
  }
  strip(gym, s * 46.24, s * 20.05, 10.34, 3.42, "laurel", 2, 5.24, across);
  strip(gym, s * 51.84, s * 10.19, 8.16, 2.34, "palm", 2, 3.91, across);
  bench(gym, s * 51.93, s * 4.38, s * across);
  light(gym, s * 52.1, -s * 20);
}
const humanities = { x: 283, z: -143, yaw: 0.028 },
  science = { x: 84, z: -225, yaw: 0.38 };
const dining = { x: -520, z: 16, yaw: 0 },
  union = { x: 669, z: -447, yaw: 1.61 };
const quarters = { x: 868, z: -268, yaw: -0.67 },
  faculty = { x: -1012, z: 13, yaw: 0.3 };
for (const s of [-1, 1]) {
  strip(humanities, 13.66 * s, -30.5, 13.71, 2.77, "topiary", 4, 2.17);
  strip(humanities, 14.44 * s, -21.09, 9.37, 1.72, "palm", 2, 4.85);
  bench(humanities, 10.11 * s, -28.31);
  light(humanities, 6.11 * s, -30.59);
  // Open apron in J22-03. The street-side trees frame the returns,
  // away from the stair, the court access and the tower foundation.
  if (s < 0) {
    // The built-in planter is part of 044. Retain just the planting
    // here, using the top of the coping as the root datum.
    const hall = wings.find((w) => w.id === "south-dining-1")!;
    plantedBeds.push({
      ...local(hall, -16.85, 20.37),
      w: 8.59,
      d: 2.84,
      yaw: 0,
      species: "topiary",
      count: 6,
      h: 1.524,
      size: 0.82,
      builtIn: true,
    });
  } else strip(dining, 24.16, -5.74, 9.42, 2.43, "palm", 2, 4.95, 0.17);
  light(dining, 11.92 * s, -1.67);
  bench(dining, 15.91 * s, s < 0 ? -6.87 : -1.91, s * 0.17);
  strip(union, 12.86 * s, -22.52, 9.59, 2.86, "laurel", 2, 5.96, across);
  bench(union, 10.63 * s, -22.63, -s * across);
  light(union, 12.99 * s, -16.63);
}
// Benches face the lawn from the tree-lined outer arcade.
bench(science, -8, -42, 0.42);
light(science, -12, -42);
light(science, 22, -21);
strip(quarters, -7.38, -16.28, 9.28, 2.51, "laurel", 2, 4.92, 0.66);
strip(quarters, 11.41, -16.41, 8.52, 2.43, "topiary", 3, 2.09, -0.81);
bench(quarters, -6.71, -14.36, 0.66);
light(quarters, 4.66, -15.19);
strip(faculty, 7.58, -22.79, 12.92, 2.83, "bay", 2, 6.31, 0.31);
strip(faculty, 13.21, -8.48, 7.6, 2.64, "palm", 2, 4.67, across);
bench(faculty, 10.72, -9.36, -across);
light(faculty, 10.92, -6.13);

// Keep both cross passages and the ends clear of the shaded garden beds.
for (const side of [-1, 1]) {
  const cloister = { x: side * 52.7, z: -8.48, yaw: 0 };
  strip(cloister, 0, -6.82, 8.52, 2.42, "laurel", 2, 5.47);
  strip(cloister, 0, 7.62, 8.16, 2.56, "bay", 2, 5.83);
}

// 003 / 057 / 058. The lake-facing door, its central approach and
// the lateral lanes remain free. The two banks of cycles alternate with
// individual tree wells. All dimensions are estimated from J03-19 and M.
// EW31-20/21/22 show a freestanding brick-pattern marker on a stone
// plinth. Offsets from the kerb and heights are estimates.
export const roadNames = [
  { name: "嘉庚大道", x: -98, z: 145.1, yaw: Math.PI / 2 },
  { name: "南侨路", x: 365.9, z: 128.7, yaw: 0 },
  { name: "凌波路", x: 346.15, z: -147.6, yaw: Math.PI / 2 },
];
// ZRH-0650 and ZRH-1560, viewed north along Jiageng Avenue.
// The brick screen by Nanyang Road has no legible title in this
// view. Keep it separate from the named stone-and-brick signs.
// The low white barrier starts beyond the crossing at Xueren Road.
export const nanyangScreen = { x: -198.41, z: 134.62, yaw: 0, w: 0.872, d: 0.811, h: 2.87 };
export const xuerenRail = { x: 210.25, z: 135.16, count: 6, spacing: 2.36, h: 0.92 };

const parked: { x: number; z: number; yaw: number; count: number }[] = [];
for (const side of [-1, 1]) {
  for (const x of [13.7, 22.85, 32.06])
    parked.push({ x: side * x, z: -101.8, yaw: side * 0.183, count: 8 });
  for (const x of [18.2, 27.43]) {
    strip({ x: side * x, z: -102.64, yaw: 0 }, 0, 0, 1.78, 1.84, "bay", 1, 7.32, 0, 0.092);
  }
  for (const x of [24, 40])
    strip({ x: side * x, z: -135.69, yaw: 0 }, 0, 0, 10.93, 4.77, "bay", 2, 8.73, 0, 0.13);
}

// A continuous bicycle row is visible alongside Nanqiang Road in EW77.
// The campus announcement EW82 also names both bordering streets.
for (const [x, z] of [
  [819.48, -145],
  [818, -136.52],
  [817.3, -126.89],
  [816.84, -118.52],
  [816.35, -108.56],
] as const) {
  for (let i = 0; i < 3; i++)
    parked.push({ x: x - i * 0.096, z: z + i * 0.923, yaw: Math.PI / 2, count: 1 });
}
// ZNR-3280. Leave the mouth of the walk and the square entrance
// clear between the two lines. These are parked props, not rentals.
for (let i = 0; i < 8; i++) {
  parked.push({ x: 831.16 - i * 0.307, z: -180.45 + i * 0.924, yaw: 1.237, count: 1 });
  parked.push({ x: 824.77 - i * 0.14, z: -161.4 + i * 0.934, yaw: 1.417, count: 1 });
}
const variation = noise(1903);
export const bicycles = parked.flatMap((row) =>
  Array.from({ length: row.count }, (_, i) => ({
    x: row.x + (i - (row.count - 1) / 2) * 0.87,
    z: row.z + variation() * 0.23 - 0.115,
    yaw: row.yaw + (variation() - 0.5) * 0.24,
  })).filter(() => variation() > 0.085),
);

// F26, J16-08. The west edge of the elliptical drive at building 10 is
// open grass; small individual beds and black lamp posts flank the bend.

for (const [x, z] of [
  [-25.5, -454],
  [-7.23, -448.24],
  [3.29, -434.62],
  [7.09, -417.11],
  [3.93, -396.25],
  [-8.33, -380.54],
] as const)
  light({ x, z, yaw: 0 }, 0, 0);
for (const [x, z, r] of [
  [-17, -450, 0.08],
  [-3, -431, 1.26],
  [5, -410, 1.76],
  [-7, -392, 2.58],
] as const)
  strip({ x, z, yaw: r }, 0, 0, 4.4, 1.76, "topiary", 2, 1.43, 0, 0.138);

// Only the free-standing beds need a second stone surround.
// Built-in beds share planting and collision placement in survey order.
export const islands = plantedBeds.filter((p) => !p.builtIn);
