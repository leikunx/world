import { scultaSolids } from "./sculta-solids";
import model from "./assets/mingde.glb?url&kit";
import { downloads } from "./download";
import * as T from "three";
import { placeWhite } from "./white-layout";

// Preserve Sculta's native north-up survey coordinates. A single instanced
// batch per solid covers the roads, trees and repeated building courses.
export async function loadMassing(scene: T.Object3D) {
  const kit = scultaSolids(await downloads().get(model));
  const bounds: Record<string, T.Box3> = {};
  for (const [name, geometry] of kit) {
    geometry.computeBoundingBox();
    bounds[name] = geometry.boundingBox!;
  }
  const batches = new Map<string, { matrix: T.Matrix4; color: number }[]>();
  placeWhite(bounds, (key, color, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, angle = 0) => {
    const matrix = new T.Matrix4()
      .makeRotationY(angle)
      .scale(new T.Vector3(w, h, d))
      .setPosition(x, y, z);
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key)!.push({ matrix, color });
  });
  const mat = new T.MeshStandardMaterial({ roughness: 1 });
  for (const [key, parts] of batches) {
    const mesh = new T.InstancedMesh(kit.get(key)!, mat, parts.length);
    mesh.name = key;
    mesh.castShadow = mesh.receiveShadow = true;
    parts.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, new T.Color(color));
    });
    scene.add(mesh);
  }
  return kit.get("w470107989")!.getAttribute("position");
}
