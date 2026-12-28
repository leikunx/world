import { enamel, painted, galleryDoor, utilityGallery } from "./apartment-details";
import { BoxGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { WallPen } from "./wall-geometry";
import { distantShapes } from "./detail-shapes";
import { haiyunSixLintel } from "./haiyun-six";

const white = "#eceee9",
  glazing = "#385769";
// Share the slats and pickets as complete Blender modules. Their depth
// stays constant when adapting the span to the opening.
const pickets = mergeGeometries(
  Array.from({ length: 19 }, (_, i) =>
    new BoxGeometry(0.009, 1, 0.029).translate((i - 9) / 19, 0, 0),
  ),
);
const blades = mergeGeometries(
  Array.from({ length: 30 }, (_, i) =>
    new BoxGeometry(1, 0.035, 0.122).rotateX(0.48).translate(0, (i - 14.5) * 0.093, 0),
  ),
);
pickets.userData.finish = blades.userData.finish = enamel;
// The facade in 043 has a side-hung door, transom and a shorter
// adjacent window. One mesh retains all the mullions of an opening.
const aluminum = mergeGeometries([
  ...[-0.49, -0.11, 0.49].map((u) => new BoxGeometry(0.025, 1, 0.06).translate(u, 0, 0)),
  ...[-0.491, 0.307, 0.491].map((v) => new BoxGeometry(1, 0.018, 0.064).translate(0, v, 0)),
  new BoxGeometry(0.61, 0.022, 0.065).translate(0.19, -0.145, 0),
]);
aluminum.userData.finish = enamel;
distantShapes.set(aluminum, new BoxGeometry(0.025, 1, 0.058).translate(-0.11, 0, 0));
distantShapes.set(pickets, new BoxGeometry(1, 0.095, 0.054));
distantShapes.set(blades, new BoxGeometry(1, 2.75, 0.064));

// 海韵学生住宿楼群/01.jpg shows seven ventilation stacks, each between
// paired balconies. The corridor on the unseen side is an estimate.
export function haiyunBalconies(c: WallPen, w: number, d: number, story: number, court = false) {
  const floors = 7,
    h = floors * story,
    front = d / 2 + (court ? 0 : 0.72),
    back = 1.96 - front;
  const rail = "#2a313a",
    slate = "#586479",
    pier = 0.19;
  const bay = (w - pier) / (15 + 7 * 0.49);
  painted(c, 0, h / 2 - 0.45, 0, w, h + 0.9, -back * 2, "#e5e0d5");
  if (court) {
    c.support(0, 0.13, 0, w, 0.51, d, "#757b80");
    c.rooftop = true;
  } else c.box(0, 0.16, 0, w + 0.15, 0.44, front * 2 + 0.04, "#6b727b");
  painted(c, 0, h + 0.12, 0, w + 0.06, 0.3, front * 2 + 0.04, white);
  if (court) c.rooftop = false;
  for (const sign of [-1, 1]) {
    painted(c, sign * (w / 2 - 0.16), h / 2, 0, 0.34, h + 0.56, front * 2, white);
    for (let level = 1; level < floors; level++)
      painted(c, sign * (w / 2 + 0.014), level * story, 0, 0.016, 0.029, front * 2, "#a2a7a7");
  }
  for (let level = 0; level < floors; level++) {
    const y = level * story;
    for (const sign of [-1, 1]) painted(c, 0, y + 0.06, sign * (front - 1), w, 0.4, 2.03, white);
    let left = (-w + pier) / 2;
    for (let i = 0; i < 22; i++) {
      const shaft = i % 3 === 2;
      const pitch = shaft ? bay * 0.49 : bay;
      const x = left + pitch / 2,
        clear = pitch - pier;
      if (i > 0) painted(c, left, y + story / 2, front - 1, pier, story - 0.12, 2, white);
      if (!court) c.add(pickets, x, y + 0.74, -front + 0.12, pitch, 0.96, 1, rail);
      left += pitch;
      if (shaft) {
        painted(c, x, y + 1.66, front - 0.23, clear, 2.83, 0.15, "#1f252c");
        c.add(blades, x, y + 1.66, front - 0.09, clear, 1, 1, "#414b56");
        // Painted returns are recessed, never applied over the white grid.
        painted(
          c,
          left + pier / 2,
          y + 1.66,
          front - 1,
          0.018,
          2.78,
          1.84,
          (i + level * 2) % 5 < 2 ? "#57af64" : "#617181",
        );
        continue;
      }
      c.box(x, y + 1.48, -back + 0.05, clear * 0.74, 2.39, 0.17, glazing);
      if (court) {
        c.add(aluminum, x, y + 1.48, -back + 0.156, clear * 0.74, 2.39, 1, "#ecebe1");
        painted(c, x + clear * 0.139, y + 0.697, -back + 0.153, clear * 0.436, 0.79, 0.058, white);
      }
      painted(c, x, y + 2.69, front - 0.8, clear, 0.032, 0.035, "#868888");
      c.box(x, y + 1.55, back - 0.05, 1.04, 2.42, 0.16, "#404647");
      if (court && level > 0) galleryDoor(c, x, y, back);
      if (level === 0) {
        c.box(x, 0.72, front - 0.11, clear, 1.08, 0.18, slate);
        c.add(pickets, x, 2.16, front - 0.13, clear, 1.81, 1, "#989f9b");
      } else {
        painted(c, x, y + 1.22, front - 0.1, clear, 0.065, 0.08, rail);
        if (level === floors - 1) painted(c, x, y + 0.66, front - 0.1, clear, 0.85, 0.15, slate);
        else {
          c.add(pickets, x, y + 0.74, front - 0.1, clear, 0.96, 1, rail);
          for (const yy of [0.37, 1.11])
            painted(c, x, y + yy, front - 0.1, clear, 0.034, 0.047, rail);
        }
      }
      painted(c, x - pitch / 2, y + 1.58, -front + 0.15, pier, story, 0.31, white);
    }
    if (court && level > 0) utilityGallery(c, w, front, y);
    if (!court) painted(c, 0, y + 1.22, -front + 0.12, w, 0.07, 0.08, rail);
  }
  if (!court) {
    // The raised number plate and entrance canopy are separate fixtures.
    // Fit this head trim to the top of the recessed door frame.
    const { y, setback, width, height, depth } = haiyunSixLintel;
    painted(c, 0, y, d / 2 + setback, width, height, depth, white);
  } else {
    // The number plate faces the inner gallery. Return its lintel to
    // the building, leaving the public-facing balcony wall uninterrupted.
    painted(c, 0, 3.43, -front + 0.05, 4.7, 0.19, 3.52, white);
    painted(c, 0, 1.51, -front + 0.38, 3.25, 2.86, 0.2, "#2f4852");
    for (const u of [-1.57, 0, 1.57])
      painted(c, u, 1.53, -front + 0.24, 0.095, 2.79, 0.12, "#b6beb9");
  }
}
