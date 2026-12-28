import { revisedGround } from "./edition";
import { line, type Wing } from "./site";

// Where a path actually touches the footprint, align the opening with that
// node. The neighbouring eaves and window spacing are estimates. Nothing
// in the path data tells us where an internal stair or a bedroom is.
const entries: Record<string, { way: number; node: number; bays: number }> = {
  学生宿舍北楼: { way: 470178185, node: 4, bays: 24 },
  学生宿舍中楼: { way: 470178231, node: 2, bays: 20 },
  学生宿舍南楼: { way: 470178233, node: 1, bays: 17 },
  教师公寓: { way: 470178235, node: 1, bays: 9 },
};

export const residenceCeiling = 3.135;
export const residenceStorey = 3.33;
export const dormBays = (name: string) => entries[name]!.bays;

export function residence(wing: Wing, recess: number) {
  const [name, x, z, width, depth] = wing;
  const { way, node, bays } = entries[name]!;
  const [pathX, pathZ] = line(way)[node]!;
  const left = x - width / 2,
    right = x + width / 2;
  const pitch = width / bays;
  const narrow = depth < 12;
  const west = way === 470178185;
  const court = z - depth / 2 + recess;
  const rear = z + depth / 2 - (narrow ? 0 : recess);
  const axis = narrow ? court + 1.25 : z;
  const half = narrow ? 1.25 : 1.39;
  const opening = 1.43;
  // The west photos show an inset door, brick cheeks and stone-faced outer piers.
  // Keep the first 0.4 m of the recess inside the thinner existing flank wall.
  const westEntry =
    west && revisedGround ? { depth: 0.4, mouth: opening + 0.45, pier: 0.43 } : undefined;
  const entryBay = west ? -1 : Math.floor((pathX - left) / pitch);
  const door = west ? pathZ : left + (entryBay + 0.5) * pitch;
  // The middle hall opens onto the existing overhead link to the south
  // residence. The passage is a model assumption; no bedroom is opened.
  const returnBay = name === "学生宿舍中楼" ? Math.floor((124 - left) / pitch) : -1;
  const through = returnBay < 0 ? undefined : left + (returnBay + 0.5) * pitch;
  const walls: { x: number; z: number; w: number; d: number; face?: number }[] = [];
  function wall(l: number, r: number, a: number, b: number, face?: number) {
    if (r > l && b > a) walls.push({ x: (r + l) / 2, z: (b + a) / 2, w: r - l, d: b - a, face });
  }
  if (west) {
    // A turn under the west gable leads from the covered walk into the
    // double-loaded passage. Leave the two flanking room bands solid.
    wall(left, right, court, axis - half, 1);
    wall(left + pitch * 1.45, right, axis + half, rear, -1);
    const jamb = left + (westEntry?.depth ?? 0);
    wall(jamb, left + pitch * 1.45, door + opening, rear);
    wall(jamb, left + 0.48, court, door - opening);
    if (westEntry) {
      wall(left, jamb, door + westEntry.mouth, rear);
      wall(left, jamb, court, door - westEntry.mouth);
    }
  } else {
    if (!narrow)
      for (const [a, b] of [
        [left, door - opening],
        [door + opening, right],
      ] as const)
        wall(a, b, court, axis - half, 1);
    // South block and staff building have room for a single band only.
    if (through === undefined) wall(left, right, axis + half, rear, -1);
    else {
      wall(left, through - opening, axis + half, rear, -1);
      wall(through + opening, right, axis + half, rear, -1);
    }
    wall(left, left + 0.49, court, axis + half);
  }
  wall(right - 0.49, right, court, axis + half);
  if (narrow)
    for (const [a, b] of [
      [left, door - opening],
      [door + opening, right],
    ] as const)
      wall(a, b, court, court + 0.18);
  return {
    name,
    left,
    right,
    z,
    width,
    axis,
    pitch,
    bays,
    court,
    rear,
    half,
    narrow,
    west,
    westEntry,
    door,
    opening,
    returnBay,
    through,
    // Recess the sliding frame behind the outer face of the gallery wall.
    returnZ: rear - 0.12,
    entryBay,
    walls,
  };
}
export type Residence = ReturnType<typeof residence>;
