import { Color, Euler, InstancedMesh, Matrix4, Quaternion, Vector3, type Group } from "three";
import type { Campus } from "./campus";
import { academics, teachingGate } from "./east-plan";
import { terrainHeight } from "./relief";

type Box = Parameters<Campus["box"]>;
type Point = [x: number, y: number, z: number];
const white = "#eceee9";
const steel = "#344955";
const roofPitch = 0.32;
const streetTower = { x: 929, z: 446, yaw: teachingGate.yaw };
export const streetTowerShaft = 29.55;
const oldTowerShaft = 32;

function beam(a: Point, b: Point, width: number, thickness: number, color: string): Box {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  return [
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
    (a[2] + b[2]) / 2,
    width,
    thickness,
    Math.hypot(dx, dy, dz),
    color,
    Math.atan2(dx, dz),
    0,
    -Math.atan2(dy, Math.hypot(dx, dz)),
  ];
}

function streetRoofBoxes(width: number, depth: number, eave: number): Box[] {
  const x = -width / 2;
  const rafterX = x - 2.05;
  const back = -depth / 2 + 0.6;
  const front = back + 19.1;
  const top = eave + 7.36;
  const bottom = top - Math.tan(roofPitch) * (front - back);
  const boxes: Box[] = [
    // Preserve the pitch and bring the original white eave in front of the tiles.
    [x - 0.58, eave + 3.16, -5, 0.61, 0.65, 20.1, white, 0, 0, roofPitch],
    // The raised raker projects beyond the parapet and begins at the end pilaster.
    beam([rafterX, top, back], [rafterX, bottom, front], 0.68, 0.52, white),
    [rafterX, (eave - 4.15 + top) / 2, back + 0.32, 0.69, top - eave + 4.15, 0.81, white],
    beam([rafterX, bottom, front], [x + 0.6, bottom, front], 0.45, 0.53, white),
  ];
  // Open shadow line between the front frame and the tiled roof.
  for (const z of [-11.7, -8.25, -4.8, -1.35, 2.1]) {
    const y = top - Math.tan(roofPitch) * (z - back);
    boxes.push(beam([rafterX, y - 0.32, z], [x - 0.22, y - 0.85, z], 0.22, 0.22, white));
  }
  // The horizontal glazing bars stop below the low end of the roof.
  for (const y of [0.72, 1.54, 2.36, 3.18, 4, 4.82, 5.64]) {
    const start = -14.35;
    const end = Math.min(4.65, start + (5.92 - y) / Math.tan(roofPitch));
    boxes.push([x + 0.045, eave + y, (start + end) / 2, 0.11, 0.072, end - start, steel]);
  }
  return boxes;
}

function crownBoxes(): Box[] {
  const boxes: Box[] = [];
  const roof = 32.86;
  const lower = streetTowerShaft + 0.11;
  const shoulder = 31.86;
  const corners = (radius: number, y: number): Point[] => [
    [-radius, y, -radius],
    [radius, y, -radius],
    [radius, y, radius],
    [-radius, y, radius],
  ];
  const foot = corners(2.42, lower);
  const braces = corners(2.61, shoulder);
  const rim = corners(3.645, roof);
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    boxes.push(beam(foot[i]!, braces[i]!, 0.31, 0.28, steel));
    boxes.push(beam(braces[i]!, rim[i]!, 0.37, 0.28, steel));
    boxes.push(beam(foot[i]!, foot[next]!, 0.3, 0.28, steel));
    boxes.push(beam(braces[i]!, braces[next]!, 0.31, 0.28, steel));
    boxes.push(beam(rim[i]!, rim[next]!, 0.36, 0.25, steel));
    // Small braces leave the middle of the side open to the sky.
    const [x, y, z] = braces[i]!;
    const [u, , v] = braces[next]!;
    boxes.push(beam(foot[i]!, [(2 * x + u) / 3, y, (2 * z + v) / 3], 0.23, 0.2, steel));
  }
  for (const offset of [-1.2, 1.2]) {
    boxes.push(beam([offset, roof, -3.645], [offset, roof, 3.645], 0.24, 0.22, steel));
    boxes.push(beam([-3.645, roof, offset], [3.645, roof, offset], 0.24, 0.22, steel));
  }
  return boxes;
}

function draw(c: Campus, boxes: Box[]) {
  const base = c.base;
  c.base ??= terrainHeight(c.ox, c.oz);
  for (const box of boxes) c.box(...box);
  c.base = base;
}

export function drawHaiyunStreetRoof(c: Campus, width: number, depth: number, eave: number) {
  draw(c, streetRoofBoxes(width, depth, eave));
}

export function drawHaiyunStreetTowerCrown(c: Campus) {
  draw(c, crownBoxes());
}

type Frame = { x: number; z: number; yaw: number; y: number };
type Entry = { mesh: InstancedMesh; i: number };

function at(frame: Frame, localX: number, height: number, localZ: number, point: Vector3) {
  const { yaw, x, y, z } = frame;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return point.set(x + localX * c + localZ * s, y + height, z - localX * s + localZ * c);
}

// These targets resolve the old archive after gradeBuildings. Their full
// position, dimensions and bearing keep every other district batch intact.
function find(entries: readonly InstancedMesh[], kind: string, frame: Frame, box: Box) {
  const [x, y, z, width, height, depth, , yaw = 0, roll = 0, pitch = 0] = box;
  const target = at(frame, x, y, z, new Vector3());
  const rotation = new Quaternion().setFromEuler(new Euler(pitch, frame.yaw + yaw, roll, "YXZ"));
  const expected = new Matrix4().compose(target, rotation, new Vector3(width, height, depth));
  const t = expected.elements;
  let match: Entry | undefined;
  for (const mesh of entries) {
    if (mesh.userData.kind !== kind || mesh.userData.finish) continue;
    const data = mesh.instanceMatrix.array;
    for (let i = 0; i < mesh.count; i++) {
      const p = i * 16;
      if (
        Math.abs(data[p + 12]! - t[12]!) > 0.012 ||
        Math.abs(data[p + 13]! - t[13]!) > 0.012 ||
        Math.abs(data[p + 14]! - t[14]!) > 0.012
      )
        continue;
      if (!t.every((n, k) => Math.abs(data[p + k]! - n) < 0.012)) continue;
      if (match) return;
      match = { mesh, i };
    }
  }
  return match;
}

function discard(mesh: InstancedMesh, removed: ReadonlySet<number>) {
  const matrices = mesh.instanceMatrix.array;
  const colors = mesh.instanceColor?.array;
  let next = 0;
  for (let i = 0; i < mesh.count; i++) {
    if (removed.has(i)) continue;
    if (i !== next) {
      matrices.copyWithin(next * 16, i * 16, i * 16 + 16);
      colors?.copyWithin(next * 3, i * 3, i * 3 + 3);
    }
    next++;
  }
  mesh.count = next;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.boundingBox = mesh.boundingSphere = null;
}

export function finishHaiyunSkyline(scene: Group) {
  const archive: InstancedMesh[] = [];
  scene.traverse((child) => {
    if (child instanceof InstancedMesh && ["block", "wall"].includes(child.userData.kind))
      archive.push(child);
  });
  const replacements: { frame: Frame; boxes: Box[] }[] = [];
  const drops = new Map<InstancedMesh, Set<number>>();
  let template: InstancedMesh | undefined;
  function remove({ mesh, i }: Entry) {
    template ??= mesh;
    let rows = drops.get(mesh);
    if (!rows) drops.set(mesh, (rows = new Set()));
    rows.add(i);
  }
  for (const [x, z, yaw, width, depth] of academics.slice(1, 4)) {
    const frame = { x, z, yaw, y: terrainHeight(x, z) };
    const original = find(archive, "block", frame, [
      -width / 2,
      26.16,
      -5,
      0.61,
      0.65,
      20.1,
      white,
      0,
      0,
      roofPitch,
    ]);
    if (!original) continue;
    remove(original);
    replacements.push({ frame, boxes: streetRoofBoxes(width, depth, 23) });
  }
  const wings = replacements.length;
  const frame = { ...streetTower, y: terrainHeight(streetTower.x, streetTower.z) };
  const lowCap = find(archive, "block", frame, [0, 32.36, 0, 7.45, 0.75, 7.45, steel]);
  const highCap = find(archive, "block", frame, [0, 32.86, 0, 7.65, 0.25, 7.65, white]);
  // The survey extends the shaft wall 1.4 m below its base to meet the hill.
  const shaft = find(archive, "wall", frame, [0, 15.3, 0, 6.2, 33.4, 6.2, white]);
  const crown = !!(lowCap && highCap && shaft);
  if (lowCap && highCap && shaft) {
    remove(lowCap);
    remove(highCap);
    const { mesh, i } = shaft;
    const data = mesh.instanceMatrix.array;
    const trim = oldTowerShaft - streetTowerShaft;
    data[i * 16 + 5] = data[i * 16 + 5]! - trim;
    data[i * 16 + 13] = data[i * 16 + 13]! - trim / 2;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.boundingBox = mesh.boundingSphere = null;
    replacements.push({ frame, boxes: crownBoxes() });
  }
  if (!template) return { wings, crown };
  for (const [mesh, rows] of drops) discard(mesh, rows);
  const count = replacements.reduce((total, row) => total + row.boxes.length, 0);
  const detail = new InstancedMesh(template.geometry, template.material, count);
  detail.name = "Haiyun phase 1 roof frames and crown";
  detail.userData.kind = "block";
  const pos = new Vector3(),
    size = new Vector3(),
    q = new Quaternion();
  const rotation = new Euler(0, 0, 0, "YXZ");
  const matrix = new Matrix4(),
    pigment = new Color();
  let i = 0;
  for (const { frame, boxes } of replacements) {
    for (const [x, y, z, w, h, d, color, yaw = 0, roll = 0, pitch = 0] of boxes) {
      at(frame, x, y, z, pos);
      q.setFromEuler(rotation.set(pitch, frame.yaw + yaw, roll));
      detail.setMatrixAt(i, matrix.compose(pos, q, size.set(w, h, d)));
      detail.setColorAt(i++, pigment.set(color));
    }
  }
  scene.add(detail);
  return { wings, crown };
}
