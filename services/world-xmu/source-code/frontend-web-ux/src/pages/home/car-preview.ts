import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { CarModel } from "../../../../backend-service/save";
import { contact, enamel } from "./details";
import { cars } from "./cars";

// A slow car transfer must not strand a returning driver. Keep one physics
// pose and the wheelbase of the selected car until its detailed panels arrive.
export function carPreview(model: CarModel) {
  const gt = model === "gt3";
  const car = new T.Group(),
    body = new T.Group();
  car.add(body);
  contact(car, 4.08, 6.66);
  const spec = cars[model];
  const paint = new T.MeshPhongMaterial({
    color: gt ? 0x076ced : model === "electric" ? 0xe11615 : spec.color,
  });
  const glass = new T.MeshPhongMaterial({ color: 0x0b1b2a });
  const dark = new T.MeshLambertMaterial({ color: 0x181f29 });
  const alloy = new T.MeshPhongMaterial({ color: 0x9ba5af });
  const tail = new T.MeshBasicMaterial({ color: 0xff2319 });
  enamel(paint, false);
  enamel(glass, true);
  const box = new T.BoxGeometry(),
    oval = new T.SphereGeometry(1, 24, 12);
  function part(
    shape: T.BufferGeometry,
    finish: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const mesh = new T.Mesh(shape, finish);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    body.add(mesh);
    return mesh;
  }
  const w = gt ? 0.91 : 1.01;
  // Narrow the nose and round the shoulders without adding another loader.
  const hull = new RoundedBoxGeometry(2, 1, 2, 4, 0.23);
  const pos = hull.attributes.position!;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      t = pos.getY(i) + 0.5;
    const h = 0.9 - 0.32 * Math.max(0, -z) ** 2 - 0.08 * z ** 4;
    pos.setXYZ(
      i,
      x * w * (1 - 0.05 * z ** 4 - 0.04 * t ** 4),
      0.17 + (h - 0.17) * t,
      z * (2.28 - 0.105 * x ** 4),
    );
  }
  part(hull, paint, 0, 0, 0, 1, 1, 1);
  part(oval, glass, 0, 0.68, 0.24, 0.81, gt ? 0.58 : 0.54, 1.39);
  part(oval, paint, 0, 1.15, 0.24, 0.59, 0.12, 0.69);
  part(box, dark, 0, 0.17, 0, 1.55, 0.1, 4.24);
  part(oval, dark, 0, 0.24, 2.11, 0.82, 0.125, 0.22);
  part(oval, dark, 0, 0.66, 2.18, 0.82, 0.086, 0.126);
  part(oval, tail, 0, 0.682, 2.19, 0.82, 0.025, 0.128);
  part(box, dark, 0, 0.433, 2.28, 0.52, 0.18, 0.018);
  part(box, alloy, 0, 0.43, 2.294, 0.44, 0.13, 0.01);
  if (gt) part(box, dark, 0, 1.16, 1.96, 1.82, 0.052, 0.28);
  const tire = new T.CylinderGeometry(1, 1, 1, 20).rotateZ(Math.PI / 2);
  const wheels: T.Group[] = [];
  for (const side of [-1, 1]) {
    if (gt) {
      part(box, dark, 0.4 * side, 0.99, 1.96, 0.05, 0.36, 0.13);
      part(box, dark, 0.908 * side, 1.15, 1.96, 0.027, 0.14, 0.32);
      part(oval, alloy, 0.091 * side, 0.21, 2.285, 0.078, 0.06, 0.068);
      part(oval, dark, 0.091 * side, 0.21, 2.331, 0.063, 0.047, 0.034);
    }
    part(oval, tail, 0.59 * side, 0.654, 2.18, 0.19, 0.039, 0.088);
    part(oval, paint, side * w, 0.91, -0.59, 0.121, 0.064, 0.102);
    part(oval, alloy, side * 0.63, 0.57, -2, 0.16, 0.078, 0.23).rotation.x = 0.23;
    for (const z of gt ? [-1.249, 1.208] : [-1.42, 1.4]) {
      const wheel = new T.Group();
      wheel.position.set((w - 0.09) * side, 0.35, z);
      wheel.add(
        part(tire, dark, 0, 0, 0, 0.27, 0.35, 0.35),
        part(tire, alloy, 0, 0, 0, 0.28, 0.24, 0.24),
      );
      car.add(wheel);
      wheels.push(wheel);
    }
  }
  if (!gt && model !== "electric")
    car.scale.set(spec.width / 2.02, spec.height / 1.27, spec.length / 4.56);
  return {
    car,
    body,
    turnWheels(spin: number, steer: number) {
      for (const wheel of wheels)
        wheel.rotation.set(-spin, wheel.position.z < 0 ? -steer : 0, 0, "YXZ");
    },
    stopLights(braking: boolean) {
      return tail.color.setHex(braking ? 0xff4631 : 0x89111a);
    },
    dispose() {
      for (const geometry of [box, oval, hull, tire]) geometry.dispose();
      for (const material of [paint, glass, dark, alloy, tail]) material.dispose();
      car.traverse((node) => {
        if (node instanceof T.Mesh && node.material.map) {
          node.material.map.dispose();
          node.material.dispose();
          node.geometry.dispose();
        }
      });
    },
  };
}
