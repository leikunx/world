import { chengdeBank } from "./chengde-bank";
import { revisedGround } from "./edition";
import { bridge, offset, type Frame } from "./fixtures";
import { type Builder, facade, pi } from "./kit";
import { parapetTop, waterfront } from "./lake-plan";
import { pond, seeded, type Point } from "./site";

// Short, plain stone panels line the school side. Their cap is lower than
// the carved bridge railing and a strip of daylight shows below each panel.
function shoreWall(b: Builder, preview: boolean) {
  for (const [i, { frame, length, panels }] of waterfront.entries()) {
    const f = facade(b, ...frame);
    if (preview) {
      f("block", 0xc8c6be, 0, 0, 0, length, 0.913, 0.25);
      continue;
    }
    const bay = length / panels;
    f("block", 0xafada6, 0, -0.053, 0, length + 0.04, 0.43, 0.285, "stone");
    f("coping", 0xd9d6cc, 0, 0.835, 0, length + 0.04, 0.078, 0.198, "stone");
    for (let j = i === 0 ? 0 : 1; j <= panels; j++) {
      const u = j * bay - length / 2;
      f("pillar", 0xc4c3bb, u, 0.288, 0, 0.191, 0.643, 0.191, "stone");
      f("column", 0xb9b6ad, u, 0.931, 0, 0.169, parapetTop - 0.931, 0.169);
      if (j === 0) continue;
      f("block", 0xc9c7c0, u - bay / 2, 0.461, 0, bay - 0.17, 0.378, 0.112);
      f("rail", 0xdbd8ce, u - bay / 2, 0.45, 0, bay - 0.178, 0.395, 0.165);
    }
  }
}

// The surveyed east wall lies on the pond perimeter. Stop at the library
// corner before the shoreline turns past its north face.
const libraryWallEdge = 18;
const libraryWallEndZ = -94.6;
const wallStone = [0x92989b, 0x9da1a0, 0x9e9c93, 0x8e969a, 0xa9a497];

function libraryWallFoot(b: Builder, south: Point, bend: Point) {
  const dz = libraryWallEndZ - south[1];
  const dx = ((bend[0] - south[0]) * dz) / (bend[1] - south[1]);
  const length = Math.hypot(dx, dz);
  const frame: Frame = [south[0] + dx / 2, south[1] + dz / 2, -Math.atan2(dz, dx)];
  const f = facade(b, ...frame);
  const bottom = -0.12;
  const top = 1.49;
  // The mortar backing and the dressed stones overlap the existing water
  // surface by a few centimetres, under the masonry cap on the building.
  f("block", 0x827c72, 0, bottom, -0.157, length, top - bottom, 0.34);

  const r = seeded(4004);
  const courses = 7;
  const rise = (top - bottom) / courses;
  const count = Math.round(length / 0.58);
  const pitch = length / count;
  const left = -length / 2;
  for (let row = 0; row < courses; row++) {
    const y = bottom + (row + 0.5) * rise;
    let start = left;
    for (let i = 1; i <= count; i++) {
      const jitter = (r() - 0.5) * 0.26;
      const end = i === count ? -left : left + (i - (row % 2) * 0.46 + jitter) * pitch;
      const color = wallStone[Math.floor(r() * wallStone.length)]!;
      const relief = r() * 0.02;
      const depth = 0.032 + relief;
      const [x, z] = offset(frame, (start + end) / 2, 0.017 + relief / 2);
      // Turn the bevel toward the water to show the dressed face of the block.
      b.add(
        "coping",
        color,
        x,
        y - depth / 2,
        z,
        end - start - 0.014,
        depth,
        rise - 0.012,
        frame[2],
        "flagstone",
        pi / 2,
      );
      start = end;
    }
  }
  return [south[0] + dx, libraryWallEndZ] as const;
}

// The southern edge is visible down the east side of the library while the
// lake itself is still loading. Keep the same shoreline in both views. Advance
// the seed even for hidden segments, including reeds omitted on phones.
export function bank(b: Builder, approachOnly = false) {
  shoreWall(b, approachOnly);
  chengdeBank(b);
  const r = seeded(852);
  for (let i = 1; i < pond.length; i++) {
    const a = pond[i - 1]!,
      q = pond[i]!;
    const visible = !approachOnly || Math.max(a[1], q[1]) >= -92;
    const libraryWall = revisedGround && i === libraryWallEdge;
    if (visible) {
      const start = libraryWall ? libraryWallFoot(b, a, q) : a;
      b.path(0x989781, start, q, 0.47, 0.176, 0.27, "stone");
    }
    if (Math.abs(q[1] - bridge.z) < 3 || Math.abs(a[1] - bridge.z) < 3) continue;
    const alongWall = waterfront.some((section) => section.index === i);
    const count = Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1]) / 0.84);
    for (let k = 0; k < count; k++) {
      const t = k / count;
      const x = q[0] + (a[0] - q[0]) * t,
        z = q[1] + (a[1] - q[1]) * t;
      const color = r() > 0.5 ? 0xbab49e : 0x949788;
      const w = 0.65 + r() * 0.64,
        h = 0.46 + r() * 0.44,
        d = 0.65 + r() * 0.54,
        angle = r() * pi;
      const atLibraryCorner = revisedGround && i === libraryWallEdge - 1 && k === 0;
      const natural =
        visible && !libraryWall && !atLibraryCorner && (!alongWall || z > bridge.z + 2.71);
      if (natural) b.add("plinth", color, x, -0.21, z, w, h, d, angle, "stone");
      for (let n = 0; n < 5; n++) {
        const dx = r() - 0.5,
          y = 0.39 + r() * 0.64,
          dz = r() - 0.5;
        if (natural && !b.low) b.beam("branch", 0x7b914b, [x, 0.12, z], [x + dx, y, z + dz], 0.045);
      }
    }
  }
  return r;
}
