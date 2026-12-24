import * as T from "three";
import { loadMassing } from "../white-model";
import { theta } from "../site";
import { daylight, type Layer } from "./layers";

export async function massing(compact: boolean): Promise<Layer> {
  const scene = daylight(false, compact);
  const solids = new T.Group();
  await loadMassing(solids);
  // Original survey meshes are north-up. The game grid differs by theta.
  solids.rotation.y = theta;
  scene.add(solids);
  const trees = solids.children.filter((m) => m.name === "disc" || m.name === "crown");
  return { scene, trees, slab: (solids.getObjectByName("slab") as T.InstancedMesh).geometry };
}
