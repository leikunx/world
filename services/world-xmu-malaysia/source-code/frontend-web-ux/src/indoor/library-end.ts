import { Layout, halfTurn as H, quarterTurn as Q, range } from "./layout";
import { windowWall } from "./room";
import { lounge } from "./furniture";

// The four O marks locate an exterior bay, seen through a tall L-shaped
// corner. In the stack views it has a door and pull. From the reading
// desks the adjoining face is fixed glazing. No telephone is discernible.
export function readingEnd(
  r: Layout,
  s: number,
  t: number,
  outer: number,
  end: number,
  high: number,
) {
  const plane = 26.723,
    last = 26.253,
    first = 24.413,
    edge = 24.66;
  const side = s * t,
    width = last - first;
  // A high wall with two separate openings in the stacked reading façade.
  r.at(s * outer, (t * (21 + first)) / 2, -s * Q, () => {
    windowWall(r, first - 21, 3.077, 1.046);
    r.solid("chalk", 0, 3.894, 0, first - 21, 1.645, 0.151);
    r.at(0, 0, 0, () => windowWall(r, first - 21, high - 4.704, 0), 4.704);
  });
  r.at((s * (21.644 + edge)) / 2, t * end, t > 0 ? H : 0, () => {
    windowWall(r, edge - 21.644, 3.183, 0.941);
    r.solid("chalk", 0, 3.744, 0, edge - 21.644, 1.126, 0.133);
    r.at(0, 0, 0, () => windowWall(r, edge - 21.644, high - 4.3, 0), 4.3);
  });
  // Short return behind the bench. It ends before the clear approach
  // to the pull. The photograph from the table shows the opposite glass.
  const reveal = 25.864;
  r.solid(
    "chalk",
    (s * (reveal + outer)) / 2,
    high / 2,
    t * (first - 0.05),
    outer - reveal,
    high,
    0.1,
  );
  r.box(
    "base",
    (s * (reveal + outer)) / 2,
    0.049,
    t * (first - 0.105),
    outer - reveal,
    0.098,
    0.016,
  );
  r.solid("chalk", s * edge, high / 2, (t * (last + end)) / 2, 0.358, high, end - last + 0.022);
  r.solid("chalk", s * (edge + 0.117), high / 2, t * last, 0.499, high, 0.222);
  r.at(s * plane, (t * (last + first)) / 2, -s * Q, () => {
    const w = width / 2;
    r.solid("glass", 0, high / 2, 0, width, high, 0.025);
    for (const u of [-w, 0, w]) r.box("iron", u, high / 2, 0, 0.063, high, 0.1);
    for (const y of [2.313, 3.254, 4.862, 6.384, high - 0.039])
      r.box("iron", 0, y, 0, width, 0.066, 0.107);
    r.box("chalk", (side * w) / 2, 0.117, 0, w, 0.234, 0.152);
    for (const y of [0.243, 1.103]) r.box("iron", (side * w) / 2, y, 0, w, 0.05, 0.084);
    r.box("iron", (-side * w) / 2, 0.042, 0, w, 0.067, 0.101);
    r.box("iron", -side * 0.054, 1.151, 0, 0.052, 2.302, 0.091);
    for (const hand of [-1, 1]) {
      r.round("chrome", -side * 0.138, 1.142, hand * 0.098, 0.034, 0.843);
      for (const y of [0.768, 1.512])
        r.box("steel", -side * 0.138, y, hand * 0.065, 0.036, 0.031, 0.102);
    }
    r.box("steel", (-side * w) / 2, 0.009, 0.077, w, 0.018, 0.163);
    r.box("brick", side * (w - 0.09), high / 2, 0.06, 0.115, high, 0.14);
    // Only VT033 and VT035 resolve the wording on the pale side wall.
    if (side > 0)
      r.sign("PLEASE\nENSURE DOOR\nIS CLOSED", -w + 0.021, 1.537, -0.824, 0.372, 0.261, Q, "chalk");
  });
  const bx = (edge + plane) / 2;
  const jamb = edge + 0.457;
  r.solid("chalk", (s * (edge + jamb)) / 2, high / 2, t * last, jamb - edge, high, 0.215);
  r.at((s * (jamb + plane)) / 2, t * last, t > 0 ? H : 0, () => {
    const w = plane - jamb;
    r.solid("glass", 0, high / 2, 0, w, high, 0.021);
    r.solid("chalk", 0, 0.109, 0, w, 0.217, 0.134);
    for (const x of [-w / 2, 0, w / 2]) r.box("iron", x, high / 2, 0, 0.054, high, 0.09);
    for (const y of [0.244, 1.132, 2.339, 3.237, 4.91, 6.351, high - 0.039])
      r.box("iron", 0, y, 0, w, 0.061, 0.085);
  });
  // Nothing here adds walkable ground beyond the visible glass. Daylight,
  // wood strips, pale cladding and a wire screen replace an opaque backdrop.
  const outsideX = plane + 1.67,
    outsideZ = end + 0.264,
    depth = outsideZ - first;
  r.box(
    "slate",
    (s * (outsideX + plane)) / 2,
    0.008,
    (t * (first + outsideZ)) / 2,
    outsideX - plane,
    0.012,
    depth,
  );
  r.box("slate", s * bx, 0.008, (t * (last + outsideZ)) / 2, plane - edge, 0.012, outsideZ - last);
  range(10, 0.151, (u) =>
    r.box(
      "graphite",
      s * ((outsideX + plane) / 2 + u),
      0.015,
      (t * (first + outsideZ)) / 2,
      0.005,
      0.003,
      depth,
    ),
  );
  r.at((s * (outsideX + plane)) / 2, t * first, t > 0 ? 0 : H, () => {
    r.box("cream", 0, high / 2, -0.059, outsideX - plane + 0.076, high, 0.114);
    range(10, 0.684, (v) => r.box("putty", 0, high / 2 + v, 0.003, outsideX - plane, 0.011, 0.006));
  });
  function parapet(length: number) {
    r.box("day", 0, high / 2, -0.376, length + 0.992, high, 0.031);
    r.box("chalk", 0, 0.512, 0, length, 1.024, 0.18);
    r.box("putty", 0, 1.038, 0, length + 0.03, 0.084, 0.241);
    range(Math.ceil(length / 0.93), 0.913, (u) => r.box("iron", u, 1.293, 0, 0.013, 0.413, 0.017));
    for (const y of [1.129, 1.396]) r.box("steel", 0, y, 0, length, 0.012, 0.012);
    const n = Math.ceil(length / 0.205);
    range(n, length / n, (u) => {
      for (const roll of [-0.665, 0.665])
        r.box("steel", u, 1.283, 0, 0.005, 0.437, 0.006, 0, 0, roll);
    });
  }
  r.at(s * outsideX, (t * (first + outsideZ)) / 2, -s * Q, () => parapet(depth));
  r.at((s * (edge + outsideX)) / 2, t * outsideZ, t > 0 ? H : 0, () => parapet(outsideX - edge));
  lounge(r, s * 25.544, t * 23.916, 2.032, "linenGrey", 0, false);
  if (s === 1 && t === 1) {
    r.round("silver", 24.282, 0.386, 23.889, 0.359, 0.772);
    r.barrier(24.282, 23.889, 0.359, 0.359, 0, true, 0.772);
  }
}
