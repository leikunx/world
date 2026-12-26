import { laterBend } from "./edition";
import type { Builder } from "./kit";
import { galleryShade, lechengCourtSide } from "./school-gallery-shade";
import { eastLink, levelY, projects, wall, type School } from "./school-plan";

// 044, 045, 054. The tiled slope ends at the classrooms. A separate flat
// course over the walk leaves daylight between the colonnade and the ridge.
export function courtFace(p: School) {
  return p.name === "成德楼北翼" && laterBend ? 1 : lechengCourtSide(p);
}

export function insetRoof(p: School) {
  const side = courtFace(p);
  const start = side < 0 ? p.front - wall + 0.36 : p.face;
  const end = side > 0 ? p.back + wall - 0.36 : p.rear;
  return { z: (start + end) / 2, depth: end - start };
}

const plaster = 0xf3f1e9,
  fascia = 0xbcbcb4,
  cap = 0x828486;

// A complete span is either roofed or spanned by spaced ribs. No opaque
// plate behind the gaps. The underside is visible from the courtyard.
function ribs(b: Builder, a: number, end: number, y: number, z: number, d: number, count: number) {
  for (let i = 0; i <= count; i++)
    b.box(plaster, a + ((end - a) * i) / count, y, z, 0.182, 0.259, d);
}

// The recess in the 2026 lake view is limited to the bay immediately
// east of the tall frame. The far end still has a continuous soffit.
function lakeLintel(b: Builder, p: School, h: number) {
  const a = eastLink.right,
    end = p.left + 8 * p.pitch;
  const inner = p.back + wall,
    outer = p.rear;
  const left = p.left - 0.25,
    right = p.right + 0.25;
  b.box(plaster, p.x, h - 0.338, inner + 0.18, p.width + 0.5, 0.342, 1.04);
  b.box(fascia, p.x, h - 0.338, outer + 0.146, p.width + 0.5, 0.364, 0.4, 0, "stone");
  const near = inner + 0.67,
    far = outer - 0.03,
    mid = (near + far) / 2;
  for (const [lo, hi] of [
    [left, a],
    [end, right],
  ] as const)
    b.box(plaster, (lo + hi) / 2, h - 0.32, mid, hi - lo, 0.32, far - near);
  ribs(b, a, end, h - 0.28, mid, far - near, 7);
}

// At the lake crossing the three stepped transoms and the open top are
// separate from the gallery ceiling. Keep the turning deck below them open.
export function crossingFrame(b: Builder) {
  const { left, right, north, n } = eastLink;
  const h = levelY(n);
  for (const x of [left, right]) {
    for (const z of [north - 2.15, north + 0.1])
      b.box(0x858885, x, h, z, 0.302, 2.82, 0.327, 0, "stone");
    for (let i = 0; i < 3; i++)
      b.box(0x858885, x, h + 1.37 + i * 0.59, north - 1.025, 0.279, 0.263, 2.25, 0, "stone");
  }
  for (let i = 0; i <= 3; i++)
    b.box(
      0xabaca6,
      (left + right) / 2,
      h + 2.52,
      north + 0.1 - i * 0.75,
      right - left,
      0.28,
      0.236,
      0,
      "stone",
    );
}

function lechengEaves(b: Builder, p: School, side: number, h: number, z: number, inner: number) {
  const mid = (inner + z) / 2,
    depth = Math.abs(z - inner);
  // Keep the exposed rim light. The original eave section runs from
  // 34 cm behind the masonry to 34 cm beyond the colonnade.
  b.box(
    galleryShade(side).soffit,
    p.x,
    h - 0.338,
    mid - side * 0.17,
    p.width + 0.5,
    0.342,
    depth + 0.34,
  );
  b.box(plaster, p.x, h - 0.338, z + side * 0.17, p.width + 0.5, 0.342, 0.34);
  b.box(cap, p.x, h + 0.005, mid, p.width + 0.2, 0.048, depth + 0.35, 0, "stone");
  for (const row of [z, inner]) {
    b.box(plaster, p.x, h + 1.45, row, p.width + 0.42, 0.325, 0.398);
    b.box(fascia, p.x, h + 1.77, row, p.width + 0.43, 0.042, 0.416);
  }
  for (let i = 0; i <= p.bays; i++) {
    const x = p.left + i * p.pitch;
    b.box(plaster, x, h, z, 0.368, 1.54, 0.429);
    b.box(plaster, x, h + 0.04, inner, 0.292, 1.48, 0.279);
    b.box(plaster, x, h + 1.486, mid, 0.29, 0.258, depth);
    if (i === p.bays || side < 0) continue;
    const u = x + p.pitch / 2;
    // The three pairs of projecting balconies carry a solid cap. The
    // intervening strips are open, as seen directly above the north court.
    if (projects(p, side, i)) {
      b.box(fascia, u, h - 0.241, z + 0.75, p.pitch, 0.244, 1.01);
      b.box(cap, u, h + 0.004, z + 0.78, p.pitch, 0.046, 1.08);
    } else ribs(b, x + 0.2, x + p.pitch - 0.2, h - 0.23, z + 0.75, 1.21, 5);
  }
  if (side > 0) b.box(plaster, p.x, h - 0.268, z + 1.242, p.width + 0.52, 0.354, 0.284);
}

// Mount each condenser high over a masonry pier, clear of the doors and
// the walking envelope. The spacing and the number of units are estimates.
function condensers(b: Builder, p: School, side: number, inner: number) {
  const sheltered = lechengCourtSide(p) === side;
  for (const section of p.sections) {
    if (section.type !== "room" && section.type !== "under") continue;
    const x = side > 0 ? (section.a + section.b) / 2 : section.a + 0.574;
    for (const room of section.rooms) {
      if (room.y < levelY(1)) continue;
      const y = room.y + 2.203;
      b.box(0x686968, x, y - 0.075, inner + side * 0.231, 1.016, 0.084, 0.462);
      b.box(sheltered ? 0xa7a69c : 0xd8d3bf, x, y, inner + side * 0.212, 0.936, 0.687, 0.354);
      const u = x - 0.105 * side;
      b.add(
        "column",
        0x484e50,
        u,
        y + 0.324,
        inner + side * 0.407,
        0.546,
        0.033,
        0.546,
        0,
        "plain",
        Math.PI / 2,
      );
      if (b.low) continue;
      for (let j = -2; j <= 2; j++) {
        b.box(
          sheltered ? 0x93968e : 0xb8b6ab,
          u,
          y + 0.339 + j * 0.087,
          inner + side * 0.43,
          0.505 - Math.abs(j) * 0.054,
          0.024,
          0.014,
        );
      }
      b.box(0x797975, x + 0.326 * side, y + 0.098, inner + side * 0.398, 0.033, 0.49, 0.025);
    }
  }
}

export function courtyardEave(b: Builder, p: School, side: number, z: number, inner: number) {
  const h = levelY(p.n);
  if (p.name === "成德楼北翼") lakeLintel(b, p, h);
  else lechengEaves(b, p, side, h, z, inner);
  condensers(b, p, side, inner);
}
