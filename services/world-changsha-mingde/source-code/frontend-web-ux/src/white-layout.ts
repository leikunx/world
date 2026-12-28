import { gymRoofSolids } from "./gym-roof";
import {
  courtRails,
  courtLintel,
  courtFace,
  shutterDepth,
  courtShutters,
  courtVerge,
} from "./gym-court-plan";
import { southGym as foyer, southTreads } from "./gym-south-plan";
import {
  gymCourtApproach,
  gymEastPaving,
  gymPavingDepth,
  gymStairPaving,
  gymWalkWay,
} from "./gym-walk";
import { masts, plinth, planters, westLaneJoin } from "./west-court-plan";
import { endHardware, floodlights, floodHeads } from "./court-hardware";
import { shafts, frameLegs, beams, stepRise } from "./apron";
import { deckSteps, deckLevel, equipment } from "./exercise-deck";
import { singles, parallel, mats, rubberTop } from "./exercise-plan";
import { beforeStand, revisedGround, laterBend, originalPlan } from "./edition";
import {
  links,
  linkPiers,
  walks,
  walkPost,
  walkRoofRuns,
  wallPortalPost,
  westOpening,
} from "./covered-plan";
import {
  arbor,
  forecourtStones,
  lionPlinth,
  bridge,
  memorialWall,
  versePath,
  basketball,
  offset,
  southGate,
  track,
  type Frame,
} from "./fixtures";
import {
  courtColumns,
  courtRows,
  deck,
  gym,
  gymTreads,
  landing,
  rostrum,
  standSteps,
  summit,
  upperStart,
  drop,
  eachEdge,
  flights,
  stairs,
  midpoint,
  stairOuter,
  stairInner,
  southLandingStart,
  southLandingEnd,
  deckTop,
  pitchY,
} from "./field-plan";
// One placement list for the interactive map and the standalone Sculta scene.
import survey from "../../../data/survey/grounds.json" with { type: "json" };
import {
  northCourtEastBed,
  northCourtPaving,
  northCourtPlanting,
  northCourtSoil,
  northCourtTop,
} from "./north-court-plan";
import { northStepsPaving, northStepsPavingDepth } from "./north-steps-paving";
import { boundary, c, inside, local, pathWidth, s, theta } from "./site";
import { southSteps, southVolumes } from "./south-bend";
import { bambooBeds, trees } from "./plantings";
import { wallBridgeApproach, wallPortal, wallRoad } from "./wall-plan";

type Point = { x: number; y: number; z: number };
export type Bounds = { min: Point; max: Point };
type Place = (
  key: string,
  color: number,
  x?: number,
  y?: number,
  z?: number,
  w?: number,
  h?: number,
  d?: number,
  angle?: number,
) => void;

export function placeWhite(bounds: Record<string, Bounds>, put: Place) {
  const colors: Record<string, number> = {
    470107989: 0xd1d1c6,
    470178155: 0xadc1b7,
    470178157: 0xceaa95,
    470178179: 0x99b29e,
    470178167: 0x85acb2,
  };
  for (const key of Object.keys(bounds)) {
    if (!key.startsWith("w")) continue;
    const id = key.slice(1);
    const base = ["470178157", "470178179", "470178173"].includes(id) ? -drop : 0;
    // Keep only the stand's plinth under the stepped seating and stairs.
    if (id === "470178173") {
      if (beforeStand) continue;
      put(key, 0xe7e5dc, 0, base, 0, 1, rostrum.start / bounds[key]!.max.y);
      continue;
    }
    put(key, colors[id] ?? 0xf7f6ef, 0, base);
    if (!colors[id]) {
      const box = bounds[key]!;
      const h = box.max.y;
      const v = { x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2 };
      put(key, 0xd0d0c9, 0, base + h - 0.65, 0, 1, 0.28 / h);
      put(key, 0xfffef6, -v.x * 0.008, base + h - 0.32, -v.z * 0.008, 1.008, 0.45 / h, 1.008);
    }
  }
  function bar(a: number[], b: number[], width: number, h: number, color: number, overlap = 0.2) {
    const [x, z] = a as [number, number],
      dx = b[0]! - x,
      dz = b[1]! - z;
    return put(
      "slab",
      color,
      x + dx / 2,
      h / 2,
      z + dz / 2,
      Math.hypot(dx, dz) + overlap,
      h,
      width,
      -Math.atan2(dz, dx),
    );
  }
  for (const [id, w] of Object.entries(survey.ways)) {
    // End the public access roads at the two gates on the edge of the base.
    if (id === "470178144" || id === "470178197") continue;
    const road = w.kind === "residential",
      width = w.kind === "gate" ? 3 : pathWidth(w.kind);
    if (laterBend && id === gymWalkWay) {
      for (const { x, z, top, length, width, angle } of [
        { ...gymEastPaving, angle: 0 },
        ...(revisedGround ? [{ ...gymCourtApproach, angle: 0 }] : []),
        ...gymStairPaving,
      ])
        put(
          "slab",
          0xe8e7de,
          c * x - s * z,
          top - gymPavingDepth / 2,
          s * x + c * z,
          length,
          gymPavingDepth,
          width,
          angle - theta,
        );
    } else if (width) {
      const height = road ? 0.13 : 0.12;
      const color = road ? 0xf6f4eb : 0xe8e7de;
      for (const [i, q] of w.p.slice(1).entries()) {
        const a = w.p[i]!;
        if (laterBend && id === "470178188") {
          const [, from] = local(a);
          const [, to] = local(q);
          const { north, south } = wallRoad;
          if (from > south && to < north) {
            // Leave the drive exposed where it replaces the north gallery floor.
            const atZ = (z: number) => {
              const fraction = (z - from) / (to - from);
              return a.map((coord, axis) => coord + (q[axis]! - coord) * fraction);
            };
            bar(a, atZ(south), width, height, color, 0);
            bar(atZ(north), q, width, height, color, 0);
            continue;
          }
        }
        bar(a, q, width, height, color);
      }
    }
  }
  // Use the same real-world anchors as the walk, rotated back to north-up.
  const block = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color = 0xf9f9f5,
    angle = 0,
  ) => put("slab", color, c * x - s * z, y, s * x + c * z, w, h, d, angle - theta);
  if (laterBend)
    for (const { x, z, top, length, width, angle } of northStepsPaving)
      block(
        x,
        top - northStepsPavingDepth / 2,
        z,
        length,
        northStepsPavingDepth,
        width,
        0xe8e7de,
        angle,
      );
  if (revisedGround) {
    for (const { west, east, north, south } of northCourtPaving)
      block(
        (west + east) / 2,
        northCourtTop - 0.065,
        (north + south) / 2,
        east - west,
        0.13,
        south - north,
        0xe8e7de,
      );
    for (const { west, east, north, south } of northCourtPlanting)
      block(
        (west + east) / 2,
        (northCourtSoil + 0.05) / 2,
        (north + south) / 2,
        east - west,
        northCourtSoil - 0.05,
        south - north,
        0xc1c8b1,
      );
    for (const { west, east, north, south, height } of northCourtEastBed)
      block(
        (west + east) / 2,
        (height + 0.05) / 2,
        (north + south) / 2,
        east - west,
        height - 0.05,
        south - north,
        0xc1c8b1,
      );
  }
  const framed =
    (frame: Frame) =>
    (
      u: number,
      v: number,
      y: number,
      w: number,
      h: number,
      d: number,
      angle = 0,
      color = 0xf2efe8,
    ) => {
      const [x, z] = offset(frame, u, v);
      block(x, y, z, w, h, d, color, frame[2] + angle);
    };
  // Keep the cultural walk legible at the same plan scale as the gates.
  // Slabs share the normal whitebox batch, including the two octagonal eaves.
  for (const { frame, bottom, width, height, depth } of forecourtStones)
    framed(frame)(0, 0, bottom + height / 2, width, height, depth, 0, 0xe3dfd1);
  for (const side of [-1, 1]) {
    const { frame, base, scale } = lionPlinth(side);
    const foot = framed(frame);
    foot(0, 0, base + 0.5 * scale, 1.14 * scale, scale, 1.26 * scale);
    foot(0, 0, base + 1.72 * scale, 0.82 * scale, 1.56 * scale, 0.91 * scale, 0, 0xeeeae3);
  }
  const [[eastX, eastZ], [westX, westZ]] = memorialWall;
  block(
    (eastX + westX) / 2,
    1.28,
    (eastZ + westZ) / 2,
    Math.hypot(eastX - westX, eastZ - westZ),
    2.55,
    0.73,
    0xe6e3d7,
    -Math.atan2(eastZ - westZ, eastX - westX),
  );
  block(eastX - 1.65, 1.45, eastZ, 3.12, 2.9, 0.95);
  for (let i = 1; i < versePath.length; i++) {
    const [x, z] = versePath[i - 1]!,
      [u, v] = versePath[i]!;
    block(
      (x + u) / 2,
      1,
      (z + v) / 2,
      Math.hypot(x - u, z - v),
      2,
      0.55,
      0xddd9c8,
      -Math.atan2(z - v, x - u),
    );
  }
  for (let i = 0; i < 8; i++) {
    const width = 43 - 3.25 * i;
    block(-96 - width / 2, 0.065, 25.6 + i * 2.735, width, 0.12, 2.735, 0xb2c3ba);
  }
  const [ax, az] = arbor;
  for (const yaw of [0, Math.PI / 4]) {
    for (const [y, span, h] of [
      [0.15, 7.8, 0.3],
      [3.88, 7.1, 0.32],
      [5.48, 5.8, 0.3],
      [6.02, 3.5, 0.78],
      [6.64, 1.82, 0.52],
    ] as const) {
      const color = y > 3 ? 0xd0d1ce : 0xf7f6ef;
      const flat = span * Math.tan(Math.PI / 8);
      block(ax, y, az, span, h, flat, color, yaw);
      block(ax, y, az, flat, h, span, color, yaw);
    }
    for (const side of [-1, 1])
      for (const end of [-1, 1]) {
        const [x, z] = offset([ax, az, yaw], side * 1.106, end * 2.67);
        block(x, 2, z, 0.31, 3.5, 0.31);
      }
  }
  for (let i = 0; i < 18; i++) {
    const span = (bridge.end - bridge.start) / 18;
    const x = bridge.start + (i + 0.5) * span;
    const height = bridge.top(x);
    block(x, height - 0.12, bridge.z, span + 0.01, 0.28, 4.08);
    for (const side of [-1, 1])
      block(x, height + 0.55, bridge.z + side * 1.91, span + 0.01, 1.1, 0.19);
  }
  block(99, 0.28, -34, 3.24, 0.56, 5.33);
  block(99, 1.46, -34.79, 0.99, 1.9, 2.68, 0xd7d7ce);
  block(99.23, 1.53, -32.45, 0.4, 2.88, 0.59, 0xd7d7ce);
  block(155.24, 5, -34, 0.23, 0.89, 8.24, 0xd0d1ce);
  if (laterBend) {
    const { west } = westLaneJoin;
    const { east } = wallBridgeApproach;
    const { north, south, top } = wallRoad;
    block(
      (west + east) / 2,
      top / 2,
      (north + south) / 2,
      east - west,
      top,
      south - north,
      0xd5d3c9,
    );
  }
  for (const walk of walks) {
    const { x, z, step, half, bays } = walk;
    const southWalk = step > 0;
    for (const [from, to] of walkRoofRuns(walk, 0.5))
      block(x, 4.34, (from + to) / 2, 4.92, 0.74, to - from, 0xd0d0c9);
    if (laterBend && !southWalk) {
      const { north, south, width, beamBottom, beamTop } = wallPortal;
      block(
        x,
        (beamBottom + beamTop) / 2,
        (north + south) / 2,
        5.12,
        beamTop - beamBottom,
        south - north + width,
        0xd0d0c9,
      );
    }
    for (let i = 0; i <= bays; i++) {
      const portal = wallPortalPost(southWalk, i);
      const height = portal === undefined ? 4 : wallPortal.beamBottom;
      const width = portal === undefined ? 0.56 : wallPortal.width;
      for (const side of [-1, 1])
        if (walkPost(southWalk, side, i))
          block(x + side * half, height / 2, portal ?? z + i * step, width, height, width);
    }
  }
  if (westOpening) {
    const { x, z, span, sill } = westOpening;
    block(x, 4, z, 0.54, 0.61, span, 0xe7e5de);
    block(sill.x, sill.height / 2, sill.z, sill.width, sill.height, sill.length, 0xe8e7de);
  }
  for (const { x, z, width, depth, height } of bambooBeds) {
    block(x, 0.18, z, width, 0.36, depth, 0xe3dece);
    const clumps = Math.floor(depth / 0.77);
    for (let i = 0; i < clumps; i++)
      block(
        x,
        height / 2,
        z + ((i + 0.5) / clumps - 0.5) * (depth - 0.36),
        width * 0.46,
        height * (0.87 + 0.13 * Math.cos(3 * i)),
        0.52,
        0xb4c1af,
      );
  }
  for (const [l, r, n, s] of links)
    block((l + r) / 2, 3.73, (n + s) / 2, r - l, 0.41, s - n, 0xe7e5de);
  for (const [x, z] of linkPiers) block(x, 1.8, z, 0.55, 3.6, 0.55);
  block(115, 0.09, -34, 66, 0.16, 55, 0xe8e5d9);
  for (const sign of [-1, 1]) {
    block(155, 2.5, -34 + 14.4 * sign, 6.7, 5, 10.5);
    block(155, 5, -34 + 14.4 * sign, 7.3, 0.52, 11);
    for (const z of [4.93, 8.32])
      for (const x of [153.15, 156.85]) block(x, 4, -34 + sign * z, 1.1, 8, 1.1);
  }
  block(155, 7.45, -34, 4.8, 2, 18.8, 0xe1e0d7);
  block(155, 8.6, -34, 6.6, 0.59, 21.5);
  block(155, 9.65, -34, 4.2, 1.6, 11.4);
  block(155, 10.56, -34, 4.99, 0.45, 12.05);
  // Use the same two uprights and open threshold as the south gate in the walk.
  const portal = framed(southGate);
  for (const side of [-1, 1]) portal(5.37 * side, 0, 2.4, 1.28, 4.8, 1.68);
  portal(0, 0, 5.11, 13.12, 1.52, 2.2, 0, 0xe1e0d7);
  portal(0, 0, 6.02, 14, 0.36, 3.34);
  block(75.24, 20.2, -34, 17.1, 2.4, 23.3);
  block(75.24, 21.55, -34, 18.25, 0.56, 25.2);
  block(76.2, 23.34, -34, 12.2, 3.1, 10.5, 0xdfded7);
  block(76.2, 25.65, -34, 16.35, 1.64, 14.76);
  // Existing stair supports, contemporary brick wing and recessed access.
  if (laterBend) {
    // The map uses upright slabs. Share the sloped profile used by flying
    // players and start the slabs at the existing white hall's top.
    gymRoofSolids((x, z, w, d, hi, lo = 0) => {
      block(x, (hi + lo) / 2, z, w, hi - lo, d, 0xe1e4df);
    }, 14.985);
  } else {
    block(-49.2, 15.86, 36, 73.8, 1.75, 32.1);
    block(-49, 17.58, 36, 60.3, 1.8, 6.4, 0xe1e4df);
  }
  for (const { from, to, top } of gymTreads) {
    block(gym.x, top / 2, (from + to) / 2, 2 * gym.half, top, to - from, 0xece8df);
    if (from >= upperStart && from < summit) {
      for (const side of [-1, 1])
        block(
          gym.x + side * gym.bed,
          top + 0.27,
          (from + to) / 2,
          gym.bedWidth,
          0.54,
          to - from,
          0xb4c1af,
        );
    }
  }

  if (laterBend) {
    block(
      gym.x,
      (gym.height + courtLintel) / 2,
      courtFace,
      gym.glass,
      gym.height - courtLintel,
      shutterDepth,
    );
    for (const { x, w } of courtShutters)
      block(x, courtLintel / 2, courtFace, w, courtLintel, shutterDepth, 0xc9c7c1);
    for (const { x, w, z, d, top } of courtRails) block(x, top / 2, z, w, top, d, 0x7f9889);
    for (const { x, w, z, d, top } of courtVerge)
      block(x, (top + 0.43) / 2, z, w, top + 0.43, d, 0xaab89f);
    for (const { low, high, top } of southTreads) {
      block(foyer.x, top / 2, (low + high) / 2, foyer.half * 2, top, high - low, 0xece8df);
      if (high <= foyer.landing || low >= foyer.bedFoot) continue;
      for (const s of [-1, 1])
        block(
          foyer.x + s * foyer.planter,
          top + 0.27,
          (low + high) / 2,
          foyer.planterWidth,
          0.54,
          high - low,
          0xb4c1af,
        );
    }
    block(
      foyer.x,
      foyer.shade + 0.295,
      (foyer.door + foyer.canopy) / 2,
      21.9,
      0.59,
      foyer.canopy - foyer.door,
    );
  } else {
    // Restore the undivided rear wing in the comparison layouts.
    block(
      foyer.x,
      foyer.lintel / 2,
      (foyer.door + foyer.front) / 2,
      2 * foyer.clear,
      foyer.lintel,
      foyer.front - foyer.door,
    );
  }

  // Light lines for a scale model. Reuse the slab batch, without the
  // game's floor textures or animated players.
  const court = framed(basketball);
  for (const x of courtColumns)
    for (const z of courtRows) {
      court(x, z, 0.145, 15, 0.06, 28, 0, 0x9cb6ac);
      court(x, z, 0.201, 15, 0.052, 0.22);
      for (const side of [-1, 1]) {
        court(x + 7.5 * side, z, 0.201, 0.22, 0.052, 27.78);
        court(x, z + 14 * side, 0.201, 15.22, 0.052, 0.22);
        court(x, z + 11.1 * side, 0.205, 4.9, 0.064, 5.58, 0, 0xd2b8a5);
        const { foot, glass, reach, shared, depth, buildBase } = endHardware(z, side);
        if (buildBase) court(x, foot, 0.375, 1.26, 0.51, depth, 0, 0x889d8e);
        if (shared) {
          court(x, foot - side * 0.26, 1.25, 0.26, 1.36, 0.24);
          court(x, foot - side * 0.48, 2.12, 0.23, 1.18, 0.23);
          court(x, foot - side * 0.81, 2.91, 0.185, 0.66, 0.71);
        } else court(x, foot, 1.77, 0.32, 3.32, 0.32);
        const from = shared ? 1.05 : 0;
        court(x, (foot + glass - side * from) / 2, 3.39, 0.19, 0.2, reach - from);
        court(x, glass, 3.59, 1.82, 1.06, 0.14);
      }
    }
  if (masts.length) {
    block(plinth.x, plinth.y / 2, plinth.z, plinth.w, plinth.y, plinth.d);
    for (const { x, z, w, d } of planters) block(x, 0.38, z, w, 0.76, d, 0xd6ded7);
    for (const { x, z, height } of masts) block(x, height / 2, z, 0.14, height, 0.14, 0xb6bab8);
  }
  for (const { x, z, height } of floodlights) {
    court(x, z, height / 2, 0.2, height, 0.2);
    for (const [side, down, arm] of floodHeads) {
      court(x, z + (side * arm) / 2, height - down, 0.09, 0.09, arm);
      court(x - 0.11, z + side * arm, height - down, 0.21, 0.38, 0.46, 0, 0x656f70);
    }
  }
  const annex: Parameters<typeof southVolumes>[0] = (x, z, w, d, hi, lo, a) =>
    block(x, (hi + lo) / 2, z, w, hi - lo, d, 0xeae7df, a);
  southVolumes(annex);
  southSteps(annex);
  // These solids retain their measured XY positions in the north-up kit.
  put(
    "apronFill",
    laterBend ? 0x88b5a6 : 0xd1d1c6,
    0,
    laterBend ? pitchY : 0,
    0,
    1,
    laterBend ? 0.16 : 3,
  );
  if (laterBend) {
    put("upperYard", 0xe0ddd0, 0, 0.058, 0, 1, 0.055);
    put("hardCourt", 0xd1d1c6, 0, pitchY + 0.012, 0, 1, 0.032);
    put("stepLip", 0x577e70, 0, pitchY + stepRise, 0, 1, stepRise);
    put("stepDeck", 0x9eb9a6, 0, rubberTop, 0, 1, stepRise);
    for (const [x, z, h] of [...shafts, ...frameLegs])
      block(x, rubberTop + h / 2, z, 0.13, h, 0.13, 0x68706a);
    for (const [x, z, a, b, h] of beams)
      block(
        (x + a) / 2,
        rubberTop + h,
        (z + b) / 2,
        Math.hypot(x - a, z - b),
        0.1,
        0.1,
        0xd7d3b8,
        -Math.atan2(b - z, a - x),
      );
  }
  if (!originalPlan) {
    const post = (x: number, z: number, base: number, h: number, d = 0.14) => {
      block(x, base + h / 2, z, d, h, d, 0x9b9d98);
    };
    for (const [x, z, w, d] of mats) block(x, rubberTop / 2, z, w, rubberTop, d, 0xabc7b5);
    singles.posts.forEach((x, i) =>
      post(x, singles.z, rubberTop, singles.heights[i === 2 ? 1 : 0] + 0.14),
    );
    singles.heights.forEach((h, i) =>
      block(
        (singles.posts[i]! + singles.posts[i + 1]!) / 2,
        h + rubberTop,
        singles.z,
        2.01,
        0.082,
        0.082,
        0x93948e,
      ),
    );
    if (beforeStand) {
      for (const step of deckSteps)
        block(step.x, step.top / 2, step.z, step.w, step.top, step.d, 0xe6e4db);
      const {
        pivot: [x, z],
        high,
        seat,
        height,
        ends,
        rails,
        railTop,
        beds,
      } = equipment;
      post(x, z, deckLevel, height, 0.21);
      for (const k of [-1, 1]) {
        block(x + k * seat, deckLevel + 0.45, z, 0.48, 0.14, 0.46);
        post(x + k * 0.46, z, deckLevel + 0.43, height - 0.43, 0.09);
      }
      block(x, deckLevel + height, z, 1.06, 0.15, 0.36);
      for (const [i, [u, v, h]] of high.entries()) {
        post(u, v, deckLevel, h);
        if (i === 0) continue;
        const [a, b, t] = high[i - 1]!;
        block(
          (a + u) / 2,
          deckLevel + Math.min(h, t) - 0.108,
          (b + v) / 2,
          Math.hypot(a - u, b - v),
          0.08,
          0.08,
          0x93948e,
          -Math.atan2(b - v, a - u),
        );
      }
      for (const v of rails) {
        for (const u of ends) post(u, v, deckLevel, railTop);
        block(
          (ends[0] + ends[1]) / 2,
          deckLevel + railTop,
          v,
          ends[0] - ends[1],
          0.1,
          0.1,
          0x93948e,
        );
      }
      for (const [u, v, r] of beds) post(u, v, deckLevel, 0.33, 2 * r);
    } else
      for (const u of parallel.rails) {
        for (const dir of [-1, 1])
          post(u, parallel.z + dir * parallel.support, rubberTop, parallel.height);
        block(u, rubberTop + parallel.height, parallel.z, 0.09, 0.09, 2 * parallel.half, 0x93948e);
      }
  }
  const stadium = framed(track);
  const field = (u: number, v: number, w: number, d: number, a = 0) =>
    stadium(u, v, 0.235 - drop, w, 0.05, d, a, 0xf4f4ee);
  for (const n of [-1, 1]) {
    field(33 * n, 0, 0.44, 103.56);
    field(0, 52 * n, 66.44, 0.44);
    for (const [half, depth] of [
      [20.16, 16.5],
      [9.16, 5.5],
    ] as const) {
      field(0, (52 - depth) * n, 2 * half + 0.44, 0.44);
      for (const sign of [-1, 1]) field(sign * half, (52 - depth / 2) * n, 0.44, depth - 0.44);
    }
    for (const side of [-1, 1]) stadium(3.66 * side, n * 52, 1.44 - drop, 0.17, 2.45, 0.17);
    stadium(0, n * 52, 2.64 - drop, 7.49, 0.17, 0.17);
  }
  field(0, 0, 65.56, 0.44);
  const angle = Math.PI / 12;
  for (let i = 0; i < 24; i++) {
    const a = i * angle;
    field(Math.sin(a) * 9.15, Math.cos(a) * 9.15, 2 * 9.15 * Math.tan(angle / 2), 0.44, a);
  }
  if (!beforeStand) {
    const r = rostrum;
    const mid = (r.inner + r.front) / 2,
      span = r.front - r.inner;
    stadium((r.inner + r.rear) / 2, 0, deck / 2 - drop, r.inner - r.rear, deck, r.edge * 2);
    for (const side of [-1, 1]) {
      stadium(mid, (side * (r.edge + landing)) / 2, deck / 2 - drop, span, deck, r.edge - landing);
      for (const step of standSteps)
        stadium(mid, side * step.v, step.y / 2 - drop, span, step.y, r.run);
      for (let i = 0; i < 12; i++) {
        const h = 2.86 + 0.286 * i;
        stadium(
          -47.42 - i * 0.95,
          (side * (75.5 + r.edge)) / 2,
          h / 2 - drop,
          0.95,
          h,
          75.5 - r.edge,
        );
      }
    }
    for (let i = -2; i <= 2; i++) stadium(-57.8, i * 7.6, 6 - drop, 0.62, 12, 0.64);
    stadium(-52.3, 0, 12.25 - drop, 16, 0.6, 36);
  }
  eachEdge(([x, z], [u, v], kind) => {
    if (kind !== "rim") return;
    stadium(
      (x + u) / 2,
      (z + v) / 2,
      -drop / 2 + 0.21,
      Math.hypot(x - u, z - v),
      drop + 0.42,
      0.38,
      -Math.atan2(v - z, u - x),
      0xd6d1c4,
    );
  });
  stadium(
    midpoint,
    (southLandingStart + southLandingEnd) / 2,
    (deckTop - drop) / 2,
    stairOuter - stairInner,
    drop + deckTop,
    southLandingEnd - southLandingStart,
  );
  for (const f of flights)
    for (const p of stairs(f))
      stadium(p.u, p.v, (p.y - drop) / 2, f.width, p.y + drop, p.len, f.dx ? Math.PI / 2 : 0);
  // Rotate the walk's exact planting positions back to north-up. The
  // detached white model ends at the boundary, without the street trees.
  for (const { x, z, y, h, r, plot } of trees) {
    if (!inside(x, z, boundary)) continue;
    const u = c * x - s * z,
      v = s * x + c * z;
    const base = plot === "SW" ? rubberTop : Math.min(0, y);
    const stem = y - base + h * 0.65;
    put("disc", 0xa9a99d, u, base + stem / 2, v, h * 0.056, stem, h * 0.056);
    put("crown", 0xb4c1af, u, y + h * 0.655, v, 2 * r, h * 0.69, 2 * r);
  }
}
