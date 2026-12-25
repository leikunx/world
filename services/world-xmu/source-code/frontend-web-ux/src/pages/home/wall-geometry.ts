import { xiliWall, xiliFlights } from "./xili-front";
import { shoreHouse, shoreEntry } from "./haibin-street";
import { drape, clippedHedge } from "./wall-vines";
import { greenMesh, terraceSteps } from "./haibin-terraces";
import { apartmentGate } from "./east-plan";
import { distantShapes } from "./detail-shapes";
import { residenceWalls, ashlar, diagonal } from "./residence-walls";
import { BoxGeometry, ConeGeometry, IcosahedronGeometry, TorusGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Campus } from "./campus";
import { perimeterFinish, type WallRun } from "./perimeter-plan";
import { perimeterAccess } from "./perimeter-lines";

// One reusable iron panel in the Blender schedule. The origin is the centre
// of the course, +x runs along it. Feet and posts are independent masonry.
const rails = mergeGeometries([
  ...Array.from({ length: 15 }, (_, i) =>
    new BoxGeometry(0.011, 1.37, 0.048).translate((i - 7) / 15, 0, 0),
  ),
  ...[-0.53, 0.37, 0.56].map((y) => new BoxGeometry(1, 0.06, 0.079).translate(0, y, 0)),
]);
// The two horizontal courses keep the boundary readable after the thin
// vertical balusters subtend a fraction of a pixel.
distantShapes.set(
  rails,
  mergeGeometries([-0.53, 0.53].map((y) => new BoxGeometry(1, 0.115, 0.079).translate(0, y, 0))),
);
// The athletics frontage has pointed iron pickets between recessed
// granite piers. Fold the short cast heads into the reusable panel so
// they incur no per-picket scene nodes or distant draw calls.
const pointed = mergeGeometries([
  rails,
  ...Array.from({ length: 15 }, (_, i) =>
    new ConeGeometry(0.011, 0.125, 4).scale(1, 1, 3.5).translate((i - 7) / 15, 0.739, 0),
  ),
]);
distantShapes.set(pointed, distantShapes.get(rails)!);

// The June construction photograph shows a low row of linked loops.
// Bake them into a single panel and reuse the existing long-range bars.
const wrought = mergeGeometries([
  rails,
  ...Array.from({ length: 14 }, (_, i) =>
    new TorusGeometry(0.033, 0.0038, 4, 9)
      .scale(1, 3.1, 3.4)
      .translate((i - 6.5) / 15, -0.43, 0.004),
  ),
]);
distantShapes.set(wrought, distantShapes.get(rails)!);

const spearheads = mergeGeometries(
  Array.from({ length: 15 }, (_, i) =>
    new ConeGeometry(0.009, 0.142, 4).scale(1, 1, 3.8).translate((i - 7) / 15, 0, 0),
  ),
);
distantShapes.set(spearheads, new BoxGeometry(1, 0.054, 0.044));

// The track rail has rings below the top course, recurved tips, and
// a second row of rings at knee height. Keep both sides see-through.
const trackPanel = mergeGeometries([
  wrought,
  ...Array.from({ length: 14 }, (_, i) =>
    new TorusGeometry(0.032, 0.0046, 4, 9).scale(1, 3.22, 3.4).translate((i - 6.5) / 15, 0.478, 0),
  ),
  ...Array.from({ length: 15 }, (_, i) =>
    new ConeGeometry(0.0125, 0.169, 4)
      .scale(1, 1, 3.25)
      .rotateX(-0.29)
      .translate((i - 7) / 15, 0.737, -0.018),
  ),
]);
distantShapes.set(trackPanel, distantShapes.get(rails)!);
const bracts = mergeGeometries(
  Array.from({ length: 11 }, (_, i) => {
    const a = i * 2.4;
    return new IcosahedronGeometry(0.035 + i * 0.0025, 0).translate(
      0.052 * i * Math.cos(a),
      0.16 * Math.sin(a * 1.58),
      0.051 * Math.cos(a * 4.1),
    );
  }),
);
distantShapes.set(bracts, new IcosahedronGeometry(0.14, 0));

// Sill above grade, masonry color and support type. Finishes are shared
// between the inspection model and the playable geometry.
const sections = {
  grove: [0.32, "#afa99b", "slim"],
  podium: [0.44, "#8f8477", "slim"],
  cutbank: [0.52, "#aba997", "slim"],
  arts: [0.91, "#8e8471", "slim"],
  foot: [0.48, "#a5a599", "slim"],
  seaside: [0.46, "#aaa89f", "square"],
  planted: [0.42, "#aaa89f", "square"],
  wrought: [0.68, "#969892", "slim"],
  granite: [1.47, "#99978e", "pier"],
  hedge: [0.36, "#989990", "slim"],
  street: [0.25, "#a9aaa3", "slim"],
  dark: [0.36, "#888b86", "slim"],
  light: [0.66, "#baac96", "pier"],
  track: [0.63, "#918875", "slim"],
  climber: [0.14, "#777b6f", "slim"],
  red: [0.66, "#ae6551", "pier"],
  coast: [1.26, "#978975", "pier"],
  stadium: [0.33, "#b9b4a5", "recess"],
  avenue: [0.33, "#a19d90", "slim"],
  diamond: [0.94, "#746f62", "slim"],
  terrace: [1.18, "#746f62", "slim"],
  cut: [2.82, "#746f62", "solid"],
  pale: [0.96, "#746f62", "slim"],
  ivy: [2.94, "#655e50", "solid"],
} as const;

export type WallPen = Pick<
  Campus,
  | "ox"
  | "oz"
  | "axis"
  | "place"
  | "project"
  | "add"
  | "box"
  | "support"
  | "solid"
  | "base"
  | "lot"
  | "rooftop"
>;
export type Elevation = (x: number, z: number) => number;

// The game and color viewer use different terrain grids. Draw one set of
// walls on the supplied surface. Blender still records its own lot names.
export function drawWalls(c: WallPen, runs: WallRun[], terrainHeight: Elevation, record = false) {
  const base = c.base;
  for (const run of runs) {
    const { x, z, length, yaw, name, revised } = run;
    c.lot = record ? "外围墙 · " + name : "";
    c.place(x, z, yaw);
    const finish = perimeterFinish(run);
    const at = (u: number, inset = finish === "podium" ? -0.24 : 0) => {
      // At the shared corner the upper and lower streets have the same
      // plan coordinate. Take the railing from the downhill side.
      const east = x + u * Math.cos(yaw),
        south = z - u * Math.sin(yaw);
      // Sample the shoulder clear of the final clipped terrain triangle.
      // The support still extends to the actual low edge of its own footprint.
      return terrainHeight(east, south + (finish === "foot" ? 0.83 : inset));
    };
    if (
      finish === "drive" ||
      finish === "fan" ||
      finish === "fanLow" ||
      finish === "lip" ||
      finish === "gallery" ||
      finish === "brickRail" ||
      finish === "cheek" ||
      finish === "landing" ||
      finish === "brickDoor"
    ) {
      c.base = at(0);
      xiliWall(c, terrainHeight, length, finish, diagonal);
      continue;
    }
    if (finish === "ochre") {
      shoreHouse(c, terrainHeight, length);
      continue;
    }
    if (finish === "barrier" || finish === "wicket") {
      shoreEntry(c, at, length, finish === "wicket", wrought);
      continue;
    }
    if (finish === "bank" || finish === "woodland") {
      const dx = (Math.cos(yaw) * length) / 2,
        dz = (-Math.sin(yaw) * length) / 2;
      residenceWalls(c, terrainHeight, [
        [
          name,
          "bank",
          [
            [x - dx, z - dz],
            [x + dx, z + dz],
          ],
        ],
      ]);
      continue;
    }
    const [baseSill, stone, post] = sections[finish];
    const changed = finish === "street" || revised;
    const blocks =
      finish === "track" ||
      post === "solid" ||
      post === "square" ||
      finish === "foot" ||
      finish === "podium" ||
      finish === "arts" ||
      finish === "diamond" ||
      finish === "terrace" ||
      finish === "pale" ||
      finish === "granite" ||
      finish === "wrought";
    const metal =
      finish === "pale"
        ? "#ece8da"
        : finish === "wrought" || post === "square" || finish === "foot"
          ? "#1e2729"
          : post === "recess"
            ? "#283232"
            : "#344343";
    const coping = finish === "red" ? "#f1e8da" : "#ded4c2";
    // Place individual stepped panels on the same terrain triangles as the player.
    function panel(a: number, b: number, first: boolean) {
      const p = at(a),
        q = at(b),
        mid = (a + b) * 0.5,
        r = at(mid);
      const low = Math.min(p, q, r),
        high = Math.max(p, q, r),
        width = b - a;
      if (high - low > 0.54 && width > 1.15) {
        panel(a, mid, first);
        panel(mid, b, false);
        return;
      }
      // The Law wall spans two terrain surfaces. Follow the top of
      // the planting bed with the railing and face the exposed drop
      // all the way down to the lower apron, including at the bends.
      const lower =
        finish === "podium" ? Math.min(low, at(a, 0.24), at(b, 0.24), at(mid, 0.24)) : low;
      let sill = baseSill;
      if (finish === "arts") {
        const top = c.project(mid, -3.5);
        sill += Math.min(1.32, Math.max(0, terrainHeight(top.x, top.z) - high) * 0.56);
      }
      const crown = finish === "arts" || finish === "podium" ? sill + 1.12 : 2.095;
      c.base = high;
      const height = post === "solid" ? sill + 0.09 : crown + 0.245;
      c.solid(
        mid,
        0,
        width + 0.045,
        0.43,
        height,
        changed,
        finish === "podium" ? high + height : undefined,
      );
      const foot = lower - high - 0.32;
      c.support(mid, (foot + sill) * 0.5, 0, width + 0.028, sill - foot, 0.38, stone);
      if (blocks) {
        const rows = Math.ceil((sill - foot) / 1.25);
        const height = (sill - foot) / rows;
        for (let i = 0; i < rows; i++)
          c.add(
            finish === "diamond" || (finish === "ivy" && i === 0) ? diagonal : ashlar,
            mid,
            foot + i * height,
            0,
            width,
            height,
            0.636,
            finish === "ivy"
              ? "#8a8271"
              : finish === "wrought"
                ? "#c3c7c6"
                : i % 2
                  ? "#a9a79b"
                  : "#afa99a",
          );
      }
      c.box(mid, sill + 0.03, 0, width + 0.036, 0.114, 0.46, coping);
      if (post === "solid") {
        const side = finish === "ivy" ? -1 : 1;
        drape(c, a, width, sill + 0.08, side, 0.245, finish === "cut");
        if (finish === "ivy") {
          // A second band takes root on the break above the diagonal course.
          const ledge = foot + (sill - foot) / Math.ceil((sill - foot) / 1.25);
          c.box(mid, ledge, 0, width + 0.04, 0.096, 0.47, "#615e4d");
          drape(c, a, width, ledge + 0.047, side, 0.245);
        }
        return;
      }
      if (finish === "podium") {
        // The completion photograph shows a warm cap between the
        // planted tiers and the stone face. Keep the street side clear.
        c.box(mid, sill - 0.023, 0, width + 0.025, 0.067, 0.485, "#994e39");
        if (x > 212) clippedHedge(c, a, width, sill + 0.055, 0.52);
      }
      if (finish === "hedge" || finish === "planted") clippedHedge(c, a, width, sill + 0.08);
      if (finish === "grove" || finish === "cutbank")
        clippedHedge(c, a, width, sill + 0.052, 0.645);
      const bottom = sill + 0.065;
      if (finish === "climber") {
        c.add(greenMesh, mid, bottom - 0.085, 0, width, (crown - bottom) / 1.02, 1, "#2f5640");
        // The street is to local +Z. Leave changing gaps between the
        // flowering shrubs so one can see the green wire behind them.
        const phase = Math.sin(mid * 1.68 + x);
        if (phase > -0.86) {
          clippedHedge(c, a, width, sill + 0.12, 1.28 + phase * 0.24);
          for (const side of [-1, 1])
            drape(c, a, width, crown - 0.03 + phase * 0.21, side, 0.195, true);
          if (phase > 0.12)
            for (const side of [-1, 1]) {
              for (const offset of [-0.21, 0.08, 0.32])
                c.add(
                  bracts,
                  mid + width * offset,
                  crown - 0.14 + phase * offset,
                  side * 0.322,
                  1,
                  1,
                  1,
                  offset < 0 ? "#b43771" : "#d44891",
                  side * 0.17,
                  offset,
                );
            }
        }
      } else
        c.add(
          finish === "track"
            ? trackPanel
            : post === "recess"
              ? pointed
              : finish === "wrought" || post === "square" || finish === "foot"
                ? wrought
                : rails,
          mid,
          (bottom + crown) / 2,
          0,
          width,
          (crown - bottom) / 1.37,
          1,
          metal,
        );
      if (post === "square" || finish === "foot")
        c.add(spearheads, mid, 2.15, 0, width, 1, 1, "#be9248");
      for (const u of first ? [a, b] : [b]) {
        if (post === "square" || (finish === "foot" && u >= length / 2 - 0.01)) {
          // Dressed granite, dark bedding joints and a low, flat cap.
          c.support(u, (foot + 2.07) / 2, 0, 0.55, 2.07 - foot, 0.55, stone);
          for (const y of [0.36, 1.02, 1.68, 2.06]) c.box(u, y, 0, 0.556, 0.024, 0.556, "#716e65");
          c.box(u, 2.14, 0, 0.62, 0.139, 0.62, "#c6c5b9");
          c.box(u, 2.236, 0, 0.54, 0.058, 0.54, "#aba899");
          continue;
        }
        if (post === "slim") {
          const tip = crown + 0.045;
          c.support(u, (foot + tip) / 2, 0, 0.105, tip - foot, 0.105, metal);
          c.box(u, tip + 0.05, 0, 0.16, 0.102, 0.16, finish === "pale" ? coping : "#435552");
          continue;
        }
        if (post === "recess") {
          c.support(u, (foot + 1.86) * 0.5, 0, 0.44, 1.86 - foot, 0.45, stone);
          c.box(u, 1.09, 0, 0.092, 0.98, 0.465, "#696659");
          c.box(u, 1.88, 0, 0.49, 0.104, 0.5, coping);
          continue;
        }
        c.support(u, (foot + 2.17) * 0.5, 0, 0.425, 2.17 - foot, 0.46, stone);
        c.box(u, 2.23, 0, 0.524, 0.15, 0.565, coping);
        c.box(u, 2.34, 0, 0.41, 0.083, 0.445, coping);
      }
    }
    const count = Math.ceil(length / 4.35);
    for (let j = 0; j < count; j++)
      panel((j / count - 0.5) * length, ((j + 1) / count - 0.5) * length, !j);
  }
  c.lot = record ? "外围墙 · 支路门禁" : "";
  for (const g of perimeterAccess) {
    c.place(g.x, g.z, g.yaw);
    for (const s of [-1, 1]) {
      const u = s * (g.width / 2 - 0.39);
      const p = c.project(u, 0);
      c.base = terrainHeight(p.x, p.z);
      c.support(u, 0.64, 0, 0.39, 1.28, 0.52, "#374649");
      c.box(u, 1.09, 0, 0.41, 0.125, 0.53, "#e7c365");
      c.solid(u, 0, 0.45, 0.54, 1.34, g.name.startsWith("海韵"));
      if (g.width >= 7)
        for (let j = 0; j < 9; j++)
          c.box(
            u - s * 0.049 * j,
            1.35 + j * 0.311,
            -0.27,
            0.102,
            0.32,
            0.104,
            j % 2 ? "#d04c3f" : "#faf6ea",
            0,
            s * 0.155,
          );
    }
  }
  c.lot = "";
  if (!record) {
    apartmentEntrance(c, terrainHeight);
    residenceWalls(c, terrainHeight);
    terraceSteps(c, terrainHeight);
    xiliFlights(c, terrainHeight);
  }
  c.base = base;
  c.place();
}

// The street panorama at the east bend shows a low, light gatehouse
// beneath the canopy. The twin stairs are a separate interior elevation.
function apartmentEntrance(c: WallPen, ground: Elevation) {
  const { x, z, yaw } = apartmentGate;
  c.place(x, z, yaw);
  const floor = ground(x, z);
  const white = "#eeeae1",
    stone = "#c8bdab",
    steel = "#39464a",
    glass = "#315e53";
  function at(u: number, v = 0) {
    const p = c.project(u, v);
    return ground(p.x, p.z);
  }
  const post = (u: number, large: boolean) => {
    const w = large ? 0.88 : 0.47,
      h = large ? 3.03 : 2.34;
    c.base = at(u);
    c.support(u, h / 2, 0, w, h, w, stone);
    c.box(u, 0.22, 0, w + 0.12, 0.44, w + 0.12, "#958c7c");
    c.box(u, h, 0, w + 0.17, 0.15, w + 0.17, white);
    c.box(u, h + 0.12, 0, w - 0.06, 0.105, w - 0.06, "#a99886");
    c.solid(u, 0, w + 0.12, w + 0.12, h + 0.2, true);
  };
  for (const u of [-9.5, -4.65, 4.65, 9.5]) post(u, Math.abs(u) < 5);
  c.base = Math.max(at(4.65), at(9.5));
  c.support(7.075, 0.22, 0, 4.85, 0.45, 0.41, stone);
  c.box(7.075, 0.48, 0, 4.85, 0.103, 0.54, white);
  c.add(rails, 7.075, 1.27, 0, 4.35, 1.04, 1, steel);
  c.solid(7.075, 0, 4.85, 0.47, 2.04, true);
  const u = -7.075,
    v = -1.65;
  c.base = Math.max(at(u), at(u, -3.6));
  c.support(u, 0.51, v, 4.1, 1.04, 3.92, white);
  c.box(u, 0.145, v, 4.24, 0.29, 4.06, "#877f72");
  c.box(u, 1.84, v, 3.97, 1.63, 3.79, glass);
  for (const s of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      const frame = Math.abs(i) === 2 ? 0.195 : 0.058;
      c.box(u + i * 0.983, 1.85, v + s * 1.913, frame, 1.69, 0.12, white);
      c.box(u + s * 1.993, 1.85, v + i * 0.936, 0.12, 1.69, frame, white);
    }
    c.box(u, 2.36, v + s * 1.925, 4.07, 0.068, 0.078, white);
    c.box(u + s * 2, 2.36, v, 0.078, 0.068, 3.96, white);
  }
  c.box(u, 2.78, v, 4.22, 0.32, 4.08, white);
  c.box(u, 3.02, v + 0.18, 4.81, 0.185, 4.84, white);
  // Only the flat, load-bearing roof is a landing. Rails, posts and
  // folding gates must never produce an invisible floor in the lane.
  const previous = c.rooftop;
  c.rooftop = true;
  c.box(u, 3.19, v + 0.18, 4.89, 0.23, 4.91, white);
  c.rooftop = previous;
  c.solid(u, v, 4.16, 4.01, 3.24, true);
  c.base = floor;
  for (const s of [-1, 1]) {
    // Park both concertina leaves at the sides of the simulated opening.
    const x = s * 3.74;
    for (let i = 0; i < 5; i++) {
      const a = x + s * (i - 2) * 0.185;
      c.box(a, 0.685, 0, 0.082, 1.28, 0.26, "#a2a9a3");
      c.box(a, 1.35, 0, 0.095, 0.085, 0.29, steel);
      if (i < 4)
        for (const d of [-1, 1])
          c.box(a + 0.0925 * s, 0.71, 0.16, 0.045, 1.05, 0.049, steel, 0, d * 0.18);
    }
    c.support(x, 0.08, 0, 0.93, 0.16, 0.42, steel);
    c.solid(x, 0, 0.96, 0.45, 1.4, true);
  }
}
