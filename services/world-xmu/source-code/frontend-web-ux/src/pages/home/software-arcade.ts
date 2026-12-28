import { DoubleSide, MeshPhongMaterial, PlaneGeometry } from "three";
import type { Campus } from "./campus";
import { GradedPaving, footing } from "./graded-paving";
import { frameAt } from "./lot-kit";
import { terrainHeight } from "./relief";
import { softwareArcadeDetails } from "./software-arcade-details";

// This is the game lot and its provisional exterior bay. The park photos
// support the white columns and recessed glazing at the short end.
export const softwareArcade = {
  x: 1014,
  z: 380,
  yaw: -0.092,
  width: 22,
  depth: 87,
  floors: 3,
  back: 39.6,
  returnWall: -7.4,
  returnStart: 34.3,
  ceiling: 3.45,
};
export const softwareArcadePoint = frameAt(softwareArcade.x, softwareArcade.z, softwareArcade.yaw);

const white = "#eceae1";
const metal = "#838e89";
const paving = "#b8aea1";
const pane = new PlaneGeometry();
pane.userData.finish = new MeshPhongMaterial({
  transparent: true,
  opacity: 0.42,
  depthWrite: false,
  side: DoubleSide,
  forceSinglePass: true,
  specular: "#c6d8d6",
  shininess: 56,
});

function glazing(c: Campus, u: number, v: number, length: number, rotation: number) {
  const bays = Math.round(length / 1.62);
  const width = length / bays;
  const du = Math.cos(rotation);
  const dv = -Math.sin(rotation);
  const floor = (offset: number) => {
    const point = c.project(u + offset * du, v + offset * dv);
    return terrainHeight(point.x, point.z) - c.base!;
  };
  for (let i = 0; i < bays; i++) {
    const offset = (i + 0.5) * width - length / 2;
    const x = u + offset * du;
    const z = v + offset * dv;
    // Extend the sill to each edge of the sloping exterior pavement.
    const a = floor(offset - width / 2);
    const b = floor(offset + width / 2);
    const sill = Math.max(a, b) + 0.115;
    const bottom = Math.min(a, b) - 0.05;
    c.box(x, (sill + bottom) / 2, z, width, sill - bottom, 0.13, "#909b94", rotation);
    c.add(pane, x, (sill + 3.12) / 2, z, width - 0.055, 3.12 - sill, 1, "#a8c1ba", rotation);
    c.box(x, sill + 1.36, z, width, 0.055, 0.09, metal, rotation);
    c.box(x, sill, z, width, 0.056, 0.09, metal, rotation);
  }
  for (let i = 0; i <= bays; i++) {
    const offset = i * width - length / 2;
    const x = u + offset * du;
    const z = v + offset * dv;
    const y = floor(offset);
    c.box(x, (3.18 + y) / 2, z, 0.075, 3.18 - y, 0.14, metal, rotation);
  }
  c.box(u, 3.28, v, length, 0.33, 0.18, "#53625e", rotation);
}

function column(c: Campus, u: number, v: number) {
  const { ceiling } = softwareArcade;
  c.support(u, ceiling / 2, v, 0.64, ceiling, 0.66, white);
  c.solid(u, v, 0.64, 0.66, ceiling, true, c.base! + ceiling);
}

function exteriorFloor(c: Campus) {
  const { back, returnStart, returnWall } = softwareArcade;
  const surface = new GradedPaving(c);
  surface.box(0, 0.032, (back + 47.5) / 2, 23.4, 0.012, 47.5 - back, paving);
  // The short side apron follows the existing descent into the south apron.
  surface.box(
    (-14.25 + returnWall) / 2,
    0.032,
    (returnStart + back) / 2,
    14.25 + returnWall,
    0.012,
    back - returnStart,
    paving,
  );
  surface.box(
    (-14.25 - 11.7) / 2,
    0.032,
    (back + 45.25) / 2,
    14.25 - 11.7,
    0.012,
    45.25 - back,
    paving,
  );
  for (const v of [41.85, 44.1, 46.35]) {
    surface.box(0, 0.04, v, 23.39, 0, 0.032, "#9f988d");
  }
  surface.finish();

  const railU = -14.13;
  const railStart = 34.54;
  const railEnd = 38.75;
  const at = (v: number) => {
    const point = c.project(railU, v);
    return terrainHeight(point.x, point.z) - c.base!;
  };
  const a = at(railStart);
  const b = at(railEnd);
  for (const v of [railStart, 36.65, railEnd]) {
    c.box(railU, at(v) + 0.485, v, 0.082, 0.92, 0.082, metal);
  }
  for (const y of [0.46, 0.93]) {
    c.box(
      railU,
      (a + b) / 2 + y,
      (railStart + railEnd) / 2,
      0.072,
      0.07,
      Math.hypot(railEnd - railStart, a - b),
      metal,
      0,
      0,
      Math.atan2(a - b, railEnd - railStart),
    );
  }
  c.solid(railU, (railStart + railEnd) / 2, 0.1, railEnd - railStart, 0.94, true);
}

export function buildSoftwareArcade(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const { x, z, yaw, width, depth, floors, back, returnStart, returnWall, ceiling } =
    softwareArcade;
  const old = { lot: c.lot, base: c.base, ox: c.ox, oz: c.oz, axis: c.axis, rooftop: c.rooftop };
  const halfWidth = width / 2;
  const front = depth / 2;
  const story = 3.55;
  const roof = floors * story;
  const height = roof + 0.58;
  const base = terrainHeight(x, z);
  c.lot = "";
  c.rooftop = false;
  c.place(x, z, yaw);
  c.base = base;

  // Keep the former upper block solid for flying and the covered exterior
  // walk clear underneath. The two lower sections meet the glazing planes.
  c.solid(0, 0, width, depth, height, true, base + height);
  c.game.obstacles.at(-1)!.wallBottom = base + ceiling;
  const core = [
    [0, (returnStart - front) / 2, width, returnStart + front],
    [
      (returnWall + halfWidth) / 2,
      (back + returnStart) / 2,
      halfWidth - returnWall,
      back - returnStart,
    ],
  ] as const;
  for (const [u, v, span, run] of core) {
    c.solid(u, v, span, run, height, true);
    const point = c.project(u, v);
    c.place(point.x, point.z, yaw);
    footing(c, span, run, base, 0.3);
    c.place(x, z, yaw);
    if (c.scene.userData.localSurvey) {
      c.box(u, (ceiling - 0.8) / 2, v, span, ceiling + 0.8, run, "#6d8589");
    }
  }

  // The saved-position frame only needs the upper silhouette until the
  // original detailed model finishes loading.
  if (c.scene.userData.localSurvey) {
    c.box(0, (ceiling + roof) / 2, 0, width, roof - ceiling, depth, "#6d8589");
    for (const y of [story + 0.42, 2 * story + 0.42, roof + 0.14]) {
      c.box(0, y, 0, width + 0.6, 0.38, depth + 0.6, white);
    }
  }

  c.box(0, ceiling + 0.1, (front + back) / 2, width + 0.12, 0.2, front - back, white);
  c.box(
    (returnWall - halfWidth) / 2,
    ceiling + 0.1,
    (back + returnStart) / 2,
    halfWidth + returnWall,
    0.2,
    back - returnStart,
    white,
  );
  for (const u of [-10.7, -5.48, 0, 5.5, 10.7]) column(c, u, 43.15);
  for (const v of [35.03, 39.05]) column(c, -10.7, v);
  glazing(c, (halfWidth + returnWall) / 2, back, halfWidth - returnWall, 0);
  glazing(c, returnWall, (back + returnStart) / 2, back - returnStart, -Math.PI / 2);
  glazing(c, (-halfWidth + returnWall) / 2, returnStart, halfWidth + returnWall, 0);
  exteriorFloor(c);
  softwareArcadeDetails(c);
  c.lot = old.lot;
  c.rooftop = old.rooftop;
  c.base = old.base;
  c.place(old.ox, old.oz, old.axis);
}
