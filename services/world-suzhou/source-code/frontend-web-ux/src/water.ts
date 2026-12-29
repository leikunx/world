import * as T from "three";
import { PlaneGeometry, Matrix4, Group } from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { waterMirror, waterShaders } from "@libraries/city-runtime/water";
import { sunVector } from "./light";

export type ReflectionMap = {
  reflected: { value: T.Texture };
  projection: { value: T.Matrix4 };
};
export type GlassFront = {
  pane: T.Mesh;
  center: T.Vector3;
  yaw: number;
  capture(
    camera: T.PerspectiveCamera,
    target: T.WebGLRenderTarget,
  ): T.PerspectiveCamera | undefined;
};

// The canal and garden are almost a kilometre apart. Only the visible
// water level needs a reflection. Keep the banks clipped to the actual plane.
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
  const pond = { value: 0 };
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { ...uniforms, pond },
    ...waterShaders({
      floatUniform: "pond",
      depth: "mix(1.7,1.04,pond)",
      tint: "mix(vec3(.035,.11,.096),vec3(.056,.114,.074),pond)",
      fogColor: "vec3(.72,.78,.73)",
      fogAmount: "smoothstep(28.,164.,distance(cameraPosition,p))*.91",
    }),
  });
  const previous = new T.Matrix4(),
    eye = new T.Vector3(),
    lens = new T.Matrix4();
  let stamp = -1e5;
  let front: GlassFront | undefined;
  function reflect(water: T.Mesh, time: number, force: boolean, next?: GlassFront) {
    // The museum walls hide both ponds from the forecourt. Lend the
    // water target to its entrance instead of rendering a second mirror.
    if (next !== front) {
      if (front) front.pane.visible = false;
      front = next;
      force = true;
    }
    water.visible = !front;
    water.material = material;
    const park = camera.position.z < -1000 && camera.position.x < -294;
    uniforms.t.value = time;
    pond.value = park ? 1 : 0;
    camera.updateMatrixWorld();
    // Reuse the same projective image at rest. Wind ripples continue independently.
    if (
      !force &&
      previous.equals(camera.matrixWorld) &&
      lens.equals(camera.projectionMatrix) &&
      time - stamp < 0.4
    )
      return;
    const motion = eye.distanceToSquared(camera.position);
    if (!force && mobile && time - stamp < 0.046 && motion < 0.055) return;
    // Distant glass covers only a small part of the screen. Reproject
    // its previous view between updates while walking toward the gate.
    if (
      !force &&
      front &&
      time - stamp < 0.09 &&
      lens.equals(camera.projectionMatrix) &&
      motion < Math.max(0, camera.position.distanceTo(front.center) - 10) ** 2 * 0.000105
    )
      return;
    const target = mirror.getRenderTarget();
    const capture = front ? front.capture(camera, target) : camera;
    if (!capture) {
      front!.pane.visible = false;
      stamp = -Infinity;
      return;
    }
    eye.copy(camera.position);
    previous.copy(camera.matrixWorld);
    lens.copy(camera.projectionMatrix);
    if (front) {
      front.pane.visible = false;
      mirror.rotation.set(0, front.yaw, 0);
      mirror.position.copy(front.center);
    } else {
      mirror.rotation.set(-Math.PI / 2, 0, 0);
      mirror.position.set(0, park ? -0.52 : -1.08, 0);
    }
    mirror.updateMatrixWorld();
    water.visible = false;
    try {
      project(renderer, scene, capture);
      stamp = time;
    } finally {
      water.visible = !front;
      if (front) {
        front.pane.visible = true;
        target.viewport.set(0, 0, target.width, target.height);
        target.scissorTest = false;
      }
    }
  }
  return Object.assign(reflect, { reflected: uniforms.reflected, projection: uniforms.projection });
}
