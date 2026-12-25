// Reusable full-scale sections, not a second alignment. Front looks inland
// from +Z. The named reference station fixes the local frame on each path.
import { mkdir, writeFile } from "node:fs/promises";
import { BoxGeometry, CylinderGeometry, LatheGeometry, Matrix4, Vector2 } from "three";
import { beachPromenade } from "../../frontend-web-ux/src/pages/home/hulishan-line";
import { road } from "../../frontend-web-ux/src/pages/home/relief";
import { deckCenter } from "../../frontend-web-ux/src/pages/home/yanwu-ramps";
import {
  yanwuSection as main,
  lookoutSection as walk,
  beachSection as sand,
} from "../../frontend-web-ux/src/pages/home/seaside-sections";

const out = process.argv[2];
if (!out) throw Error("Supply an empty destination");
const q = (v) => Math.round(v * 1e6) / 1e6;
const stone = "d4d6ca",
  white = "f0f4f1",
  steel = "777875";
const cube = new BoxGeometry(),
  round = new CylinderGeometry(1, 1, 1, 24);
const crown = new LatheGeometry(
  [
    [main.column, 0],
    [1.13, 0.52],
    [1.24, 1.05],
    [1.46, 1.61],
    [1.79, 2.14],
    [2.18, 2.58],
    [main.radius, main.flare],
  ].map(([x, y]) => new Vector2(x, y)),
  24,
);
for (const [key, name, path, index, station, span, width, level, section] of [
  [
    "yanwu",
    "344-演武大桥主桥标准跨",
    road(1551188286),
    11,
    52.5,
    47,
    10,
    deckCenter(1551188286) + 0.68,
    main,
  ],
  [
    "lookout",
    "344-演武大桥观景步道标准跨",
    road(488970153),
    1,
    18,
    32,
    walk.width,
    deckCenter(488970153) + 0.68,
    walk,
  ],
  ["strand", "341-白城栈道标准跨", beachPromenade, 3, 17, 23.2, sand.width, sand.level, sand],
]) {
  const [x, z] = path[index],
    [u, v] = path[index + 1];
  const yaw = Math.atan2(z - v, u - x);
  const frame = [x + station * Math.cos(yaw), z - station * Math.sin(yaw), yaw, 0].map(q);
  const templates = new Map(),
    parts = [];
  const append = (group, shape, major, color, x, y, z, w, h, d) => {
    if (!templates.has(shape)) templates.set(shape, templates.size);
    const transform = new Matrix4()
      .makeRotationX(Math.PI / 2)
      .multiply(new Matrix4().makeScale(w, h, d).setPosition(x, y, z));
    parts.push([group, templates.get(shape), major, color, transform.elements.map(q)]);
  };
  const bottom = level - section.thickness;
  const high = section === main,
    beach = section === sand;
  const footing = beach ? 0 : -0.64;
  const radius = section.column;
  const split = high ? bottom - main.flare : bottom;
  append("Deck", cube, true, stone, 0, (bottom + level) / 2, 0, span, section.thickness, width);
  for (const s of [-1, 1]) {
    const x = (s * section.spacing) / 2;
    append(
      "Pier",
      round,
      true,
      stone,
      x,
      (footing + split) / 2,
      0,
      radius,
      split - footing,
      radius,
    );
    if (high) append("Pier", crown, true, stone, x, split, 0, 1, 1, 1);
    if (!beach)
      append(
        "Tidal band",
        round,
        false,
        "5a6258",
        x,
        (main.cuff + footing) / 2,
        0,
        radius + 0.014,
        main.cuff - footing,
        radius + 0.014,
      );
    if (high) {
      append("Collar", round, false, steel, x, split + 0.11, 0, 1.16, 0.085, 1.16);
      for (let k = 0; k < 4; k++) {
        const t = (k * Math.PI) / 2;
        append(
          "Pier lights",
          cube,
          false,
          white,
          x + 1.16 * Math.sin(t),
          split + 0.125,
          1.16 * Math.cos(t),
          0.24,
          0.152,
          0.24,
        );
      }
    }
    const z = s * (width / 2 - 0.09),
      color = beach ? sand.enamel.slice(1) : white;
    append("Parapet", cube, true, color, 0, level + section.rail - 0.055, z, span, 0.11, 0.112);
    if (beach)
      append(
        "Stone fascia",
        cube,
        false,
        sand.paint.slice(1),
        0,
        level - 0.24,
        s * (width / 2 + 0.018),
        span,
        0.394,
        0.05,
      );
    else
      append(
        "Linear lights",
        cube,
        false,
        white,
        0,
        level - 0.136,
        s * (width / 2 + 0.032),
        span,
        0.166,
        0.091,
      );
    const n = Math.ceil(span / (high ? 2.2 : beach ? 2.32 : 2.5));
    const post = beach ? 0.13 : 0.1;
    for (let k = 0; k <= n; k++)
      append(
        "Parapet",
        cube,
        true,
        color,
        (span - post) * (k / n - 0.5),
        level + section.rail / 2,
        z,
        post,
        section.rail,
        post,
      );
    for (const h of high ? [0.24, 0.58] : beach ? [0.11, 0.84] : [0.18, 0.39, 0.59, 0.79])
      append(
        "Rails",
        cube,
        false,
        high || beach ? color : steel,
        0,
        level + h,
        z,
        span,
        0.059,
        0.063,
      );
    if (beach) {
      for (let k = 0; k <= n; k++)
        append(
          "Capstone",
          cube,
          false,
          "c8bba4",
          (span - post) * (k / n - 0.5),
          level + section.rail + 0.023,
          z,
          0.173,
          0.046,
          0.17,
        );
      if (s === -1)
        for (let k = 1; k < 58; k++)
          append(
            "Paving",
            cube,
            false,
            "a89e8e",
            span * (k / 58 - 0.5),
            level + 0.002,
            0,
            0.012,
            0.005,
            width - 0.18,
          );
    }
    if (beach)
      for (let k = 0; k < n * 10; k++)
        append(
          "Pickets",
          cube,
          false,
          color,
          span * ((k + 0.5) / (n * 10) - 0.5),
          level + 0.548,
          z,
          0.047,
          0.913,
          0.053,
        );
  }
  const shapes = Array.from(templates.keys(), (s) => ({
    kind: s === cube ? "box" : s.type,
    vertices: Array.from(s.getAttribute("position").array, q),
    index: s.index ? Array.from(s.index.array) : null,
  }));
  const folder = out + "/" + key;
  await mkdir(folder, { recursive: true });
  await writeFile(folder + "/planes.json", JSON.stringify({ key, name, frame, parts, shapes }), {
    flag: "wx",
  });
  console.log(key, parts.length, frame);
}
