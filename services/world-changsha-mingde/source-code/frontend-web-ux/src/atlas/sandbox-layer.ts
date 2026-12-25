import type * as T from "three";
import { campus } from "../campus";
import { daylight, type Layer } from "./layers";

export async function sandbox(
  renderer: T.WebGLRenderer,
  camera: T.Camera,
  compact: boolean,
  refresh: () => void,
): Promise<Layer> {
  const scene = daylight(true, compact);
  const site = campus(scene, renderer, camera, compact, refresh, true);
  await site.base();
  site.overview(true);
  // Start linking before the street and student layers finish loading.
  renderer.compile(scene, camera);
  return {
    scene,
    slab: site.slab(),
    trees: [site.trees],
    roadside: site.roadside,
    walls: site.perimeter,
    refine: site.load,
    ready: site.present,
    warm: site.plan,
  };
}
