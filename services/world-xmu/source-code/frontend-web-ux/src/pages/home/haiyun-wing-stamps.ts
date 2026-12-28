import {
  firstDiningStamp,
  firstDiningApproach,
  inStampPorch,
} from "../../../../backend-service/landmarks";
import { diningCourts } from "./east-plan";
import { haiyunWingForKey, haiyunWings } from "./haiyun-wings";

const arrivalTolerance = 0.4;
const porches = new Map(
  haiyunWings.map(({ key, block: [x, z, yaw, , depth], approach, related }) => {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const front = depth / 2;
    const opposite = haiyunWingForKey(related?.key)?.approach;
    // Guided walks stop within 0.4 m of an entrance. Facing doors in the
    // narrow courts need the smaller buffer to keep both porches separate.
    const narrow =
      opposite &&
      (opposite.x - approach.x) * sin + (opposite.z - approach.z) * cos <= 2 * arrivalTolerance;
    const end = (approach.x - x) * sin + (approach.z - z) * cos + (narrow ? 0.1 : arrivalTolerance);
    return [key, { x, z, sin, cos, start: front + 0.15, end, halfWidth: 3.05 }] as const;
  }),
);

export function isHaiyunWingStamp(key: string) {
  return key === firstDiningStamp || porches.has(key);
}

export function haiyunWingPorch(key: string) {
  return porches.get(key);
}

export function haiyunWingStampApproach(key: string, x: number, z: number) {
  if (key === firstDiningStamp) return firstDiningApproach(diningCourts[0], x, z);
  const porch = porches.get(key);
  return !!porch && inStampPorch(porch, x, z);
}

export function haiyunWingStampAt(x: number, z: number) {
  for (const [key, porch] of porches) {
    if (inStampPorch(porch, x, z)) return key;
  }
  if (firstDiningApproach(diningCourts[0], x, z)) return firstDiningStamp;
}
