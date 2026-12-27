import {
  Box3,
  Euler,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Matrix4,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { Form, type XYZ } from "./nature-geometry";
import { noise } from "./noise";
import type { Campus } from "./campus";
import { terrainHeight } from "./relief";

type Rock = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  roll: number;
  pitch: number;
};

const granite = new MeshLambertMaterial({ vertexColors: true });
granite.onBeforeCompile = (shader) => {
  shader.uniforms.wulaoGrain = { value: noise };
  shader.vertexShader =
    "varying vec3 vWulaoStone;\n" +
    shader.vertexShader.replace(
      "#include <project_vertex>",
      `
        vec4 localStone = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
        localStone = instanceMatrix * localStone;
        #endif
        vWulaoStone = (modelMatrix * localStone).xyz;
        #include <project_vertex>
      `,
    );
  shader.fragmentShader =
    "varying vec3 vWulaoStone; uniform sampler2D wulaoGrain;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
        #include <color_fragment>
        vec2 rockUv = vec2(vWulaoStone.x + vWulaoStone.z * .29,
                          vWulaoStone.z + vWulaoStone.y * .71);
        float weather = texture2D(wulaoGrain, rockUv * .0037).r;
        float mineral = texture2D(wulaoGrain, rockUv * .098).r;
        float grit = texture2D(wulaoGrain, rockUv * .43).r;
        diffuseColor.rgb *= mix(vec3(.60, .63, .59), vec3(1.05, 1.045, 1.025),
                                smoothstep(.20, .78, weather));
        diffuseColor.rgb *= .81 + .25 * mineral + .15 * grit;
      `,
    );
};

export const graniteTread = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
graniteTread.setAttribute("color", new Float32BufferAttribute(new Array(12).fill(1), 3));
graniteTread.userData.finish = granite;

function graniteOutcrop(high: boolean) {
  const sphere = new IcosahedronGeometry(1, high ? 6 : 3);
  sphere.deleteAttribute("normal");
  sphere.deleteAttribute("uv");
  const stone = mergeVertices(sphere);
  sphere.dispose();
  const points = stone.getAttribute("position");
  const colors = new Float32Array(points.count * 3);
  for (let i = 0; i < points.count; i++) {
    const a = points.getX(i),
      b = points.getY(i),
      d = points.getZ(i);
    const scale = 0.89 + 0.048 * Math.sin(7 * a + 4 * b) * Math.cos(3 * b - 6 * d);
    const roundTop = b * scale,
      shoulder = 0.68 + 0.14 * a - 0.16 * d;
    const rim = Math.max(0, 0.16 - Math.abs(roundTop - shoulder)) / 0.16;
    points.setXYZ(i, a * scale, Math.min(roundTop, shoulder) - 0.04 * rim * rim, d * scale);
    const seam = Math.exp(-18 * Math.abs(b + 0.63 * a + 0.27 * d - 0.17));
    const weather = 0.84 + 0.12 * Math.sin(3.5 * a + 2.2 * d) + 0.08 * b - 0.13 * seam;
    colors.set([weather, weather * 0.99, weather * 0.96], i * 3);
  }
  stone.setAttribute("color", new Float32BufferAttribute(colors, 3));
  stone.computeVertexNormals();
  stone.computeBoundingBox();
  stone.userData.finish = granite;
  return stone;
}

function plantGeometry(form: Form) {
  const { geometry, material } = form.mesh("", [0, 0, 0]);
  geometry.computeBoundingBox();
  geometry.userData.finish = material;
  return geometry;
}

const greens = ["#486447", "#3b5739", "#597348", "#456343", "#687f4d"];
function understorey(high: boolean) {
  const f = new Form(high);
  const stems = high ? 7 : 5;
  for (let i = 0; i < stems; i++) {
    const a = i * 2.39996;
    const u = Math.cos(a),
      v = Math.sin(a);
    const stem: XYZ = [u * 0.39, 0.44 + 0.33 * Math.abs(Math.cos(i * 2.78)), v * 0.39];
    f.twig("#6b5940", [0, -0.05, 0], stem, 0.017, 0.007);
    for (let j = 0; j < 4; j++) {
      const t = 0.48 + j * 0.16;
      const root: XYZ = [stem[0] * t, stem[1] * t, stem[2] * t];
      const angle = a + (j % 2 ? -1 : 1) * (0.51 + j * 0.16);
      const length = 0.34 + 0.17 * Math.cos(j * 1.31 + i);
      f.leaf(
        greens[(i + j) % greens.length]!,
        root,
        [root[0] + Math.cos(angle) * length, root[1] + 0.25, root[2] + Math.sin(angle) * length],
        0.09 + 0.037 * Math.sin(i + j),
        0.35 * Math.cos(i - j),
      );
    }
  }
  return plantGeometry(f);
}

function overheadCrown(high: boolean) {
  const f = new Form(high);
  f.sweep("#5c4d3e", [
    [0, -0.23, 0, 0.33],
    [0.09, 1, 0.13, 0.26],
    [0.48, 2.37, -0.07, 0.24],
    [1.1, 3.64, -0.16, 0.19],
    [1.58, 4.19, 0.07, 0.13],
    [1.94, 5.07, 0.43, 0.075],
    [2.8, 5.39, 0.5, 0.012],
  ]);
  const forks: XYZ[] = [
    [3.3, 5.58, -1.53],
    [4.65, 4.99, -0.63],
    [6.65, 4.91, 0.44],
    [5.2, 4.73, 1.88],
    [3.12, 5.21, 2.5],
    [1.3, 5.51, -2.45],
  ];
  for (let i = 0; i < forks.length; i++) {
    const tip = forks[i]!;
    const at: XYZ = [1.05 + i * 0.087, 3.73 + i * 0.08, -0.12];
    const knee: XYZ = [at[0] + (tip[0] - at[0]) * 0.53, 4.26 + (i % 2) * 0.23, tip[2] * 0.31];
    f.sweep(
      "#634f3e",
      [
        [...at, 0.105],
        [...knee, 0.072],
        [...tip, 0.009],
      ],
      high ? 8 : 6,
    );
    for (let j = 0; j < (high ? 15 : 10); j++) {
      const t = 0.33 + (j / 16) * 0.69;
      const a = j * 2.39996 + i * 0.31;
      const u = Math.cos(a),
        v = Math.sin(a);
      const base: XYZ = [
        knee[0] + (tip[0] - knee[0]) * t,
        knee[1] + (tip[1] - knee[1]) * t,
        knee[2] + (tip[2] - knee[2]) * t,
      ];
      const bud: XYZ = [
        base[0] + u * 0.63,
        base[1] + 0.26 * Math.cos(a * 0.61),
        base[2] + v * 0.64,
      ];
      f.twig("#5c503d", base, bud, 0.008, 0.002);
      for (let k = 0; k < 4; k++) {
        const leaf = a + k * 1.57;
        f.leaf(
          greens[(i + j + k) % greens.length]!,
          bud,
          [
            bud[0] + Math.cos(leaf) * 0.35,
            bud[1] + k * 0.065 - 0.055,
            bud[2] + Math.sin(leaf) * 0.38,
          ],
          0.097 + 0.031 * Math.sin(a + k),
          Math.cos(a + k) * 0.38,
        );
      }
    }
  }
  return plantGeometry(f);
}

type Detail = { stone: BufferGeometry; shrubs: BufferGeometry; crown: BufferGeometry };
const detail: Partial<Record<"high" | "low", Detail>> = {};
export function wulaoScenery(high: boolean) {
  const tier = high ? "high" : "low";
  return (detail[tier] ??= {
    stone: graniteOutcrop(high),
    shrubs: understorey(high),
    crown: overheadCrown(high),
  });
}

export function outcropBounds(geometry: BufferGeometry, rock: Rock) {
  const { x, y, z, w, h, d, roll, pitch } = rock;
  const rotation = new Quaternion().setFromEuler(new Euler(pitch, 0, roll, "YXZ"));
  return geometry
    .boundingBox!.clone()
    .applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), rotation, new Vector3(w, h, d)));
}

export function drawOutcrop(c: Campus, shape: BufferGeometry, rock: Rock, tint: string) {
  const { x, y, z, w, h, d, roll, pitch } = rock;
  c.add(shape, x, y, z, w, h, d, tint, 0, roll, pitch);
}

export function clearUnderstorey(bounds: Box3[], x: number, z: number, radius: number) {
  return !bounds.some(
    ({ min, max }) =>
      x >= min.x - radius && x <= max.x + radius && z >= min.z - radius && z <= max.z + radius,
  );
}

export function drawOverheadCrowns(c: Campus, shape: BufferGeometry) {
  // A175 gives the form of the canopy. Place three groups over separate
  // sections, with gaps at the landings and room below the lowest branch.
  for (const [x, z, yaw, size] of [
    [-854.2, -981.3, 0.11, 0.94],
    [-854.6, -963.6, -0.14, 1.06],
    [-843.4, -947.7, Math.PI + 0.19, 1.05],
  ] as const) {
    c.add(shape, x, terrainHeight(x, z), z, size, size, size, "#ffffff", yaw);
  }
}
