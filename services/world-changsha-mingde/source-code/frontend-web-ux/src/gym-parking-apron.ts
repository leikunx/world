import { Color, ExtrudeGeometry, InstancedMesh, Path, Shape, ShapeGeometry, Vector2 } from "three";
import { revisedGround } from "./edition";
import type { Builder } from "./kit";
import type { Point } from "./site";

export const gymParkingTint = revisedGround ? 0xb0afa8 : 0xada99a;
export const gymParkingBeds = [
  { west: -34.41, east: -32.4, north: 64.39, south: 66.86 },
  { west: -27.41, east: -25.3, north: 64.39, south: 66.86 },
] as const;

const verge = [
  [-72.6, 63.7],
  [-54.1, 75.4],
  [-25.43, 94.99],
] as const;

// eeb737c5ab4c and 507a2d808280 show a light apron west of the entry road.
// The outline is estimated against the facade, road and diagonal tree verge.
const outline: readonly Point[] = [
  [-72.6, 62.06],
  [-11.05, 62.06],
  [-10.7, 86.2],
  [-10.27, 88.34],
  [-19.31, 96.42],
  verge[2],
  verge[1],
  verge[0],
];

function groundPlane([x, z]: Point) {
  return new Vector2(x, -z);
}

function leftNormal(start: Vector2, end: Vector2) {
  const { x, y } = end.clone().sub(start).normalize();
  return new Vector2(-y, x);
}

function renderVergeCurb(b: Builder) {
  // The aerial views show light edging beside the trees. Start after the
  // mapped walk leaves the verge and stop before the driveway toward the gate.
  const bend = groundPlane(verge[1]);
  const start = groundPlane(verge[0]).lerp(bend, 0.46);
  const end = groundPlane(verge[2]);
  const first = leftNormal(start, bend);
  const last = leftNormal(bend, end);
  const corner = first
    .clone()
    .add(last)
    .divideScalar(1 + first.dot(last));
  const edge = (width: number) => [
    start.clone().addScaledVector(first, width),
    bend.clone().addScaledVector(corner, width),
    end.clone().addScaledVector(last, width),
  ];
  const shape = new Shape([...edge(0.085), ...edge(-0.085).reverse()]);
  const curb = new ExtrudeGeometry(shape, {
    depth: 0.095,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 1,
  }).rotateX(-Math.PI / 2);
  const mesh = new InstancedMesh(curb, b.lib.materials.path, 1);
  mesh.setColorAt(0, new Color(0xc3c0b6));
  mesh.name = "体育馆南停车坪绿带路缘";
  mesh.receiveShadow = true;
  b.root.add(mesh);
}

export function renderGymParkingApron(b: Builder) {
  const shape = new Shape(outline.map(groundPlane));
  for (const { west, east, north, south } of gymParkingBeds) {
    const bed: readonly Point[] = [
      [west, north],
      [west, south],
      [east, south],
      [east, north],
    ];
    shape.holes.push(new Path(bed.map(groundPlane)));
  }
  // Keep the driveway, mapped walk and parking markings above the infill.
  const paving = new ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, 0.043, 0);
  const mesh = new InstancedMesh(paving, b.lib.materials.asphalt, 1);
  mesh.setColorAt(0, new Color(gymParkingTint));
  mesh.name = "体育馆南停车前坪";
  mesh.receiveShadow = true;
  b.root.add(mesh);
  renderVergeCurb(b);
}
