import {
  firstDiningStamp,
  firstDiningApproach,
  inStampPorch,
} from "../../../../backend-service/landmarks";
import { diningCourts } from "./east-plan";
import { haiyunWings } from "./haiyun-wings";

const porches = new Map(
  haiyunWings.map(({ key, block: [x, z, yaw, , depth], approach }) => {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const front = depth / 2;
    const end = (approach.x - x) * sin + (approach.z - z) * cos + 0.1;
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
  for (const key of porches.keys()) {
    if (haiyunWingStampApproach(key, x, z)) return key;
  }
  if (haiyunWingStampApproach(firstDiningStamp, x, z)) return firstDiningStamp;
}
