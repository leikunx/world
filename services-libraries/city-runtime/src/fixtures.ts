import type * as T from "three";
import type { Vec } from "./planar";

export type Mount<Part extends string> = {
  part: Part;
  p: Vec;
  angle: number;
  color: number;
  size: number;
  flip: boolean;
};

// Index one decoded kit. Each group keeps the order of the first mount of each part.
export function fixtureDresser<Part extends string>(
  T: Pick<typeof import("three"), "Mesh" | "Object3D" | "InstancedMesh" | "Color">,
  kit: T.Group,
  material: (part: Part) => T.Material,
) {
  const parts = new Map<string, T.BufferGeometry>();
  kit.traverse((o) => {
    if (o instanceof T.Mesh) parts.set(o.name, o.geometry);
  });
  return function dress(group: T.Group) {
    const fixtures = group.userData.fixtures as { mounts: Mount<Part>[] } | undefined;
    if (!fixtures || group.userData.trim) return;
    group.userData.trim = true;
    const m = new T.Object3D();
    const tint = new T.Color();
    const pieces = new Map<Part, Mount<Part>[]>();
    for (const mount of fixtures.mounts) {
      const list = pieces.get(mount.part);
      if (list) list.push(mount);
      else pieces.set(mount.part, [mount]);
    }
    for (const [part, mounts] of pieces) {
      const geometry = parts.get(part);
      if (!geometry) throw Error("Missing piece " + part);
      const mesh = new T.InstancedMesh(geometry, material(part), mounts.length);
      mesh.name = "sculta-" + part;
      mounts.forEach(({ p, angle, color, size, flip }, i) => {
        m.position.set(...p);
        m.scale.setScalar(size);
        m.rotation.set(flip ? Math.PI : 0, -angle, 0, "YXZ");
        m.updateMatrix();
        mesh.setMatrixAt(i, m.matrix);
        mesh.setColorAt(i, tint.setHex(color));
      });
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  };
}
