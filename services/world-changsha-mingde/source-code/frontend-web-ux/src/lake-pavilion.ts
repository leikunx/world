import { Euler, Matrix4, Vector3 } from "three";
import { edition } from "./edition";
import { arbor, offset, type Frame } from "./fixtures";
import { type Builder, facade } from "./kit";
import { inscription } from "./materials";
import { verticalPanel } from "./landmark-signs";
import {
  eighth,
  halfBay,
  lintelRadius,
  pavilionBays,
  pavilionStep,
  platformRadius,
  plinthRadius,
  postWidth,
  seatDepth,
} from "./lake-plan";

const ash = 0xc9c7bf,
  lime = 0xebe7dc,
  stone = 0xd8d6ce,
  red = 0x7b3b30;
const tile = 0x464b51,
  crest = 0x313338;
const [x, z] = arbor;
const pitch = Math.tan(eighth);

// Radius to the flat of each octagon, crown height at the middle of a bay,
// and the additional rise at its corners. The gallery between tiers stays open.
type Course = readonly [radius: number, height: number, lift: number];
const lower: Course[] = [
  [3.5, 3.8, 0.53],
  [2.24, 4.12, 0.09],
  [1.45, 4.77, 0],
];
const upper: Course[] = [
  [2.89, 5.39, 0.52],
  [1.85, 5.55, 0.14],
  [1.18, 5.86, 0.045],
  [0.75, 6.16, 0],
  [0.42, 6.41, 0],
  [0.1, 6.66, 0],
];

function eaves(b: Builder, frame: Frame, courses: Course[]) {
  function point([r, h, lift]: Course, u: number) {
    const [a, c] = offset(frame, u * r * pitch, r);
    return new Vector3(a, h + lift * Math.abs(u) ** 2.55, c);
  }

  for (let k = 1; k < courses.length; k++) {
    const outside = courses[k - 1]!,
      inside = courses[k]!;
    // The Sculta hip tapers to 64% of its foot. Each fan narrows by that
    // ratio as it climbs. Fit a rigid local frame to its sloping corners so
    // both the browser instances and the editable assembly use pure TRS.
    const strips = k > 2 ? 2 : 8;
    for (let j = 0; j < strips; j++) {
      const u = -1 + (2 * j) / strips,
        v = -1 + (2 * (j + 1)) / strips;
      const a = point(outside, u),
        c = point(outside, v);
      const p = a.clone().lerp(c, 0.5),
        q = point(inside, u).lerp(point(inside, v), 0.5);
      const along = q.clone().sub(p).normalize();
      const width = c.clone().sub(a);
      const normal = width.clone().cross(along).normalize();
      const across = along.clone().cross(normal);
      const rotation = new Euler().setFromRotationMatrix(
        new Matrix4().makeBasis(across, along, normal),
        "YXZ",
      );
      const h = p.distanceTo(q) + 0.07;
      const m = p.lerp(q, 0.5).addScaledVector(normal, -0.065);
      b.add(
        "hip",
        tile,
        m.x,
        m.y - h / 2,
        m.z,
        width.dot(across) * 1.15,
        h,
        0.137,
        rotation.y,
        "roof",
        rotation.x,
        rotation.z,
      );
    }

    const count = b.low ? 6 : k > 3 ? 6 : 12;
    for (let j = 0; j < count; j++) {
      const u = (2 * j) / count - 1,
        a = point(outside, u),
        c = point(inside, u);
      const ridge = j === 0;
      const d = ridge ? 0.13 : 0.096;
      const direction = new Vector3(a.x - x, 0, a.z - z).normalize();
      const outer = a.clone().addScaledVector(direction, k === 1 ? 0.079 : 0.018);
      outer.y += 0.035;
      c.y += 0.036;
      b.beam("branch", ridge ? crest : 0x53575d, outer.toArray(), c.toArray(), d, d);
      if (k !== 1) continue;
      const end = a.clone();
      end.y -= 0.131;
      const inner = end.clone().lerp(c, 0.625);
      inner.y -= 0.137;
      b.beam("block", lime, end.toArray(), inner.toArray(), 0.099, 0.115);
      if (ridge) {
        const tip = outer.clone().addScaledVector(direction, 0.093);
        tip.y += 0.112;
        b.beam("branch", crest, outer.toArray(), tip.toArray(), 0.128);
        const curl = tip.clone().addScaledVector(direction, -0.012);
        curl.y += 0.126;
        b.beam("branch", crest, tip.toArray(), curl.toArray(), 0.085);
      }
    }
  }
}

function lintel(b: Builder, frame: Frame, radius: number, y: number, upperTier: boolean) {
  const f = facade(b, ...frame);
  const span = 2 * radius * pitch;
  f("block", ash, 0, y + 0.31, radius, span, 0.32, 0.23);
  f("coping", lime, 0, y + 0.295, radius, span, 0.054, 0.294);
  const bracket = (u: number) => {
    f("cantilever", lime, u, y + 0.37, radius + 0.165, 0.414, 0.237, 0.117, "plain", -Math.PI / 2);
    f("block", lime, u, y + 0.519, radius + 0.225, 0.315, 0.075, 0.126);
  };
  for (const sign of [-1, 1]) bracket(sign * span * 0.249);
  // An unglazed red fret runs between columns. The lower bays leave a
  // wider central opening and step down beside each post.
  f("block", red, 0, y + 0.266, radius, span, 0.035, 0.079);
  const n = upperTier ? 4 : 6,
    step = span / n;
  if (upperTier) f("block", red, 0, y, radius, span, 0.04, 0.071);
  for (let j = 0; j < n; j++) {
    const u = (j - (n - 1) / 2) * step;
    const drop = upperTier || j === 0 || j === n - 1 ? 0 : j === 1 || j === n - 2 ? 0.07 : 0.123;
    f("rail", red, u, y + drop, radius, step + 0.004, 0.276 - drop, 0.056);
    if (!b.low)
      f("rail", red, u, y + 0.107 + drop / 2, radius, step * 0.57, 0.137 - drop * 0.27, 0.059);
  }
}

export function pavilion(b: Builder) {
  b.add(
    "stone",
    0xb5afa5,
    x,
    0,
    z,
    plinthRadius * 2,
    pavilionStep,
    plinthRadius * 2,
    eighth,
    "stone",
  );
  b.add(
    "stone",
    stone,
    x,
    pavilionStep,
    z,
    platformRadius * 2,
    pavilionStep,
    platformRadius * 2,
    eighth,
    "paving",
  );
  b.add("stone", lime, x, 3.71, z, 5.97, 0.128, 5.97, eighth);
  b.add("stone", ash, x, 4.532, z, 3.91, 0.084, 3.91, eighth);
  b.add("stone", lime, x, 5.285, z, 4.02, 0.12, 4.02, eighth);
  for (const { frame, x: u, z: v, seat } of pavilionBays) {
    b.add("column", ash, u, 0.325, v, 0.307, 3.464, 0.307);
    b.add("pier", stone, u, 2 * pavilionStep, v, postWidth, 0.237, postWidth, 0, "stone");
    b.add("column", lime, u, 3.55, v, 0.408, 0.134, 0.408);
    const f = facade(b, ...frame);
    f("column", ash, 1.82 * pitch, 4.54, 1.82, 0.247, 0.856, 0.247);
    f(
      "cantilever",
      lime,
      halfBay,
      3.478,
      lintelRadius + 0.14,
      0.59,
      0.321,
      0.169,
      "plain",
      eighth - Math.PI / 2,
    );
    if (seat) {
      const g = facade(b, ...seat.center, frame[2]);
      g("coping", stone, 0, 0.63, -0.046, seat.width, 0.113, seatDepth - 0.093, "stone");
      g(
        "coping",
        stone,
        0,
        0.704,
        seatDepth / 2 - 0.062,
        seat.width - 0.04,
        seat.top - 0.704,
        0.124,
        "stone",
      );
      for (const side of [-1, 1]) {
        g(
          "pillar",
          ash,
          side * (seat.width / 2 - 0.064),
          2 * pavilionStep,
          0,
          0.128,
          0.628,
          seatDepth,
          "stone",
        );
      }
    }
    lintel(b, frame, lintelRadius, 3.17, false);
    lintel(b, frame, 1.82, 4.609, true);
    eaves(b, frame, lower);
    eaves(b, frame, upper);
  }
  // South entrance facing the path from the bridge. The photograph
  // locates the nameboard between the roof tiers, not under the lower eave.
  const front = facade(b, x, z, 0);
  front("block", 0x60432d, 0, 4.824, 2.218, 1.405, 0.527, 0.095);
  front(
    "block",
    0xffffff,
    0,
    4.86,
    2.273,
    1.34,
    0.455,
    0.031,
    typeof document === "undefined" ? "plain" : inscription("楚辞亭", "#30252b", "#f4dec0", 209),
  );
  for (const side of [-1, 1]) {
    const u = halfBay * side;
    front("column", 0x843527, u, 1.095, 2.67, 0.324, 1.96, 0.324);
    const panel =
      typeof document === "undefined"
        ? "plain"
        : verticalPanel(
            [side > 0 ? "十步之内芳草" : "六经以外文章"],
            "#8a3729",
            edition ? "#92d48d" : "#58dac5",
          );
    front("block", 0xffffff, u, 1.125, 2.826, 0.246, 1.898, 0.042, panel);
    for (const y of [1.09, 3.041]) front("column", 0xb28255, u, y, 2.67, 0.33, 0.028, 0.33);
  }
  front("coping", 0xb9b7ad, 0, 0.022, 3.994, 1.94, 0.124, 0.413, "stone");
  front("coping", 0xcecabe, 0, 0.145, 3.705, 1.94, 0.147, 0.36, "stone");
  b.add("pier", crest, x, 6.486, z, 0.322, 0.38, 0.322);
  b.add("lotus", crest, x, 6.761, z, 0.284, 0.389, 0.284);
  b.add("pier", crest, x, 7.004, z, 0.174, 0.205, 0.174);
  b.add("lotus", crest, x, 7.163, z, 0.125, 0.167, 0.125);
}
