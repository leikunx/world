import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gableWings } from "./east-plan";
import { disposeSign } from "./signs";
import { terrainHeight } from "./relief";

function mesh(root: T.Object3D, name: string): T.Mesh {
  const child = root.getObjectByName(name);
  if (!(child instanceof T.Mesh)) throw new Error("Missing landmark part " + name);
  return child;
}

// Resolve every anchor before changing the displayed group. The relief is
// already in metres, with the rear of each extrusion at the local sign plane.
export function installLetters(
  scene: T.Scene,
  model: T.Group,
  names: string[],
  color: number,
  reflected = 0,
) {
  const signs = names.map((name) => [mesh(scene, name), mesh(model, name)] as const);
  // Gold set into stone also catches the ambient light of the plaza.
  // Otherwise the west-facing inscriptions turn almost black at dusk.
  const metal = new T.MeshPhongMaterial({
    color,
    flatShading: true,
    shininess: 32,
    emissive: color,
    emissiveIntensity: reflected,
  });
  for (const [sign, relief] of signs) {
    sign.geometry.dispose();
    if (sign.material instanceof T.MeshBasicMaterial) disposeSign(sign.material);
    // The archived Qunxian relief uses the original 5.74 × 1.26 m field.
    // Fit its coordinates to the traced 5.52 × 1.21 m plane around the
    // same local origin, leaving its raised depth and mounting unchanged.
    sign.geometry =
      sign.name === "Qunxian"
        ? relief.geometry.clone().scale(5.52 / 5.74, 1.21 / 1.26, 1)
        : relief.geometry;
    sign.material =
      sign.name === "Hall"
        ? new T.MeshPhongMaterial({ color: 0x716956, flatShading: true, shininess: 4 })
        : metal;
    sign.castShadow = sign.receiveShadow = true;
    scene.userData.lightAddedMeshes?.(sign);
  }
}

// The film used a flat campus. Attach the two sizes of vented gable to the
// same six graded residence foundations as east-campus, including reversed lots.
export function residenceGables(model: T.Group) {
  const group = new T.Group();
  const paint = new T.MeshLambertMaterial({ vertexColors: true });
  for (const width of [58, 55]) {
    const rows = gableWings.filter((b) => b[3] === width);
    const source = mesh(model, "Gable" + width);
    const ends = new T.InstancedMesh(source.geometry, paint, 2 * rows.length);
    ends.name = source.name;
    ends.receiveShadow = ends.castShadow = true;
    let i = 0;
    for (const [x, z, yaw] of rows) {
      const y = terrainHeight(x, z) + 6 * 3.22;
      for (const side of [-1, 1]) {
        const matrix = new T.Matrix4().makeRotationY(yaw + (side < 0 ? Math.PI : 0));
        const dx = side * width * 0.5;
        matrix.setPosition(x + dx * Math.cos(yaw), y, z - dx * Math.sin(yaw));
        ends.setMatrixAt(i++, matrix);
      }
    }
    group.add(ends);
  }
  return group;
}

export async function installLandmark(scene: T.Scene, name: string, bytes: ArrayBuffer) {
  const { scene: model } = await new GLTFLoader().parseAsync(bytes, "");
  if (name.endsWith("-plaque")) {
    const label = name[0]!.toUpperCase() + name.slice(1, -7);
    const brass = label === "Baicheng" ? 0xbc9655 : label === "Luxun" ? 0xe2bc72 : 0xf1c466;
    const light = label === "Danan" ? 0.61 : label === "Qunxian" ? 0.35 : 0.11;
    installLetters(scene, model, [label], brass, light);
  } else if (name === "library-letters")
    installLetters(scene, model, ["Library", "English"], 0x794427);
  else if (name === "jiannan-letters")
    installLetters(scene, model, ["Hall", "Field", "FieldEast", "FieldWest"], 0xefcb74);
  else {
    const detail =
      name === "jiannan-hall" || name === "ziqin-centre"
        ? (await import("./hall-details")).hallDetails(model, name)
        : name === "haiyun-gables"
          ? residenceGables(model)
          : (await import("./siming-details")).simingDetails(model, name);
    scene.userData.lightAddedMeshes?.(detail);
    if (name === "furong-arcade") await scene.userData.prepareVisit?.(detail);
    scene.add(detail);
  }
}
