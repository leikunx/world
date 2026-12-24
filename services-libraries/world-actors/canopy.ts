import type * as T from "three";
type Harness = { shoulder: T.Vector3; grip: T.Vector3 }[];
type Game = { canopy: number; glideForward: number; glideRight: number };
export function canopyFactory(
  T: Pick<
    typeof import("three"),
    | "BufferGeometry"
    | "Color"
    | "CylinderGeometry"
    | "DoubleSide"
    | "DynamicDrawUsage"
    | "Float32BufferAttribute"
    | "Group"
    | "LineBasicMaterial"
    | "LineSegments"
    | "MathUtils"
    | "Mesh"
    | "MeshLambertMaterial"
    | "Vector3"
  >,
) {
  function parachute(parent: T.Group, straps: Harness) {
    const segments = 12,
      ribs = 24;
    const geometry = new T.CylinderGeometry(1, 1, 2, segments, ribs);
    const points = geometry.getAttribute("position");
    const shades = [],
      color = new T.Color();
    for (let i = 0; i < points.count; i++) {
      const u = points.getY(i),
        a = 0.99 * u;
      const chord = points.getX(i),
        profile = points.getZ(i);
      points.setXYZ(
        i,
        3.04 * Math.sin(a),
        2.89 * Math.cos(a) + profile * (0.19 - 0.1 * chord),
        chord * (1.065 - 0.285 * u * u) + 0.36 * u * u,
      );
      const edge = Math.abs(u);
      color.setHex(
        edge > 0.82 ? 0xff5324 : edge > 0.69 ? 0xfff7da : edge < 0.09 ? 0x123863 : 0x0898bf,
      );
      shades.push(color.r, color.g, color.b);
    }
    geometry.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
    geometry.computeVertexNormals();
    const sail = new T.Mesh(
      geometry,
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
    sail.castShadow = true;
    const ropes = new T.BufferGeometry();
    const ends = new T.Float32BufferAttribute(
      new Float32Array(straps.length * 4 * 2 * 3),
      3,
    ).setUsage(T.DynamicDrawUsage);
    ropes.setAttribute("position", ends);
    const lines = new T.LineSegments(ropes, new T.LineBasicMaterial({ color: 0x183445 }));
    lines.frustumCulled = false;
    parent.add(sail, lines);
    const anchor = new T.Vector3();
    return (g: Game) => {
      const q = g.canopy;
      sail.position.set(0, 1.25, 0.44 * (1 - q));
      sail.scale.set(0.045 + 0.955 * q, T.MathUtils.smoothstep(q, 0, 0.78), 0.06 + 0.94 * q);
      sail.rotation.set(-0.1 * g.glideForward * q, 0, -0.16 * g.glideRight * q);
      sail.updateMatrix();
      let i = 0;
      for (const [side, strap] of straps.entries()) {
        // Anchor at the fore and aft seams on two ribs on each side.
        for (const offset of [2, 9]) {
          const rib = side ? offset : ribs - offset;
          for (const k of [9, 3]) {
            anchor.fromBufferAttribute(points, rib * (segments + 1) + k).applyMatrix4(sail.matrix);
            const start = k === 9 ? strap.shoulder : strap.grip;
            ends.setXYZ(i++, start.x, start.y, start.z);
            ends.setXYZ(i++, anchor.x, anchor.y, anchor.z);
          }
        }
      }
      ends.needsUpdate = true;
    };
  }
  return parachute;
}
