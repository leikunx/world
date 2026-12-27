import * as T from "three";
import { qinyeFrame } from "./qinye-front";
import { qinyeFurniture, qinyeSlab, qinyeTables } from "./qinye-gallery-plan";
import { terrainHeight } from "./relief";

type Part = "top" | "table-leg" | "bench-leg" | "brick" | "joint" | "paving";
type Dimensions = { y: number; width: number; height: number; depth: number };
type Position = { u: number; v: number };
type Piece = Position & Dimensions & { part: Part; angle: number };

const [ox, oz, axis] = qinyeFrame;
const cos = Math.cos(axis);
const sin = Math.sin(axis);
const furniture: Piece[] = [];
for (const { a, u, v } of qinyeTables) {
  const { tabletop, tableLeg, bench, benchBase } = qinyeFurniture;
  furniture.push({ ...tabletop, u, v, part: "top", angle: -a });
  for (const side of [-1, 1]) {
    const bu = u + side * bench.offset * Math.sin(a);
    const bv = v - side * bench.offset * Math.cos(a);
    furniture.push(
      { ...bench, u: bu, v: bv, part: "top", angle: -a },
      { ...benchBase, u: bu, v: bv, part: "bench-leg", angle: -a },
      {
        ...tableLeg,
        u: u + side * tableLeg.offset * Math.cos(a),
        v: v + side * tableLeg.offset * Math.sin(a),
        part: "table-leg",
        angle: -a,
      },
    );
  }
}

const piers = Array.from({ length: 7 }, (_, i) => {
  const a = ((27.5 + i) * Math.PI) / 18;
  return {
    u: 20.22 * Math.sin(a),
    v: 15.91 * Math.cos(a),
    angle: Math.atan2(16.75 * Math.sin(a), 21.12 * Math.cos(a)),
  };
});
const joints: Piece[] = piers.flatMap((p) =>
  Array.from({ length: 9 }, (_, i) => ({
    ...p,
    y: 0.98 + 0.99 * i,
    width: 1.61,
    height: 0.082,
    depth: 1.57,
    part: "joint",
  })),
);
const brick: Piece[] = piers.map((p) => ({
  ...p,
  // The graded GLB extends only the column foundations, below its
  // unchanged upper face. Match against that original upper face.
  y: 4.89,
  width: 1.58,
  height: 9.77,
  depth: 1.54,
  part: "brick",
}));
const paving: Piece[] = [
  {
    u: 0,
    v: 0,
    y: qinyeSlab.y,
    width: qinyeSlab.rx,
    depth: qinyeSlab.rz,
    height: qinyeSlab.height,
    part: "paving",
    angle: 0,
  },
];

const source = new Map<string, readonly Piece[]>([
  ["block_-3_-2_", [...furniture, ...joints]],
  ["wall_-3_-2_", brick],
  ["disk_-3_-2_", paving],
]);

const white = new T.MeshPhongMaterial({
  color: "#f8f8f3",
  emissive: "#d0d5d0",
  emissiveIntensity: 0.1,
  specular: "#333935",
  shininess: 21,
});
const black = new T.MeshPhongMaterial({ color: "#333c38", specular: "#3c4441", shininess: 25 });
const tube = new T.CylinderGeometry(0.026, 0.026, 1, 8);

const atlas = `
  float jointLine(float x,float size,float edge){
    float p=(.5-abs(fract(x)-.5))*size;
    return 1.-smoothstep(edge,edge+clamp(fwidth(x)*size,.0004,.027),p);
  }
  float stoneTone(vec2 id){
    return fract(sin(dot(id,vec2(36.61,48.79)))*4918.89);
  }
`;

function finish(material: T.MeshLambertMaterial, pattern: string) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 qinyePoint; varying vec3 qinyeNormal;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        qinyeNormal=normal;
        #ifdef USE_INSTANCING
        qinyePoint=position*vec3(length(instanceMatrix[0].xyz),
          length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        #else
        vec2 ground=position.xz-vec2(-462.,-411.);
        qinyePoint=vec3(dot(ground,vec2(.921061,.389418)),position.y,
          dot(ground,vec2(-.389418,.921061)));
        #endif`,
      );
    shader.fragmentShader =
      "varying vec3 qinyePoint; varying vec3 qinyeNormal;\n" +
      atlas +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n" + pattern,
      );
  };
  material.customProgramCacheKey = () => pattern;
  return material;
}

const brickFinish = finish(
  new T.MeshLambertMaterial({ color: "#ac664e" }),
  `
  vec3 p=qinyePoint;
  float height=p.y+4.79;
  float y=height/.064;
  float along=abs(qinyeNormal.x)>.5?p.z:p.x;
  float x=along/.238+.5*mod(floor(y),2.);
  float mortar=max(jointLine(x,.238,.002),jointLine(y,.064,.002));
  float course=.86+.26*stoneTone(floor(vec2(x,y)));
  diffuseColor.rgb=mix(diffuseColor.rgb*course,vec3(.42,.305,.245),mortar*.72);
  float gap=abs(mod(height-.98+.495,.99)-.495);
  diffuseColor.rgb*=mix(.52,1.,smoothstep(.022,.041,gap));
`,
);

const stonePattern = `
  if(qinyeNormal.y>.5){
    vec2 p=qinyePoint.xz/vec2(.56,.45);
    p.x+=.5*mod(floor(p.y),2.);
    float seam=max(jointLine(p.x,.56,.002),jointLine(p.y,.45,.002));
    float variation=.89+.23*stoneTone(floor(p));
    diffuseColor.rgb*=variation*(1.-.32*seam);
  } else {
    diffuseColor.rgb *= .88;
  }
`;
const slabFinish = finish(new T.MeshLambertMaterial({ color: "#9f9a90" }), stonePattern);
export const qinyeForecourtFinish = finish(
  new T.MeshLambertMaterial({ vertexColors: true }),
  stonePattern,
);

const near = (a: number, b: number) => Math.abs(a - b) < 0.005;

function samePiece(m: T.Matrix4, target: Piece, base: number) {
  const e = m.elements;
  const x = e[12]! - ox;
  const z = e[14]! - oz;
  if (!near(x * cos - z * sin, target.u) || !near(x * sin + z * cos, target.v)) return false;
  const h = Math.hypot(e[4]!, e[5]!, e[6]!);
  const y = e[13]! - base;
  if (
    target.part === "brick"
      ? !near(y + h / 2, target.y + target.height / 2)
      : !near(y, target.y) || !near(h, target.height)
  )
    return false;
  const width = Math.hypot(e[0]!, e[1]!, e[2]!);
  return (
    near(width, target.width) &&
    near(Math.hypot(e[8]!, e[9]!, e[10]!), target.depth) &&
    near(e[0]! / width, Math.cos(axis + target.angle)) &&
    near(-e[2]! / width, Math.sin(axis + target.angle))
  );
}

function setBatch(
  geometry: T.BufferGeometry,
  material: T.Material,
  rows: T.Matrix4[],
  kind: string,
) {
  const batch = new T.InstancedMesh(geometry, material, rows.length);
  batch.userData.kind = kind;
  batch.castShadow = kind !== "disk";
  batch.receiveShadow = true;
  for (const [i, matrix] of rows.entries()) batch.setMatrixAt(i, matrix);
  batch.instanceMatrix.needsUpdate = true;
  return batch;
}

/** Replace verified pieces of the graded Blender batch using their original transforms. */
export function finishQinyeGallery(mesh: T.InstancedMesh) {
  const expected = source.get(mesh.name);
  if (!expected) return;
  const base = terrainHeight(ox, oz);
  const matrices = new Map<Part, T.Matrix4[]>();
  const matched = new Set<Piece>();
  const selected = new Set<number>();
  const matrix = new T.Matrix4();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    const e = matrix.elements;
    if (e[12]! < ox - 25 || e[12]! > ox + 9 || e[14]! < oz - 10 || e[14]! > oz + 23) continue;
    const part = expected.find((candidate) => samePiece(matrix, candidate, base));
    if (!part) continue;
    if (matched.has(part)) throw new Error("勤业餐厅旧模型有重复构件");
    matched.add(part);
    selected.add(i);
    const rows = matrices.get(part.part) ?? [];
    rows.push(matrix.clone());
    matrices.set(part.part, rows);
  }
  if (matched.size !== expected.length) throw new Error("勤业餐厅旧模型与分组记录不匹配");

  const groups: T.InstancedMesh[] = [];
  const tops = matrices.get("top");
  if (tops) groups.push(setBatch(mesh.geometry, white, tops, "block"));
  const pillars = matrices.get("brick");
  if (pillars) groups.push(setBatch(mesh.geometry, brickFinish, pillars, "wall"));
  const ground = matrices.get("paving");
  if (ground) groups.push(setBatch(mesh.geometry, slabFinish, ground, "disk"));
  const legs: T.Matrix4[] = [];
  for (const [part, offset, column] of [
    ["table-leg", 0.178, 2],
    ["bench-leg", 0.327, 0],
  ] as const) {
    for (const old of matrices.get(part) ?? []) {
      const foot = new T.Vector3().setFromMatrixPosition(old);
      const bearing = new T.Vector3().setFromMatrixColumn(old, column).normalize();
      const height = new T.Vector3().setFromMatrixColumn(old, 1).length();
      for (const side of [-1, 1]) {
        const place = foot.clone().addScaledVector(bearing, offset * side);
        legs.push(new T.Matrix4().makeScale(1, height, 1).setPosition(place));
      }
    }
  }
  if (legs.length) groups.push(setBatch(tube, black, legs, "post"));

  const transforms = mesh.instanceMatrix.array;
  const colors = mesh.instanceColor;
  let write = 0;
  for (let i = 0; i < mesh.count; i++) {
    if (selected.has(i)) continue;
    if (write !== i) {
      transforms.copyWithin(write * 16, i * 16, (i + 1) * 16);
      colors?.array.copyWithin(write * 3, i * 3, (i + 1) * 3);
    }
    write++;
  }
  mesh.count = write;
  mesh.instanceMatrix.needsUpdate = true;
  if (colors) colors.needsUpdate = true;
  mesh.boundingBox = mesh.boundingSphere = null;
  return { groups, count: selected.size };
}
