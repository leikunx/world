import { expect, test } from "bun:test";
import { Finish, Model } from "../src/kit";
import { waterfront } from "../src/waterfront";
import { local, origin, inverse } from "../src/survey";
import { island, land } from "../src/landform";
type Solid = { x: number; y: number; z: number; w: number; h: number; d: number; finish: Finish };
const items: Solid[] = [];
class Probe extends Model {
  pose = origin;
  override frame(p = origin) {
    this.pose = p;
  }
  override place(...args: Parameters<Model["place"]>) {
    const [, u, y, v, w, h, d, , finish = Finish.Plaster] = args;
    const world = local(this.pose, u, v);
    const { x, z } = inverse(island, world);
    if (Math.hypot(x, z) < 38) items.push({ x, z, y, w, h, d, finish });
  }
}
waterfront(new Probe());
test("VT224: the centre steps have opposed pairs of recessed lights along the approach", () => {
  const centre = items.filter(
    (p) => p.finish === Finish.Light && Math.abs(p.x) < 0.79 && p.z < -20,
  );
  expect(centre.length).toBeGreaterThanOrEqual(10);
  for (const item of centre) {
    expect(Math.abs(item.x)).toBeGreaterThan(0.45);
    const point = local(island, item.x, item.z);
    const height = land(point.x, point.z);
    expect(item.y - height).toBeGreaterThan(0);
    expect(item.y - height).toBeLessThan(0.164);
    expect(
      centre.some((p) => Math.abs(p.x + item.x) < 0.002 && Math.abs(p.z - item.z) < 0.002),
    ).toBe(true);
  }
});
test("VT173: tables and seats on both sides of the covered upper piano, with the centre path clear", () => {
  for (const side of [-1, 1]) {
    const furniture = items.filter((p) => p.x * side > 1 && p.x * side < 7.3 && p.z > 1 && p.z < 7);
    expect(
      furniture.filter(
        (p) => p.y > 5 && p.y < 5.25 && p.w > 0.7 && p.h < 0.14 && p.finish === Finish.Wood,
      ).length,
    ).toBeGreaterThanOrEqual(2);
    expect(
      furniture.filter((p) => p.y > 4.7 && p.y < 4.96 && p.w > 0.35 && p.w < 0.7 && p.h < 0.12)
        .length,
    ).toBeGreaterThanOrEqual(4);
  }
  expect(
    items.some(
      (p) =>
        Math.abs(p.x) < 0.4 &&
        p.w > 1.3 &&
        p.y > 4.76 &&
        p.y < 5.5 &&
        p.z < 3 &&
        p.z > 1.1 &&
        p.h > 0.9,
    ),
  ).toBe(true);
  expect(
    items.some((p) => Math.abs(p.x) < 1 && p.z > 3.1 && p.z < 8 && p.y > 4.65 && p.y < 5.35),
  ).toBe(false);
});
