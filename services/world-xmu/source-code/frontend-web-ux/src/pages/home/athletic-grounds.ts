import { lawYard } from "./law-courts-plan";
import { fieldOutline } from "./haiyun-sports";
import { dongyuan } from "./net-courts";
import { type Campus } from "./campus";
import { yanwuBasketball } from "./yanwu-basket";
import { map, span, isYanwuCourt, inside, edgeDistance, distanceToSegment } from "./geography";
import { GradedPaving } from "./graded-paving";

const lots = map.fields
  .filter(([id]) => id === 152570610 || isYanwuCourt(id))
  .map(([, poly]) => ({ poly, ...span(poly) }));
lots.push({ poly: lawYard, ...span(lawYard) });
lots.push({ poly: fieldOutline, ...span(fieldOutline) });
// Include the paved crossing to the track. Its east end is outside the
// playing rectangles and a planted trunk there used to block both lanes.
const crossings = map.roads
  .filter(([way]) => way === 1213243555)
  .map(([, width, , points]) => ({ points, margin: width / 2 + 0.65, ...span(points) }));
export const onCourt = (x: number, z: number) =>
  crossings.some(
    (b) =>
      Math.abs(x - b.x) <= b.w / 2 + b.margin &&
      Math.abs(z - b.z) <= b.d / 2 + b.margin &&
      b.points.some((p, i) => i > 0 && distanceToSegment(x, z, b.points[i - 1]!, p) < b.margin),
  ) ||
  lots.some(
    (b) =>
      Math.abs(x - b.x) <= b.w / 2 + 5.5 &&
      Math.abs(z - b.z) <= b.d / 2 + 5.5 &&
      (inside(b.poly, x, z) || edgeDistance(b.poly, x, z) < 5.5),
  );

// OSM 152570610 defines the L-shaped east court. The western bank of
// small courts has individual outlines. The colours and linework are
// illustrative, draped onto the same triangles used by the player.
export function athleticGrounds(c: Campus) {
  const { ox, oz, axis, base, lot } = c;
  c.base = undefined;
  c.lot = "";
  const paint = new GradedPaving(c);
  yanwuBasketball(c);
  c.place();
  dongyuan(c, paint);
  paint.finish();
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
}
