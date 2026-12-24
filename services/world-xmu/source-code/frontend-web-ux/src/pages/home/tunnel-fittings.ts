import * as T from "three";
import { borePoint, spring, boreLength } from "./mural-space";
import { tunnelYaw } from "./relief";

// Additional fittings travel with the interior, independent of the older
// Blender lot. Local X is the distance from the canteen and +Z is right.
export function tunnelFittings() {
  const group = new T.Group();
  group.position.set(...borePoint(0, 0, 0));
  group.rotation.y = tunnelYaw;
  const block = new T.BoxGeometry();
  const material = new T.MeshLambertMaterial();
  const pose = new T.Object3D();
  const batch: [T.Matrix4, T.Color][] = [];
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    colour: string,
    ry = 0,
    rz = 0,
    rx = 0,
  ) {
    pose.position.set(x, y, z);
    pose.rotation.set(rx, ry, rz, "YXZ");
    pose.scale.set(w, h, d);
    pose.updateMatrix();
    batch.push([pose.matrix.clone(), new T.Color(colour)]);
  }
  function add(name: string) {
    const mesh = new T.InstancedMesh(block, material, batch.length);
    mesh.name = name;
    batch.forEach(([m, c], i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c);
    });
    mesh.computeBoundingBox();
    group.add(mesh);
    batch.length = 0;
  }
  box(boreLength / 2, 4.36, 0.127, boreLength, 0.078, 0.081, "#ac3928");
  add("红色管线");
  // Closed folding gate some 30 m in on the left as described by the
  // campus paper. Leave the existing pedestrian and cycle lanes clear.
  const gate = 30;
  // Photo A1 shows a pale collar either side of the access recess.
  // Follow the bore ellipse. The clear lane stays inside both kerbs.
  for (const end of [-1, 1]) {
    const at = gate + end * 1.98;
    for (const side of [-1, 1]) {
      box(at, spring / 2, side * 3.94, 0.24, spring, 0.124, "#d8d8cf");
      box(at - 0.125, spring / 2, side * 3.89, 0.026, spring, 0.027, "#787879");
    }
    const slice = Math.PI / 28;
    for (let i = 0; i < 28; i++) {
      const u = (i + 0.5) * slice;
      const y = 3.41 * Math.sin(u),
        z = 3.94 * Math.cos(u);
      const tilt = Math.atan2(3.94 * Math.sin(u), 3.41 * Math.cos(u));
      const h = slice * Math.hypot(3.94 * Math.sin(u), 3.41 * Math.cos(u)) + 0.036;
      box(at, spring + y, z, 0.24, h, 0.124, "#d8d8cf", 0, 0, -tilt);
      box(
        at - 0.125,
        spring + y - 0.049 * Math.sin(tilt),
        z - 0.049 * Math.cos(tilt),
        0.026,
        h,
        0.027,
        "#787879",
        0,
        0,
        -tilt,
      );
    }
    box(at, 3.88, 0, 0.13, 0.14, 4.85, "#4e5357");
  }
  for (const side of [-1, 1]) {
    box(gate, 3.75, side * 2.31, 3.79, 0.19, 0.18, "#6c7375");
  }

  box(gate, 1.35, -3.88, 3.63, 2.49, 0.15, "#191b1c");
  box(gate, 2.64, -3.63, 3.76, 0.1, 0.21, "#333738");
  box(gate, 0.157, -3.69, 3.53, 0.026, 0.41, "#a83a28");
  for (let i = -8; i <= 8; i++) {
    const x = gate + i * 0.202;
    box(x, 1.34, -3.79, 0.03, 2.33, 0.044, "#48484a");
    box(x, 1.42, -3.761, 0.023, 0.74, 0.03, "#626465", 0, (i % 2 ? 1 : -1) * 0.28);
  }
  for (let i = -1; i <= 1; i += 2) box(gate + i * 1.77, 1.34, -3.76, 0.094, 2.51, 0.14, "#343839");
  add("西口黑门与拱肋");
  // A transverse textured band with two opposing arrows is visible
  // in the 2026 tunnel study. The exact chainage is not surveyed.
  const crossing = 569;
  for (let i = 0; i < 6; i++) box(crossing + i * 0.48, 0.019, 0, 0.197, 0.01, 6.9, "#bd7842");
  for (const side of [-1, 1]) {
    const x = crossing + 6.1,
      z = 1.58 * side;
    box(x, 0.021, z, 1.36, 0.014, 0.12, "#d6ae42");
    for (const s of [-1, 1])
      box(x + 0.46 * side, 0.022, z + s * 0.114, 0.51, 0.014, 0.102, "#d6ae42", s * side * 0.57);
  }
  add("减速带与箭头");
  return group;
}
