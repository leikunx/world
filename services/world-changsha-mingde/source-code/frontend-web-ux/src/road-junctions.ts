import { Color, ExtrudeGeometry, InstancedMesh, Shape, Vector2 } from "three";
import type { Builder } from "./kit";
import { line, pathWidth, type Point } from "./site";

const ringWay = 470178142;
const westWay = 470178147;
const ring = line(ringWay);
const west = line(westWay);
const dormJunction = line(470178201)[0]!;
const dormSegment = ring.findIndex(([x, z]) => x === dormJunction[0] && z === dormJunction[1]);
const halfWidth = pathWidth("residential") / 2;

function roadFrame([x, z]: Point, [endX, endZ]: Point) {
  const length = Math.hypot(endX - x, endZ - z);
  const dx = (endX - x) / length;
  const dz = (endZ - z) / length;
  return {
    length,
    at: (along: number, across: number): Point => [
      x + along * dx - across * dz,
      z + along * dz + across * dx,
    ],
  };
}

function pavement(b: Builder, name: string, outline: readonly Point[]) {
  const depth = 0.12;
  const shape = new Shape(outline.map(([x, z]) => new Vector2(x, -z)));
  const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0.078 - depth, 0);
  const mesh = new InstancedMesh(geometry, b.lib.materials.asphalt, 1);
  mesh.name = name;
  mesh.setColorAt(0, new Color(0x888888));
  mesh.receiveShadow = true;
  b.root.add(mesh);
}

function northJunction(b: Builder) {
  // The first two surveyed ring segments are straight across the shared node.
  // Cut the south edge at the west road so the three slabs share one surface.
  const ringFrame = roadFrame(ring[0]!, ring[2]!);
  const approach = roadFrame(west[0]!, west[1]!);
  const [southX, southZ] = ringFrame.at(0, halfWidth);
  const [endX, endZ] = ringFrame.at(ringFrame.length, halfWidth);
  const slope = (endZ - southZ) / (endX - southX);
  const meet = (side: number): Point => {
    const [x, z] = approach.at(0, side);
    const [u, v] = approach.at(1, side);
    const along = (southZ + (x - southX) * slope - z) / (v - z - (u - x) * slope);
    return approach.at(along, side);
  };
  pavement(b, "北环路与教学区西路", [
    ringFrame.at(-0.02, -halfWidth),
    ringFrame.at(ringFrame.length + 0.02, -halfWidth),
    ringFrame.at(ringFrame.length + 0.02, halfWidth),
    meet(-halfWidth),
    approach.at(approach.length, -halfWidth),
    approach.at(approach.length, halfWidth),
    meet(halfWidth),
    ringFrame.at(-0.02, halfWidth),
  ]);
}

function dormRing(b: Builder) {
  const end = ring[dormSegment + 1]!;
  const frame = roadFrame(dormJunction, end);
  const spurEnd = line(470178202)[1]!;
  const spurAlong = (frame.length * (spurEnd[1] - dormJunction[1])) / (end[1] - dormJunction[1]);
  // The default wide ring overlaps the nearly parallel surveyed spur.
  // The verge width and tapers are game estimates. Keep both centerlines
  // and the existing wall-side edge, then taper the inner edge past the spur.
  const inner = halfWidth - 1.55;
  pavement(b, "宿舍东侧环路", [
    frame.at(-0.02, -halfWidth),
    frame.at(frame.length + 0.02, -halfWidth),
    frame.at(frame.length + 0.02, halfWidth),
    frame.at(spurAlong + 5, halfWidth),
    frame.at(spurAlong + 1, inner),
    frame.at(7.2, inner),
    frame.at(4.4, halfWidth),
    frame.at(-0.02, halfWidth),
  ]);
}

export function renderRoadJunctionSegment(b: Builder, way: string, segment: number) {
  if (way === String(ringWay)) {
    if (segment === 0) northJunction(b);
    if (segment === dormSegment) dormRing(b);
    return segment < 2 || segment === dormSegment;
  }
  return way === String(westWay) && segment === 0;
}
