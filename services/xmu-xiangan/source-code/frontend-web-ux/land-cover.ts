import * as T from "three";
import sites from "./sites.json";
import { onStreet, pathHeight } from "./streets";
import { elevation } from "./elevation";
import { trails } from "./hill";
import { download } from "./model-parts";
declare const TEXTURE_PARTS: Record<string, string[]>;

// Scene metres. Patches are clipped to the buildings, paths and lawns below.
const stands = [
  [-540, -293, 50, 105],
  [-514, -385, 36, 65],
  [-388, -443, 66, 28],
  [-329, -319, 37, 105],
  [-275, -385, 80, 50],
  [-164, -390, 100, 44],
  [-45, -392, 83, 48],
  [24, -294, 31, 74],
  [-235, -271, 53, 54],
  [-311, -104, 26, 59],
  [-625, -122, 47, 64],
  [-705, -139, 52, 71],
  [-744, -50, 48, 73],
  [-830, 71, 51, 102],
  [-818, 229, 67, 139],
  [-942, 267, 73, 123],
  [-931, 71, 84, 82],
  [-1102, -260, 32, 103],
  [-1024, -376, 28, 113],
  [-757, -596, 21, 48],
  [-628, -547, 28, 24],
  [-548, -494, 63, 21],
  [-412, -521, 42, 23],
  [-195, -808, 48, 72],
  [-117, -785, 54, 72],
  [-46, -796, 36, 51],
  [-298, -1140, 52, 46],
  [252, -549, 27, 36],
  [350, -481, 42, 21],
  [390, -578, 21, 19],
  [514, -448, 35, 12],
  [366, -199, 32, 39],
  [291, -88, 18, 45],
  [550, -20, 29, 14],
  [454, 163, 35, 24],
  [333, 255, 124, 38],
  [112, 319, 87, 25],
  [-243, 332, 93, 29],
  [-429, 335, 88, 31],
  [-592, 68, 28, 51],
  [-615, 175, 27, 85],
  [-368, 91, 24, 44],
  [-482, 87, 28, 37],
];
// Frontages identified on the university plan, including the science buildings,
// dining courts, north laboratories and both sides of the south academic belt.
const plazas = [
  [-110, -226, 75, 21],
  [-118, -207, 62, 12],
  [-390, -100, 55, 18],
  [-446, -245, 47, 14],
  [-466, -82, 31, 9],
  [-537, -43, 57, 19],
  [-464, 66, 47, 12],
  [-530, 174, 73, 13],
  [-478, 253, 111, 17],
  [-679, 64, 61, 13],
  [-677, 145, 57, 16],
  [-693, 222, 60, 12],
  [-654, 301, 83, 14],
  [-1089, 228, 66, 15],
  [-1072, 130, 25, 51],
  [-899, -149, 70, 16],
  [-855, -191, 16, 73],
  [-325, -555, 74, 14],
  [-267, -613, 16, 75],
  [-239, -1011, 19, 83],
  [-183, -1071, 82, 13],
  [-173, -951, 78, 15],
  [-250, -928, 15, 72],
  [-141, -665, 107, 20],
  [-50, -608, 12, 55],
  [5, -643, 80, 18],
  [541, -552, 55, 14],
  [498, -578, 13, 49],
  [568, -524, 12, 50],
  [375, -242, 46, 14],
  [339, -8, 88, 13],
  [340, 18, 78, 14],
  [336, 159, 106, 12],
  [445, 88, 17, 104],
  [520, 7, 90, 12],
  [537, 169, 91, 13],
  [604, 56, 14, 117],
  [660, 148, 100, 14],
  [643, 271, 116, 18],
  [753, 29, 14, 190],
  [465, -111, 16, 63],
  [-255, 203, 26, 29],
  [-189, 210, 47, 12],
  [-165, 76, 15, 66],
  [67, 11, 72, 10],
  [180, 15, 65, 11],
  [73, 148, 65, 12],
  [182, 157, 65, 11],
];
type Patch = { x: number; z: number; w: number; d: number; c: number; s: number };
const pads: Patch[] = [];
function add(x: number, z: number, w: number, d: number, a = 0) {
  pads.push({ x, z, w, d, c: Math.cos(a), s: Math.sin(a) });
}
for (const [x, z, w, d] of plazas) add(x, z, w, d);
const halls = sites.filter((t) => t.kind === "hall");
for (const t of halls) {
  const a = t.angle ?? 0,
    c = Math.cos(a),
    s = Math.sin(a);
  // Keep the planted ends of each block. Connect the stair entrances to the lane.
  const width = /南安|南光|芙蓉/.test(t.name) ? 7 : 5;
  const front = t.d / 2 + width / 2;
  add(t.x + s * front, t.z + c * front, t.w + 2, width, a);
  const side = t.w / 2 + 2;
  add(t.x + c * side, t.z - s * side, 4, t.d + width * 2, a);
}
function paved(x: number, z: number, extra = 0) {
  return pads.some((p) => {
    const u = x - p.x,
      v = z - p.z;
    return (
      Math.abs(u * p.c - v * p.s) < p.w / 2 + extra && Math.abs(u * p.s + v * p.c) < p.d / 2 + extra
    );
  });
}
export function reserved(x: number, z: number) {
  return paved(x, z, 0.65) || (x > -395 && x < -245 && z < -707 && z > -910);
}
export function coverTrees() {
  let seed = 69273;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const trees: number[][] = [];
  const near = (x: number, z: number) => trees.some(([a, b]) => (x - a) ** 2 + (z - b) ** 2 < 17);
  function plant(x: number, z: number, h: number) {
    if (
      (x > 270 && x < 301 && z > -145 && z < 0) ||
      (x > 378 && x < 410 && z > 232 && z < 273) ||
      (x > 370 && x < 425 && z > -525 && z < -467)
    )
      return;
    if (reserved(x, z) || onStreet(x, z, 1.5) || near(x, z)) return;
    if (
      sites.some((t) => {
        const a = t.angle ?? 0,
          c = Math.cos(a),
          s = Math.sin(a),
          u = x - t.x,
          v = z - t.z;
        return Math.abs(u * c - v * s) < t.w / 2 + 2 && Math.abs(u * s + v * c) < t.d / 2 + 2;
      })
    )
      return;
    if (
      x < -730 &&
      z > -70 &&
      trails.some((route) => route.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 18))
    )
      return;
    trees.push([x, z, h]);
  }
  for (const [cx, cz, w, d] of stands) {
    for (let i = 0; i < w * d * 0.085; i++) {
      const u = rand() * 2 - 1,
        v = rand() * 2 - 1;
      if (u * u + v * v < 1) plant(cx + w * u, cz + d * v, 7 + 8 * rand());
    }
  }
  for (const t of halls) {
    const a = t.angle ?? 0;
    for (let i = -t.w / 2 + 3; i < t.w / 2; i += 8) {
      const offset = -t.d / 2 - 4;
      plant(
        t.x + i * Math.cos(a) + offset * Math.sin(a),
        t.z - i * Math.sin(a) + offset * Math.cos(a),
        5 + 4 * rand(),
      );
    }
  }
  return trees;
}

export function landCover(model: T.Group) {
  const verts: number[] = [],
    indices: number[] = [];
  const occupied = new Set<string>();
  for (const { x, z, w, d, c, s } of pads) {
    const cols = Math.ceil(w / 2),
      rows = Math.ceil(d / 2);
    const start = verts.length / 3;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const u = w * (i / cols - 0.5),
          v = d * (j / rows - 0.5);
        const a = x + c * u + s * v,
          b = z - s * u + c * v;
        const h = pathHeight(a, b, elevation(a, b) + 0.085);
        verts.push(a, h, b);
        if (!i || !j) continue;
        const k = start + j * (cols + 1) + i;
        const mx = (a + verts[(k - cols - 2) * 3]) / 2,
          mz = (b + verts[(k - cols - 2) * 3 + 2]) / 2;
        if (onStreet(mx, mz, 0.08)) continue;
        for (const vertex of [k - cols - 2, k - 1, k, k - cols - 1]) {
          const a = verts[3 * vertex],
            b = verts[3 * vertex + 2];
          if (onStreet(a, b, 0.4))
            verts[3 * vertex + 1] = pathHeight(a, b, elevation(a, b) + 0.085) - 0.13;
        }
        const key = Math.round(mx) + "," + Math.round(mz);
        if (occupied.has(key)) continue;
        occupied.add(key);
        indices.push(k - cols - 2, k - 1, k, k - cols - 2, k, k - cols - 1);
      }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const mesh = new T.Mesh(g, new T.MeshStandardMaterial({ name: "eee5ce", color: 0xddd6c8 }));
  mesh.name = "CampusCourtyards";
  mesh.receiveShadow = true;
  model.add(mesh);
}

export function forestFloor(model: T.Group) {
  const terrain = model.getObjectByName("CampusTerrain") as T.Mesh<
    T.BufferGeometry,
    T.MeshStandardMaterial
  >;
  const pos = terrain.geometry.attributes.position;
  const weights = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    let f = 0;
    for (const [a, b, w, d] of stands) {
      if (Math.abs(x - a) > w || Math.abs(z - b) > d) continue;
      f = Math.max(f, 1 - ((x - a) / w) ** 2 - ((z - b) / d) ** 2);
    }
    weights[i] = Math.min(1, f * 1.8);
  }
  terrain.geometry.setAttribute("woods", new T.BufferAttribute(weights, 1));
  const mat = terrain.material,
    foliage = { value: mat.map };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.litter = foliage;
    shader.vertexShader =
      "attribute float woods; varying float cover;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n cover=woods;",
      );
    shader.fragmentShader =
      "uniform sampler2D litter; varying float cover;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
 #include <map_fragment>
 vec3 bed=texture2D(litter,vMapUv*.8).rgb;
 diffuseColor.rgb=mix(diffuseColor.rgb,bed*vec3(.46,.56,.42),cover*.86);
 `,
      );
  };
  let loaded = false;
  let detail: T.Texture | undefined;
  return async (p: T.Vector3) => {
    if (
      p.y > elevation(p.x, p.z) + 35 ||
      !stands.some(([x, z, w, d]) => Math.abs(x - p.x) < w + 80 && Math.abs(z - p.z) < d + 80)
    ) {
      foliage.value = mat.map;
      return false;
    }
    if (detail) foliage.value = detail;
    if (loaded) return false;
    loaded = true;
    const raw = await download(TEXTURE_PARTS["forest_leaves_02_diffuse_1k.jpg"]);
    const url = URL.createObjectURL(new Blob([raw], { type: "image/jpeg" }));
    try {
      const t = await new T.TextureLoader().loadAsync(url);
      t.colorSpace = T.SRGBColorSpace;
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.anisotropy = 4;
      detail = t;
      return true;
    } finally {
      URL.revokeObjectURL(url);
    }
  };
}
