import { pathHeight } from "./streets";
import {poolLevel} from "./waterways";
import { lingyunFork } from "./bamin-layout";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { elevation } from "./elevation";

import {
  entrance,
  walks,
  shores,
  inGardenWater,
  onGardenPath,
  waterLevels,
  type Point,
} from "./bamin-layout";
export { entrance, walks, shores, inGardenWater, onGardenPath } from "./bamin-layout";
// Tree belts traced from canopy clusters. The meadow inside the loop stays open.
const belts: Point[][] = [
  [
    [-111, -1218],
    [-107, -1175],
    [-97, -1145],
  ],
  [
    [-86, -1000],
    [-58, -1005],
    [-38, -1025],
    [-20, -1076],
  ],
  [
    [-109, -1054],
    [-98, -1036],
    [-75, -1048],
  ],
  [
    [-17, -1024],
    [18, -1039],
    [35, -1012],
  ],
  [
    [-38, -1187],
    [1, -1196],
    [38, -1186],
  ],
  [
    [8, -1154],
    [23, -1133],
    [50, -1137],
  ],
  [
    [120, -1206],
    [128, -1160],
    [146, -1124],
  ],
  [
    [-59, -949],
    [-31, -928],
    [5, -915],
    [18, -941],
  ],
  [
    [-44, -922],
    [-38, -887],
    [-45, -864],
    [-62, -832],
  ],
  [
    [-72, -803],
    [-81, -823],
    [-79, -868],
  ],
  [
    [-18, -793],
    [2, -785],
    [38, -765],
    [58, -745],
  ],
  [
    [74, -818],
    [65, -868],
    [69, -904],
    [79, -940],
  ],
  [
    [153, -1020],
    [158, -1070],
    [150, -1116],
  ],
  [
    [-121, -1120],
    [-107, -1160],
    [-65, -1166],
  ],
  [
    [-19, -845],
    [15, -847],
    [14, -873],
    [52, -901],
  ],
  [
    [-65, -810],
    [-75, -772],
    [-70, -740],
    [-45, -706],
  ],
  [
    [85, -1022],
    [73, -1044],
    [83, -1079],
  ],

  [
    [-135, -1191],
    [-113, -1215],
    [-81, -1221],
    [-45, -1213],
  ],
  [
    [-105, -1166],
    [-84, -1177],
    [-66, -1182],
  ],
  [
    [-117, -1120],
    [-104, -1141],
    [-82, -1152],
  ],
  [
    [-35, -1216],
    [4, -1204],
    [48, -1218],
    [100, -1220],
    [136, -1206],
  ],
  [
    [49, -1186],
    [65, -1173],
    [87, -1195],
  ],
  [
    [113, -1170],
    [142, -1169],
    [137, -1123],
    [145, -1073],
    [139, -1028],
  ],
  [
    [-55, -1129],
    [-32, -1144],
    [6, -1129],
    [42, -1110],
    [77, -1135],
    [104, -1100],
  ],
  [
    [-119, -1081],
    [-96, -1088],
    [-83, -1049],
  ],
  [
    [-66, -1032],
    [-36, -1062],
    [-4, -1087],
    [14, -1067],
    [21, -1028],
  ],
  [
    [-45, -1010],
    [-16, -1009],
    [9, -997],
    [30, -1004],
  ],
  [
    [49, -1087],
    [81, -1101],
    [74, -1067],
    [63, -1021],
    [82, -1013],
  ],
  [
    [-55, -966],
    [-13, -953],
    [20, -960],
    [46, -938],
    [70, -930],
  ],
  [
    [14, -921],
    [39, -929],
    [58, -919],
    [32, -890],
    [45, -865],
    [22, -862],
  ],
  [
    [6, -880],
    [2, -847],
    [-13, -818],
    [-34, -786],
    [-4, -779],
  ],
  [
    [11, -812],
    [38, -820],
    [54, -798],
    [31, -769],
    [55, -751],
  ],
  [
    [103, -967],
    [137, -996],
    [151, -1008],
  ],
  [
    [88, -806],
    [120, -793],
    [151, -779],
  ],
  [
    [-102, -760],
    [-95, -717],
    [-57, -708],
    [-21, -695],
    [15, -676],
  ],
  [
    [-107, -931],
    [-98, -890],
    [-102, -841],
    [-107, -786],
  ],
];
export function gardenTrees() {
  const trees: number[][] = [];
  let seed = 384276;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const belt of belts)
    for (let i = 1; i < belt.length; i++) {
      const [a, b] = belt[i - 1],
        [c, d] = belt[i];
      const n = Math.ceil(Math.hypot(c - a, d - b) / 5);
      for (let j = 0; j < n; j++)
        for (const side of [-2, -1, 0, 1, 2]) {
          const x = a + ((c - a) * j) / n + rand() * 20 - 10,
            z = b + ((d - b) * j) / n + side * 5 + rand() * 7 - 3.5;
          if (
            (x < -110 && z > -965 && z < -700) ||
            inGardenWater(x, z) ||
            onGardenPath(x, z, 2.8) ||
            Math.hypot(x - entrance[0], z - entrance[1]) < 10
          )
            continue;
          if (trees.some(([u, v]) => Math.hypot(x - u, z - v) < 4.8)) continue;
          trees.push([x, z, 7 + rand() * 7]);
        }
    }
  return trees;
}

export function baminGarden(model: T.Group) {
  const root = new T.Group();
  root.name = "BaminGarden";
  model.add(root);
  function add(g: T.BufferGeometry, color: string, name: string, parent: T.Group = root) {
    const m = new T.Mesh(
      g,
      new T.MeshStandardMaterial({ name: color, color: "#" + color, side: T.DoubleSide }),
    );
    m.name = name;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  for (const [i, points] of shores.entries()) {
    const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
    const g = new T.ShapeGeometry(shape)
      .rotateX(-Math.PI / 2)
      .translate(0, poolLevel(i), 0);
    const pool=add(g, "51baba", "BaminWater" + i);
    if(i===0 && model.getObjectByName("XA03_Lake")?.userData.connected) pool.removeFromParent();
  }
  // Subdivide before sampling the elevation grid, including long ramps.
  const paths: T.BufferGeometry[] = [];
  for (const [index, path] of walks.entries()) {
    const width = index === 6 ? 7.2 : index === 3 ? 4.4 : 3.8;
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1],
        [x, z] = path[i],
        len = Math.hypot(x - a, z - b);
      const g = new T.BoxGeometry(width, 0.17, len + 0.5, 4, 1, Math.ceil(len))
        .rotateY(Math.atan2(x - a, z - b))
        .translate((a + x) / 2, 0.07 + index * 0.003, (b + z) / 2);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k), z = p.getZ(k), ground = elevation(x,z);
        p.setY(k, Math.min(ground + .36, pathHeight(x,z,ground+p.getY(k))));
      }
      g.computeVertexNormals();
      paths.push(g);
    }
  }
  // Round the outside of bends and close the triangular gaps at junctions.
  for (const [index, path] of walks.entries()) {
    const radius = index === 6 ? 3.6 : index === 3 ? 2.2 : 1.9;
    for (const [x, z] of path.slice(1, -1)) {
      const turn = new T.CylinderGeometry(radius, radius, 0.16, 16).translate(
        x,
        0.067 + 0.003 * index,
        z,
      );
      const p = turn.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k), z = p.getZ(k), ground = elevation(x,z);
        p.setY(k, Math.min(ground + .36, pathHeight(x,z,ground+p.getY(k))));
      }
      turn.computeVertexNormals();
      paths.push(turn);
    }
  }
  add(mergeGeometries(paths), "d8cfbc", "BaminWalks");
  const forecourt = new T.BoxGeometry(23, 0.23, 8, 23, 1, 8).translate(
    entrance[0] - 2,
    0.015,
    lingyunFork[1],
  );
  const fp = forecourt.attributes.position;
  for (let i = 0; i < fp.count; i++) fp.setY(i, fp.getY(i) + elevation(fp.getX(i), fp.getZ(i)));
  forecourt.computeVertexNormals();
  add(forecourt, "d7cebb", "BaminForecourt");
  const sign = new T.Group();
  sign.name = "BaminEntrance";
  root.add(sign);
  sign.position.set(entrance[0], elevation(...entrance), entrance[1]);
  sign.rotation.y = -0.86;
  function slab(points: Point[], depth: number, z: number, name: string) {
    const g = new T.ExtrudeGeometry(new T.Shape(points.map(([x, y]) => new T.Vector2(x, y))), {
      depth,
      bevelEnabled: false,
    });
    add(g.translate(0, 0, z), "793c32", name, sign).castShadow = true;
  }
  add(new T.BoxGeometry(10, 1.45, 2.4).translate(0, 0.12, 0), "843e38", "BaminPlinth", sign);
  slab(
    [
      [-1.6, 0.8],
      [-1.61, 2.9],
      [-1.4, 5.1],
      [-0.64, 7.5],
      [1.62, 6.63],
      [1.32, 4.6],
      [1.24, 2.9],
      [1.59, 0.8],
    ],
    0.83,
    -0.25,
    "BaminStone",
  );
  slab(
    [
      [0.5, 0.83],
      [1.42, 4.58],
      [2.09, 4.61],
      [2.22, 2.65],
      [2.94, 0.83],
    ],
    0.85,
    -0.69,
    "BaminWing",
  );
  const hedge: T.BufferGeometry[] = [];
  for (let i = 0; i < 39; i++) {
    const a = (i * Math.PI * 2) / 39;
    const x = 5.6 * Math.cos(a),
      z = 1.78 * Math.sin(a);
    const y = elevation(entrance[0] + x, entrance[1] + z) - sign.position.y;
    hedge.push(new T.IcosahedronGeometry(0.54, 1).scale(1, 0.75, 1).translate(x, y + 0.28, z));
  }
  add(mergeGeometries(hedge), "647329", "BaminHedge", sign);
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 768;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff2d4";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = 'bold 181px KaiTi, "Noto Serif CJK SC", serif';
    [..."八闽园"].forEach((ch, i) => ctx.fillText(ch, 128, 128 + 256 * i));
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const text = new T.Mesh(
      new T.PlaneGeometry(1.59, 4.14),
      new T.MeshBasicMaterial({ map, alphaTest: 0.35 }),
    );
    text.position.set(0.1, 3.52, 0.59);
    text.name = "BaminInscription";
    text.userData.visualProxy = true;
    sign.add(text);
    const label = document.createElement("canvas");
    label.width = 80;
    label.height = 1280;
    const ink = label.getContext("2d")!;
    ink.fillStyle = "#f5ece2";
    ink.font = "bold 60px SimSun, serif";
    ink.textAlign = "center";
    [..."厦门大学生态实践教学基地"].forEach((ch, i) => ink.fillText(ch, 40, 85 + i * 100));
    const texture = new T.CanvasTexture(label);
    texture.colorSpace = T.SRGBColorSpace;
    const line = new T.Mesh(
      new T.PlaneGeometry(0.21, 3.45),
      new T.MeshBasicMaterial({ map: texture, alphaTest: 0.35 }),
    );
    line.position.set(0.96, 3.03, 0.59);
    line.userData.visualProxy = true;
    sign.add(line);
    add(
      new T.BoxGeometry(0.025, 3.4, 0.025).translate(0.76, 3.08, 0.59),
      "e7ded5",
      "BaminDivider",
      sign,
    );
  }
}
// 2021 completion record: ten floors, 49.25 m. Main facade faces the construction site.
export function engineering(x: number, z: number, emit: (g: T.BufferGeometry, c: string) => void) {
  function box(u: number, v: number, w: number, d: number, y: number, h: number, c: string) {
    emit(new T.BoxGeometry(w, h, d).translate(x + u, y + h / 2, z + v), c);
  }
  for (const side of [-1, 1]) {
    const u = side * 26.5;
    box(u, 5, 36, 35, 0, 47.6, "b05c43");
    box(u, 5, 39, 38, 47.6, 0.75, "efe7da");
    box(u, 5, 35, 34, 48.35, 0.9, "a95238");
    for (const face of [-1, 1]) {
      const v = 5 + face * 17.6;
      box(u, v, 28, 0.32, 0, 47.5, "506979");
      for (let n = -3; n <= 3; n++)
        box(u + n * 4.5, v + face * 0.28, 0.46, 0.64, 0, 47.6, "f2eee6");
      for (let n = 1; n <= 10; n++)
        box(u, v + face * 0.2, 28, 0.54, n * 4.68 - 0.76, 0.76, "e5e0d7");
    }
    box(side * 44.65, 5, 0.38, 13, 0, 46.8, "536875");
    for (let i = -1; i <= 1; i++) box(side * 44.95, 5 + i * 5, 0.52, 0.42, 0, 47.6, "f1ece4");
  }
  box(0, 3, 17, 30, 0, 46, "58727a");
  for (let i = 1; i <= 10; i++) box(0, 3, 17, 31, i * 4.6 - 0.68, 0.68, "efece4");
  for (const side of [-1, 1]) box(side * 6.8, 18.7, 0.82, 1, 0, 46.3, "f2eee4");
  box(0, 21, 20, 8, 5, 0.62, "ede7dc");
  box(0, -20, 99, 15, 0, 7.8, "54717c");
  box(0, -20, 101, 16, 7.8, 0.5, "dadbd8");
  for (let i = -10; i <= 10; i++) box(i * 4.8, -27.6, 0.64, 0.52, 0, 7.8, "a74e39");
}
