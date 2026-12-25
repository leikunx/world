import { end as approachZ, rows as approach, planter } from "./library-approach";
import { audienceFrame } from "./theatre";
import { islet } from "./islet";
import { onSouthField, pitches } from "./sports-sites";
import { alignment, streetTrees, campusBend, campusExit, tunnelWarning } from "./avenues";
import southernRoads from "../../../data/survey/residential-streets.json";
import {
  pedestrianLanes,
  treeWells,
  towers,
  common,
  gardenGate,
  gardenWall,
} from "./foothill-sites";
import { treeWells as squareWells } from "./north-quarter";
import { portalLights, localToBore, capLevel, section, tunnelPoint } from "./tunnel";
import { halls } from "./residential-sites";
import { yulanTrees } from "./yulan";
import { keepOpen, pavilion } from "./hills";
import { crossings } from "./crossings";
import { plantedBeds, lamps, seats, roadNames } from "./site-plan";
import { beds, flowerBanks } from "./beds";
import { places } from "./places";
import type { Species } from "./plants";
import { Land, Surface } from "./land";
import { noise, local, toLocal, wings, type Point } from "./survey";
export type Plant = Point & {
  height: number;
  radius: number;
  y: number;
  species: Species;
  direction: number;
  value: number;
  tone?: number;
  stakes?: boolean;
  avenue?: { yaw: number };
};
export const sizes: Record<Species, number> = {
  bay: 10,
  banyan: 9.1,
  laurel: 10,
  pine: 11,
  shrub: 1.55,
  topiary: 2.72,
  palm: 14,
};

export function plantings(land: Land, seed = 517) {
  const rng = noise(seed);
  const open = [
    ...towers.map((t) => ({ ...t, w: t.w + 5, d: t.d + 5 })),
    { ...common, w: 15, d: 15 },
    { ...gardenGate, w: 13.6, d: 4 },
    ...gardenWall.map((p) => ({ ...p, d: 1.2 })),
    ...halls.map((h) => ({ ...local(h, 0, h.d / 2 + 2), yaw: h.yaw, w: h.w + 8, d: h.d + 5 })),
    ...crossings.map((p) => ({ ...p, w: p.length + 9, d: p.width + 3.2 })),
    ...plantedBeds,
    { ...tunnelWarning, w: 0.829, d: 0.35 },
    ...roadNames.map((p) => ({ ...p, w: 0.69, d: 0.69 })),
    ...seats.map((p) => ({ ...p, w: 1.9, d: 0.68 })),
    ...lamps.map((p) => ({ ...p, w: 0.3, d: 0.3 })),
  ];
  const plants: Plant[] = [];
  const apronTrees: Plant[] = [];
  function plant(
    species: Species,
    x: number,
    z: number,
    height: number,
    y = land.ground(x, z),
    variation = rng,
  ) {
    const scale = height / sizes[species];
    const radius =
      (species === "pine"
        ? 1.45
        : species === "shrub"
          ? 1.27
          : species === "topiary"
            ? 1.42
            : species === "palm"
              ? 4.1
              : species === "banyan"
                ? 5.7
                : 4.3) * scale;
    plants.push({
      x,
      z,
      height,
      radius,
      y,
      species,
      direction: variation() * Math.PI * 2,
      value: 0.76 + variation() * 0.47,
    });
  }
  for (const s of [-1, 1]) {
    for (const k of [38.5, 49.5]) {
      for (let n = 0; n < 11; n++)
        plant("palm", s * k + rng() * 0.76, 39.7 + n * 8.45, 11.7 + rng() * 3.43);
    }
    for (let i = 0; i < 15; i++) {
      plant(
        i % 2 === 0 ? "bay" : "laurel",
        s * (58.3 + rng() * 8.1),
        29.5 + i * 6.86,
        7.53 + rng() * 6.15,
      );
    }
    for (let i = 0; i < 12; i++) {
      const x = s * (21 + i * 9.43);
      plant("palm", x, 154.31 + rng() * 2.84, 8.65 + rng() * 3.5);
      plant("banyan", x + 2.1, 144.08, 7 + rng() * 5.2);
      if (Math.abs(x + 2.1) > 54) apronTrees.push(plants.at(-1)!);
    }
    for (let n = 0; n < 16; n++) {
      plant("shrub", s * (39 + rng() * 0.8), 42 + n * 5.33, 1.29 + rng() * 0.46, 0.21);
      plant("shrub", s * 51.7, 42 + n * 5.33, 1.6 + rng() * 0.9);
    }
    // The stepped beds follow the curved approaches, with four bushes
    // in each round planter. Retain the same 16 seeds on each side.
    for (let k = 0; k < 6; k++) {
      const a = approach[k * 3]!,
        b = approach[k * 3 + 3]!;
      const x = (a.x + b.x) / 2,
        z = (approachZ(a) + approachZ(b)) / 2;
      for (const inset of [1.22, 3.03])
        plant("shrub", s * (x - inset), z, 0.827, (k + 1) * 0.51 + 0.474);
    }
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2 + 0.785;
      plant(
        "shrub",
        s * planter[0] + 1.05 * Math.sin(angle),
        planter[1] + 1.05 * Math.cos(angle),
        1.065,
        3.775,
      );
    }
    for (const q of [0, 1]) {
      plant("topiary", s * (12.26 + q * 6.6), 154.45, 3.4 - q * 0.64, 0.69);
    }
    for (let q = 0; q < 2; q++) {
      const x = s * (12.26 + q * 6.6);
      for (const j of [-1, 0, 1]) plant("shrub", x + j * 0.61, 154.66, 0.62 + 0.07 * rng(), 0.74);
    }
  }
  function clear(x: number, z: number, clearance: number) {
    for (const p of open) {
      if (Math.abs(x - p.x) + Math.abs(z - p.z) > p.w + p.d + 4) continue;
      const q = toLocal(p, { x, z });
      if (Math.abs(q.x) < p.w / 2 + 1.7 && Math.abs(q.z) < p.d / 2 + 1.7) return false;
    }
    for (const w of wings) {
      if (Math.abs(x - w.x) + Math.abs(z - w.z) > w.w + w.d + clearance * 2) continue;
      const local = toLocal(w, { x, z });
      if (Math.abs(local.x) < w.w * 0.5 + clearance && Math.abs(local.z) < w.d * 0.5 + clearance)
        return false;
    }
    return true;
  }
  // Protect the short approach to each viewpoint. Seed candidates per
  // district cell so a new path cannot reshuffle a forest across campus.
  const axes = places.map((p) => ({ ...p, dx: Math.sin(p.yaw), dz: -Math.cos(p.yaw) }));
  function blocksView(x: number, z: number) {
    for (const p of axes) {
      const u = x - p.x,
        v = z - p.z;
      if (Math.abs(u) > 60 || Math.abs(v) > 60) continue;
      const along = u * p.dx + v * p.dz;
      if (
        u * u + v * v < 30 ||
        (along > 0 && along < 53 && Math.abs(u * p.dz - v * p.dx) < 4.6 + along * 0.094)
      )
        return true;
    }
    return false;
  }
  for (let i = -150; i <= 150; i++)
    for (let j = -110; j < 20; j++) {
      const rng = noise((seed + Math.imul(i, 199933)) ^ Math.imul(j, 371107));
      const x = (i + rng() * 0.78) * 8.3,
        z = (j + rng() * 0.78) * 8.3;
      if (Math.abs(x) < 76 && z > 14 && z < 170) continue;
      // Keep the centre of the Qixia peninsula as open lawn. The trees
      // follow the perimeter walk, leaving views of the two stone spans.
      if (z < -233 && z > -302 && x > -144 && x < -40) {
        const half = 12 + 1.02 * (-z - 233);
        if (Math.abs(x + 92) < half && z > -292 + (x + 136) * 0.12) continue;
      }
      if (
        z < -465 &&
        Math.abs(x + 217) < 75 &&
        (Math.hypot(x + 217, z + 534) < 37 ||
          (Math.abs(0.896 * (x + 217) - 0.444 * (z + 534)) < 5 &&
            Math.hypot(x + 217, z + 534) < 73))
      )
        continue;
      // J23-28. This is a row of young, supported saplings.
      // Do not populate the narrow verge with upland banyans.
      if (x > 559 && x < 581 && z > -380.5 && z < -369.5) continue;
      // Ruogu has an open garden on the slope. Leave the perimeter
      // forest intact and place its foreground groups below.
      if (x > 883 && x < 940 && z > -483 && z < -412 && z > 0.28 * (x - 882) - 490) continue;
      // The broad centre of the turning lawn in F26 is left open.
      if (x > -40 && x < 15 && Math.hypot((x + 20) / 26, (z + 415) / 39) < 1) continue;
      if (keepOpen(x, z)) continue;
      // Keep the ends of the retaining walls free of roots and branches.
      if (x < -565 && x > -765 && z < -182 && z > -357) {
        const m = localToBore(x, z);
        if (Math.abs(Math.abs(m.t) - 75) < 6.1 && Math.abs(m.r) < 21.5) continue;
        if (Math.abs(m.t) > 75 && Math.abs(m.t) < 111 && Math.abs(m.r) < 7.95) continue;
      }
      const kind = land.at(x, z);
      const wild = kind === Surface.Forest || land.ground(x, z) > 1;
      if (kind === Surface.Outside || land.water(x, z)) continue;
      if (kind === Surface.Path || kind === Surface.Asphalt || kind === Surface.Plaza) continue;
      if (
        x < -306 &&
        x > -583 &&
        z < -27 &&
        z > -164 &&
        [-2, 0, 2].some((u) => [-2, 0, 2].some((v) => land.at(x + u, z + v) === Surface.Path))
      )
        continue;
      if (!wild && (kind !== Surface.Grass || rng() > 0.218)) continue;
      if (!clear(x, z, wild ? 6 : 5) || blocksView(x, z)) continue;
      const h = wild ? 10 + rng() * 13 : 5 + rng() * 6;
      plant(rng() < 0.35 ? "laurel" : rng() < 0.54 ? "bay" : "banyan", x, z, h);
    }
  for (let i = -44; i < 46; i++) {
    if (Math.abs(i) < 4) continue;
    plant("pine", i * 10.3, 171.2, 5.3 + rng() * 2.63);
  }
  // Low trees on the opposite bank leave the red gables and stair towers in view.
  for (let i = -15; i <= 15; i++) {
    if (Math.abs(i) <= 5) continue;
    // The foreground of the square uses individual raised tree wells.
    const x = i * 8.42 + rng() * 1.65,
      z = -117.3 + Math.abs(x) * 0.089;
    if (clear(x, z, 3.4) && !land.water(x, z)) {
      plant(i % 3 ? "bay" : "banyan", x, z, 5.71 + rng() * 3.2);
      for (const s of [-1, 1]) plant("shrub", x + 1.51 * s, z - 0.71, 1.27 + rng() * 0.54);
    }
  }
  // The municipal road sits between two tree belts. Keep an opening in
  // front of the main entrance, including the distant view to the east.
  const edge = noise(seed + 108);
  for (let i = -112; i <= 112; i++) {
    const x = i * 11.35 + edge() * 4;
    for (const row of [213, 245, 326]) {
      if ((row === 213 && Math.abs(x) < 28) || (row === 245 && Math.abs(x) < 16)) continue;
      const z = row + edge() * (row === 213 ? 2 : 11);
      if (land.at(x, z) !== Surface.Outside || edge() < (row === 213 ? 0.08 : 0.26)) continue;
      plant(edge() < 0.44 ? "bay" : edge() < 0.61 ? "banyan" : "laurel", x, z, 7.8 + edge() * 8);
    }
  }
  for (const box of beds) {
    const along = box.w > box.d,
      length = Math.max(box.w, box.d);
    const count = ("pairs" in box ? box.pairs : undefined) ?? Math.floor(length / 0.842);
    for (let j = 0; j < count; j++) {
      const v = (j + 0.5) / count - 0.5;
      const x = box.x + (along ? v * length : 1.31);
      const z = box.z + (along ? 0.086 * rng() : v * length);
      if (flowerBanks.some((b) => b === box))
        plant("shrub", x, z + 0.18, 0.219 + rng() * 0.086, box.h + 0.085);
      else plant("shrub", x, z, 0.762 + rng() * 0.263, box.h - 0.089);
      if (along && box.h > 3) plant("shrub", x, z - 0.61, 1.28 + rng() * 0.34, box.h - 0.04);
    }
  }
  // Dark mulch, staggered hedges and the taller line of shade trees
  // all share one retaining edge. Use a local seed for every island.
  for (const box of plantedBeds) {
    const seedling = noise(seed ^ Math.round(box.x * 351.13 + box.z * 472.61));
    for (let i = 0; i < box.count; i++) {
      const q = local(box, box.w * ((i + 0.5) / box.count - 0.5), -0.22);
      plant(box.species, q.x, q.z, box.size * (0.88 + 0.24 * seedling()), box.h);
    }
    if (box.w < 2) {
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * i) / 3;
        const q = local(box, 0.62 * Math.cos(a), 0.61 * Math.sin(a));
        plant("shrub", q.x, q.z, 0.24 + 0.073 * seedling(), box.h);
      }
      continue;
    }
    // F26. Close the front hedge of a short bed at about 65 cm centres.
    // Keep its additional leaves on the island seed so taller trees in
    // other districts do not move when these hedges are filled in.
    const regular = Math.floor(box.w / 0.96);
    const count = Math.max(6, regular);
    for (let i = 0; i < count; i++) {
      const q = local(box, (box.w - 0.42) * ((i + 0.5) / count - 0.5), 0.29 + seedling() * 0.32);
      const phase = (i / count) * Math.PI * 3 + box.x * 0.5;
      const h = 0.92 + 0.32 * seedling() + 0.079 * Math.sin(phase);
      plant("shrub", q.x, q.z, h, box.h, i < regular ? rng : seedling);
      plants[plants.length - 1]!.tone = Math.sin(phase) > 0.5 ? 1 : Math.sin(phase) < -0.71 ? 2 : 0;
    }
  }
  // The two pools, transverse walk and outfield have continuous tree rows,
  // even when the seed leaves gaps in the neighbouring natural stands.
  const rows: [number, number, number, number, number, number][] = [
    // P 42–43 and M. East edge of the public apartment frontage.
    [-1057, 37.2, -1025, 46.9, 5.67, 7.21],
    [-1024, 47.6, -980, 55.81, 6.84, 7.67],
    // Qixia west bank and the public classroom wing.
    [-179, -136, -189, -135, 6, 8.7],
    [-164, -134, -148, -143, 6.5, 7.66],
    [-162, -154, -179, -227, 7.33, 8.07],
    [-178, -162, -188, -205, 7.14, 7.92],
    [-194, -224, -206, -259, 7.88, 8.35],
    [-208, -267, -208, -312, 7.21, 7.99],
    [-210, -320, -216, -354, 7.27, 8.3],
    [-217, -356, -222, -375, 7.1, 8.24],
    [-228, -383, -251, -414, 6.9, 8.13],
    // P, M: parallel planting on the pedestrian plaza. Keep the turn
    // into the library, mouths of the narrow bridges and cycle racks open.
    [-193, -111, -166, -116, 7.3, 7.9],
    [-151, -119, -136, -121, 7.3, 7.9],
    [-192, -98, -135, -106, 7.1, 8.15],
    [-124, -103, -70, -103, 7.35, 7.4],
    [-240, -105, -219, -94, 7.14, 8.18],
    [-197, -125, -178, -130, 6, 8.21],
    [-221, -117, -211, -113, 6, 8.5],
    [70, -103, 125, -99, 7, 7.9],
    [132, -99, 184, -94, 6.86, 8.06],
    [128, -119, 185, -109, 7.12, 7.88],
    [206, -94, 270, -89, 7.43, 8.67],
    [201, -108, 264, -104, 7.53, 8.4],
    [275, -89, 346, -84, 7.41, 8.42],
    [277, -103, 341, -97, 7.41, 8.61],
    [139, -131, 156, -131, 6.7, 7.63],
    [180, -131, 214, -121, 6.88, 7.24],
    [145, -143, 158, -140, 6.7, 7.45],
    [192, -173, 227, -155, 7.32, 8.11],
    [159, -183, 172, -176, 6.6, 7.83],
    [199, -152, 235, -141, 7.23, 7.8],
    [348, -136, 347, -173, 7.45, 8.6],
    [368, -132, 371, -181, 7.26, 8.5],
    [318, -133, 341, -128, 7, 7.61],
    [374, -128, 402, -129, 7, 8.25],
    [349, -77, 348, -51, 6.75, 8.08],
    [363, -126, 378, -126, 7.1, 8.64],
    [605, -69, 605, -51, 6.44, 8.27],
    [605, -38, 606, -7, 6.65, 8.75],
    [628, -70, 628, -53, 6.45, 8.09],
    [628, -35, 628, -12, 6.47, 8.07],
    // 071 / 072 / 075 / 083. Separate avenues on the outside of the
    // pool, along the square, and on both sides of the dormitories.
    [798, -76, 800, -39, 7.5, 8.4],
    [829, -27, 842, -30, 6.5, 7.3],
    [799, -9, 820, -20, 7.4, 8.6],
    [814, -103, 819, -149, 8.5, 8.6],
    [823, -99, 870, -99, 7.6, 7.8],
    [824, -173, 847, -239, 7.9, 9.4],
    [810, -178, 833, -235, 8.2, 8.8],
    [860, -278, 863, -358, 7.9, 9.2],
    [845, -280, 846, -346, 7.9, 9.2],
    [862, -260, 1007, -261, 7.7, 7.8],
    [866, -277, 1002, -278, 7.7, 8.1],
    [1020, -256, 1046, -232, 7.5, 8.7],
    [1056, -219, 1069, -155, 8.1, 8.7],
    [1070, -147, 1070, -107, 8, 8.5],
    [922, -177, 987, -177, 8.1, 6.6],
    [1004, -177, 1046, -177, 8, 6.6],
    [922, -101, 1064, -102, 8.1, 7.3],
    [877, -82, 1085, -85, 8.2, 7.4],
    [381, -257, 406, -261, 6, 7.4],
    [472, -318, 494, -343, 8.1, 7.5],
    [508, -350, 583, -362, 7.9, 8.1],
    [581, -206, 615, -295, 8.2, 9.3],
    [641, -302, 606, -388, 8.5, 8.3],
    [693, -66, 693, -58, 6, 8],
    [693, -47, 693, -33, 6, 8],
    [693, -20, 693, 0, 6, 8],
    [699, -77, 768, -77, 7.5, 8.5],
    [781, -70, 781, -17, 7, 8.4],
    [699, 5.5, 736, 5.5, 7, 8.1],
    [629, -98, 710, -98, 8, 8.1],
    [729, -98, 794, -98, 7.7, 8],
    [629, -170, 709, -170, 8.8, 8.7],
    [732, -170, 797, -170, 8.8, 8.7],
    [799, -150, 799, -112, 8.5, 8.1],
    [472, -71, 472, -53, 6.2, 9.2],
    [472, -39, 472, -13, 6.5, 9.1],
    [481, -71, 481, -53, 6.2, 9.2],
    [481, -39, 481, -13, 6.5, 9.1],
    [373.1, -70, 373.1, -56, 6, 7.8],
    [373.1, -35, 373.1, -12, 6, 7.8],
    [387, -80, 461, -80, 7.5, 8],
    [485, -80, 607, -80, 7.4, 8],
    [448, 1, 517, 1, 7.6, 11],
    [527, 7, 527, 88, 7.2, 10],
    [419, 44, 419, 92, 7, 10.7],
    [427, 108, 499, 108, 7.7, 10.3],
    [428, 21, 446, 7, 6.9, 10.9],
    [533, 57, 533, 94, 7.1, 9.5],
    [369, -192, 369, -132, 7.9, 8],
    [385, -255, 447, -255, 8, 8.5],
    [456, -196, 456, -130, 8.4, 9],
    [456, -246, 456, -210, 8, 9.5],
    [-621, 44, -599, 46, 7, 9],
    [-587, 46.14, -566, 47.82, 6.1, 6.65],
    [-559, 20, -559, 38, 7.9, 7.7],
    [-620, 3, -602, 4, 7.8, 9],
    [-586, 0, -567, 8, 7, 7.9],
  ];
  for (const [x0, z0, x1, z1, spacing, h] of rows) {
    const n = Math.max(1, Math.round(Math.hypot(x0 - x1, z0 - z1) / spacing));
    const along = noise(seed ^ Math.round(x0 * 41.2 + z0 * 13));
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n,
        z = z0 + ((z1 - z0) * i) / n;
      if (
        land.water(x, z) ||
        !clear(x, z, 2.3) ||
        blocksView(x, z) ||
        land.at(x, z) === Surface.Asphalt
      )
        continue;
      plant(i % 4 ? "bay" : "laurel", x, z, h * (0.86 + 0.23 * along()));
    }
  }
  // J07-01/03. Continuous shrubs on both sides, with taller branches
  // behind the lamps. Gaps behind the summit lead onto the two trails.
  const hillRandom = noise(seed ^ 814931);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 81; j++) {
      const z = 16 + j * 1.133;
      const q = local(pavilion, side * (3.84 + 0.52 * hillRandom()), z);
      plant("shrub", q.x, q.z, 1.63 + hillRandom() * 0.68);
      if (j % 8 === 2) {
        const t = local(pavilion, side * (8.38 + 1.7 * hillRandom()), z);
        plant(j % 3 === 0 ? "laurel" : "bay", t.x, t.z, 7.2 + hillRandom() * 3.2);
        if (j % 32 === 2) plants[plants.length - 1]!.tone = 1;
      }
    }
    for (let i = 0; i < 8; i++) {
      const q = local(pavilion, side * 8.87, 1.8 + i * 1.92);
      plant("shrub", q.x, q.z, 1.6 + hillRandom() * 0.52);
    }
  }
  // The scattered low bushes between the stones at Moon Bridge do not
  // form a wall. Keep the path and the open edge of the channel clear.
  const bank = noise(seed ^ 4357);
  for (const [x, z, w, d, n] of [
    [617, -145, 6, 8, 12],
    [620, -153, 6, 5, 9],
    [599, -145, 4.5, 7, 12],
    [594, -151, 5, 5, 9],
    [625, -151, 4.5, 7, 10],
    [594, -139, 6, 6, 11],
  ] as const)
    for (let i = 0; i < n; i++) {
      const u = x + (bank() - 0.5) * w,
        v = z + (bank() - 0.5) * d;
      if (land.at(u, v) !== Surface.Grass || !clear(u, v, 1)) continue;
      plant("shrub", u, v, 0.9 + bank() * 0.89);
      plants[plants.length - 1]!.tone = i % 3 === 1 ? 1 : 0;
    }
  for (const [i, p] of yulanTrees.entries())
    plant(i % 4 === 0 ? "laurel" : "bay", p.x, p.z, 6.48 + bank() * 3.3);
  // P 16–24. The pairs of courts have one green strip beside each
  // paved crossing. Leave the seats, aprons, paths and roadways clear.
  const groves: [number, number, number, number, number, number][] = [
    [897, -332, 896, -293, 7, 7.2],
    [924, -324, 923, -289, 7, 7.2],
    [954, -325, 953, -290, 7, 7.4],
    [981, -324, 980, -288, 7, 7.4],
    [937, -246, 936, -204, 6.8, 8.1],
    [969, -246, 968, -205, 6.8, 8.1],
    [994, -244, 993, -204, 6.8, 8.4],
    [1027, -244, 1026, -201, 7, 8.1],
    [934, -151, 933, -113, 6.4, 7.1],
    [964, -151, 963, -114, 6.5, 7.4],
    [994, -151, 993, -110, 7, 7.5],
    [1015, -150, 1014, -111, 6.5, 7.4],
    [1045, -149, 1044, -113, 6.5, 7.4],
    [933, -77, 932, -63, 6.5, 8.3],
    [961, -77, 960, -63, 6.6, 8.1],
    [989, -77, 988, -64, 6.1, 8.4],
    // East and west margins of the dormitory district.
    [955, -55, 986, -55, 5.8, 7.7],
    [993, -55.5, 1011, -56, 5.6, 8.1],
    [1019, -56, 1040, -57, 5.4, 8.6],
    [912, -44, 1017, -43, 6.7, 8.6],
    [1016, -44, 1115, -47, 6.8, 8.7],
    [917, -40, 1106, -42, 7.8, 7.9],
    [1031, -61, 1099, -61, 6.1, 7.7],
    [1112, -143, 1110, -103, 6.2, 8.5],
    [1087, -141, 1084, -109, 6.5, 7.5],
    [876, -347, 874, -285, 6.9, 8.7],
    [869, -335, 869, -287, 7.1, 8.2],
    [883, -357, 973, -344, 6.3, 8.4],
    [935, -342, 1006, -344, 7.2, 8.9],
    [911, -361, 1017, -350, 7.5, 10.9],
    [890, -367, 1012, -361, 8.2, 11.1],
    // J23-28 and P 35–41. The grass banks frame short cross paths.
    [503, -440, 516, -423, 5.5, 6.1],
    [538, -433, 557, -434, 6, 6.2],
    [545, -422, 564, -429, 6.3, 6.8],
    [555, -378, 573, -387, 6.2, 6.7],
    [532, -369, 554, -374, 5.5, 6.7],
    [517, -411, 501, -405, 6.2, 6.8],
    [-714, -119, -700, -88, 5.9, 7.5],
    [-688, -131, -674, -107, 5.2, 7.6],
    [-665, -154, -640, -111, 6.1, 7.4],
    [-675, -92, -646, -108, 6, 6.6],
    [-625, -84, -598, -40, 6, 7.9],
    [-745, -86, -730, -56, 6.4, 7.6],
    [-734, -134, -717, -98, 6.4, 7.2],
    [-716, -68, -692, -27, 6.4, 7.7],
    [-673, -33, -613, -12, 6.9, 8.8],
    [-681, -58, -622, -31, 6.3, 8.1],
    [-725, -16, -707, 14, 7.5, 7.8],
    [-678, 44, -710, 81, 7.4, 9.1],
    [-507, 37, -492, 66, 6.5, 6.6],
    [-489, 78, -490, 123, 6, 7.1],
    [889, -482, 886, -459, 6.1, 7.6],
    [934, -452, 949, -436, 7.2, 7.9],
  ];
  const garden = noise(seed ^ 2458);
  for (const [x0, z0, x1, z1, spacing, height] of groves) {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / spacing));
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n,
        z = z0 + ((z1 - z0) * i) / n;
      const surface = land.at(x, z);
      if (surface !== Surface.Grass && surface !== Surface.Forest) continue;
      if (!clear(x, z, 2.5) || blocksView(x, z)) continue;
      plant(i % 3 === 1 ? "laurel" : "bay", x, z, height * (0.92 + garden() * 0.19));
    }
  }
  for (const [x0, z0, x1, z1] of [
    [890, -476, 894, -461],
    [892, -458, 895, -447],
    [897, -443, 902, -441],
    [894, -449, 903, -458],
    [903, -478, 909, -469],
  ] as const) {
    for (let i = 0; i <= 11; i++) {
      const x = x0 + ((x1 - x0) * i) / 11 + garden() * 0.56,
        z = z0 + ((z1 - z0) * i) / 11 + garden() * 0.6;
      if (land.at(x, z) !== Surface.Grass || !clear(x, z, 1.95)) continue;
      plant("shrub", x, z, 1.06 + garden() * 0.88);
      if (i % 4 === 0) plants.at(-1)!.tone = 2;
    }
  }
  // EW17-27 and P, 39–44. Retain sight lines at the bend and at gates.
  // Street trunks are placed along frontages, independently of the seed
  // used to vary the woodland. Keep crossings open on paved side lanes.
  const courtRandom = noise(seed ^ 745618),
    onLane = pedestrianLanes();
  for (const [x0, z0, x1, z1, step, height] of [
    [-1161, -177, -1117, -133, 6.7, 7.65],
    [-1159, -189, -1121, -151, 6.4, 8.45],
    [-1117, -134, -1070, -79, 6.3, 8.35],
    [-1108, -139, -1068, -91, 6.4, 7.79],
    [-1065, -76, -1048, -68.5, 5.1, 7.88],
    [-1048, -68.5, -1012, -64.5, 5.9, 8.37],
    [-1049, -80, -1039, -77, 6.1, 7.3],
    [-1033, -76, -995, -75.6, 5.8, 7.18],
    [-1021, -65.5, -965, -66.8, 5.9, 7.96],
    [-982, -75, -962, -79, 5.6, 7.3],
    [-955.5, -69.7, -962.9, -5, 5.5, 6.65],
    [-962.93, 2, -972.26, 35, 5.5, 7.06],
    [-956, 4, -955, -9, 5.6, 5.29],
    [-966, 54, -889, 77, 6.3, 7.89],
    [-943, 49, -891, 64, 6, 8.1],
    [-946, 21.9, -902, 34.02, 5.5, 6.46],
    [-897, 35.14, -875, 43.5, 5, 6.82],
    [-870, 39.4, -850, 14.5, 5.56, 7.24],
    [-850, 7.11, -899, -37.4, 6.75, 8.07],
    [-905, -42, -924.25, -59.21, 7.1, 7.2],
    [-1026, -114, -1022, -146, 7.7, 7.93],
    [-1016, -93, -1012, -135, 7.67, 7.54],
    [-1023, -58, -1031, -14, 6.5, 6.11],
    [-1011, -59, -1022, -18, 6.7, 6.23],
    [-1021, -179, -989, -172, 5.83, 7.65],
    [-993, -182, -960, -188.42, 6.1, 7.56],
    [-958, -191, -932, -191, 5.68, 7.31],
    [-971, -195, -958, -286, 6.4, 8.5],
    [-954.8, -240, -944.9, -248, 5.4, 7.5],
    [-923, -193, -902, -196, 6.6, 8.22],
    [-912, -289, -916, -246, 6, 7.7],
    [-930, -203, -909, -222, 7.7, 7.46],
    [-924, -118, -897, -106, 6.3, 7.94],
    [-924, -129, -914, -173, 6.31, 7.13],
    [-923, -181, -936, -117, 6.5, 7.15],
    [-938, -94, -941, -83, 5.7, 6.66],
  ] as const) {
    const nr = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step));
    for (let i = 0; i <= nr; i++) {
      const x = x0 + ((x1 - x0) * i) / nr,
        z = z0 + ((z1 - z0) * i) / nr;
      const surface = land.at(x, z);
      if (
        surface === Surface.Outside ||
        surface === Surface.Asphalt ||
        land.water(x, z) ||
        land.ground(x, z) > 0.55
      )
        continue;
      if (
        !clear(x, z, 2) ||
        blocksView(x, z) ||
        onLane(x, z) ||
        plants.some((p) => Math.abs(p.x - x) < 3.55 && Math.hypot(p.x - x, p.z - z) < 3.55)
      )
        continue;
      plant(i % 3 ? "bay" : "laurel", x, z, height * (0.92 + 0.16 * courtRandom()));
    }
  }
  for (const p of treeWells) {
    plant("bay", p.x, p.z, 5.51 + courtRandom() * 1.25, 0.44);
    for (let i = 0; i < 6; i++) {
      const theta = (i * Math.PI) / 3;
      plant(
        "shrub",
        p.x + 0.57 * Math.cos(theta),
        p.z + 0.57 * Math.sin(theta),
        0.35 + courtRandom() * 0.21,
        0.44,
      );
    }
  }
  for (const [n, p] of gardenWall.entries()) {
    if (n >= 3 && n < 9) continue;
    for (let j = 0; j < p.w; j += 0.79) {
      const q = local(p, j - p.w / 2, 0.79);
      if (
        land.at(q.x, q.z) === Surface.Asphalt ||
        Math.hypot(q.x - gardenGate.x, q.z - gardenGate.z) < 7.22
      )
        continue;
      plant("shrub", q.x, q.z, 0.64 + 0.41 * courtRandom());
      if (j % 3 < 0.95) plants.at(-1)!.tone = 2;
    }
  }
  // Y21-76-4. Street trees at each end flank the raised shoulders.
  for (const [i, [t, r]] of [
    [-79, -6.3],
    [-79.4, 6.4],
    [-86, -6.18],
    [-88.5, 6.91],
    [-92, -5.57],
    [79.9, -6.18],
    [80.11, 6.1],
    [86.6, -6.31],
    [87.8, 6.33],
    [94.1, -6.55],
    [95.56, 6.37],
    [100.46, -6.31],
    [101.1, 7.03],
    [107.7, -5.63],
    [108.47, 7.18],
    [115.5, -4.3],
    [115.15, 8.61],
  ].entries()) {
    const p = tunnelPoint(t!, r);
    if (onLane(p.x, p.z) || land.at(p.x, p.z) === Surface.Asphalt) continue;
    if (plants.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 2.7)) continue;
    if (portalLights.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 1.5))
      plant(i % 3 ? "bay" : "laurel", p.x, p.z, 9.89 + 3.25 * courtRandom());
  }
  // Existing trees on the upper layer are rooted on the actual triangulated
  // mound. No trunk or low foliage may occupy the arch or an approach.
  for (const p of plants) {
    const cell = section(p.x, p.z);
    if (cell) p.y = Math.max(p.y, capLevel(cell.t, cell.r));
  }
  const canopy = noise(seed ^ 658916);
  for (let t = -64; t < 69; t += 8.45) {
    const r = canopy() * 5.4 - 2.7,
      u = t + canopy() * 2;
    const q = tunnelPoint(u, r);
    plant(canopy() < 0.6 ? "bay" : "pine", q.x, q.z, 8.2 + canopy() * 5.1, capLevel(u, r));
  }
  // F26. Scattered young trees and clipped groups on a low grassy bank.
  for (const [x, z, h] of [
    [-21.37, -433, 3.76],
    [-25.7, -403.3, 4.45],
    [-7.9, -440.7, 3.28],
    [-13, -393.5, 4.8],
    [-30.2, -441.5, 4.58],
  ] as const)
    plant("bay", x, z, h);
  // EW4, EW5, P and M: both edges are planted on the long roads.
  // Local shade trees and crossing setbacks take priority over the rhythm.
  const streets = noise(seed ^ 18344);
  const neighbours = new Map<number, Plant[]>();
  const cell = (x: number, z: number) => Math.floor(x / 5) + Math.floor(z / 5) * 1024;
  function register(p: Plant) {
    if (p.height < 3.3) return;
    const key = cell(p.x, p.z),
      values = neighbours.get(key);
    if (values) values.push(p);
    else neighbours.set(key, [p]);
  }
  for (const p of plants) register(p);
  function close(x: number, z: number) {
    const key = cell(x, z);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        if (neighbours.get(key + i + j * 1024)?.some((p) => Math.hypot(x - p.x, z - p.z) < 3.8))
          return true;
      }
    return false;
  }
  for (const p of streetTrees) {
    const { x, z } = p,
      surf = land.at(x, z);
    if (
      surf !== Surface.Grass &&
      surf !== Surface.Forest &&
      surf !== Surface.Plaza &&
      surf !== Surface.Kerb
    )
      continue;
    const verge = x > 559 && x < 581 && z > -380.5 && z < -369.5 && surf === Surface.Grass;
    if (
      !clear(x, z, 2.46) ||
      (!verge && land.ground(x, z) > 0.08) ||
      blocksView(x, z) ||
      close(x, z)
    )
      continue;
    if (x < -756 && onLane(x, z)) continue;
    const scale = 0.875 + 0.226 * streets();
    plant(p.index % 5 === 1 ? "laurel" : p.index % 3 ? "bay" : "banyan", x, z, scale * p.height);
    const tree = plants.at(-1)!;
    tree.avenue = { yaw: p.yaw };
    register(tree);
  }
  // P 35–41, EW86, J23-10. Shade follows the outer bend between
  // the four housing courts. At the second road the forest comes down
  // to the opposite shoulder. Keep the stair, court exits and fork clear.
  // Spacing and species are estimates. Use an independent seed so the
  // extra branches cannot reshuffle trees beyond this district.
  const south = noise(seed ^ 31487);
  for (const [index, road] of southernRoads.entries()) {
    if (!index) continue;
    const line = alignment({ anchors: road.anchors, junctions: [] });
    for (const side of [-1, 1]) {
      const forest = index === 2 && side < 0;
      for (let d = 10; d < line.length - 13; d += forest ? 6.63 : 7.31) {
        const p = line.at(d, side * (road.width / 2 + 3.42 + south() * 0.32));
        const { x, z } = p;
        // The walk from the road to the dining terrace is open in
        // J22-03. Leave room for the path across the fork in court 39.
        if (
          (x > -549 && x < -504 && z > -16 && z < 26) ||
          (x > -700 && x < -681 && z > -63 && z < -48)
        )
          continue;
        const type = land.at(x, z);
        if (
          type !== Surface.Grass &&
          type !== Surface.Forest &&
          !(index === 1 && side < 0 && type === Surface.Plaza)
        )
          continue;
        if (!clear(x, z, 2.73) || close(x, z) || onSouthField(p, 1.8) || keepOpen(x, z)) continue;
        if (
          [-1.22, 0, 1.22].some((t) => {
            const q = local(p, t, 0);
            const s = land.at(q.x, q.z);
            return s === Surface.Path || s === Surface.Asphalt;
          })
        )
          continue;
        const height = (forest ? 9.64 : 7.32) + south() * 2.54;
        plant(
          forest && south() < 0.27 ? "banyan" : south() < 0.38 ? "laurel" : "bay",
          x,
          z,
          height,
          land.ground(x, z),
          south,
        );
        const trunk = plants.at(-1)!;
        if (index === 1 && type === Surface.Plaza && trunk.y <= 0.03) trunk.avenue = { yaw: p.yaw };
        register(trunk);
        if (type !== Surface.Grass && type !== Surface.Forest) continue;
        if (forest || south() < 0.58)
          for (let i = -2; i <= 2; i++) {
            const q = local(p, i * 0.93, side * (0.93 + south() * 0.73));
            const code = land.at(q.x, q.z);
            if ((code === Surface.Grass || code === Surface.Forest) && clear(q.x, q.z, 1.95))
              plant("shrub", q.x, q.z, 0.657 + south() * 0.622, land.ground(q.x, q.z), south);
          }
      }
    }
  }
  // ZSH-3150/3390/3440. The footway is under a double row of
  // high crowns. Keep the gap behind the portal and the road fork.
  const shade = noise(seed ^ 43710);
  for (const line of [campusBend, campusExit]) {
    // Leave the mouth, paired light standards and the opening to the
    // steep bank clear. Start the row past the last standard.
    for (let d = line === campusBend ? 36.41 : 14; d < line.length - 10; d += 7.47)
      for (const side of [-1, 1]) {
        const at = line.at(d, side * 5.46);
        const { x, z } = at;
        if (
          line.inJunction(at, 2) ||
          land.at(x, z) === Surface.Asphalt ||
          land.water(x, z) ||
          land.ground(x, z) > 0.14 ||
          !clear(x, z, 2.66) ||
          close(x, z) ||
          blocksView(x, z) ||
          portalLights.some((p) => Math.hypot(x - p.x, z - p.z) < 3)
        )
          continue;
        plant(
          shade() > 0.4 ? "bay" : "laurel",
          x,
          z,
          8.02 + shade() * 2.63,
          land.ground(x, z),
          shade,
        );
        const tree = plants.at(-1)!;
        tree.avenue = { yaw: at.yaw };
        register(tree);
      }
  }
  // ZSH-5670 and 5710. At the inside of the bend the wall and
  // asphalt come within a metre. Use the wider paving at either end.
  const roadBank = wings.find((w) => w.id === "nanguang-b-1")!;
  const bankTrees = noise(seed ^ 28414);
  for (const [u, v] of [
    [-21.86, 9.92],
    [-16.5, 8.98],
    [17.62, 8.87],
    [22.06, 9.81],
    [29.07, 10.94],
  ] as const) {
    const p = local(roadBank, u, v);
    if (land.at(p.x, p.z) === Surface.Asphalt || close(p.x, p.z)) continue;
    plant("laurel", p.x, p.z, 8.8 + bankTrees() * 2.02, land.ground(p.x, p.z), bankTrees);
    const t = plants.at(-1)!;
    t.avenue = { yaw: roadBank.yaw };
    register(t);
  }
  // EW15 and J05-14: single canopy, ornamental neighbours, low
  // planting on the water side. Preserve all existing street seeds.
  const grove = noise(seed ^ 2984);
  for (const [u, v, h, s] of [
    [0.22, 0.35, 6.91, "banyan"],
    [-6.31, 1.92, 4.93, "bay"],
    [5.92, -0.94, 2.64, "topiary"],
  ] as const) {
    const at = local(islet, u, v);
    plant(s, at.x, at.z, h, s === "banyan" ? 0.61 : islet.level, grove);
  }
  for (const item of islet.shrubs) {
    const at = local(islet, item[0]!, item[1]!);
    plant("shrub", at.x, at.z, 0.85 + grove() * 0.49, islet.level, grove);
    if (grove() > 0.55) plants.at(-1)!.tone = 2;
  }
  // F18, J10-04 and the top view at AV2 18 s show a mown
  // fan. The tree belts on each side narrow to a central path.
  // Thin after placement to keep all other planting seeds stable.
  const axis = audienceFrame(wings.find((p) => p.id === "music")!);
  const thinned = plants.filter((tree) => {
    if (Math.abs(tree.x - axis.x) > 132 || Math.abs(tree.z - axis.z) > 131) return true;
    const q = toLocal(axis, tree);
    const v = -q.z,
      u = Math.abs(q.x);
    if (v < 9 || v > 111) return true;
    const width = Math.max(8, Math.min(v * 1.81 + 6, (95 - v) * 0.72 + 8, 52));
    return u > width || Math.hypot(u, v) > 112;
  });

  const group = noise(seed ^ 18754);
  const rest = plants.length;
  // J10-04 and F18 put the small foreground groups beside the steps,
  // clear of the ring path. The exact positions are estimates.
  for (const [u, v, h] of [
    [-9.7, 44, 6.2],
    [-16.55, 40.4, 5.89],
    [-24, 38, 7.28],
    [-13, 47, 6.21],
    [-20, 44, 6.21],
    [-29, 34, 7.1],
    [14, 43, 4.79],
    [21, 39, 6.11],
    [25, 43, 5.9],
    [32, 33, 6.46],
  ] as const) {
    const q = local(axis, u, -v);
    plant("bay", q.x, q.z, h, land.ground(q.x, q.z), group);
    for (let i = 0; i < 3; i++) {
      const x = q.x + group() * 2 - 1,
        z = q.z + group() * 2 - 1;
      plant("shrub", x, z, 0.56 + group() * 0.31, land.ground(x, z), group);
    }
  }
  // J17-04: low groups along the lake bank. Keep the gaps for
  // foot traffic at each end and plant only on the surveyed lawn.
  const green = noise(seed ^ 32493);
  const teaching = wings.find((w) => w.id === "public-2")!;
  for (const depth of [-42.16, -16.71]) {
    for (let i = -27; i <= 27; i++) {
      if (Math.abs(i % 12) < 2) continue;
      const q = local(teaching, i * 1.249, depth + (green() - 0.5) * 1.31);
      if (land.at(q.x, q.z) === Surface.Grass)
        plant("shrub", q.x, q.z, 0.72 + 0.731 * green(), 0, green);
    }
  }
  // J14-02 and J14-04. Leave the centre of the court open to
  // the bridge. The two groves have separate understorey clusters.
  const trade = wings.find((w) => w.id === "economics-south-1")!;
  for (const [x, z] of [
    [-6, -14.64],
    [11.41, -16.12],
    [-5.33, -23.77],
    [11.3, -25.02],
    [-14.44, 12.24],
  ] as const) {
    const q = local(trade, x, z);
    if (land.at(q.x, q.z) !== Surface.Grass) continue;
    plant("bay", q.x, q.z, 5.1 + 2.27 * green(), 0, green);
    for (let i = 0; i < 9; i++) {
      const t = local(trade, x + (green() - 0.5) * 4.22, z + (green() - 0.5) * 3.22);
      if (land.at(t.x, t.z) === Surface.Grass)
        plant("shrub", t.x, t.z, 0.657 + green() * 0.746, 0, green);
    }
  }
  // EW77-19 and VR4 show the same two clusters. Keep this new
  // variation independent of the order of all street-tree placements.
  const nan = noise(seed ^ 43271);
  for (const well of squareWells) {
    plant(well.banyan ? "banyan" : "palm", well.x, well.z, well.height, 0.341, nan);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3,
        r = well.r * 0.56;
      plant(
        "shrub",
        well.x + Math.sin(a) * r,
        well.z + Math.cos(a) * r,
        0.35 + nan() * 0.12,
        0.338,
        nan,
      );
    }
  }
  // J23-28: young broadleaf trees between the short grass bank and
  // the pale path. The shop lane has a line of trees beside the hall.
  const courtSeed = noise(seed ^ 113101);
  const neighbour = wings.find((w) => w.id === "fengting-6")!;
  for (const [x, z] of [
    [563, -380],
    [567, -379.82],
    [571, -381.7],
    [583, -383.67],
    [586, -381.2],
  ] as const) {
    if (land.at(x, z) === Surface.Grass)
      plant("bay", x, z, 4.1 + courtSeed() * 0.85, land.ground(x, z), courtSeed);
  }
  for (let i = -3; i <= 3; i++) {
    const v = local(neighbour, i * 6.3, 20.75);
    plant("laurel", v.x, v.z, 7.56 + courtSeed() * 1.45, land.ground(v.x, v.z), courtSeed);
    for (let j = -3; j <= 3; j++) {
      const q = local(neighbour, i * 6.3 + j * 0.88, 19.56);
      plant("shrub", q.x, q.z, 0.87 + courtSeed() * 0.085, land.ground(q.x, q.z), courtSeed);
    }
  }
  const saplings = noise(seed ^ 318173);
  for (const [x, z] of [
    [562.6, -372.35],
    [566.2, -374.54],
    [569.6, -375.85],
    [573.2, -377.5],
    [576.98, -379.05],
  ] as const) {
    plant("bay", x, z, 3.63 + saplings() * 0.65, land.ground(x, z), saplings);
    plants.at(-1)!.stakes = true;
  }
  // ZRG-1240. The broad paved apron ends at the tree rows. Move
  // only the outer roots onto the verge, after the street-tree pass
  // so it cannot reorder any of the remaining seeded placements.
  for (const tree of apronTrees) {
    tree.z = 145.59;
    tree.y = land.ground(tree.x, tree.z);
    tree.avenue = { yaw: 0 };
  }
  return thinned.concat(plants.slice(rest)).filter((p) => {
    if (p.x > 370 && p.x < 450 && p.z < -272 && p.z > -365) {
      const v = toLocal(neighbour, p);
      if (v.x > -40 && v.x < 32 && Math.abs(v.z - 15.9) < 3.4) return false;
    }
    // VR3: the foot of the two service paths is open to the avenue.
    // Thin after placement to preserve the remaining street tree sizes.
    if (p.avenue && Math.hypot(p.x - 103, p.z + 515) < 3.3) return false;
    if (p.x > 625 && p.x < 820 && p.z > -280 && p.z < -164) {
      const n = pitches[0]!,
        u = p.x - n.x,
        v = p.z - n.z;
      if (
        Math.hypot(Math.max(0, Math.abs(u) - n.cap), v) < n.verge - 0.3 ||
        (u > -n.cap - 28 && u < -n.cap && v > n.radius - 0.8 && v < n.verge)
      )
        return false;
    }
    return !onSouthField(p, 1.23);
  });
}
