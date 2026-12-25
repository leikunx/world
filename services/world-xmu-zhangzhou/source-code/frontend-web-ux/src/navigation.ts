import poolStand from "../../../data/survey/swim-gallery.json";
import hall from "../../../data/survey/sports-hall.json";
import serviceWing from "../../../data/survey/north-return.json";
import { shopRoof } from "./market";
import annex from "../../../data/survey/lab-annex.json";
import { diningWalls } from "./south-refectory";
import { gallerySolids, galleryAt, galleryLevel } from "./gallery-links";
import { approachSolids } from "./library-approach";
import { courtSolids, courtRoof } from "./teaching-courts";
import { isletSolids } from "./islet";
import { stageSolids } from "./theatre";
import { gardenSolids } from "./foothill-sites";
import { bore, portalLights, section, tunnelFloor, tunnelSpace } from "./tunnel";
import {
  terrace,
  bankFace,
  dwellingRoof,
  dwellingSolids,
  entranceSolids,
  trussSolids,
} from "./residential-sites";
import { northSolids } from "./north-quarter";
import { cuiSolids } from "./cui";
import { hillSolids } from "./hills";
import { moonColliders } from "./moon";
import { crossings, deckHeight } from "./crossings";
import { tunnelWarning } from "./avenues";
import {
  plantedBeds,
  lamps,
  seats,
  bicycles,
  roadNames,
  nanyangScreen,
  xuerenRail,
} from "./site-plan";
import { beds, flowerBanks } from "./beds";
import { sportsColliders } from "./sports-sites";
import { inside, Land, Surface } from "./land";
import {
  stairTower,
  gateZ,
  monumentZ,
  pool,
  poolDeck,
  local,
  toLocal,
  wings,
  type Point,
  type Wing,
} from "./survey";
import type { Plant } from "./plantings";

const bucket = 24;
export const playerRadius = 0.36;
const radius = playerRadius;
type Solid = {
  x: number;
  z: number;
  rx: number;
  rz: number;
  low: number;
  high: number;
  cos: number;
  sin: number;
  roof?: Wing;
  displacesPriorGround: boolean;
};
function key(x: number, z: number) {
  return Math.floor(x / bucket) + Math.floor(z / bucket) * 512;
}
function covers(b: Solid, x: number, z: number, body = radius) {
  const dx = x - b.x,
    dz = z - b.z;
  return (
    Math.abs(b.cos * dx - b.sin * dz) < b.rx + body &&
    Math.abs(b.sin * dx + b.cos * dz) < b.rz + body
  );
}
export function roofLevel(w: Wing, x: number, z: number) {
  const at = toLocal(w, { x, z });
  const u = Math.abs(at.x),
    v = Math.abs(at.z);
  if (w.kind === "pool") {
    // EW49-23. A spectator gallery rises above the changing rooms.
    const g = poolStand;
    if (at.x < g.split) return g.annexTop;
    const row = Math.min(g.rows - 1, Math.max(0, Math.ceil((g.front - at.z) / g.tread)));
    return g.base + row * g.rise;
  }
  if (w.id === "north-store-1") return shopRoof(u, at.z);
  const court = dwellingRoof(w, u, v);
  if (court !== undefined) return court;
  if (w.kind === "tower") return w.h + 0.324;
  if (w.id.startsWith("biochem-lab-")) {
    // The light ridge and both pitched verges project above the roof.
    if (v <= annex.ridgeDepth / 2) return annex.ridge + annex.ridgeHeight / 2;
    const edge = u >= w.w / 2 + 0.23;
    return (
      annex.base +
      annex.rise * Math.max(0, 1 - v / annex.half) +
      (edge
        ? 0.04 + 0.096 / Math.cos(annex.pitch)
        : Math.max(0.095, annex.thickness / 2 / Math.cos(annex.pitch)))
    );
  }
  if (!w.rise) return w.h + (w.kind === "utility" ? 1.54 : 0.19);
  if (w.kind === "library" || w.kind === "rear" || w.kind === "entry") {
    // Upper envelopes of the stepped roofs, which have no walkable deck.
    return w.h + w.rise + (w.kind === "library" ? 2.3 : 1.2);
  }
  const ratio = Math.min(1, (0.5 - v / (w.d + 1.8)) / 0.487, (0.5 - u / (w.w + 1.35)) / 0.17);
  return w.h + 0.27 + w.rise * Math.max(0, ratio);
}

export class Navigation {
  private cells = new Map<number, Solid[]>();
  constructor(
    readonly land: Land,
    trees: readonly Plant[] = [],
  ) {
    const add = (
      x: number,
      z: number,
      w: number,
      d: number,
      high: number,
      low = 0,
      yaw = 0,
      roof?: Wing,
      displacesPriorGround = false,
    ) => {
      const item = {
        x,
        z,
        rx: w / 2,
        rz: d / 2,
        high,
        low,
        cos: Math.cos(yaw),
        sin: Math.sin(yaw),
        roof,
        displacesPriorGround,
      };
      const reach = Math.hypot(w, d) / 2 + 1;
      for (let i = Math.floor((x - reach) / bucket); i <= Math.floor((x + reach) / bucket); i++)
        for (let j = Math.floor((z - reach) / bucket); j <= Math.floor((z + reach) / bucket); j++) {
          const k = i + j * 512,
            group = this.cells.get(k);
          if (!group) this.cells.set(k, [item]);
          else group.push(item);
        }
    };
    gardenSolids(add);
    approachSolids(add);
    const sign = tunnelWarning;
    add(sign.x, sign.z, 0.114, 0.114, 3.32, 0, sign.yaw, undefined, true);
    const disc = local(sign, 0, 0.084);
    add(disc.x, disc.z, 0.804, 0.069, 3.33, 1.87, sign.yaw, undefined, true);
    for (const p of roadNames) add(p.x, p.z, 0.69, 0.69, 2.8, 0, p.yaw);
    const screen = nanyangScreen,
      bar = xuerenRail;
    add(screen.x, screen.z, screen.w, screen.d, screen.h, 0, screen.yaw, undefined, true);
    const run = (bar.count - 1) * bar.spacing;
    add(bar.x + run / 2, bar.z, run + 0.143, 0.143, bar.h, 0, 0, undefined, true);
    for (const p of portalLights) {
      add(p.x, p.z, 0.35, 0.35, 7.41);
      add(p.x, p.z, 1.49, 0.11, 4.8, 2.24, bore.yaw);
    }
    sportsColliders(add);
    hillSolids(add);
    moonColliders(add);
    cuiSolids(add);
    isletSolids(add);
    northSolids(add);
    entranceSolids(add);
    for (const p of crossings) {
      const span = p.length / p.bays;
      for (let i = 0; i < p.bays; i++) {
        const x = (i + 0.5 - p.bays / 2) * span;
        const high = deckHeight(p, x) + 1.18;
        for (const side of [-1, 1]) {
          const at = local(p, x, side * (p.width / 2 - 0.16));
          add(at.x, at.z, span + 0.12, 0.236, high, 0, p.yaw);
        }
      }
    }
    for (const r of bicycles) {
      const dining = r.z < -153 && r.x > 823 && r.x < 832;
      add(r.x, r.z, 0.59, 1.65, 1.2, 0, r.yaw, undefined, dining);
    }
    for (const p of plantedBeds) add(p.x, p.z, p.w + 0.055, p.d + 0.055, p.h + 0.61, 0, p.yaw);
    for (const p of seats) add(p.x, p.z, 1.9, 0.68, 0.91, 0, p.yaw);
    for (const p of lamps) add(p.x, p.z, 0.315, 0.315, 4.51);
    for (const bed of beds)
      add(
        bed.x,
        bed.z,
        bed.w + 0.14,
        bed.d + 0.14,
        flowerBanks.some((b) => b === bed) ? 0.958 : bed.h + 0.35,
      );
    // The raised words stand behind the front row of seasonal pots.
    for (const bank of flowerBanks) {
      add(bank.x, bank.z - 0.285, bank.w, 0.506, 1.021, 0.39);
      for (let i = 0; i < 6; i++) {
        const short = bank.x > 0 && i === 2;
        add(bank.x + (i - 2.5) * 1.417, bank.z - 0.285, 1.08, 0.191, short ? 1.72 : 2.184, 1.014);
      }
    }
    for (const wing of wings) {
      const level = terrace(wing);
      if (level > 0) {
        dwellingSolids(wing, (x, z, w, d, h, base, yaw) =>
          add(x, z, w, d, h + level, base === 0 ? 0 : base + level, yaw),
        );
        if (wing.id === "nanguang-b-1") {
          const face = local(wing, 0, bankFace - 0.49);
          add(face.x, face.z, wing.w + 0.57, 1.202, level + 1, 0, wing.yaw, undefined, true);
        }
      } else if (wing.id.startsWith("qinye-")) {
        // A ground save at the new projecting stair bay may need to
        // move out onto the walk. Other dwellings have not moved.
        dwellingSolids(wing, (x, z, w, d, h, base, yaw) =>
          add(x, z, w, d, h, base, yaw, undefined, true),
        );
      } else dwellingSolids(wing, add);
      if (courtSolids(wing, add)) continue;
      const tower = stairTower(wing);
      if (tower) add(tower.x, tower.z, tower.w + 1, tower.d + 1, tower.h + 1.6, 0, tower.yaw);
      if (wing.kind === "tower") {
        trussSolids(wing, add);
        add(wing.x, wing.z, wing.w + 0.64, wing.d + 1.12, wing.h, 0, wing.yaw);
        continue;
      }
      if (wing.id === "fengting-6") {
        const front = local(wing, 0, 6.12);
        add(front.x, front.z, 15.45, 1.14, 3.14, 0, wing.yaw);
        // ZCB, 022. The canopy only spans the door and roller shutter.
        // Preserve a clear passage between the two supports beneath it.
        const edge = local(wing, 0, 7.343);
        add(edge.x, edge.z, 6.84, 1.89, 2.96, 2.655, wing.yaw);
        const panel = local(wing, 0, 6.648);
        add(panel.x, panel.z, 6.45, 0.272, 3.832, 2.922, wing.yaw);
        for (const s of [-1, 1]) {
          const post = local(wing, s * 3.139, 8.079);
          add(post.x, post.z, 0.087, 0.095, 2.785, 0, wing.yaw, undefined, true);
        }
      }
      if (wing.id.startsWith("central-dining-")) {
        // The two gables of 021 and the portico above the projecting piers
        // are not walkable terraces. The space between the piers is open.
        add(wing.x, wing.z, wing.w + 0.49, wing.d + 0.5, wing.h + wing.rise + 0.22, 0, wing.yaw);
        if (wing.id === "central-dining-1") {
          const canopy = local(wing, 8.06, 18.31);
          add(canopy.x, canopy.z, 9.26, 3.7, 13.4, 4.077, wing.yaw);
          for (const sign of [-1, 1]) {
            const pier = local(wing, 8.06 + 3.43 * sign, 19.48);
            add(pier.x, pier.z, 1.19, 1.08, 4.16, 0, wing.yaw);
          }
        }
        continue;
      }
      if (wing.id === "golf") continue;
      if (wing.id === "music") {
        stageSolids(wing, add);
        continue;
      }
      if (wing.kind === "dining" || wing.id === "south-hall-1" || wing.id === "activity-3")
        continue;
      if (wing.id === "north-store-1") {
        const canopy = local(wing, 0, 12.08);
        add(canopy.x, canopy.z, 23.87, 2.46, 5.06, 3.94, wing.yaw);
        // Cover the overhang in the air without blocking the ground
        // or offering landings on the outer edge of the eave.
        for (const side of [-1, 1]) {
          const reach = side > 0 ? 14.6 : 13.06;
          const edge = local(wing, 0, (side * (reach + 11.25)) / 2);
          add(edge.x, edge.z, side > 0 ? 22.72 : 18.4, reach - 11.25, 13.89, 12.6, wing.yaw);
          const ridge = local(wing, side * 25.04, 0);
          add(ridge.x, ridge.z, 1.82, 3.67, 16.18, 14.39, wing.yaw);
        }
      }
      if (wing.id === "north-dining-1") {
        // Two different setbacks behind the pitched roof, shared with
        // the actual ground-level masonry. Keep the adjacent walk open.
        for (const section of serviceWing.sections) {
          const [a, b, n, f, h] = section as [number, number, number, number, number, number];
          const p = local(wing, (a + b) / 2, -(n + f + 0.32) / 2);
          add(p.x, p.z, b - a + 0.25, f - n + 0.32, h + 0.75, 0, wing.yaw);
        }
        for (const [x, z, w, d, h] of [
          [-20, -2.5, 36, 32, 21.4],
          [12, 3.5, 33, 31.4, 21.4],
          [28, 0.4, 15, 25, 21.4],
          [37, -1, 12, 15, 22.8],
          [41, -1.6, 6.7, 7.7, 7.75],
        ] as const) {
          const p = local(wing, x, z);
          add(p.x, p.z, w, d, h, 0, wing.yaw);
        }
        continue;
      }
      if (wing.kind === "teaching" && wing.id.startsWith("main-")) {
        const q = local(wing, -wing.w / 2 + 3.92, 0);
        add(q.x, q.z, 11.1, 13.23, wing.h + 5.2, 0, wing.yaw);
      }
      if (wing.kind === "rear") add(wing.x, wing.z - 10.03, 65.2, 1.36, 18.2);
      if (wing.id === "tennis-hall") {
        const apron = local(wing, 0, wing.d / 2 + 1.1);
        for (const sign of [-1, 1]) add(apron.x, apron.z + 7.4 * sign, 2.69, 7.65, 5.41, 5.11);
        add(wing.x, wing.z, 44.35, 43.35, 16.88, 16.29, wing.yaw);
      }
      if (wing.kind === "pool") {
        const g = poolStand;
        const part = (x: number, z: number, w: number, d: number, bottom: number, top: number) => {
          const q = local(wing, x, z);
          add(q.x, q.z, w, d, top, bottom, wing.yaw);
        };
        part(g.center, 7.39, 7.28, 2.26, 3.36, 3.68);
        part(g.annex, -7.39, 7.28, 2.26, 3.36, 3.68);
        const width = wing.w / 2 - g.split;
        part(g.center, 6.036, width, 0.08, g.base, g.base + 1.08);
        for (const side of [-1, 1])
          part(g.center + side * (width / 2 - 0.11), -0.61, 0.21, 10.53, g.base, 7.02);
        for (const [u, y, v, w, h, d] of g.parts.sandbrick0) {
          if (v !== -5.97) continue;
          part(u!, v, w!, d!, y! - h! / 2, y! + h! / 2 + 0.28);
        }
      }
      if (wing.kind === "gym") {
        // EW78-05, EW49-15, F22. The inclined columns on the
        // long edge are in front of the glazing, with a clear central
        // bay. Keep the shoe, shaft and recessed frame separate.
        add(wing.x, wing.z, wing.w, wing.d + 0.52, 13.94, 0, wing.yaw);
        for (const s of [-1, 1]) {
          for (const x of hall.stations) {
            const shoe = local(wing, x, s * hall.shoe);
            add(shoe.x, shoe.z, 0.85, 0.85, 0.46, 0, wing.yaw, undefined, true);
            const h = hall.tops[s < 0 ? 0 : 1]!;
            for (let j = 0; j < 5; j++) {
              const band = (hall.crown - hall.shoe) / 5;
              const shaft = local(wing, x, s * (hall.shoe + (j + 0.5) * band));
              add(
                shaft.x,
                shaft.z,
                0.63,
                0.63 + band,
                0.37 + ((j + 1) * (h - 0.37)) / 5,
                0.37 + (j * (h - 0.37)) / 5,
                wing.yaw,
                undefined,
                true,
              );
            }
            const frame = local(wing, x, s * (wing.d / 2 + 0.9));
            add(frame.x, frame.z, 0.59, 0.61, 12.2, 0, wing.yaw, undefined, true);
          }
          for (const x of [-8.39, 7.85]) {
            const pier = local(wing, s * (wing.w / 2 + 3.71), -s * x);
            add(pier.x, pier.z, 0.88, 0.69, 5.84, 0, wing.yaw);
          }
          const landing = local(wing, s * (wing.w / 2 + 2.44), 0);
          add(landing.x, landing.z, 5.1, 23, 7.46, 5.68, wing.yaw);
          if (s > 0) {
            const stair = local(wing, wing.w / 2 + 2.89, -18.26);
            add(stair.x, stair.z, 4.18, 13.32, 7.35, 0, wing.yaw);
          } else {
            for (const sign of [-1, 1]) {
              for (const [a, b, d] of [
                [10.7, 12.56, 4.56],
                [12.56, 14.28, 3.87],
                [14.28, 16.24, 3.01],
                [16.24, 26, 2.2],
              ] as const) {
                const wall = local(wing, -wing.w / 2 - d / 2, (sign * (a + b)) / 2);
                add(wall.x, wall.z, d, b - a, 7.13, 0, wing.yaw, undefined, true);
              }
            }
          }
        }
        for (let i = 1; i < hall.profile.length; i++) {
          const [a, h] = hall.profile[i - 1]!,
            [b, k] = hall.profile[i]!;
          const centre = local(wing, 0, (a! + b!) / 2);
          add(
            centre.x,
            centre.z,
            hall.span * 2 + 0.4,
            b! - a! + 0.12,
            Math.max(h!, k!) + 0.46,
            Math.min(h!, k!) - 1.04,
            wing.yaw,
          );
        }
        continue;
      }
      if (wing.id.startsWith("biochem-lab-")) {
        add(
          wing.x,
          wing.z,
          wing.w + 2 * annex.overhang + 0.04,
          annex.half * 2 + 0.18,
          annex.ridge + annex.ridgeHeight / 2,
          annex.base - 0.23,
          wing.yaw,
          wing,
        );
      }
      add(
        wing.x,
        wing.z,
        wing.w + 0.64,
        wing.d + 0.58,
        level + wing.h + wing.rise + 2.4,
        0,
        wing.yaw,
        wing,
      );
    }
    function fan(x: number, z: number, r0: number, r1: number, a: number, b: number, h: number) {
      for (let i = 0; i < 32; i++) {
        const phi = a + ((b - a) * (i + 0.5)) / 32;
        add(
          x + ((r0 + r1) / 2) * Math.sin(phi),
          z + ((r0 + r1) / 2) * Math.cos(phi),
          (r1 * (b - a)) / 32 + 0.1,
          r1 - r0 + 0.1,
          h,
          0,
          phi,
        );
      }
    }
    diningWalls(add);
    fan(-516, -15, 23, 35.65, -2.41, -0.88, 9.4);

    fan(620, -447, 14.55, 25.8, -2.94, -0.2, 15.6);
    fan(621.7, -448.04, 0, 13.4, 0, Math.PI * 2, 14.3);
    add(625, -448, 44, 43, 17, 14.5);
    add(633.7, -427, 6.14, 5.97, 28.68);
    add(642.8, -469, 6.14, 5.97, 28.68);
    for (const s of [-1, 1]) {
      add(s * 11.68, gateZ, 8.7, 9.35, 3.9);
      add(s * 11.68, gateZ, 11, 11, 14.91, 9.6);
      for (const t of [-1, 1])
        for (const k of [-1, 1]) add(s * 11.68 + t * 2.38, gateZ + k * 2.61, 1.6, 1.6, 10.5);
      add(s * 37, gateZ, 42, 1.05, 3.68);
      add(s * 6.74, 151.32, 3.14, 1.29, 1.9);
      add(s * 5.22, 151.22, 0.59, 0.25, 5.33);
      for (const q of [0, 1]) add(s * (12.26 + q * 6.6), 154.45, 2.42, 1.61, 0.76);
      for (let i = 0; i < 10; i++) add(s * 32.3, 45 + i * 8.7, 0.87, 0.87, 4.05);
      for (const [x, w, d] of [
        [6.95, 7.9, 2.6],
        [19.06, 6.37, 1.8],
        [27.3, 7.8, 1.3],
      ] as const)
        add(s * x, d / 2, w, d, 36);
    }
    add(0, 0.42, 7.1, 0.84, 10.2);
    add(0, 2.35, 7.23, 4.86, 7.66, 7.17);
    add(0, -46, 38, 18, 16.85, 13);
    add(-8.29, 154.54, 1, 1, 3.66);
    add(-1.6, 71, 1.4, 1.4, 20);
    add(0, monumentZ, 2.45, 2.45, 6.6);
    add(0, monumentZ, 4, 4, 0.795);
    add(0, monumentZ, 3.04, 3.04, 1.157);
    gallerySolids(add);
    for (const tree of trees)
      if (tree.height >= 3.3 && tree.species !== "topiary") {
        const span = tree.stakes ? 0.93 : Math.min(0.66, 0.043 * tree.height);
        add(tree.x, tree.z, span, span, tree.y + tree.height * 0.72, tree.y, 0, undefined, true);
      }
  }
  // Only changed footprints (trees, street furniture, shop and hall posts)
  // may displace a previously saved position on unchanged pavement.
  displacedAt(x: number, z: number, feet: number) {
    return (
      this.cells
        .get(key(x, z))
        ?.some(
          (b) =>
            b.displacesPriorGround &&
            b.low <= feet + 1.92 &&
            b.high > feet + 0.04 &&
            covers(b, x, z),
        ) ?? false
    );
  }
  // A floor is valid if the whole body can stand there. Water, voids,
  // non-walkable eaves and the gap between roof and ground have no support.
  support(x: number, z: number, feet = 0, fromAir = false) {
    if (this.land.at(x, z) === Surface.Outside) return null;
    const obstacles = this.cells.get(key(x, z));
    let floor = this.land.elevation(x, z);
    const at = section(x, z);
    if (at) floor = tunnelFloor(at, floor, feet, radius);
    // An aerial descent cannot target the gallery through its tiled roof.
    if (feet >= galleryLevel - 0.4 && galleryAt(x, z)) {
      if (feet >= galleryLevel + 2.52) return null;
      floor = galleryLevel;
    }
    let onRoof = false;
    if (feet > 4 && obstacles) {
      const surface = courtRoof(x, z);
      if (surface !== undefined && surface <= feet + 0.44 && surface > floor) {
        onRoof = true;
        floor = surface;
      }
      for (const b of obstacles) {
        if (!b.roof || !covers(b, x, z, -0.75)) continue;
        const w = b.roof;
        if (w.kind === "library" || w.kind === "rear" || w.kind === "entry" || w.kind === "utility")
          continue;
        const top = roofLevel(w, x, z);
        if (top <= feet + 0.44 && top > floor) {
          onRoof = true;
          floor = top;
        }
      }
    }
    if (
      !onRoof &&
      (this.land.water(x, z) || (inside(x, z, pool, 0.74) && !inside(x, z, poolDeck, -0.32)))
    )
      return null;
    if (!fromAir && (floor > feet + 0.41 || feet > floor + 0.71)) return null;
    if (obstacles)
      for (const b of obstacles) {
        if (b.low > floor + 1.92 || !covers(b, x, z)) continue;
        if (b.roof && onRoof && roofLevel(b.roof, x, z) <= floor + 0.06) continue;
        if (b.high > floor + 0.04) return null;
      }
    return floor;
  }
  // Resolving the axes independently makes a walker drift sideways when
  // pushing straight against a wall that is oblique to the campus grid.
  // Return the tangent of the face actually crossed, in campus coordinates.
  wallTangent(from: Point, x: number, z: number, feet: number) {
    const group = this.cells.get(key(x, z));
    if (!group) return;
    for (const b of group) {
      if (
        Math.abs(b.sin * b.cos) < 0.00001 ||
        b.low > feet + 1.92 ||
        b.high <= feet + 0.04 ||
        !covers(b, x, z) ||
        covers(b, from.x, from.z)
      )
        continue;
      const dx = from.x - b.x,
        dz = from.z - b.z;
      const u = Math.abs(b.cos * dx - b.sin * dz) >= b.rx + radius;
      const v = Math.abs(b.sin * dx + b.cos * dz) >= b.rz + radius;
      if (u && v) return { x: 0, z: 0 };
      return u ? { x: b.sin, z: b.cos } : { x: b.cos, z: -b.sin };
    }
  }
  canFly(x: number, z: number, feet: number) {
    if (this.land.at(x, z) === Surface.Outside || this.land.elevation(x, z) > feet + 0.01)
      return false;
    if (!tunnelSpace(x, feet, z, 0.58, 2)) return false;
    const obstacles = this.cells.get(key(x, z));
    if (obstacles)
      for (const b of obstacles) {
        if (b.low > feet + 2 || feet > b.high + 0.5 || !covers(b, x, z, 0.58)) continue;
        if ((b.roof ? roofLevel(b.roof, x, z) : b.high) > feet + 0.04) return false;
      }
    return true;
  }
  // Follow the line of sight using the same oriented walls, bridge rails,
  // vaulted passages and terrain as the walker. The camera can look over water.
  cameraClear(x: number, y: number, z: number) {
    const pad = 0.21;
    if (!tunnelSpace(x, y - pad, z, pad, pad * 2) || y < this.land.elevation(x, z) + pad)
      return false;
    const group = this.cells.get(key(x, z));
    if (group)
      for (const b of group) {
        if (y < b.low - pad || y > b.high + pad || !covers(b, x, z, pad)) continue;
        if (!b.roof || y < roofLevel(b.roof, x, z) + pad) return false;
      }
    return true;
  }
  nearest(p: Point, range = 30) {
    for (let r = 0; r <= range; r += 0.75)
      for (let i = 0, n = Math.max(1, Math.ceil(7 * r)); i < n; i++) {
        const x = p.x + Math.sin((2 * Math.PI * i) / n) * r,
          z = p.z + Math.cos((2 * Math.PI * i) / n) * r;
        const y = this.support(x, z, this.land.elevation(x, z));
        if (y !== null) return { x, y, z };
      }
    return null;
  }
}
