import type { Point } from "./game";

type DoorFrame = readonly [
  id: string,
  east: number,
  south: number,
  yaw: number,
  front: number,
  width: number,
  top: number,
  setback?: number,
  across?: number,
];

// These positions and dimensions follow the exterior flights built by
// neighborSteps. Keep the table small so directory users need no scenery
// or footprint downloads. The scene tests check it against the actual decks.
// Narrow alleys use a shorter setback where the camera runs into another wall.
const frames = [
  ["E01", 1181.8038, 325.2775, 0.09, 1.44, 3.8886, 8.868],
  ["E02", 1188.5488, 368.3133, 0.08, 1.44, 3.8533, 8.6605],
  ["E03", 1233.4748, 365.4881, 0.05, 1.44, 4.1946, 8.1039],
  ["E04", 1233.3298, 391.4901, 0.06, 1.44, 3.7859, 8.603],
  ["E05", 1251.8269, 412.8711, 0.05, 1.44, 4.1914, 8.1155],
  // Keep the boom in the gap between E07 and E08 while facing the door.
  ["E06", 1155.4494, 399.9798, 0.09, 1.4413, 3.9318, 8.828, 1.4, -0.5],
  ["E07", 1153.2005, 450.2386, 0.08, 1.44, 4.1914, 8.543],
  ["E08", 1167.4003, 455.7306, 0.08, 1.44, 4.1914, 8.278],
  ["E09", 1299.9856, 333.8336, -0.21, 1.44, 3.9544, 7.603],
  ["E10", 1275.0781, 383.8968, 0.04, 1.44, 3.7964, 7.283],
  ["E11", 1308.7767, 368.2902, 0.62, 1.44, 3.811, 7.483],
  ["E12", 1330.368, 399.4289, 0.66, 1.44, 3.8886, 7.693],
  ["E13", 1344.0438, 421.0476, 0.66, 1.44, 3.8533, 7.4005],
  ["E14", 1295.4973, 448.4408, -0.8, 1.44, 3.9544, 7.7855],
  ["E15", 1305.0612, 478.5381, 0.73, 1.44, 4.114, 7.4255],
  ["E16", 1151.9599, 510.5863, 0.69, 1.44, 2.99, 7.943],
  ["E17", 1167.4898, 511.2862, -0.44, 1.44, 2.7296, 8.188, 2],
  ["E18", 1179.5926, 522.5012, -0.51, 1.44, 2.99, 8.3505],
  ["E19", 1199.0541, 518.8202, 0.07, 1.44, 2.99, 8.593],
  ["E20", 1151.4256, 532.2748, 0.7, 1.44, 2.99, 7.793],
  ["E21", 1165.9239, 527.6157, 0.68, 1.44, 2.8681, 7.968],
  ["E22", 1185.1827, 542.8562, 0.69, 1.44, 2.99, 8.2355],
  ["E23", 1156.7728, 554.6654, 0.68, 1.44, 2.99, 8.023, 1.1],
  ["E24", 1167.7135, 542.3704, 0.67, 1.44, 2.99, 7.9955],
  ["E25", 1146.1401, 567.2382, 0.57, 1.44, 2.99, 8.3405],
  ["E26", 1163.33, 571.3554, 0.7, 1.44, 2.8846, 8.223],
  ["E27", 1149.4981, 587.9608, 0.66, 1.44, 2.8846, 8.533],
  ["E28", 1181.0495, 585.092, 0.16, 1.44, 2.99, 8.158],
  ["E29", 1171.3497, 621.9878, 0.07, 1.44, 2.9517, 8.2355],
  ["E30", 1212.6303, 632.1994, 0.11, 1.44, 2.7792, 7.9705],
  ["E31", 1231.9353, 510.4602, -0.52, 1.44, 2.8846, 8.3155],
  ["E32", 1251.3246, 523.0612, -0.5, 1.44, 2.8846, 8.1805],
  ["E33", 1265.8185, 525.8202, -0.55, 1.44, 2.8495, 8.103],
  ["E34", 1284.5367, 530.6525, -0.48, 1.44, 2.99, 7.953],
  ["E35", 1245.3596, 561.4856, 0.08, 1.44, 3.8786, 8.813],
  ["E36", 1273.8421, 563.7946, 0.08, 1.44, 4.1282, 8.418],
  ["E37", 1234.7806, 586.1327, 0.07, 1.44, 4.63, 8.9005],
  ["E38", 1245.0875, 627.1489, 0.11, 1.5666, 4.1282, 8.8755],
  ["E39", 1266.3596, 631.4856, 0.08, 1.44, 4.1946, 8.418],
] as const satisfies readonly DoorFrame[];

export type HaiyunEastId = (typeof frames)[number][0];

export type HaiyunEastStop = {
  readonly id: HaiyunEastId;
  readonly key: `seaside-${HaiyunEastId}`;
  readonly walk: Readonly<Point>;
  readonly door: Readonly<Point>;
  /** Outward bearing of the facade's local +Z axis. */
  readonly yaw: number;
  readonly front: number;
  readonly width: number;
  /** SIM-1 height of the upper landing. */
  readonly top: number;
  readonly pitch: number;
};

export const haiyunEastStops: readonly HaiyunEastStop[] = frames.map(
  ([id, x, z, yaw, front, width, top, setback = 2.5, across = 0]) => {
    const depth = front + setback;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    return {
      id,
      key: `seaside-${id}`,
      walk: { x: x + sin * depth + cos * across, z: z + cos * depth - sin * across },
      door: { x, z },
      yaw,
      front,
      width,
      top,
      pitch: -0.08,
    };
  },
);

export function haiyunEastStop(key: string) {
  return haiyunEastStops.find((stop) => stop.key === key);
}
