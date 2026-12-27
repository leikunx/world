import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape, Vector2 } from "three";
import type { Campus } from "./campus";
import { chemistryMasonry } from "./chemistry-plinth";
import { frontage } from "./frontage";
import { map, span, type Outline, type Pair } from "./geography";
import { bayWidth, frontagePlan, publicPorch } from "./porch-plan";
import { terrainHeight } from "./relief";
import { walls } from "./terrain";

const id = 156412908;
const source = map.buildings.find(([key]) => key === id)![2];
const pivot = span(source);
// The front and two east returns contain the porch and stone apron.
// The tapered rear mass leaves the passage to the auditorium.
const outline: Outline = [...source.slice(0, 4), [-1066.8, -375.3], source.at(-1)!];
const local: Outline = outline.map(([x, z]) => [x - pivot.x, z - pivot.z]);
const shell = new ExtrudeGeometry(new Shape(local.map(([x, z]) => new Vector2(x, -z))), {
  depth: 1,
  bevelEnabled: false,
}).rotateX(-Math.PI / 2);
shell.userData.openingArea = true;
const height = 11.4;
const rise = 2.92;
const pitch = bayWidth(id);
const faces = frontagePlan(source, pitch, id).slice(0, 2);

const middle = (a: Pair, b: Pair): Pair => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
type RoofPoint = [x: number, y: number, z: number];
const point = ([x, z]: Pair, y = 0): RoofPoint => [x, y, z];
const corners = local.map((p) => point(p));
const west = point(middle(local[0]!, local[5]!), rise);
const east = point(middle(local[1]!, local[2]!), rise);

function roofMesh() {
  const [a, b, c, d, e, f] = corners as [
    RoofPoint,
    RoofPoint,
    RoofPoint,
    RoofPoint,
    RoofPoint,
    RoofPoint,
  ];
  const position: number[] = [];
  // Fan out from the ridge so the tapered rear always slopes to the eaves.
  for (const edge of [
    [a, b, east],
    [east, c, d, e, f],
  ]) {
    const [x, , z] = west;
    for (let i = 1; i < edge.length; i++) {
      const a = edge[i - 1]!;
      const b = edge[i]!;
      const ccw = (a[0] - x) * (b[2] - z) - (a[2] - z) * (b[0] - x) > 0;
      position.push(...west, ...(ccw ? b : a), ...(ccw ? a : b));
    }
  }
  const geometry = new BufferGeometry().setAttribute(
    "position",
    new Float32BufferAttribute(position, 3),
  );
  geometry.computeVertexNormals();
  geometry.userData.openingArea = true;
  return geometry;
}
const pitched = roofMesh();
const endCaps = new BufferGeometry().setAttribute(
  "position",
  new Float32BufferAttribute(
    [...corners[0]!, ...west, ...corners[5]!, ...corners[1]!, ...corners[2]!, ...east],
    3,
  ),
);
endCaps.computeVertexNormals();
endCaps.userData.openingArea = true;

export function chemistryAnnexBuilding(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const { ox, oz, axis, base, lot, rooftop } = c;
  c.lot = "";
  const level = terrainHeight(pivot.x, pivot.z);
  c.base = level;
  c.place(pivot.x, pivot.z);
  const low = Math.min(level, ...outline.map(([x, z]) => terrainHeight(x, z))) - 0.2 - level;
  c.rooftop = false;
  c.add(shell, 0, low, 0, 1, height - low, 1, "#d7cabe");
  c.add(endCaps, 0, height, 0, 1, 1, 1, "#d7cabe");
  c.rooftop = true;
  c.add(pitched, 0, height, 0, 1, 1, 1, "#b86b4e");
  c.rooftop = false;
  walls(c.game, outline, height);

  for (const face of faces) {
    const { x, z, width, yaw, bays } = face;
    c.place(x, z, yaw);
    const door = publicPorch(id, face);
    for (let i = 0; i < bays; i++) {
      const u = ((i + 0.5) * width) / bays - width / 2;
      for (let row = 0; row < 3; row++) {
        if (!row && door !== undefined && Math.abs(u - door) < 2.8) continue;
        const y = 1.95 + row * 3.34;
        c.box(u, y, 0.045, 1.86, 1.92, 0.15, "#435c67");
        c.box(u, y, 0.13, 0.077, 1.92, 0.052, "#b0a69c");
        c.box(u, y + 0.27, 0.131, 1.86, 0.078, 0.055, "#b0a69c");
        c.box(u, y - 1.025, 0.12, 2.04, 0.14, 0.27, "#c2b4a4");
      }
    }
    for (const y of [3.53, 6.86, 10.31]) c.box(0, y, 0.008, width, 0.52, 0.15, "#b1836c");
  }
  for (const { x, z, width, yaw, bays } of frontagePlan(outline, 4.75).slice(2)) {
    c.place(x, z, yaw);
    for (let i = 0; i < bays; i++) {
      const u = ((i + 0.5) * width) / bays - width / 2;
      c.box(u, 7.45, 0.038, 1.65, 1.44, 0.13, "#52636b");
      c.box(u, 7.45, 0.112, 0.082, 1.44, 0.043, "#b0a69c");
      c.box(u, 6.663, 0.108, 1.82, 0.13, 0.25, "#c2b4a4");
    }
  }
  frontage(c, source, height, pitch, id, true);
  if (!c.scene.userData.localSurvey) {
    for (const { x, z, yaw, width, depth, height, top, color } of chemistryMasonry) {
      c.place(x, z, yaw);
      c.box(0, top - height / 2 - level, 0, width, height, depth, color);
    }
  }
  c.place(ox, oz, axis);
  Object.assign(c, { base, lot, rooftop });
}
