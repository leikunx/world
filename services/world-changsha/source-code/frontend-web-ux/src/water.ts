import * as T from "three";
import { PlaneGeometry, Matrix4, Group } from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { waterMirror, waterShaders } from "@libraries/city-runtime/water";
import { sunVector } from "./light";

import { riverLevel } from "./geography";

export function ripples(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  noise: T.Texture,
  mobile: boolean,
) {
  const { mirror, uniforms, project } = waterMirror(
    { PlaneGeometry, Matrix4, Group, Reflector },
    noise,
    sunVector,
    mobile,
  );
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms,
    ...waterShaders({
      swell: "wave(vec2(.71,-.705),1.24,.035,pixel,0.)+wave(vec2(-.21,-.978),2.43,.029,pixel,1.)",
      depth: "2.13",
      tint: "vec3(.06,.191,.195)",
      fogColor: "vec3(.74,.804,.826)",
      fogAmount: "1.-exp(-.0000016*dot(cameraPosition-p,cameraPosition-p))",
    }),
  });
  const previous = new T.Matrix4(),
    eye = new T.Vector3(),
    lens = new T.Matrix4();
  let stamp = -1e5;
  return function reflect(water: T.Mesh, time: number, force: boolean) {
    water.material = material;

    uniforms.t.value = time;

    camera.updateMatrixWorld();
    // Reuse the same projective image at rest. Wind ripples continue independently.
    if (
      !force &&
      previous.equals(camera.matrixWorld) &&
      lens.equals(camera.projectionMatrix) &&
      time - stamp < 0.84
    )
      return;
    if (!force && mobile && time - stamp < 0.046 && eye.distanceToSquared(camera.position) < 0.055)
      return;
    eye.copy(camera.position);
    previous.copy(camera.matrixWorld);
    lens.copy(camera.projectionMatrix);
    mirror.position.y = riverLevel;
    mirror.updateMatrixWorld();
    water.visible = false;
    try {
      project(renderer, scene, camera);
      stamp = time;
    } finally {
      water.visible = true;
    }
  };
}
