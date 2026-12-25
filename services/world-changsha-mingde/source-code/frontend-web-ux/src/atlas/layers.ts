import * as T from "three";
import type { Zone } from "../site";

export type Model = "white" | "sandbox";
export interface Layer {
  scene: T.Scene;
  slab: T.BufferGeometry;
  entry?: ReturnType<typeof import("./entry").entry>;
  streets?: import("../district/streets").Streets;
  trees: T.Object3D[];
  roadside?: T.Object3D;
  walls?: T.Object3D;
  refine?: (zone: Zone) => Promise<void>;
  warm?: (zone: Zone) => void;
  ready?: Set<Zone>;
}

export function daylight(color: boolean, compact: boolean) {
  const scene = new T.Scene();
  scene.background = new T.Color(color ? 0xedece3 : 0xe0e9e6);
  const sun = new T.DirectionalLight(color ? 0xffefda : 0xfff2db, color ? 2.52 : 2.38);
  sun.position.set(color ? 224 : -217, 312, 198);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(compact ? 1024 : 2048);
  sun.shadow.normalBias = color ? 0.04 : 0.16;
  // A compact texel spans 0.5 m. Allow half a texel along the sun slope
  // so the flat paving in the east plaza does not shadow itself.
  sun.shadow.bias = compact ? -0.00029 : -0.00012;
  Object.assign(sun.shadow.camera, {
    left: -256,
    right: 256,
    bottom: -256,
    top: 256,
    near: 1,
    far: 940,
  });
  sun.shadow.camera.updateProjectionMatrix();
  const fill = new T.DirectionalLight(0xe2f3ff, 0.31);
  fill.position.set(-4, 7, 6);
  scene.add(
    sun,
    fill,
    new T.HemisphereLight(0xf1f7ff, color ? 0xe2dae1 : 0xc4b9a9, color ? 1.64 : 1.9),
  );
  return scene;
}
export function loadLayer(
  name: Model,
  renderer: T.WebGLRenderer,
  camera: T.Camera,
  compact: boolean,
  refresh: () => void,
): Promise<Layer> {
  return name === "white"
    ? import("./massing-layer").then((m) => m.massing(compact))
    : import("./sandbox-layer").then((m) => m.sandbox(renderer, camera, compact, refresh));
}
