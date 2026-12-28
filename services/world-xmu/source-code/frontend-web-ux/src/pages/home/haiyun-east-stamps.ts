import { inStampPorch, type StampPorch } from "../../../../backend-service/landmarks";
import type { Game } from "./game";
import { haiyunEastStops } from "./haiyun-east-stops";

// The last guided step can stop within 0.4 m of the published approach.
const arrivalTolerance = 0.4;
const porches = new Map<string, { porch: StampPorch; ceiling: number }>(
  haiyunEastStops.map(({ key, door: { x, z }, walk, yaw, width, top }) => {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    return [
      key,
      {
        porch: {
          x,
          z,
          sin,
          cos,
          start: 0.42,
          end: (walk.x - x) * sin + (walk.z - z) * cos + arrivalTolerance,
          halfWidth: width / 2 - 0.15,
        },
        ceiling: top + 0.35,
      },
    ] as const;
  }),
);

export function isHaiyunEastStamp(key: string) {
  return porches.has(key);
}

export function haiyunEastStampPorch(key: string) {
  return porches.get(key)?.porch;
}

export function haiyunEastStampCeiling(key: string) {
  return porches.get(key)?.ceiling;
}

export function haiyunEastStampApproach(key: string, x: number, z: number) {
  const porch = haiyunEastStampPorch(key);
  return !!porch && inStampPorch(porch, x, z);
}

export function haiyunEastStampAt(
  game: Pick<Game, "subject" | "footSupport" | "walkingOnGround" | "underground">,
) {
  if (!game.walkingOnGround || game.underground || game.footSupport?.floor) return;
  const { x, z } = game.subject;
  for (const [key, { porch }] of porches) {
    if (inStampPorch(porch, x, z)) return key;
  }
}
