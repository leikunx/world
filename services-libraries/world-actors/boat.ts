import type * as T from "three";
export function boatFactory(
  T: Pick<
    typeof import("three"),
    | "BoxGeometry"
    | "BufferGeometry"
    | "CylinderGeometry"
    | "Group"
    | "Mesh"
    | "MeshPhongMaterial"
    | "SphereGeometry"
  >,
) {
  function hull(group: T.Group) {
    const navy = 0x12294b,
      orange = 0xff731e;
    function part(geometry: T.BufferGeometry, color: number, x: number, y: number, z: number) {
      const shape = new T.Mesh(geometry, new T.MeshPhongMaterial({ color }));
      shape.castShadow = shape.receiveShadow = true;
      shape.position.set(x, y, z);
      group.add(shape);
      return shape;
    }
    const oval = (x: number, y: number, z: number) => new T.SphereGeometry(1, 12, 8).scale(x, y, z);
    part(oval(0.51, 0.14, 1.16), 0xf4f8f6, 0, -0.13, 0);
    part(new T.BoxGeometry(0.51, 0.04, 1.21), navy, 0, -0.018, 0.05);
    part(oval(0.34, 0.31, 0.48).rotateX(0.24), orange, 0, 0.16, -0.82);
    part(new T.BoxGeometry(0.14, 0.79, 0.16).rotateX(0.42), navy, 0, 0.66, -0.61);
    part(new T.BoxGeometry(0.7, 0.06, 0.06), navy, 0, 1.035, -0.435);
    const lights: T.MeshPhongMaterial[] = [];
    for (const side of [-1, 1]) {
      part(oval(0.134, 0.15, 1.1), orange, side * 0.435, -0.025, 0);
      part(
        new T.CylinderGeometry(0.119, 0.15, 0.6, 12).rotateX(Math.PI / 2),
        navy,
        side * 0.163,
        0.075,
        0.79,
      );
      const cap = part(oval(0.077, 0.077, 0.015), 0x39f4ff, side * 0.163, 0.075, 1.09);
      cap.material.emissive.setHex(0x39f4ff);
      lights.push(cap.material);
    }
    return (speed: number) => {
      for (const light of lights) light.emissiveIntensity = Math.min(1.5, Math.abs(speed) * 0.12);
    };
  }

  return hull;
}
