import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { drape } from "./terrain";

// Endpoints from the two 23 m Roads/839294 strips in campus.glb.
// z19 435192-199/251269-272 shows a divided boulevard with a gate break.
export const boulevard = [
  [-350.485, 430.11],
  [-50, 365],
  [350.495, 309.93],
];
// Estimated from zoom 19 tiles 435184-191 / 251265-269.
const westEnd = [-1200, 574];
export function southRoad(west = false) {
  const road = new T.Group();
  road.name = west ? "WestBoulevard" : "SouthBoulevard";
  const asphalt: T.BufferGeometry[] = [];
  const lines: T.BufferGeometry[] = [],
    grass: T.BufferGeometry[] = [],
    curbs: T.BufferGeometry[] = [],
    faces: T.BufferGeometry[] = [];
  for (const side of west ? [-1] : [-1, 1]) {
    const [x, z] = west ? boulevard[0] : boulevard[1],
      [endX, endZ] = west ? westEnd : boulevard[side + 1];
    const gap = west ? 0 : 17;
    const length = Math.hypot(endX - x, endZ - z);
    const yaw = Math.atan2(z - endZ, endX - x);
    function strip(
      parts: T.BufferGeometry[],
      start: number,
      end: number,
      offset: number,
      width: number,
      y: number,
    ) {
      if (end <= start) return;
      const g = new T.PlaneGeometry(end - start, width, Math.ceil((end - start) / 3), Math.ceil(width / 2))
        .rotateX(-Math.PI / 2)
        .translate((start + end) / 2, y, offset)
        .rotateY(yaw)
        .translate(x, 0, z);
      parts.push(drape(g));
    }
    if (west) strip(asphalt, -0.65, length, 0, 23, 0.34);
    // Return the exposed curb faces below the asphalt, including both
    // ends. Use matching subdivisions so the upper seam follows the grade.
    for (const sign of [-1, 1]) {
      const wall = new T.PlaneGeometry(length - gap, 0.18, Math.ceil((length - gap) / 3), 1)
        .rotateY(sign < 0 ? Math.PI : 0)
        .translate((gap + length) / 2, 0.37, sign * 1.05);
      const end = new T.PlaneGeometry(2.1, 0.18)
        .rotateY((sign * Math.PI) / 2)
        .translate(sign < 0 ? gap : length, 0.37, 0);
      for (const g of [wall, end]) faces.push(drape(g.rotateY(yaw).translate(x, 0, z)));
    }
    strip(grass, gap, length, 0, 1.7, 0.46);
    for (const sign of [-1, 1]) {
      strip(curbs, gap, length, sign * 0.95, 0.2, 0.46);
      for (const edge of [1.24, 11.12]) strip(lines, gap, length, sign * edge, 0.14, 0.377);
      for (const lane of [4.54, 7.84])
        for (let i = gap + 1; i < length; i += 6)
          strip(lines, i, Math.min(i + 3, length), sign * lane, 0.14, 0.377);
    }
  }
  for (const [parts, color, name] of [
    [asphalt, 0x839294, "Asphalt"],
    [lines, 0xecebe1, "LanePaint"],
    [grass, 0x60843a, "Median"],
    [curbs, 0xb7b6ae, "Curbs"],
    [faces, 0x918f87, "CurbFaces"],
  ] as const) {
    if (!parts.length) continue;
    const mesh = new T.Mesh(
      mergeGeometries(parts),
      new T.MeshStandardMaterial({ color, roughness: 0.93 }),
    );
    mesh.name = (west ? "WestRoad" : "SouthRoad") + name;
    mesh.userData.visualProxy = parts !== asphalt;
    mesh.receiveShadow = true;
    road.add(mesh);
  }
  return road;
}

const medians = [boulevard[0], boulevard[2], westEnd].map(([x, z], index) => {
  const [ox,oz] = boulevard[index === 2 ? 0 : 1], gap = index === 2 ? 0 : 17;
  const dx = x - ox,
    dz = z - oz,
    length = Math.hypot(dx, dz);
  const u = dx / length,
    v = dz / length;
  return {
    u,
    v,
    x: ox + (u * (length + gap)) / 2,
    z: oz + (v * (length + gap)) / 2,
    half: (length - gap) / 2,
  };
});

// Separating axes for the raised strips and a rotated vehicle.
import { halfExtents } from "./vehicle-footprint";
export function touchesMedian(x: number, z: number, yaw: number, mode: string) {
  if ((mode !== "car" && mode !== "bike") || z < 305 || z > 580 || x < -1205 || x > 355)
    return false;
  const a = Math.sin(yaw),
    b = -Math.cos(yaw);
  const { length, width } = halfExtents(mode);
  for (const m of medians) {
    const dx = x - m.x,
      dz = z - m.z;
    const c = Math.abs(a * m.u + b * m.v),
      s = Math.abs(a * m.v - b * m.u);
    if (Math.abs(dx * m.v - dz * m.u) > 1.05 + length * s + width * c) continue;
    if (Math.abs(dx * m.u + dz * m.v) > m.half + length * c + width * s) continue;
    if (Math.abs(dx * a + dz * b) > length + m.half * c + 1.05 * s) continue;
    if (Math.abs(dx * b - dz * a) > width + m.half * s + 1.05 * c) continue;
    return true;
  }
  return false;
}
