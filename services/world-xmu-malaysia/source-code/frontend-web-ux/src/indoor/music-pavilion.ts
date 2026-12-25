import { type Layout, range, quarterTurn as Q } from "./layout";
import { bands } from "./elements";

// Local studies of the same lake elevation, looking from the glass bridge
// and from the piano terrace. The long axis runs along Z toward the lake.
// The spring, crown and flare use the outdoor island's section.
export const galleryRise = 4.36,
  galleryRadius = 10.94;
type Point = [number, number, number];
const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mean = (a: Point, b: Point): Point => [
  (a[0] + b[0]) * 0.5,
  (a[1] + b[1]) * 0.5,
  (a[2] + b[2]) * 0.5,
];
const length = ([a, b, c]: Point) => Math.hypot(a, b, c);
function unit(v: Point): Point {
  const d = length(v);
  return [v[0] / d, v[1] / d, v[2] / d];
}
const cross = ([a, b, c]: Point, [d, e, f]: Point): Point => [
  b * f - c * e,
  c * d - a * f,
  a * e - b * d,
];
function strut(r: Layout, finish: string, a: Point, b: Point, diameter: number) {
  const [x, y, z] = mean(a, b);
  const v = minus(b, a);
  r.box(
    finish,
    x,
    y,
    z,
    diameter,
    diameter,
    length(v) + diameter * 0.42,
    Math.atan2(v[0], v[2]),
    -Math.atan2(v[1], Math.hypot(v[0], v[2])),
  );
}
function sail(a: number, t: number, drop = 0, spring = 0): Point {
  const c = Math.cos(a);
  return [
    12.3 * Math.sin(a),
    (13.67 - 3.61 * t * t) * c - drop,
    spring * (1 - Math.pow(c, 1.05)) + (0.62 + 10.51 * t) * Math.pow(c, 1.05),
  ];
}
// A short ruled patch. Build the two tangent directions before extracting
// the Y-X-Z orientation used by Layout, the renderer and the Blender source.
function panel(r: Layout, a: number, b: number, u: number, v: number, spring: number) {
  const p = sail(a, u, 0, spring),
    q = sail(b, u, 0, spring),
    s = sail(a, v, 0, spring),
    t = sail(b, v, 0, spring);
  const first = mean(p, q),
    last = mean(s, t);
  const centre = mean(first, last),
    across = minus(mean(q, t), mean(p, s));
  const dz = unit(minus(last, first)),
    dy = unit(cross(dz, across)),
    dx = cross(dy, dz);
  const span = Math.max(length(minus(q, p)), length(minus(t, s)));
  const depth = Math.max(length(minus(s, p)), length(minus(t, q)));
  r.box(
    "ivory",
    ...centre,
    span + 0.051,
    0.087,
    depth + 0.067,
    Math.atan2(dz[0], dz[2]),
    Math.asin(-dz[1]),
    Math.atan2(dx[1], dy[1]),
  );
}
function half(r: Layout, spring: number) {
  const point = (a: number, t: number, d = 0) => sail(a, t, d, spring);
  const n = 40;
  const angle = (i: number) => (i / n - 0.5) * Math.PI;
  for (let i = 0; i < n; i++) {
    const a = angle(i),
      b = angle(i + 1);
    const covered = i >= 6 && i < n - 6;
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      if (covered && k < 8) panel(r, a, b, t, t + 0.125, spring);
      if (k % 2 === 0 || !covered) {
        const d = covered ? 0.147 : 0.134;
        strut(
          r,
          k === 8 || !covered ? "scarlet" : "steel",
          point(a, t, d),
          point(b, t, d),
          k === 8 ? 0.218 : 0.115,
        );
      }
      if (covered && k < 8 && i % 2 === 0)
        strut(r, "iron", point(a, t, 0.114), point(a, t + 0.125, 0.114), 0.062);
      if (covered && k % 2 === 1) {
        const m = (a + b) / 2;
        strut(r, "base", point(a, t, 0.076), point(m, t, 0.076), 0.033);
        strut(r, "base", point(m, t, 0.076), point(b, t, 0.076), 0.033);
      }
    }
  }
  for (const side of [-1, 1]) {
    r.round("putty", side * 12.3, -0.258, spring, 0.989, 0.715);
    for (const t of [0, 0.25, 0.5, 0.75, 1])
      strut(r, "scarlet", [side * 12.3, 0.06, spring], point(side * angle(n - 6), t, 0.125), 0.144);
  }
}

export function lakeCanopy(r: Layout) {
  half(r, 0);
  r.at(0, 0, Math.PI, () => half(r, 6.5));
  // Close the strip between the two keystones. Leave the sides open
  // over the access walk between the separate sets of red springs.
  for (let j = -14; j < 14; j++) {
    const angle = Math.PI / 40,
      a = j * angle,
      b = (j + 1) * angle;
    const left = sail(a, 0),
      right = sail(b, 0);
    const [x, y] = mean(left, right);
    const slope = Math.atan2(right[1] - left[1], right[0] - left[0]);
    const reach = 6.5 * (1 - Math.pow(Math.cos(a + 0.5 * angle), 1.05));
    r.box(
      "ivory",
      x,
      y,
      -reach * 0.5,
      length(minus(left, right)) + 0.029,
      0.099,
      reach + 1.318,
      0,
      0,
      slope,
    );
    if (j % 2 === 0)
      r.box("steel", x, y - 0.127, -reach * 0.5, 0.08, 0.105, reach + 1.37, 0, 0, slope);
  }
}

export function doorPulls(r: Layout) {
  for (const s of [-1, 1]) {
    r.round("chrome", s * 0.091, 1.437, 0.122, 0.043, 1.184);
    for (const y of [0.879, 1.995]) r.box("silver", s * 0.091, y, 0.051, 0.042, 0.043, 0.161);
  }
}
export function glassWalk(r: Layout, span = 5.43) {
  // Looking away from the cafe in VT169, a narrow dark rail caps two
  // clear panes. VT173 shows the same outside edge past both lamp posts.
  // Only the lake end is closed. The negative-Z end meets the doors.
  const end = span / 2 - 0.012;
  for (const side of [-1, 1]) r.box("glass", side * 0.762, 0.546, end, 1.518, 1.102, 0.024);
  r.barrier(0, end, 3.053, 0.041, 0, false, 1.133);
  r.box("steel", 0, 0.048, end, 3.104, 0.093, 0.077);
  r.box("graphite", 0, 1.11, end, 3.09, 0.041, 0.053);
  r.box("steel", 0, 1.086, end, 3.065, 0.013, 0.04);
  for (const s of [-1, 1]) {
    r.solid("glass", s * 1.523, 0.546, 0, 0.024, 1.102, span);
    r.box("steel", s * 1.523, 0.048, 0, 0.077, 0.093, span);
    r.box("silver", s * 1.523, 1.106, 0, 0.034, 0.024, span);
    const n = Math.ceil(span / 2.8);
    range(n + 1, (span - 0.398) / n, (z) => {
      r.box("ivory", s * 1.545, 0.586, z, 0.124, 1.174, 0.267);
      for (const t of [-1, 1]) r.box("cream", s * 1.545, 0.692, z + t * 0.138, 0.098, 0.887, 0.021);
      r.box("warm", s * 1.477, 0.702, z, 0.013, 0.824, 0.163);
    });
  }
}
export function bridgeBeyond(r: Layout, z: number) {
  // The existing locked doors and upper railing are the limits of play.
  // Do not create a second support surface through the glass.
  r.at(0, z + 2.715, 0, () => {
    r.box("merbau", 0, -0.103, 0, 3.201, 0.187, 5.43);
    range(30, 0.181, (v, i) =>
      r.box(i % 3 ? "walnut" : "merbau", 0, -0.003, v, 3.198, 0.018, 0.172),
    );
    glassWalk(r);
  });
}
export function fromBridge(r: Layout) {
  const door = -5.582,
    centre = door - galleryRadius;
  r.solid("glass", 0, 1.895, door, 2.271, 3.79, 0.056);
  r.at(0, door, 0, () => doorPulls(r));
  for (const x of [-1.116, 0, 1.116]) r.box("iron", x, 1.896, door + 0.045, 0.067, 3.798, 0.079);
  for (const y of [0.036, 3.011, 3.746]) r.box("iron", 0, y, door + 0.041, 2.27, 0.081, 0.109);

  r.box("screen", 0, 1.823, door - 0.164, 2.314, 3.706, 0.048);
  // The curved ring is open between the cables and the white membrane.
  r.at(0, centre, 0, () => {
    const radius = galleryRadius;
    r.round("ivory", 0, 4.051, 0, (radius + 0.151) * 2, 0.618);
    r.round("merbau", 0, -0.325, 0, (radius + 0.13) * 2, 0.772);
    const step = Math.PI / 30;
    for (const s of [-1, 1])
      for (let j = 1; j < 15; j++) {
        r.at(0, 0, s * (j + 0.5) * step, () => {
          r.box("screen", 0, 1.893, radius - 0.053, 1.158, 3.781, 0.079);
          r.box("glass", 0, 1.894, radius + 0.019, 1.151, 3.779, 0.021);
          r.box("steel", s * 0.57, 1.895, radius + 0.042, 0.027, 3.786, 0.038);
        });
      }
    range(55, 0.056, (a) =>
      r.round("ivory", radius * Math.sin(a), galleryRise + 0.57, radius * Math.cos(a), 0.069, 1.14),
    );
    for (const h of [0.173, 0.412, 0.654, 0.882, 1.106])
      bands(
        r,
        h > 1 ? "ivory" : "silver",
        0,
        galleryRise + h,
        0,
        radius,
        h > 1 ? 0.091 : 0.023,
        h > 1 ? 0.091 : 0.023,
        -Q,
        Q,
        54,
      );
    r.box("putty", 0, galleryRise + 0.659, 4.985, 18.94, 1.334, 0.39);
    lakeCanopy(r);
  });
}
