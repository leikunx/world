import * as T from "three";
import { daylight, surroundings } from "./daylight";

export const softwareAtriumTowers = [
  { side: -1, x: 1025.39, z: 338.35, levels: 9, baseAt: [1030.033, 315.146] },
  { side: 1, x: 1093.01, z: 338.35, levels: 14, baseAt: [1088.214, 315.426] },
] as const;

export const softwareAtriumRise = 3.55;
export const softwareAtriumRadius = 5.5;

export function softwareArcSection(side: number, index: number) {
  const yaw = side * (0.149 + index * 0.172);
  return {
    x: 1059.2 + 43.6 * Math.sin(yaw),
    z: 339.7 - 43.6 * Math.cos(yaw),
    yaw,
  };
}

function glazing() {
  const material = new T.MeshPhongMaterial({
    color: "#3f866b",
    specular: "#7c9f8b",
    shininess: 61,
  });
  material.customProgramCacheKey = () => "software-atrium-glass";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, daylight);
    shader.vertexShader =
      "varying vec3 vAtriumPane;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vAtriumPane=vec3(position.x,position.y*length(instanceMatrix[1].xyz),position.z);`,
      );
    shader.fragmentShader =
      "varying vec3 vAtriumPane;\n" +
      surroundings +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          vec2 bay=floor(vec2(atan(vAtriumPane.x,vAtriumPane.z)*3.1831+.025,vAtriumPane.y/3.55));
          float shade=fract(sin(dot(bay,vec2(37.15,81.42)))*43758.29);
          diffuseColor.rgb*=.84+.25*shade;`,
        )
        .replace(
          "#include <opaque_fragment>",
          `vec3 eye=normalize(vViewPosition);
          vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
          float angle=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
          vec3 reflected=skyColor(ray,vec3(.23,.38,.39));
          reflected=mix(vec3(.026,.065,.048),reflected*vec3(.46,.81,.55),smoothstep(-.14,.27,ray.y));
          outgoingLight+=reflected*(.11+.23*angle);
          #include <opaque_fragment>`,
        );
  };
  return material;
}

const mullion = new T.Color("#334f49");
const belt = new T.Color("#427062");
const white = new T.Color("#f3f1e9");
const arcCentres = softwareAtriumTowers.flatMap(({ side }) =>
  Array.from({ length: 9 }, (_, index) => softwareArcSection(side, index)),
);

function close(a: number, b: number) {
  return Math.abs(a - b) < 0.025;
}

function finishFrames(mesh: T.InstancedMesh) {
  const matrix = new T.Matrix4();
  let changed = false;
  for (let index = 0; index < mesh.count; index++) {
    mesh.getMatrixAt(index, matrix);
    const m = matrix.elements;
    const x = m[12]!,
      z = m[14]!;
    const w = Math.hypot(m[0]!, m[2]!);
    const d = Math.hypot(m[8]!, m[10]!);
    if (
      close(w, 0.102) &&
      close(d, 0.12) &&
      m[5]! >= 9 * softwareAtriumRise - 0.05 &&
      softwareAtriumTowers.some((tower) => close(Math.hypot(tower.x - x, tower.z - z), 5.53))
    ) {
      mesh.setColorAt(index, mullion);
      changed = true;
    } else if (
      close(w, 10.34) &&
      close(d, 21.61) &&
      close(m[5]!, 0.81) &&
      arcCentres.some((section) => close(section.x, x) && close(section.z, z))
    ) {
      mesh.setColorAt(index, white);
      changed = true;
    }
  }
  if (changed) mesh.instanceColor!.needsUpdate = true;
}

// The two shafts and their belts share one disk batch with the court. Work
// from the graded transforms so the split district and full GLB agree.
export function finishSoftwareAtrium(mesh: T.InstancedMesh) {
  if ((mesh.name === "block_4_1_" || mesh.name === "block_5_1_") && mesh.instanceColor) {
    finishFrames(mesh);
    return;
  }
  if (mesh.name !== "disk_4_1_" || !mesh.instanceColor) return;
  const matrix = new T.Matrix4();
  const shafts = new Set<number>();
  for (const tower of softwareAtriumTowers) {
    const belts: { index: number; y: number }[] = [];
    let shaft: number | undefined;
    for (let index = 0; index < mesh.count; index++) {
      mesh.getMatrixAt(index, matrix);
      const m = matrix.elements;
      if (!close(tower.x, m[12]!) || !close(tower.z, m[14]!)) continue;
      if (close(m[0]!, softwareAtriumRadius) && m[5]! >= tower.levels * softwareAtriumRise - 0.025)
        shaft = index;
      if (close(m[0]!, 5.8) && close(m[10]!, 5.8)) belts.push({ index, y: m[13]! });
    }
    if (shaft === undefined || belts.length !== tower.levels + 1) continue;
    shafts.add(shaft);
    belts.sort((a, b) => a.y - b.y);
    for (let level = 1; level < tower.levels; level++) {
      if (tower.side > 0 && (level === tower.levels - 2 || level === tower.levels - 3)) continue;
      const { index } = belts[level]!;
      mesh.getMatrixAt(index, matrix);
      const m = matrix.elements;
      m[0] = m[10] = softwareAtriumRadius + 0.072;
      m[5] = 0.14;
      mesh.setMatrixAt(index, matrix);
      mesh.setColorAt(index, belt);
    }
  }
  if (!shafts.size) return;
  const glass = new T.InstancedMesh(mesh.geometry, glazing(), shafts.size);
  glass.name = "software-atrium-glass";
  glass.userData.kind = "disk";
  glass.receiveShadow = true;
  let added = 0;
  let kept = 0;
  const matrices = mesh.instanceMatrix.array;
  const colors = mesh.instanceColor.array;
  for (let index = 0; index < mesh.count; index++) {
    if (shafts.has(index)) {
      mesh.getMatrixAt(index, matrix);
      glass.setMatrixAt(added++, matrix);
      continue;
    }
    if (kept !== index) {
      matrices.copyWithin(kept * 16, index * 16, (index + 1) * 16);
      colors.copyWithin(kept * 3, index * 3, (index + 1) * 3);
    }
    kept++;
  }
  mesh.count = kept;
  mesh.boundingBox = mesh.boundingSphere = null;
  mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  return glass;
}
