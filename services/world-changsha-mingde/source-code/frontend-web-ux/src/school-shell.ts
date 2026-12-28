import { courtFace, courtyardEave, crossingFrame } from "./school-eaves";
import { galleryShade, lechengCourtSide } from "./school-gallery-shade";
import { laterBend, revisedGround } from "./edition";
import { internationalEnds, internationalSouth } from "./international-shell";
import { middleCourt } from "./west-court-plan";
import { middleEnd } from "./middle-wing";
import type { Builder } from "./kit";
import { gallery as g } from "./gallery-plan";
import {
  schoolOf,
  schoolBridge,
  chengSouth,
  chengdeEntry,
  chengdeEntryParapets,
  chengdeEntryReveals,
  chengdePorch,
  eastLink,
  eastLanding,
  parapet,
  linkEnd,
  projects,
  balconyDepth,
  balconySlabOffset,
  northGallery,
  levelY,
  storey,
  slab,
  wall,
  clearHeight,
  type School,
  type Section,
} from "./school-plan";
import { classroomWalls } from "./school-windows";
import { staircase } from "./school-stairs";
import { chengdeFacade, granite } from "./school-chengde";
import type { Wing } from "./site";

const brick = 0xb76a50,
  chalk = 0xfcf9ef,
  stone = 0xccc8bd,
  fascia = 0xb5b4ac,
  paving = 0xdcd7c9;
const steel = 0x9a9f9b;

// The floor finish is a wearing course over the plastered slab.
function plate(
  b: Builder,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  room = false,
  soffit = chalk,
) {
  b.box(soffit, x, y - slab, z, w, slab - 0.032, d);
  b.box(room ? 0xebe8df : paving, x, y - 0.032, z, w, 0.032, d, 0, room ? "floor" : "gallery");
}
function guard(b: Builder, x: number, y: number, z: number, length: number, across = false) {
  const block = (color: number, v: number, height: number, depth: number, masonry = false) =>
    b.box(
      color,
      x,
      y + v,
      z,
      across ? depth : length,
      height,
      across ? length : depth,
      0,
      masonry ? "brick" : "plain",
    );
  block(brick, 0, 0.796, 0.187, true);
  block(0xe6e3d8, 0.79, 0.066, 0.23);
  block(steel, 1.067, 0.057, 0.069);
  const posts = Math.max(1, Math.round(length / 1.45));
  for (let i = 0; i < posts; i++) {
    const u = length * ((i + 0.5) / posts - 0.5);
    b.box(steel, x + (across ? 0 : u), y + 0.85, z + (across ? u : 0), 0.043, 0.225, 0.043);
  }
}
function light(b: Builder, x: number, y: number, z: number) {
  b.add("column", 0xaca99e, x, y - 0.058, z, 0.309, 0.063, 0.309);
  b.add("column", 0xfff8dc, x, y - 0.095, z, 0.252, 0.05, 0.252, 0, "lantern");
}
export function teachingGallery(b: Builder, p: School, side: number) {
  const z = side < 0 ? p.face : p.rear;
  const inner = side < 0 ? p.front - wall : p.back + wall;
  const recess = Math.abs(z - inner);
  const hasLink = linkEnd(p, side);
  const h = levelY(p.n);
  const cap = side > 0 && p.name === "乐诚堂北翼";
  const raisedNorthGallery = revisedGround && cap;
  const shade = lechengCourtSide(p) === side ? galleryShade(side) : null;
  const soffit = shade?.soffit ?? chalk;
  const edgeTint = shade ? 0xdad7ce : fascia;
  for (let k = 0; k < p.n; k++) {
    const y = levelY(k);
    const edge = k ? 0.16 : g.edge;
    const d = recess + edge;
    plate(b, p.x, y, z + side * (edge - d / 2), p.width, d, false, k === 0 ? chalk : soffit);
    if (k) {
      const depth = hasLink ? 0.49 : 0.312;
      b.box(
        hasLink ? granite : edgeTint,
        p.x,
        y - depth - 0.013,
        z + side * 0.015,
        p.width + 0.24,
        depth,
        0.368,
        0,
        "stone",
      );
    } else {
      function baseTread(west: number, east: number) {
        const x = (west + east) / 2;
        b.box(
          0xb9b2a6,
          x,
          0.015,
          z + (side * (g.step + edge)) / 2,
          east - west,
          g.tread - 0.015,
          g.step - edge,
          0,
          "stone",
        );
        b.box(0x867e71, x, y - 0.018, z + side * (edge - 0.047), east - west, 0.021, 0.034);
      }
      if (raisedNorthGallery) {
        baseTread(p.left, northGallery.west);
        baseTread(northGallery.east, p.right);
        for (const { west, east, north, south, top } of northGallery.treads)
          b.box(
            0xb9b2a6,
            (west + east) / 2,
            0.015,
            (north + south) / 2,
            east - west,
            top - 0.015,
            south - north,
            0,
            "stone",
          );
        for (const { x, z, width, depth, top } of northGallery.rails) {
          const capBase = top - northGallery.caps;
          b.box(brick, x, y, z, width - 0.036, capBase - y, depth - 0.036, 0, "brick");
          b.box(stone, x, capBase, z, width, northGallery.caps, depth, 0, "stone");
        }
      } else baseTread(p.left + (hasLink ? 2 * p.pitch : 0), p.right);
    }
    for (let i = 0; i <= p.bays; i++) {
      const x = p.left + i * p.pitch;
      const ext = projects(p, side, i) ? balconyDepth : 0;
      const prev = projects(p, side, i - 1);
      if (k === 0) {
        b.box(hasLink ? granite : 0xc1beb4, x, g.floor, z, 0.455, h - g.floor, 0.493, 0, "stone");
        b.box(0xaaa398, x, 0.008, z, 0.53, 0.49, 0.54, 0, "stone");
        b.box(0xdedbd0, x, 0.49, z, 0.55, 0.077, 0.554);
      }
      b.box(
        shade?.crossbeam ?? stone,
        x,
        y + clearHeight - 0.23,
        (inner + z) / 2,
        0.36,
        0.238,
        recess + 0.14,
      );
      if (k && Boolean(ext) !== prev)
        guard(b, x, y, z + (side * balconyDepth) / 2, balconyDepth, true);
      if (i === p.bays) continue;
      const u = x + p.pitch / 2;
      if (!b.low || k === 0 || i % 2 === 0) light(b, u, y + clearHeight, z - (side * recess) / 2);
      const rail = k && parapet(p, side, i);
      if (rail) {
        guard(b, rail.x, y, z + side * ext, rail.width);
        if (ext) {
          plate(b, u, y, z + side * (balconySlabOffset + ext / 2), p.pitch, ext, false, soffit);
          b.box(edgeTint, u, y - 0.33, z + side * ext, p.pitch, 0.315, 0.354, 0, "stone");
        }
      }
    }
  }
  if (courtFace(p) === side) return courtyardEave(b, p, side, z, inner);
  // Eave over the return. Distinct transverse slats over the projecting
  // bays, visible looking up from the north courtyard.
  b.box(chalk, p.x, h - 0.338, (z + inner) / 2, p.width + 0.5, 0.342, recess + 0.68);
  if (cap || (hasLink && side < 0)) {
    b.box(fascia, p.x, h - 0.197, z + side * 1.24, p.width + 0.61, 0.45, 0.342);
    for (let i = 0; i <= p.bays * 3; i++)
      b.box(chalk, p.left + (i / 3) * p.pitch, h - 0.19, z + side * 0.734, 0.19, 0.197, 1.23);
    for (let i = 0; i <= p.bays; i++) {
      const x = p.left + i * p.pitch;
      b.box(0xf2f0e6, x, h, z, 0.373, 1.25, 0.44);
    }
    b.box(chalk, p.x, h + 1.154, z, p.width + 0.36, 0.254, 0.46);
  } else if (hasLink) {
    b.box(chalk, p.x, h - 0.2, z + 0.643, p.width + 0.49, 0.39, 0.232);
    for (let i = 0; i <= p.bays * 3; i++)
      b.box(chalk, p.left + (i / 3) * p.pitch, h - 0.27, z + 0.415, 0.18, 0.272, 0.437);
  }
}
function openBay(b: Builder, p: School, s: Section) {
  const { a, b: end } = s;
  const width = end - a,
    x = (a + end) / 2;
  const depth = p.back - p.front + 2 * wall,
    z = (p.back + p.front) / 2;
  const floors = s.type === "under" ? 1 : p.n;
  const height = levelY(floors) - slab;
  for (const u of [a, end])
    for (const v of [p.front - wall / 2, p.back + wall / 2]) {
      b.box(brick, u, g.floor, v, 0.495, height - g.floor, 0.476, 0, "brick");
      b.box(fascia, u, 0.02, v, 0.538, 0.54, 0.539, 0, "stone");
    }
  for (let k = 0; k < floors; k++) {
    const y = levelY(k);
    plate(b, x, y, z, width, depth);
    for (const dir of [-1, 0, 1]) {
      b.box(stone, x, y + clearHeight - 0.271, z + dir * (depth / 2 - 0.145), width, 0.282, 0.335);
    }
    for (const dir of [-1, 1]) {
      const v = z + (dir * depth) / 4;
      light(b, x, y + clearHeight, v);
      if (width > 7 && !b.low)
        for (const e of [-1, 1]) light(b, x + e * width * 0.31, y + clearHeight, v);
    }
  }
}
// One shared partition per adjoining pair of classrooms. The outermost
// partition or the wall beside an open link has a brick face to the court.
function partitions(b: Builder, p: School, includeEnds: boolean) {
  const { sections, front, back, n } = p;
  const depth = back - front + 2 * wall,
    z = (front + back) / 2;
  for (let i = 0; i <= sections.length; i++) {
    const x = sections[i]?.a ?? p.right;
    if (i === 0 && laterBend && p.name === middleCourt) {
      middleEnd(b, p);
      continue;
    }
    const exterior = i === 0 || i === sections.length;
    if (exterior && !includeEnds) continue;
    const lakeWall = p === chengSouth && i === sections.length;
    const prev = sections[i - 1],
      next = sections[i];
    const closed = (s: Section | undefined, k: number) =>
      s?.type === "room" || s?.type === "stair" || (s?.type === "under" && k > 0);
    for (let k = 0; k < n; k++) {
      const y = levelY(k);
      const l = closed(prev, k),
        r = closed(next, k);
      if (l || r) {
        const both = l && r;
        b.box(both ? chalk : brick, x, y, z, wall, clearHeight, depth, 0, both ? "plain" : "brick");
        if (!both)
          b.box(
            chalk,
            x + (l ? -1 : 1) * (wall / 2 + 0.005),
            y,
            z,
            0.011,
            clearHeight,
            back - front,
          );
        if (exterior && !lakeWall) {
          const sign = i === 0 ? -1 : 1;
          b.box(stone, x + sign * 0.03, y - slab, z, 0.328, slab, depth + 0.12);
          if (!b.low || k === 0)
            for (let j = 0; j < 2; j++) {
              const pane = z + (j ? 1 : -1) * depth * 0.21;
              b.box(0x64544a, x + sign * 0.133, y + 1.2, pane, 0.092, 1.63, 1.51);
              b.box(0x9fb1b7, x + sign * 0.188, y + 1.268, pane, 0.054, 1.49, 1.368, 0, "glass");
              b.box(0xbaaf99, x + sign * 0.221, y + 1.248, pane, 0.036, 1.549, 0.062);
              b.box(0xe2dfd5, x + sign * 0.19, y + 1.092, pane, 0.34, 0.113, 1.78);
            }
        }
      } else if (exterior && k > 0) guard(b, x, y, z, depth, true);
    }
    if (exterior && !lakeWall) {
      for (let k = 1; k < n; k++) {
        const y = levelY(k);
        guard(b, x, y, (front - wall + p.face) / 2, g.recess, true);
        if (p.rearWalk) guard(b, x, y, (back + wall + p.rear) / 2, p.rear - back - wall, true);
      }
    }
  }
}
export function teachingWing(b: Builder, wing: Wing) {
  const p = schoolOf(wing);
  const court = lechengCourtSide(p);
  const { back, front, stair: s } = p;
  const depth = back - front + 2 * wall,
    z = (front + back) / 2;
  teachingGallery(b, p, -1);
  const international = revisedGround && p.name === "国际部";
  if (international) {
    internationalSouth(b, p);
    internationalEnds(b, p);
  } else if (p.rearWalk) teachingGallery(b, p, 1);
  partitions(b, p, !international);
  for (const room of p.rooms) {
    const w = room.right - room.left + wall;
    plate(b, (room.left + room.right) / 2, room.y, z, w, depth, true);
    classroomWalls(b, room, court);
  }
  for (const section of p.passages) openBay(b, p, section);
  for (let k = 0; k < p.n; k++) {
    const end = k ? s.start : back + wall;
    plate(b, s.x, levelY(k), (front - wall + end) / 2, p.pitch, end - front + wall);
    b.box(
      chalk,
      s.x,
      levelY(k) + clearHeight - 0.19,
      front - wall / 2,
      p.pitch,
      0.192,
      wall + 0.136,
    );
  }
  staircase(b, p);
  if (p === chengSouth) chengdeFacade(b);
  b.box(chalk, p.x, levelY(p.n) - slab, z, p.width + 0.1, slab, depth);
}

function eastEntryBay(b: Builder) {
  const [[x, z, width, depth, top, base], [postX, postZ, postW, postD, postTop, postBase]] =
    chengdePorch;
  const fasciaDepth = 0.2;
  b.box(0xd8d0bf, x, base, z - fasciaDepth / 2, width, top - base, depth - fasciaDepth, 0, "stone");
  b.box(
    granite,
    x,
    base,
    z + (depth - fasciaDepth) / 2,
    width,
    top - base,
    fasciaDepth,
    0,
    "stone",
  );
  b.box(granite, postX, postBase, postZ, postW, postTop - postBase, postD, 0, "stone");

  for (const [x, z, w, d, high, low] of chengdeEntryReveals)
    b.box(0x87817a, x, low, z, w, high - low, d, 0, "stone");
  const coping = 0.066;
  for (const [x, z, w, d, high, low] of chengdeEntryParapets) {
    b.box(brick, x, low, z, w, high - low - coping, d, 0, "brick");
    b.box(0xe6e3d8, x, high - coping, z, w, coping, d, 0, "stone");
  }
}

// The eastern link spans the open ground path. Its short overlook turns
// out from the south gallery above the entrance to the curriculum centre.
function eastCrossing(b: Builder) {
  const { left, right, north, south, n } = eastLink;
  const a = eastLanding;
  const x = (left + right) / 2,
    z = (north + south) / 2;
  const u = (a.left + a.right) / 2,
    v = (a.north + a.south) / 2;
  const width = a.right - a.left,
    depth = a.south - a.north;
  // The open ground path ends at the lower step of each gallery.
  b.box(
    0xc1bfb7,
    x,
    -0.02,
    z,
    right - left,
    chengdeEntry.grade + 0.02,
    south - north - 2 * g.step,
    0,
    "stone",
  );
  // The fifth-floor parapet is silhouetted against the sky. Only the
  // galleries attached to the two wings keep their projecting eaves.
  for (let k = 1; k < n; k++) {
    const y = levelY(k);
    plate(b, x, y, z, right - left, south - north - 0.32);
    plate(b, u, y, v, width, depth);
    light(b, x, y - slab, z);
    light(b, u, y - slab, v);
    function rim(cx: number, cz: number, length: number, across: boolean) {
      b.box(
        granite,
        cx,
        y - 0.535,
        cz,
        across ? 0.32 : length,
        0.521,
        across ? length : 0.32,
        0,
        "stone",
      );
      guard(b, cx, y, cz, length, across);
    }
    for (const column of [left, right]) rim(column, z, south - north, true);
    for (const end of [a.north, a.south]) rim(u, end, width, false);
    rim(a.right, v, depth, true);
  }
  for (const [cx, cz, top] of [
    [right, north, levelY(n)],
    [left, south, levelY(n - 1) + 1.12],
  ] as const)
    b.box(granite, cx, levelY(1) - 0.54, cz, 0.311, top - levelY(1) + 0.54, 0.312, 0, "stone");
  if (revisedGround) eastEntryBay(b);
  crossingFrame(b);
}

export function chengdeBridge(b: Builder) {
  eastCrossing(b);
  const { left, right, north, south, n } = schoolBridge;
  const x = (left + right) / 2,
    width = right - left,
    z = (south + north) / 2;
  const length = south - north - 2 * g.edge;
  for (let k = 0; k <= n; k++) {
    const y = levelY(k);
    plate(b, x, y, z, width + 0.02, k === 0 ? length : south - north - 0.32);
    if (k > 0) {
      for (const u of [left, right]) {
        b.box(fascia, u, y - slab - 0.145, z, 0.36, 0.42, south - north, 0, "stone");
        if (k < n) guard(b, u, y, z, south - north, true);
      }
      light(b, x, y - slab, z);
    }
  }
  for (const u of [left, right]) {
    b.box(stone, u, g.floor, z, 0.5, storey * n, 0.5, 0, "stone");
    b.box(0xb7906c, u, levelY(1) - 0.54, z, 0.63, 0.387, south - north + 0.95);
  }
  for (let j = 0; j <= 5; j++)
    b.box(stone, x, levelY(n), north + (j / 5) * (south - north), width + 0.336, 0.29, 0.29);
}
