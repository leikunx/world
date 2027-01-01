import { map, span, type Outline } from "./geography";
import { libraryFrame, libraryLocal, libraryPoint } from "./library-frame";
import { completeGrid } from "./heightmap";
import { terrainHeight } from "./relief";

export const libraryId = 409154036;
// The graded Blender lot uses its footprint centre. The axis of the entrance
// is offset from that centre, and the road below is over two metres lower.
export const library = {
  ...libraryFrame,
  get base(): number {
    return libraryProfile().base;
  },
  opening: 3.5 * libraryFrame.scale,
  upper: { count: 13, first: 9.62 + 0.57 / 2, run: 0.51, rise: 0.158 },
  lower: { count: 12, first: 12.64, halfWidth: 10.4 * libraryFrame.scale },
};
const { upper, lower } = library;

// The opening gate uses a provisional height grid. Sample the library only
// after the district survey arrives, then share the profile with movement.
let profile: ReturnType<typeof measure> | undefined;
export function libraryProfile() {
  if (!completeGrid) throw Error("Library needs the district survey");
  return (profile ??= measure());
}

function measure() {
  const footprint = map.buildings.find(([id]) => id === libraryId)![2];
  const centre = span(footprint);
  const base = terrainHeight(centre.x, centre.z);
  // The apron slopes across the flight. Start above its highest paver so
  // even the uphill end of the first tread remains visible and walkable.
  const first =
    Math.max(
      ...[-1, -0.5, 0, 0.5, 1].map((s) => {
        const p = libraryPoint(s * lower.halfWidth, lower.first);
        return terrainHeight(p.x, p.z);
      }),
    ) + 0.05;
  const run = (lower.first - upper.first) / lower.count;
  const rise = (base - first) / (lower.count - 1);

  // Existing treads overlap by 6 cm. The front edge of the next box sets the
  // actual riser. The lower flight continues from the road to their underside.
  const steps = [
    ...Array.from({ length: lower.count }, (_, i) => ({
      front: lower.first - i * run,
      run,
      top: (i + 1 - lower.count) * rise,
      halfWidth: lower.halfWidth,
    })),
    ...Array.from({ length: upper.count }, (_, i) => ({
      front: upper.first - i * upper.run,
      run: upper.run,
      top: (i + 1) * upper.rise,
      halfWidth: library.halfWidth,
    })),
  ];
  return { base, steps };
}

export function libraryHeight(px: number, pz: number, smooth = false) {
  if (Math.abs(px - library.x) > 18 || Math.abs(pz - library.z) > 18) return;
  const { u: across, v } = libraryLocal(px, pz);
  const u = Math.abs(across);
  if (u > library.halfWidth || v > lower.first || v < -library.door) return;
  if (v > upper.first && u > lower.halfWidth) return;
  if (!completeGrid) return;
  const { base, steps } = libraryProfile();
  const landing = steps.at(-1)!.front - 0.57;
  if (v < landing) return base + 2;
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i]!;
    if (!(v <= step.front)) continue;
    if (!smooth) return base + step.top;
    const previous = steps[i - 1];
    const next = steps[i + 1];
    // Enter from the road at this point across the width of the lower flight.
    // Its narrower sides also leave some of the upper flight exposed to grade.
    const edge = libraryPoint(across, step.front);
    const bottom =
      previous && u <= previous.halfWidth ? base + previous.top : terrainHeight(edge.x, edge.z);
    const amount = (step.front - v) / (step.front - (next?.front ?? landing));
    return bottom + (base + (next ? step.top : 2) - bottom) * amount;
  }
}

// The survey includes the old projecting entrance on the south lawn.
// Keep the north boundary of 409154036. Follow the actual west wing,
// window ledge, angled return and tower plinth up to the east doors.
export function libraryWalls(outline: Outline): Outline {
  const { opening, door, scale } = library;
  const point = (u: number, v: number): [number, number] => {
    const { x, z } = libraryPoint(u, v);
    return [x, z];
  };
  const south = -448 - 5.43 + 0.37 / 2;
  const side = -42.8 / 2;
  const join = (south - libraryPoint(side, 0).z) / Math.cos(library.yaw);
  const tower = -(23.63 + 14.43 / 2) * scale;
  const back = -4.5 - 17.58 / 2;
  const front = -4.5 + 17.58 / 2;
  return [
    outline[0]!,
    [-899.8, -432.23],
    [-874.97, -432.23],
    [-874.97, south],
    point(side, join),
    point(side, back),
    point(tower, back),
    point(tower, front),
    point(-opening, 4.2),
    point(-opening, -door),
    point(opening, -door),
    point(opening, 4.2),
    ...outline.slice(5),
  ];
}

export function onLibrarySteps(x: number, z: number, pad: number) {
  const { u, v } = libraryLocal(x, z);
  return Math.abs(u) < library.halfWidth + pad && v > -pad && v < lower.first + pad;
}

// Wall sliding must follow the diagonal glass rather than the world axes.
// A save inside the old south recess now belongs on the nearest open path.
export function libraryObstacle(footprint: Outline, height: number) {
  const outline = libraryWalls(footprint);
  return { ...span(outline), height, outline, wall: true, newFootprint: true };
}
