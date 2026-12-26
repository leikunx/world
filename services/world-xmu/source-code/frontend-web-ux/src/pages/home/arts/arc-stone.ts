import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from "three";
import { centreFront, onAxis, shelfList } from "./terrace-plan";
import { arcPoint, artsSteps, fan, westRuns } from "../arts-plan";

type XY = { x: number; z: number };
const segments = 48;
const height = artsSteps.rise * artsSteps.count;
// The inner curve also forms the edge of the upper court. The rear coping
// stops at the gallery and connects to the teaching buildings on the north.
const rim = Array.from({ length: segments + 1 }, (_, j) => arcPoint(westRuns[2], 1, j / segments));
export const plazaEdge = [
  ...rim,
  { x: 470.57, z: 393.77 },
  { x: 470.74, z: 379.42 },
  { x: 466.32, z: 373.2 },
  { x: 453.37, z: 365.66 },
  onAxis(centreFront)(10.66, -0.04),
  onAxis(centreFront)(-6.65, -0.04),
  onAxis(centreFront)(-6.65, 7.42),
  { x: 443.56, z: 386.03 },
];
export const sides = [0, 1].map((side) => [
  ...westRuns.flatMap((band, i) => {
    const n = i === 0 ? 9 : 5;
    return Array.from({ length: n }, (_, j) => arcPoint(band, j / n, side));
  }),
  arcPoint(westRuns[2], 1, side),
]);
// Planter behind the right-hand masonry. There is no road between the
// outside of the curved steps and the retaining wall.
export const garden = [...sides[1]!, { x: 469.41, z: 393.65 }, { x: 469.18, z: 403.68 }];

type Vertex = [number, number, number];
const point = (p: XY, h: number): Vertex => [p.x - fan.x, h, p.z - fan.z];
function quad(buf: number[], a: Vertex, b: Vertex, c: Vertex, d: Vertex) {
  buf.push(...a, ...b, ...c, ...c, ...d, ...a);
}
function plinth(buf: number[], poly: XY[], top: number, bottom = -0.19) {
  const path = poly.map(({ x, z }) => new Vector2(x, z));
  for (const [a, b, c] of ShapeUtils.triangulateShape(path, [])) {
    buf.push(...point(poly[a!]!, top), ...point(poly[c!]!, top), ...point(poly[b!]!, top));
  }
  const reverse = ShapeUtils.isClockWise(path);
  for (let i = 0; i < poly.length; i++) {
    let a = poly[i]!,
      b = poly[(i + 1) % poly.length]!;
    if (!reverse) [a, b] = [b, a];
    quad(buf, point(a, bottom), point(b, bottom), point(b, top), point(a, top));
  }
}

let parts: { shape: BufferGeometry; color: string }[] | undefined;
// One batch per stone finish for the entire fan. All measurements are in
// metres around fan, so the white model, player and Blender share the arcs.
export function courtStone() {
  if (parts) return parts;
  const tops: number[] = [],
    noses: number[] = [],
    faces: number[] = [],
    stone: number[] = [],
    soil: number[] = [];
  for (const b of westRuns) {
    const n = b.count || 1;
    for (let i = 0; i < n; i++) {
      const h = artsSteps.rise * (b.at + (b.count ? i + 1 : 0));
      const strip = (v: number, lane: number) => arcPoint(b, (i + v) / n, lane / segments);
      for (let j = 0; j < segments; j++) {
        const a = strip(0, j),
          d = strip(1, j),
          c = strip(1, j + 1),
          e = strip(0, j + 1);
        if (b.count) {
          const u = strip(0.128, j),
            v = strip(0.128, j + 1);
          quad(tops, point(u, h), point(v, h), point(c, h), point(d, h));
          quad(noses, point(a, h), point(e, h), point(v, h), point(u, h));
          quad(noses, point(a, h - 0.033), point(e, h - 0.033), point(e, h), point(a, h));
          quad(
            faces,
            point(a, h - artsSteps.rise),
            point(e, h - artsSteps.rise),
            point(e, h - 0.033),
            point(a, h - 0.033),
          );
        } else {
          quad(tops, point(a, h), point(e, h), point(c, h), point(d, h));
        }
        if (!j) quad(faces, point(d, -0.12), point(a, -0.12), point(a, h), point(d, h));
        if (j === segments - 1)
          quad(faces, point(e, -0.12), point(c, -0.12), point(c, h), point(e, h));
      }
    }
  }
  plinth(stone, plazaEdge, height);
  for (const shelf of shelfList) plinth(stone, shelf.outline, shelf.y, shelf.bottom);
  plinth(soil, garden, height - 0.11);
  const part = (vertices: number[], color: string) => {
    const shape = new BufferGeometry();
    shape.setAttribute("position", new Float32BufferAttribute(vertices, 3));
    shape.computeVertexNormals();
    return { shape, color };
  };
  parts = [
    part(tops, "#b3b3ab"),
    part(noses, "#c3c1b6"),
    part(faces, "#91918b"),
    part(stone, "#c7c3b6"),
    part(soil, "#827658"),
  ];
  return parts;
}
