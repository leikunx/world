import type { Point } from "./game";

type DoorFrame = readonly [
  id: string,
  east: number,
  south: number,
  yaw: number,
  front: number,
  width: number,
  top: number,
];

// These positions and dimensions follow the exterior flights built by
// neighborSteps. Keep the table small so directory users need no scenery
// or footprint downloads. The scene tests check it against the actual decks.
const frames = [
  ["E01", 1181.8038, 325.2775, 0.09, 1.44, 3.8886, 8.868],
  ["E02", 1188.5488, 368.3133, 0.08, 1.44, 3.8533, 8.6605],
  ["E03", 1233.4748, 365.4881, 0.05, 1.44, 4.1946, 8.1039],
  ["E04", 1233.3298, 391.4901, 0.06, 1.44, 3.7859, 8.603],
  ["E05", 1251.8269, 412.8711, 0.05, 1.44, 4.1914, 8.1155],
  ["E06", 1155.4494, 399.9798, 0.09, 1.4413, 3.9318, 8.828],
  ["E07", 1153.2005, 450.2386, 0.08, 1.44, 4.1914, 8.543],
  ["E08", 1167.4003, 455.7306, 0.08, 1.44, 4.1914, 8.278],
  ["E09", 1299.9856, 333.8336, -0.21, 1.44, 3.9544, 7.603],
  ["E10", 1275.0781, 383.8968, 0.04, 1.44, 3.7964, 7.283],
  ["E11", 1308.7767, 368.2902, 0.62, 1.44, 3.811, 7.483],
  ["E12", 1330.368, 399.4289, 0.66, 1.44, 3.8886, 7.693],
  ["E13", 1344.0438, 421.0476, 0.66, 1.44, 3.8533, 7.4005],
  ["E14", 1295.4973, 448.4408, -0.8, 1.44, 3.9544, 7.7855],
  ["E15", 1305.0612, 478.5381, 0.73, 1.44, 4.114, 7.4255],
  ["E31", 1231.9353, 510.4602, -0.52, 1.44, 2.8846, 8.3155],
  ["E32", 1251.3246, 523.0612, -0.5, 1.44, 2.8846, 8.1805],
  ["E33", 1265.8185, 525.8202, -0.55, 1.44, 2.8495, 8.103],
  ["E34", 1284.5367, 530.6525, -0.48, 1.44, 2.99, 7.953],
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
  ([id, x, z, yaw, front, width, top]) => {
    // E06 faces a narrow cross-alley before the backs of E07 and E08.
    const depth = front + (id === "E06" ? 1.4 : 2.5);
    return {
      id,
      key: `seaside-${id}`,
      walk: { x: x + Math.sin(yaw) * depth, z: z + Math.cos(yaw) * depth },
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
