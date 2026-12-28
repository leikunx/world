import { expect, test } from "bun:test";
import { northHousing } from "../src/pages/home/east-plan";
import { housingWalk } from "../src/pages/home/haiyun-housing";
import { northMeeting } from "../src/pages/home/north-meetings";

test("each numbered meeting faces its own front porch and preserves the existing area tour stop", () => {
  expect(northHousing).toHaveLength(13);
  expect(northMeeting(-1)).toBeUndefined();
  expect(northMeeting(13)).toBeUndefined();
  const established = northMeeting(2)!;
  expect([established.x, established.z]).toEqual(housingWalk);
  for (const [index, [x, z, yaw, , depth]] of northHousing.entries()) {
    const point = northMeeting(index)!;
    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    const outward = (point.lookX - x) * dx + (point.lookZ - z) * dz;
    const alongFace = (point.lookX - x) * dz - (point.lookZ - z) * dx;
    const approach = (point.x - point.lookX) * dx + (point.z - point.lookZ) * dz;
    expect(alongFace).toBeCloseTo(0, 5);
    expect(outward).toBeGreaterThan(depth / 2);
    expect(approach).toBeGreaterThan(2.5);
    expect(approach).toBeLessThan(7);
    expect((point.x - point.lookX) * dz - (point.z - point.lookZ) * dx).toBeCloseTo(0, 5);
  }
});
