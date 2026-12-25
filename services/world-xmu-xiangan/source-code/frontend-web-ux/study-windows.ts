import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import rows from "../../models/landmark-bays.json";

// The studies repeat the same recessed opening over 8,000 times. One
// unit bay, in local +Z, serves all four faces and every floor.
function bayGeometry() {
  const pieces: T.BufferGeometry[] = [];
  function tint(g: T.BufferGeometry, hex: number) {
    const rgb = new T.BufferAttribute(new Uint8Array(g.attributes.position.count * 3), 3, true);
    const c = new T.Color(hex);
    for (let i = 0; i < rgb.count; i++) rgb.setXYZ(i, c.r, c.g, c.b);
    g.setAttribute("color", rgb);
    pieces.push(g);
  }
  function panel(x: number, y: number, z: number, w: number, h: number, color: number) {
    tint(new T.PlaneGeometry(w, h).translate(x, y, z), color);
  }
  tint(new T.BoxGeometry(1.13, 1.14, 0.22).translate(0, 0.5, -0.13), 0xf9f2de);
  panel(0, 0.5, 0.025, 1, 1, 0x244558);
  panel(0, 0.88, 0.032, 1, 0.24, 0x38566b);
  panel(0, 0.5, 0.07, 0.033, 1, 0x728287);
  panel(0, 0.75, 0.07, 1, 0.033, 0x728287);
  tint(new T.BoxGeometry(1.17, 0.074, 0.48).translate(0, -0.052, 0.04), 0xd9cdb9);
  return mergeGeometries(pieces);
}

export function studyWindows(model: T.Group) {
  const group = new T.Group();
  group.name = "StudyWindows";
  const geometry = bayGeometry();
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.54 });
  const box = new T.BoxGeometry();
  const terracotta = new T.MeshStandardMaterial({ color: 0x934b39, roughness: 0.85 });
  const matrix = new T.Matrix4(),
    scale = new T.Vector3();
  for (const [key, lines] of Object.entries(rows)) {
    // These restored facades include their own glazing and canopies.
    const parent = model.getObjectByName(key);
    if (!parent?.userData.studyBays) continue;
    const count = lines.reduce((n, line) => n + line[5] * (line.length - 7), 0);
    const mesh = new T.InstancedMesh(geometry, material, count);
    mesh.name = key + "_Bays";
    mesh.position.copy(parent.position);
    mesh.rotation.copy(parent.rotation);
    mesh.scale.copy(parent.scale);
    mesh.receiveShadow = true;
    // The two laboratory blocks and the engineering wing use brick sun fins.
    const fins = ["Huang", "Zhou", "Engineering"].includes(key)
      ? new T.InstancedMesh(
          box,
          terracotta,
          lines.reduce((n, line) => n + line[5] - 1, 0),
        )
      : undefined;
    let instance = 0,
      rib = 0;
    for (const [x, z, face, width, height, n, pitch, ...floors] of lines) {
      const across = Math.abs(face) === 1;
      const a = across ? (face === 1 ? 0 : Math.PI) : (Math.sign(face) * Math.PI) / 2;
      if (fins) {
        matrix.makeRotationY(a).scale(scale.set(0.36, floors.length * 4.2 - 0.03, 0.78));
        for (let i = 1; i < n; i++) {
          const t = (i - 0.5) * pitch;
          matrix.setPosition(
            x + (across ? t : Math.sign(face) * 0.12),
            floors[0] - 0.96 + floors.length * 2.1,
            z + (across ? Math.sign(face) * 0.12 : t),
          );
          fins.setMatrixAt(rib++, matrix);
        }
      }
      matrix.makeRotationY(a).scale(scale.set(width, height, 1));
      for (const y of floors)
        for (let j = 0; j < n; j++) {
          matrix.setPosition(x + (across ? j * pitch : 0), y, z + (across ? 0 : j * pitch));
          mesh.setMatrixAt(instance++, matrix);
        }
    }
    if (fins) {
      fins.name = key + "_Fins";
      fins.position.copy(parent.position);
      fins.rotation.copy(parent.rotation);
      fins.scale.copy(parent.scale);
      fins.castShadow = fins.receiveShadow = true;
      group.add(fins);
    }
    group.add(mesh);
  }
  return group;
}
