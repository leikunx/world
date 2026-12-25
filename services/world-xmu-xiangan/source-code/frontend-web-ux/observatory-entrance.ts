import * as T from "three";

// OBS-0, OBS-3 and OBS-4. Dimensions estimated against the one-metre
// mullion spacing in the Sculta facade. Keep the existing canopy slab.
export function observatoryEntrance() {
  const group = new T.Group();
  group.name = "ObservatoryEntrance";
  const boxes = new Map<number, T.Matrix4[]>();
  function box(color: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    const rows = boxes.get(color) ?? [];
    rows.push(new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
    boxes.set(color, rows);
  }
  const steel = 0x384043,
    silver = 0xbabbb6,
    gold = 0xb18b45;
  box(steel, 2, 4.98, 9.47, 8.58, 0.09, 0.1);
  box(silver, 2, 4.83, 9.48, 8.56, 0.19, 0.08);
  box(steel, 2, 4.71, 9.41, 8.48, 0.05, 0.17);
  box(steel, 2, 3.64, 8.09, 8.03, 0.11, 0.12);
  box(steel, 2, 1.06, 8.09, 8.03, 0.12, 0.12);
  for (let x = -2; x <= 6; x++) box(steel, x, 2.84, 8.08, 0.065, 3.68, 0.08);
  for (const x of [1.89, 2.11]) {
    box(silver, x, 2.19, 8.24, 0.038, 1.28, 0.04);
    for (const y of [1.7, 2.68]) box(silver, x, y, 8.17, 0.044, 0.044, 0.16);
  }
  for (const x of [-1.5, 5.5]) box(silver, x, 1.5, 8.07, 0.92, 0.78, 0.04);
  for (const x of [-0.5, 0.5, 3.5, 4.5]) {
    box(steel, x, 2.23, 8.07, 0.78, 1.13, 0.05);
    box(0x962c26, x, 2.23, 8.1, 0.7, 1.05, 0.025);
  }
  // The photographs do not resolve the lettering on the two plaques.
  box(gold, -2.45, 4.04, 8.13, 0.74, 0.66, 0.07);
  box(gold, 5.47, 1.46, 8.15, 0.84, 0.42, 0.07);
  const cube = new T.BoxGeometry();
  for (const [color, rows] of boxes) {
    const mesh = new T.InstancedMesh(
      cube,
      new T.MeshStandardMaterial({
        color,
        roughness: color === steel ? 0.54 : 0.38,
        metalness: color === silver || color === gold ? 0.38 : 0.08,
      }),
      rows.length,
    );
    rows.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
