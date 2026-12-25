import { originalPlan } from "./edition";
import { ceiling, opening, shurenGround } from "./shuren-plan";
import { doorHalf, pathLevel, sideDoors, wallRuns } from "./covered-plan";
import { dormBays, residence, residenceCeiling, residenceStorey } from "./dorm-plan";
import { connections, residenceLinks } from "./fixtures";
import { wings, type Wing } from "./site";

// Local +Z faces the courtyard. Use the same edge, finish levels and wall
// returns for the Sculta assembly, walking surface and collision index.
export const gallery = {
  recess: 2.48,
  tread: 0.16,
  floor: 0.265,
  edge: 0.28,
  step: 0.62,
  post: 0.46,
  crossbeam: 0.46,
};

// Keep the upper windows level with the galleries on the adjoining buildings.
// The other three connectors have their own beam depth and floor spacing.
export function linkSection(link: (typeof connections)[number]) {
  const [x, z, , , height] = link;
  const residential = residenceLinks.some(([u, v]) => u === x && v === z);
  const deck = residential ? gallery.floor + residenceStorey : 3.83;
  const clearance = residential ? deck - gallery.crossbeam : 3.63;
  const levels = Math.max(2, Math.round((height - deck) / (residential ? residenceStorey : 3.79)));
  const rise = residential ? residenceStorey : (height - deck) / levels;
  return { deck, clearance, levels, rise, residential };
}
export const porchPlan = {
  recess: 2.72,
  half: 2.78,
  clear: 1.36,
  soffit: 3.46,
  width: 12,
  steps: [3.85, 3.57, 3.29],
  rise: 0.1,
  floor: 0.35,
};
function plazaFittings(width: number, depth: number, library: boolean) {
  const result: {
    u: number;
    v: number;
    w: number;
    d: number;
    kind: "shelves" | "column" | "reading" | "display" | "bench";
  }[] = [];
  for (const side of [-1, 1]) {
    for (const u of [6.6, 15, 23]) {
      result.push({ kind: "column", u: side * u, v: -depth * 0.45, w: 0.54, d: 0.54 });
      if (library) {
        result.push({ kind: "reading", u: side * u, v: -depth * 0.665, w: 4.2, d: 2.28 });
        result.push({ kind: "shelves", u: side * u, v: -depth + 1.42, w: 5.6, d: 0.73 });
      } else {
        result.push({ kind: "display", u: side * u, v: -depth + 1.32, w: 5.7, d: 0.66 });
        result.push({ kind: "bench", u: side * u, v: -depth + 4.95, w: 3.55, d: 0.65 });
      }
    }
    for (const u of [8, 17]) {
      result.push({
        kind: library ? "shelves" : "display",
        u: side * u,
        v: -3.52,
        w: 5.72,
        d: 0.72,
      });
    }
    result.push({
      kind: "column",
      u: side * (width / 2 - 2.08),
      v: -depth * 0.45,
      w: 0.54,
      d: 0.54,
    });
  }
  return result;
}

function plan(wing: Wing) {
  const [name, x, z, width, depth, n, kind] = wing;
  const dorm = kind === "dorm";
  const clock = name === "乐诚堂中翼";
  const lobby = name === "图书馆" ? 1 : name === "四箴堂" ? -1 : 0;
  const home = dorm ? residence(wing, gallery.recess) : undefined;
  const sides = home ? (home.narrow ? [-1] : [-1, 1]) : kind === "class" ? [-1] : [];
  const bays = dorm ? dormBays(name) : Math.max(4, Math.round(width / 4.7));
  const pitch = width / bays;
  const left = x - width / 2;
  const right = x + width / 2;
  const end = right;
  const top = n * (dorm ? residenceStorey : 3.65) + 3.4;
  const photoHall = lobby < 0 && !originalPlan;
  const furniture = lobby
    ? plazaFittings(width, depth, lobby === 1).filter((t) => !photoHall || Math.abs(t.u) > 12)
    : [];
  return {
    x,
    z,
    width,
    depth,
    n,
    dorm,
    home,
    furniture,
    photoHall,
    clock,
    lobby,
    sides,
    bays,
    pitch,
    left,
    right,
    end,
    top,
  };
}
const plans = new Map(wings.map((wing) => [wing[0], plan(wing)]));
export const facadePlan = (wing: Wing) => plans.get(wing[0])!;
type Solid = (x: number, z: number, w: number, d: number, hi: number, lo?: number) => void;

export function addGallerySolids(wing: Wing, solid: Solid) {
  const {
    x,
    z,
    width: w,
    depth: d,
    dorm,
    lobby,
    sides,
    bays,
    pitch,
    left,
    right,
    top,
  } = facadePlan(wing);
  if (wing[6] === "art") return true; // The joined footprint is handled by hallSolids.
  if (lobby) {
    const p = porchPlan;
    const face = z + (lobby * d) / 2;
    const photo = facadePlan(wing).photoHall;
    const annex = lobby === 1 ? 4 * pitch : 0;
    solid(x, face - lobby * (d - 0.46), w + 0.34, 1.12, p.soffit);
    for (const dir of [-1, 1]) {
      if (dir > 0) solid(x + w / 2 - 0.28, z, 0.87, d, p.soffit);
      else {
        const door = lobby === 1 ? sideDoors.library : sideDoors.sizhen;
        for (const [a, b] of wallRuns(z - d / 2, z + d / 2, door.z))
          solid(door.x + 0.28, (a + b) / 2, 0.87, b - a, p.soffit);
        solid(door.x + 0.24, door.z, 0.76, doorHalf * 2, p.soffit, p.floor + 2.3);
        for (const sign of [-1, 1])
          solid(door.x + 0.56, door.z + sign * doorHalf, 1.14, 0.19, p.soffit);
      }
      const outer = w / 2 + 0.17;
      if (photo) {
        solid(x + (dir * (outer + opening)) / 2, face + 0.36, outer - opening, 1.04, ceiling);
        solid(x + (dir * (outer + 12)) / 2, z, outer - 12, d, ceiling, p.soffit);
        continue;
      }
      solid(x + (dir * (outer + p.half)) / 2, face - lobby * 0.39, outer - p.half, 1.07, p.soffit);
      solid(x + (dir * (p.half + p.clear)) / 2, face, p.half - p.clear, 0.24, p.soffit);
      solid(x + dir * (p.clear + 0.05), face - lobby * 0.64, 0.12, 1.35, 2.86);
      solid(x + dir * (p.half - 0.075), face - (lobby * p.recess) / 2, 0.15, p.recess, p.soffit);
      solid(
        x + (dir * (p.half + p.clear)) / 2,
        face - lobby * p.recess,
        p.half - p.clear,
        0.2,
        p.soffit,
      );
      solid(x + dir * p.clear, face - lobby * (p.recess + 0.56), 0.16, 1.16, p.soffit);
    }
    for (const a of facadePlan(wing).furniture)
      solid(
        x + a.u,
        face + lobby * a.v,
        a.w,
        a.d,
        a.kind === "bench" ? 0.84 : a.kind === "reading" ? 1.36 : p.soffit,
      );
    if (!photo)
      for (const v of [0, p.recess])
        solid(x, face - lobby * v, p.clear * 2, 0.16, p.soffit, p.floor + 2.3);
    for (const [center, width, height] of [
      [x - annex / 2, w - annex, top],
      [x + (w - annex) / 2, annex, top - 3.65],
    ] as const) {
      if (!width) continue;
      solid(center, z, width + 0.34, d + 0.39, height, photo ? ceiling : p.soffit);
      solid(center, z, width + 1.4, d + 1.6, height, height - 4);
    }
    return true;
  }
  if (!dorm) return false;
  const roof = residenceCeiling;
  const home = facadePlan(wing).home!;
  for (const a of home.walls) solid(a.x, a.z, a.w + 0.12, a.d + 0.18, roof);
  if (home.west) {
    for (const side of [-1, 1])
      solid(home.left + 0.56, home.door + side * home.opening, 1.13, 0.16, roof);
  } else {
    for (const side of [-1, 1])
      solid(
        home.door + side * home.opening,
        home.court + (home.narrow ? 0.12 : 0.58),
        0.16,
        home.narrow ? 0.35 : 1.2,
        roof,
      );
  }
  if (home.through !== undefined) {
    solid(home.through, home.returnZ, home.opening * 2, 0.18, roof, gallery.floor + 2.3);
    for (const side of [-1, 1])
      solid(home.through + side * home.opening, home.returnZ, 0.18, 0.35, roof);
  }
  solid(x, z, w + 0.34, d + 0.39, top, roof);
  solid(x, z, w + 1.4, d + 1.6, top, top - 4);
  for (const side of sides) {
    const face = z + (side * d) / 2;
    solid(left + 0.22, face - (side * gallery.recess) / 2, 0.66, gallery.recess, roof);
    solid(right - 0.22, face - (side * gallery.recess) / 2, 0.66, gallery.recess, roof);
    for (let i = 0; i <= bays; i++) solid(left + i * pitch, face, gallery.post + 0.09, 0.61, roof);
  }
  return true;
}

export function galleryFloor(x: number, z: number) {
  for (const p of plans.values()) {
    if (x < p.left || x > p.right || Math.abs(z - p.z) > p.depth / 2 + 4) continue;
    if (p.photoHall) {
      if (z <= p.z + p.depth / 2) {
        const level = shurenGround(x, z);
        if (level !== undefined) return level;
      }
      continue;
    }
    if (p.lobby && Math.abs(z - p.z) <= p.depth / 2) return porchPlan.floor;
    if (p.lobby && Math.abs(x - p.x) <= porchPlan.width / 2) {
      const v = (z - p.z) * p.lobby - p.depth / 2;
      if (v < -porchPlan.recess) continue;
      for (let i = porchPlan.steps.length - 1; i >= 0; i--) {
        if (v <= porchPlan.steps[i]!)
          return porchPlan.floor - (porchPlan.steps.length - 1 - i) * porchPlan.rise;
      }
    }
    if (!p.home) continue;
    if (z >= p.home.court && z <= p.home.rear) return gallery.floor;
    for (const side of p.sides) {
      const v = (z - p.z) * side - p.depth / 2;
      if (v < -gallery.recess) continue;
      if (v <= gallery.edge) return gallery.floor;
      if (v <= gallery.step) return gallery.tread;
    }
  }
  for (const door of Object.values(sideDoors))
    if (x > door.x - 1.08 && x < door.x && Math.abs(z - door.z) < 1.67) return 0.24;
  return pathLevel(x, z);
}
