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
  pitch?: number,
];

// These steps match the west section of neighborSteps. The small table lets
// Passport and the walking directory import the approach without loading scenery.
const frames = [
  ["W07", 666.79, 319, 0, 4.09, 2.7296, 26.5555, 2.5, 0.055],
  ["W08", 699.065, 320.4997, 0.01, 1.8903, 2.7817, 26.313],
  ["W09", 679.5, 335, -Math.PI / 2, 2.09, 2.64, 23.4755],
  ["W10", 685, 355.5, 0, 1.641, 2.99, 22.1155],
  ["W11", 701.58, 355.5, 0, 1.44, 2.99, 23.2655, 2.1],
  ["W12", 697.805, 374.4971, -0.03, 2.037, 2.8495, 21.848, 0.9],
  ["W13", 685.164, 376.5674, -0.03, 1.44, 2.99, 20.4455],
  ["W14", 698.6402, 391.9892, -0.06, 1.59, 2.99, 20.853, 0.9],
  ["W15", 683, 407, 0, 2.09, 2.8495, 18.518, 1.8],
  ["W16", 702.58, 407, 0, 1.44, 2.99, 20.093],
  ["W17", 683, 424.5, 0, 1.84, 2.8495, 17.2405],
  ["W18", 700, 424.5, 0, 1.59, 2.8495, 18.988],
] as const satisfies readonly DoorFrame[];

export type HaiyunWestId = (typeof frames)[number][0];

export type HaiyunWestStop = {
  readonly id: HaiyunWestId;
  readonly key: `seaside-${HaiyunWestId}`;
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

export const haiyunWestStops: readonly HaiyunWestStop[] = frames.map(
  ([id, x, z, yaw, front, width, top, setback = 2.5, pitch = -0.08]) => {
    const depth = front + setback;
    return {
      id,
      key: `seaside-${id}`,
      walk: { x: x + Math.sin(yaw) * depth, z: z + Math.cos(yaw) * depth },
      door: { x, z },
      yaw,
      front,
      width,
      top,
      pitch,
    };
  },
);

export function haiyunWestStop(key: string) {
  return haiyunWestStops.find((stop) => stop.key === key);
}
