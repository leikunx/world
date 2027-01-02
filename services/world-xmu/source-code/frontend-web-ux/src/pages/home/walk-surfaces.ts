import { cellWidth } from "./opening-area";
import type { InteriorLevel } from "../../../../backend-service/save";
import { edgeDistance, inside, span, type Outline } from "./geography";
import { terrainHeight } from "./relief";
import type { Campus } from "./campus";
import { stairLine } from "./stair-profile";

// Levels identify overlapping rooms, never a trusted altitude. Zero is outside.
// A flight belongs to its lower floor up to the far edge of the last tread.
export type Floor = 0 | 1 | InteriorLevel;
export interface StairArc {
  x: number;
  z: number;
  outer: number;
  inner: number;
  left: number;
  right: number;
  endLeft: number;
  endRight: number;
}
interface Rect {
  arc?: StairArc;
  oval?: boolean;
  outline?: Outline;
  x: number;
  z: number;
  c: number;
  s: number;
  half: number;
  depth: number;
}
interface Deck extends Rect {
  // A thin, terrain-following finish can cover just part of an outdoor landing.
  finish?: { outline: Outline; offset: number };
  // A walkable slab with its upper face in the flight roof index.
  roof?: boolean;
  // Some stair flights have their own directions between the room signs.
  hint?: string;
  // A turn between floors has no floor number of its own.
  platform?: boolean;
  // College stairs flare towards the square, with a deeper top course.
  profile?: { first: number; flare: number };
  // Optional distances from the top landing for irregular tread depths.
  nosings?: readonly number[];
  floor: Floor;
  // Continuous vertical change per metre on the local +Z axis.
  gradient?: number;
  top: number;
  run: number;
  rise: number;
  count: number;
}
interface Barrier extends Rect {
  low: number;
  high: number;
}
export interface Support {
  floor: Floor;
  y: number;
  deck: Deck;
}
export { stairCameraHeight } from "./stair-profile";
const cell = (x: number) => Math.floor(x / cellWidth);
const key = (x: number, z: number) => x * 8192 + z;
const at = <T>(grid: Map<number, T[]>, x: number, z: number) => grid.get(key(cell(x), cell(z)));

function index<T extends Rect>(grid: Map<number, T[]>, item: T) {
  const { x, z, c, s, half, depth } = item;
  // A curved run has a sagitta beyond its centre line. Index the complete
  // annular sector, including the wide, low corners of a fan stair.
  const extra = item.arc
    ? Math.max(
        0,
        item.arc.outer *
          (1 -
            Math.cos(
              Math.max(item.arc.right - item.arc.left, item.arc.endRight - item.arc.endLeft) * 0.5,
            )),
      )
    : 0;
  const w = Math.abs(c) * half + Math.abs(s) * (depth + extra) + 1.2;
  const d = Math.abs(s) * half + Math.abs(c) * (depth + extra) + 1.2;
  for (let u = cell(x - w); u <= cell(x + w); u++)
    for (let v = cell(z - d); v <= cell(z + d); v++) {
      const id = key(u, v);
      const list = grid.get(id);
      if (list) list.push(item);
      else grid.set(id, [item]);
    }
}
function rect(c: Campus, u: number, v: number, width: number, length: number): Rect {
  return {
    ...c.project(u, v),
    c: Math.cos(c.axis),
    s: Math.sin(c.axis),
    half: width / 2,
    depth: length / 2,
  };
}
function covers(p: Rect, x: number, z: number, r: number) {
  if (p.arc) {
    const a = p.arc;
    const dx = x - a.x,
      dz = z - a.z,
      radius = Math.hypot(dx, dz);
    if (radius < a.inner - r || radius > a.outer + r) return false;
    const t = Math.max(0, Math.min(1, (a.outer - radius) / (a.outer - a.inner)));
    const angle = Math.atan2(dx, dz);
    return (
      angle >= a.left + (a.endLeft - a.left) * t - r / radius &&
      angle <= a.right + (a.endRight - a.right) * t + r / radius
    );
  }
  if (p.outline) return inside(p.outline, x, z);
  const dx = x - p.x,
    dz = z - p.z;
  const u = dx * p.c - dz * p.s,
    v = dx * p.s + dz * p.c;
  if (p.oval) return (u / (p.half + r)) ** 2 + (v / (p.depth + r)) ** 2 <= 1;
  return Math.abs(u) <= p.half + r && Math.abs(v) <= p.depth + r;
}
function height(p: Deck, x: number, z: number) {
  if (p.finish && inside(p.finish.outline, x, z)) return terrainHeight(x, z) + p.finish.offset;
  if (p.gradient !== undefined) return p.top + p.gradient * ((x - p.x) * p.s + (z - p.z) * p.c);
  if (!p.count) return p.floor ? p.top : Math.max(p.top, terrainHeight(x, z));
  const v =
    (p.arc
      ? Math.hypot(x - p.arc.x, z - p.arc.z) - p.arc.inner
      : (x - p.x) * p.s + (z - p.z) * p.c + p.depth) - 1e-7;
  let step = 0;
  if (p.nosings) {
    // Share the actual mesh edges. Prefer the higher support at a joint.
    while (step < p.count - 1 && v > p.nosings[step]!) step++;
  } else {
    step = Math.floor((v - (p.profile?.first ?? p.run)) / p.run) + 1;
  }
  if (p.profile) {
    // Each underlying plinth extends back to the wall. The exposed strip
    // along a splayed side is one or more courses lower than the centre.
    const u = Math.abs((x - p.x) * p.c - (z - p.z) * p.s);
    step = Math.max(step, p.count - 1 - Math.floor((p.half - u + 1e-7) / p.profile.flare));
  }
  const y = p.top - p.rise * Math.max(0, Math.min(p.count - 1, step));
  return p.floor === 0 ? Math.max(y, terrainHeight(x, z)) : y;
}

// Built with each district. No global registrations survive a reload or failed
// district assembly. Use the same local frame and top planes as the draw calls.
export class WalkSurfaces {
  // Counter staff and their collision volumes move with the district.
  // Do not register them as walkers on the outdoor route network.
  readonly attendants: { x: number; z: number; y: number; angle: number; cashier: boolean }[] = [];
  // Public interiors have a slower walking pace than open galleries. Index each
  // room on its own floor so its directions also work when restoring a save.
  // Keep them separate from an explicit route chosen on the map.
  private readonly rooms = new Map<
    number,
    (Rect & { y: number; hint: string; code?: string; openAir?: boolean; gradient?: number })[]
  >();
  room(
    c: Campus,
    l: number,
    r: number,
    back: number,
    front: number,
    y: number,
    hint: string,
    options: { code?: string; openAir?: boolean; gradient?: number } = {},
  ) {
    index(this.rooms, {
      ...rect(c, (l + r) / 2, (back + front) / 2, r - l, front - back),
      y: c.base! + y,
      hint,
      ...options,
    });
  }
  roomAt(x: number, z: number, y: number) {
    return at(this.rooms, x, z)?.find((p) => {
      const rise = p.gradient ? p.gradient * ((x - p.x) * p.s + (z - p.z) * p.c) : 0;
      return Math.abs(y - p.y - rise) < 0.05 && covers(p, x, z, 0);
    });
  }
  private readonly decks = new Map<number, Deck[]>();
  private readonly barriers = new Map<number, Barrier[]>();
  // A thin finish follows the terrain. It is never a stair, a deck or an
  // indoor level that would block boarding a car or change a saved floor.
  private readonly paving = new Map<number, (Rect & { offset: number })[]>();
  pave(outline: Outline, offset: number) {
    const { x, z, w, d } = span(outline);
    index(this.paving, { x, z, c: 1, s: 0, half: w / 2, depth: d / 2, outline, offset });
  }
  pavingHeight(x: number, z: number) {
    const list = at(this.paving, x, z);
    if (!list) return;
    let top = 0;
    for (const tile of list) {
      if (
        tile.offset > top &&
        Math.abs(x - tile.x) <= tile.half + 1e-6 &&
        Math.abs(z - tile.z) <= tile.depth + 1e-6 &&
        covers(tile, x, z, 0)
      )
        top = tile.offset;
    }
    if (top > 0) return terrainHeight(x, z) + top;
  }

  // Keep the order of every cell, including overlapping stair landings.
  // Refer to a repeated deck by number instead of shipping its outline again.
  region(x: number, z: number, width: number) {
    function slice<T>(grid: Map<number, T[]>) {
      const entries = new Map<T, number>();
      const rows: [number, number[]][] = [];
      for (let i = cell(x); i <= cell(x + width); i++)
        for (let j = cell(z); j <= cell(z + width); j++) {
          const id = key(i, j),
            items = grid.get(id);
          if (!items) continue;
          rows.push([
            id,
            items.map((item) => {
              if (!entries.has(item)) entries.set(item, entries.size);
              return entries.get(item)!;
            }),
          ]);
        }
      return { entries: [...entries.keys()], rows };
    }
    const paving = slice(this.paving);
    return {
      rooms: slice(this.rooms),
      decks: slice(this.decks),
      barriers: slice(this.barriers),
      ...(paving.rows.length ? { paving } : {}),
    };
  }

  static restore(data: ReturnType<WalkSurfaces["region"]>) {
    const walks = new WalkSurfaces();
    function fill<T>(grid: Map<number, T[]>, part: { entries: T[]; rows: [number, number[]][] }) {
      for (const [id, indices] of part.rows)
        grid.set(
          id,
          indices.map((i) => part.entries[i]!),
        );
    }
    fill(walks.rooms, data.rooms);
    fill(walks.decks, data.decks);
    fill(walks.barriers, data.barriers);
    if (data.paving) fill(walks.paving, data.paving);
    return walks;
  }

  landing(
    c: Campus,
    u: number,
    v: number,
    width: number,
    length: number,
    top: number,
    floor: Floor = 0,
    platform = false,
    roof = false,
  ) {
    const deck: Deck = {
      ...rect(c, u, v, width, length),
      top,
      floor,
      platform,
      roof,
      count: 0,
      run: 0,
      rise: 0,
    };
    index(this.decks, deck);
    return deck;
  }
  roofFloor(x: number, z: number, y: number): Floor | undefined {
    return at(this.decks, x, z)?.find(
      (p) => p.roof && Math.abs(height(p, x, z) - y) < 0.04 && covers(p, x, z, 1e-6),
    )?.floor;
  }
  slope(
    c: Campus,
    u: number,
    front: number,
    width: number,
    length: number,
    top: number,
    drop: number,
    floor: Floor,
  ) {
    index(this.decks, {
      ...rect(c, u, front - length / 2, width, length),
      top: top - drop / 2,
      gradient: drop / length,
      floor,
      count: 0,
      run: 0,
      rise: 0,
    });
  }
  // Clip an irregular terrace to its exact lip. A bounding rectangle
  // alone can raise walkers on the road beyond a diagonal wall.
  terrace(outline: Outline, top: number, floor: Floor = 0, solidFrom?: number) {
    const { x, z, w, d } = span(outline);
    const footprint = { x, z, half: w / 2, depth: d / 2, c: 1, s: 0, outline };
    // A retaining wall encloses fill below the walking plane. Open bridges
    // and terraces with occupied space underneath only register their deck.
    if (solidFrom !== undefined) index(this.barriers, { ...footprint, low: solidFrom, high: top });
    index(this.decks, {
      ...footprint,
      top,
      floor,
      run: 0,
      rise: 0,
      count: 0,
    });
  }
  oval(c: Campus, u: number, v: number, rx: number, rz: number, top: number) {
    index(this.decks, {
      ...rect(c, u, v, rx * 2, rz * 2),
      oval: true,
      top,
      floor: 0,
      count: 0,
      run: 0,
      rise: 0,
    });
  }
  // Azimuth is measured from +Z towards +X. Keep the tangent frame at
  // mid-span for probes. Walking and the lens use the instantaneous radius.
  arcFlight(arc: StairArc, top: number, rise: number, count: number) {
    const angle = (arc.left + arc.right + arc.endLeft + arc.endRight) / 4;
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const radius = (arc.outer + arc.inner) / 2,
      depth = (arc.outer - arc.inner) / 2;
    const half =
      arc.outer *
      Math.max(
        Math.abs(arc.left - angle),
        Math.abs(arc.right - angle),
        Math.abs(arc.endLeft - angle),
        Math.abs(arc.endRight - angle),
      );
    const deck: Deck = {
      x: arc.x + s * radius,
      z: arc.z + c * radius,
      c,
      s,
      half,
      depth,
      arc,
      top,
      rise,
      count,
      run: count ? (2 * depth) / count : 0,
      floor: 0,
      platform: !count,
    };
    index(this.decks, deck);
    return deck;
  }
  flight(
    c: Campus,
    u: number,
    front: number,
    width: number,
    run: number,
    count: number,
    top: number,
    rise: number,
    floor: Floor = 0,
    profile?: Deck["profile"],
    nosings?: readonly number[],
  ) {
    const length = nosings?.at(-1) ?? run * (count - 1) + (profile?.first ?? run);
    const span = width + 2 * (profile?.flare ?? 0) * (count - 1);
    const deck: Deck = {
      ...rect(c, u, front - length / 2, span, length),
      top,
      floor,
      run,
      count,
      rise,
      profile,
      nosings,
    };
    index(this.decks, deck);
    return deck;
  }
  wall(c: Campus, u: number, v: number, width: number, length: number, low: number, high: number) {
    index(this.barriers, { ...rect(c, u, v, width, length), low, high });
  }
  nearby(x: number, z: number) {
    return !!(at(this.decks, x, z) || at(this.barriers, x, z));
  }
  // The exposed side of a straight flight need not match the height of a
  // single riser. Only consider the obstacle beside the current level.
  stairBeside(x: number, z: number, y: number) {
    const decks = at(this.decks, x, z);
    if (!decks) return;
    for (const d of decks) {
      if (!d.count || d.arc || d.profile || d.top - y < 0.035) continue;
      const dx = x - d.x,
        dz = z - d.z;
      const gap = Math.abs(dx * d.c - dz * d.s) - d.half;
      if (gap < 0 || gap > 0.34 || Math.abs(dx * d.s + dz * d.c) > d.depth + 1.2) continue;
      if (Math.abs(height(d, x, z) - y) < 0.73) return d;
    }
  }
  blocked(x: number, z: number, low: number, high: number, r: number) {
    const rows = at(this.barriers, x, z);
    if (!rows) return false;
    for (const row of rows) {
      if (row.high <= low || row.low >= high) continue;
      if (covers(row, x, z, r)) return true;
      if (row.outline && edgeDistance(row.outline, x, z) <= r) return true;
    }
    return false;
  }
  camera(x: number, z: number, y: number) {
    if (this.blocked(x, z, y - 0.16, y + 0.16, 0.14)) return true;
    const decks = at(this.decks, x, z);
    if (decks)
      for (const p of decks) {
        if (!covers(p, x, z, 0.1)) continue;
        if (p.count) {
          // Follow the upper envelope of the nosings. A discrete ray hit
          // would pull the boom forward by one tread at a time on descent.
          const line = stairLine(p, x, z);
          let top = Math.min(p.top, line + p.rise);
          if (!p.floor) top = Math.max(top, terrainHeight(x, z));
          if (y < top + 0.22 && (!p.floor || y > line - 0.5)) return true;
        } else {
          const h = height(p, x, z);
          if (y < h + 0.22 && (!p.floor || y > h - 0.5)) return true;
        }
      }
    return false;
  }
  // At a seam take the higher nosing on the same storey. Only a connection
  // within one riser can lead to a different storey, even on a diagonal.
  sample(x: number, z: number, floor: Floor = 0, from?: number): Support | undefined {
    const list = at(this.decks, x, z);
    if (!list) return;
    let found: Support | undefined;
    for (const p of list) {
      if (from === undefined && (floor > 1 ? p.floor !== floor : p.floor > 1)) continue;
      if (!covers(p, x, z, 1e-6)) continue;
      const y = height(p, x, z);
      if (from !== undefined && Math.abs(y - from) > 0.245) continue;
      if (!found || y > found.y || (y === found.y && p.floor > found.floor))
        found = { floor: p.floor, y, deck: p };
    }
    return found;
  }
}

export function walks(c: Campus) {
  return (c.game.walks ??= new WalkSurfaces());
}
