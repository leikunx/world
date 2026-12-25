import {
  BoxGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Shape,
  LatheGeometry,
  MeshLambertMaterial,
  Vector2,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { WallPen } from "./wall-geometry";
import { distantShapes } from "./detail-shapes";

// Plates 043 and 046 show painted plasterwork and slim, continuous
// metal pipes. Keep the public stone finish on the existing base courses.
export const enamel = new MeshLambertMaterial();
export const enameledBox = new BoxGeometry();
enameledBox.userData.finish = enamel;

export function painted(c: WallPen, ...args: Parameters<WallPen["box"]>) {
  c.add(enameledBox, ...args);
}

const white = "#eae8dd";
// The round opening in the end wall belongs to haiyun-gables.glb.
// 044 also shows an arcade running along the *long* side under the roof.
const section = new Shape();
section.moveTo(-0.5, 1.46);
section.lineTo(-0.5, 0);
section.lineTo(-0.443, 0);
section.bezierCurveTo(-0.417, 0.62, -0.22, 1.13, 0, 1.23);
section.bezierCurveTo(0.22, 1.13, 0.417, 0.62, 0.443, 0);
section.lineTo(0.5, 0);
section.lineTo(0.5, 1.46);
section.closePath();
const archSpandrel = new ExtrudeGeometry(section, {
  steps: 1,
  depth: 0.28,
  curveSegments: 10,
  bevelEnabled: false,
});
archSpandrel.userData.finish = enamel;
distantShapes.set(archSpandrel, new BoxGeometry(1, 0.24, 0.25).translate(0, 1.34, 0.13));
// The neighbouring red roof in 044 has a continuous ridge running
// right to the firewalls. Use the same two slopes for landing and drawing.
function gabledRoof(c: WallPen, w: number, d: number) {
  const run = d / 2 + 0.95;
  const rise = 2.22;
  const angle = Math.atan2(rise, run);
  const eaves = 19.82;
  const was = c.rooftop;
  c.rooftop = true;
  for (const s of [-1, 1]) {
    c.box(
      0,
      eaves + rise / 2,
      (s * run) / 2,
      w + 0.06,
      0.19,
      Math.hypot(run, rise),
      "#bb6244",
      0,
      0,
      s * angle,
    );
    // A recessed closure remains visible in the sandbox and when the
    // high-detail vent and cap are out of range.
    for (let k = 0; k < 8; k++)
      c.box(
        s * (w / 2 - 0.26),
        19.85 + (k + 0.5) * 0.275,
        0,
        0.34,
        0.29,
        2 * run * (1 - (k + 1) / 8.5),
        white,
      );
  }
  c.box(0, 22.08, 0, w + 0.22, 0.22, 0.43, "#893b29");
  c.rooftop = was;
  for (const s of [-1, 1]) {
    c.box(0, 19.75, s * (run - 0.08), w + 0.22, 0.16, 0.25, "#a45137");
    c.box(0, 19.56, s * (run - 0.22), w + 0.24, 0.21, 0.36, white);
  }
}
export function upperArcade(c: WallPen, width: number, depth: number) {
  gabledRoof(c, width, depth);
  const count = Math.round(width / 3.52);
  const pitch = width / count;
  for (const sign of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const at = (i + 0.5 - count * 0.5) * pitch;
      c.add(
        archSpandrel,
        at,
        17.88,
        sign * (depth / 2 + 0.68),
        pitch,
        1,
        1,
        white,
        sign < 0 ? Math.PI : 0,
      );
      c.box(at, 17.12, sign * (depth / 2 + 0.871), pitch - 0.42, 0.135, 0.2, "#c4c4b7");
    }
  }
}

// 046 records an open-sided gallery. Keep the balusters, rail and
// head pipes separate from the door bays. One repeated pair per bay.
// Broad foot, rounded belly, small collar below the rectangular cap.
// The near mesh is one module across the whole bay. Distant shots
// resolve only the thickness of the balustrade.
const lathe = new LatheGeometry(
  [
    new Vector2(0.061, -0.193),
    new Vector2(0.039, -0.163),
    new Vector2(0.064, -0.117),
    new Vector2(0.06, -0.063),
    new Vector2(0.033, 0.123),
    new Vector2(0.045, 0.145),
    new Vector2(0.032, 0.174),
    new Vector2(0.053, 0.193),
  ],
  6,
);
const posts = mergeGeometries(
  Array.from({ length: 13 }, (_, i) => {
    const x = (i - 6) / 13;
    return mergeGeometries([
      lathe.clone().scale(0.37, 1, 1).translate(x, 0, 0),
      new BoxGeometry(0.054, 0.065, 0.124).translate(x, 0.222, 0),
      new BoxGeometry(0.055, 0.072, 0.141).translate(x, -0.217, 0),
    ]);
  }),
);
distantShapes.set(posts, new BoxGeometry(1, 0.32, 0.133));
const conduit = new CylinderGeometry(1, 1, 1, 10).rotateZ(Math.PI / 2);
const fastener = mergeGeometries([
  new BoxGeometry(0.045, 0.077, 1.16),
  ...[-1, 1].map((s) => new BoxGeometry(0.036, 0.33, 0.051).translate(0, 0.166, 0.535 * s)),
]);
const sash = mergeGeometries([
  ...[-0.3, 0, 0.3].map((x) => new BoxGeometry(0.027, 0.435, 0.046).translate(x, 0, 0)),
  new BoxGeometry(0.94, 0.038, 0.041).translate(0, 0, 0),
]);
for (const shape of [posts, conduit, fastener, sash]) shape.userData.finish = enamel;
// Straight grout joints turn with the building. The threshold band is
// perpendicular to the handrail, as seen at the landing in 046.
const joints = mergeGeometries([
  ...[-2, -1, 0, 1, 2].map((n) => new BoxGeometry(0.0027, 0.004, 1.64).translate(n / 6, 0, 0)),
  ...[-0.273, 0.273].map((z) => new BoxGeometry(1, 0.004, 0.008).translate(0, 0, z)),
]);
joints.userData.finish = enamel;
distantShapes.set(joints, new BoxGeometry(1, 0.001, 0.005));
export function utilityGallery(c: WallPen, w: number, front: number, y: number) {
  const v = -front + 0.114;
  painted(c, 0, y + 0.31, v, w, 0.21, 0.2, white);
  painted(c, 0, y + 1.064, v, w, 0.277, 0.189, white);
  painted(c, 0, y + 1.23, v, w, 0.074, 0.234, "#b7b9af");
  const count = Math.ceil(w / 2.98);
  const pitch = w / count;
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5 - count * 0.5) * pitch;
    c.add(posts, x, y + 0.668, v, pitch - 0.16, 1, 1, white);
    painted(c, x - 0.5 * pitch, y + 0.68, v, 0.181, 0.608, 0.184, white);
    // A pair of utility pipes, a tray and short wall brackets.
    c.add(joints, x, y + 0.262, v + 0.92, pitch, 1, 1, "#aaa79e");
    c.add(fastener, x, y + 2.704, v + 1.104, 1, 1, 1, "#67655c");
    painted(c, x, y + 0.266, v + 0.86, 0.15, 0.027, 1.72, "#86857d");
  }
  painted(c, 0, y + 2.856, v + 1.22, w, 0.149, 0.28, "#b7ac95");
  c.add(conduit, 0, y + 2.823, v + 1.516, w, 0.077, 0.077, "#a4a598");
  c.add(conduit, 0, y + 2.789, v + 0.828, w, 0.041, 0.041, "#d0c8b5");
  painted(c, 0, y + 2.77, v + 1.223, w, 0.035, 0.214, "#797769");
  painted(c, 0, y + 0.293, v + 1.699, w, 0.18, 0.065, "#807d70");
}

export function galleryDoor(c: WallPen, x: number, y: number, back: number) {
  const face = back - 0.141;
  painted(c, x, y + 1.43, face, 1.01, 2.31, 0.082, "#ddd0b1");
  painted(c, x, y + 2.314, face - 0.049, 0.94, 0.435, 0.033, "#3d504b");
  c.add(sash, x, y + 2.314, face - 0.079, 1, 1, 1, "#a29075");
  painted(c, x + 0.354, y + 1.256, face - 0.096, 0.155, 0.039, 0.064, "#76796d");
  painted(c, x + 0.68, y + 2.03, face - 0.127, 0.225, 0.573, 0.239, "#949789");
  painted(c, x + 0.68, y + 2.02, face - 0.251, 0.162, 0.383, 0.043, "#b8c5b3");
}
