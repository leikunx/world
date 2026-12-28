import { MathUtils } from "three";
import { apartments } from "./public-places";
import { terrainHeight } from "./relief";
import { sightBounds } from "./slope-camera";
import { archAxis, teachingPoint, teachingSite } from "./zengcuoan-plan";

const [east, south, yaw] = teachingSite;
const c = Math.cos(yaw);
const s = Math.sin(yaw);
const { floor, rise } = apartments;
const point = teachingPoint(0, 6.45);
const portal = teachingPoint(archAxis, 14.1);
const courtPost = teachingPoint(5.34, 21.9);

function box(u: number, y: number, v: number, width: number, height: number, depth: number) {
  const { x, z } = teachingPoint(u, v);
  return [x, y, z, width, height, depth, yaw] as const;
}

// Only the trailing partitions and the opening's rail belong to the
// landing volume. The door through the rear bay stays clear on each floor.
const secondFloor = floor + rise;
const classroomMid = 2 + (apartments.width / 2 - 2.22) / 4;
const classroomBack = 6.2 - Math.min(12.88, apartments.depth - 0.13);
const stairs = sightBounds([
  box(0, secondFloor + 1.84, -6.68, 4, 3.68, 0.2),
  box(0, secondFloor + 0.52, 2.646, 3.75, 1.12, 0.082),
  ...[-1, 1].flatMap((side) => [
    box(side * 2, floor + rise / 2, -1.91, 0.224, rise, 9.54),
    box(side * 2, secondFloor + rise / 2, -0.33, 0.224, rise, 6.38),
    box(side * 2, secondFloor + (2.61 + rise) / 2, -5.1, 0.2, rise - 2.61, 3.16),
    box(side * 1.856, secondFloor + rise * 0.4, -0.48, 0.085, 0.066, 6.08),
    box(side * 1.93, floor + 1.41, 2.94, 0.26, 2.82, 0.29),
    // Boards and lamps in the inner rooms protrude beyond their walls.
    box(side * classroomMid, secondFloor + 1.87, classroomBack + 0.39, 6.28, 2, 0.56),
    ...[-1, 1].flatMap((bank) =>
      [0.26, -2.78, -5.07].map((v) =>
        box(side * classroomMid + bank * 3.07, secondFloor + rise - 0.326, v, 3.41, 0.18, 0.32),
      ),
    ),
  ]),
]);
// Saved-area and full terrain can arrive after this module. Retain the
// small local camera volumes only while their three ground contacts agree.
function teachingVolumes(galleryBase: number, archBase: number, courtBase: number) {
  // The direction signs and roof edge are above the pedestrian collision
  // height but still reach into the camera's swing at the covered corner.
  const gallery = sightBounds([
    box(0, galleryBase + 3.705, 9.79, 8.83, 0.86, 0.23),
    box(0, galleryBase + 3.6, 6.32, 7.72, 1, 0.31),
    box(0, galleryBase + 4.11, 8, 45.56, 0.28, 3.5),
    box(0, galleryBase + 4.29, 8.06, 45.71, 0.14, 3.72),
    ...[-1, 1].flatMap((side) =>
      Array.from({ length: 3 }, (_, i) =>
        box(side * (3.79 + i * 3.68), galleryBase + 1.65, 8.98, 0.72, 4.84, 0.76),
      ),
    ),
  ]);

  // Use the square supports and underside of the arch. Space between the
  // supports is open and still looks through the real arch as before.
  const arch = sightBounds([
    box(archAxis, archBase + 3.96, 12.98, 7.6, 0.81, 3.96),
    ...[-1, 1].flatMap((side) => [
      box(archAxis + side * 4.36, archBase + 2.4, 12.075, 3.92, 5.4, 2.21),
      box(archAxis + side * 3.995, archBase + 2.3, 14.935, 0.63, 5.2, 0.61),
      box(archAxis + side * 3.05, archBase + 2.08, 13.99, 1.32, 4.56, 1.92),
    ]),
  ]);

  // The forecourt sign reaches into the portrait camera path.
  // Match the rendered post and panel in teaching-signs.ts, including terrain height.
  const courtyard = sightBounds([
    [courtPost.x, courtBase + 0.76, courtPost.z, 0.1, 1.46, 0.1, yaw],
    [courtPost.x, courtBase + 1.65, courtPost.z, 1.86, 0.56, 0.038, yaw + Math.PI - 0.34],
  ]);

  const colonnade = [...gallery, ...arch, ...courtyard];
  const entrance = [...gallery, ...stairs];
  const approach = [...entrance, ...arch];

  return { galleryBase, archBase, courtBase, colonnade, entrance, approach };
}
let cached: ReturnType<typeof teachingVolumes> | undefined;
function localVolumes() {
  const gallery = terrainHeight(point.x, point.z) + 0.06;
  const arch = terrainHeight(portal.x, portal.z);
  const court = terrainHeight(courtPost.x, courtPost.z);
  if (
    !cached ||
    cached.galleryBase !== gallery ||
    cached.archBase !== arch ||
    cached.courtBase !== court
  )
    cached = teachingVolumes(gallery, arch, court);
  return cached;
}
export function teachingCameraSight(x: number, z: number, footY: number, reach = 7) {
  if (x < 1104 || x > 1138 || z < -316 || z > -279 || footY > secondFloor + 0.4) return;
  const { entrance, approach, colonnade } = localVolumes();
  const dx = x - east;
  const dz = z - south;
  const u = dx * c - dz * s;
  const v = dx * s + dz * c;
  if (Math.abs(u) < 5.7 && v > -7.08 && v < 6.65) return entrance;
  const reachesArch = Math.abs(u - archAxis) < 3.5 + reach;
  if (Math.abs(u) < 7.6 && v >= 6.65 && v < 11.8) return reachesArch ? approach : entrance;
  if (reachesArch && v >= 6.65 && v < 15.1 + reach) return colonnade;
}

// A long portrait boom can swing between the space below the gallery and
// the 2F landing. Draw it in before reaching the stairwell, then let it
// extend again as the walker emerges onto either landing.
export function teachingCameraReach(
  x: number,
  z: number,
  footY: number,
  view: number,
  reach: number,
) {
  if (reach <= 2.7 || x < 1112 || x > 1122 || z < -311 || z > -294 || footY > secondFloor + 0.4)
    return reach;
  const dx = x - east;
  const dz = z - south;
  const u = dx * c - dz * s;
  const v = dx * s + dz * c;
  const across = 1 - MathUtils.smoothstep(Math.abs(u), 1.2, 2.9);
  const along = MathUtils.smoothstep(v, -5.9, -2.7) * (1 - MathUtils.smoothstep(v, 0.6, 9.1));
  const side = MathUtils.smoothstep(Math.abs(Math.sin(view + yaw)), 0.42, 0.88);
  const indoorReach = MathUtils.lerp(3.2, 2.7, side);
  return MathUtils.lerp(reach, Math.min(reach, indoorReach), along * across);
}
