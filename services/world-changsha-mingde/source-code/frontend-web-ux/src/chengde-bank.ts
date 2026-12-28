import { Vector2 } from "three";
import { capTop, curb, pathWidth, pavingLevel, sections } from "./chengde-bank-plan";
import { revisedGround } from "./edition";
import { offset } from "./fixtures";
import { facade, type Builder } from "./kit";
import { chengdeEntry, chengdeTerrace } from "./school-plan";
import type { Point } from "./site";

const pavingBase = -0.04;
const pavingColor = 0xbebbb0;

function splitPolygon(polygon: Point[], distance: (point: Point) => number) {
  const inside: Point[] = [],
    outside: Point[] = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]!;
    const b = polygon[(i + 1) % polygon.length]!;
    const da = distance(a),
      db = distance(b);
    if (da >= 0) inside.push(a);
    if (da <= 0) outside.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      const t = da / (da - db);
      const intersection: Point = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
      inside.push(intersection);
      outside.push(intersection);
    }
  }
  return { inside, outside };
}

function slopeCut(outline: Point[]) {
  const { stairsEast, sideEast, stairsNorth } = chengdeTerrace;
  const { upperFoot } = chengdeEntry;
  const boundaries: ((point: Point) => number)[] = [
    ([x]) => x - stairsEast,
    ([x]) => sideEast - x,
    ([, z]) => z - upperFoot,
    ([, z]) => stairsNorth - z,
  ];
  const slabs: Point[][] = [];
  let overlap = outline;
  for (const distance of boundaries) {
    const { inside, outside } = splitPolygon(overlap, distance);
    if (inside.length < 3) return;
    if (outside.length >= 3) slabs.push(outside);
    overlap = inside;
  }
  return slabs;
}

function pavingPrism(b: Builder, corner: Vector2, a: Vector2, c: Vector2) {
  const along = a.clone().sub(corner);
  const across = c.clone().sub(corner);
  const run = along.length();
  const width = across.length();
  if (run < 1e-6 || width < 1e-6) return;
  const turn = along.cross(across) > 0;
  // Turn the Sculta gable onto its side. Its extrusion along local X
  // becomes the slab thickness and the triangular end becomes its top.
  b.add(
    "gableSlope",
    pavingColor,
    (a.x + c.x) / 2,
    (pavingBase + pavingLevel - run) / 2,
    (a.y + c.y) / 2,
    pavingLevel - pavingBase,
    run,
    width,
    -Math.atan2(along.y, along.x) + (turn ? Math.PI : 0),
    "stone",
    0,
    turn ? Math.PI / 2 : -Math.PI / 2,
  );
}

function pavingTriangle(b: Builder, a: Vector2, c: Vector2, d: Vector2) {
  const edges = [
    [a, c, d],
    [c, d, a],
    [d, a, c],
  ] as const;
  const [start, end, tip] = edges.reduce((longest, edge) =>
    edge[0].distanceToSquared(edge[1]) > longest[0].distanceToSquared(longest[1]) ? edge : longest,
  );
  // Project onto the longest edge so the two right triangles meet within the slab.
  const edge = end.clone().sub(start);
  const projection = tip.clone().sub(start).dot(edge) / edge.lengthSq();
  const corner = start.clone().addScaledVector(edge, projection);
  pavingPrism(b, corner, start, tip);
  pavingPrism(b, corner, end, tip);
}

function pavingAtSlope(b: Builder, { frame, length }: (typeof sections)[number]) {
  const end = length / 2 + 0.08;
  const slabs = slopeCut([
    offset(frame, -end, -pathWidth),
    offset(frame, end, -pathWidth),
    offset(frame, end, 0),
    offset(frame, -end, 0),
  ]);
  if (!slabs) {
    facade(b, ...frame)(
      "block",
      pavingColor,
      0,
      pavingBase,
      -pathWidth / 2,
      2 * end,
      pavingLevel - pavingBase,
      pathWidth,
      "stone",
    );
    return false;
  }
  // Leave the side slope exposed and fit the bank slab against its edge.
  for (const slab of slabs) {
    const points = slab.map(([x, z]) => new Vector2(x, z));
    for (let i = 2; i < points.length; i++)
      pavingTriangle(b, points[0]!, points[i - 1]!, points[i]!);
  }
  return true;
}

export function chengdeBank(b: Builder) {
  if (!revisedGround) return;
  const stone = 0xe7e4db;
  for (const [index, section] of sections.entries()) {
    const { frame, length } = section;
    const f = facade(b, ...frame);
    const meetsSlope = pavingAtSlope(b, section);
    f("block", 0xb9b6ab, 0, -0.04, 0, length + 0.055, pavingLevel + 0.04, curb, "stone");
    // Keep the water edge of the coping and leave more of the curb tread exposed at the slope.
    const inset = meetsSlope ? 0.06 : 0;
    f("coping", stone, 0, pavingLevel, inset / 2, length + 0.055, 0.1, 0.22 - inset, "stone");
    for (const end of index === 0 ? [-1, 1] : [1]) {
      const u = (end * length) / 2;
      f("pillar", stone, u, pavingLevel + 0.055, 0, 0.211, 0.79, 0.211, "stone");
      f("coping", stone, u, pavingLevel + 0.79, 0, 0.255, 0.092, 0.255, "stone");
      f("bead", 0xf1eee5, u, pavingLevel + 0.877, 0, 0.172, capTop - 0.877, 0.172);
    }
    // Short open rails brace turned spindles. The stone panel fence below
    // keeps its existing rectangular posts and follows the waterline.
    for (const h of [0.29, 0.69]) f("block", stone, 0, pavingLevel + h, 0, length, 0.041, 0.059);
    const count = Math.round(length / 0.24);
    for (let i = 1; i < count; i++) {
      const u = length * (i / count - 0.5);
      f("column", stone, u, pavingLevel + 0.083, 0, 0.082, 0.596, 0.082);
      if (!b.low) f("bead", stone, u, pavingLevel + 0.23, 0, 0.108, 0.23, 0.108);
      f("coping", stone, u, pavingLevel + 0.53, 0, 0.112, 0.07, 0.112);
      f("bead", 0xf1eee5, u, pavingLevel + 0.67, 0, 0.107, 0.135, 0.107);
    }
  }
}
