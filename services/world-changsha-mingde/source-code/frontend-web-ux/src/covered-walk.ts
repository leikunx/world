import { Color, ExtrudeGeometry, InstancedMesh, Shape, Vector2 } from "three";
import {
  links,
  linkPiers,
  walks,
  walkPost,
  walkRoofRuns,
  wallPortalPost,
  linkLevel,
  residencePaths,
  westOpening,
} from "./covered-plan";
import { laterBend, revisedGround } from "./edition";
import { renderArtsSideShelter } from "./arts-side-shelter";
import type { Builder } from "./kit";
import { line, pathWidth, type Point } from "./site";
import { southCrossFloor } from "./south-cross-road";
import { wallCrossing, wallPortal } from "./wall-plan";

const ivory = 0xf7eedc,
  brick = 0xc46846;

// A thin metal bezel sits flush with the plaster. Only the diffuser lights
// up at dusk. Both parts reuse existing Sculta instances and materials.
function downlight(b: Builder, x: number, y: number, z: number) {
  b.add("column", 0x867664, x, y - 0.024, z, 0.347, 0.026, 0.347);
  b.add("column", 0xffedd0, x, y - 0.027, z, 0.267, 0.012, 0.267, 0, "lantern");
}
function pier(b: Builder, x: number, z: number, top: number) {
  b.box(brick, x, 0, z, 0.52, top, 0.52, 0, "brick");
  b.box(0x998c77, x, 0, z, 0.64, 0.225, 0.64, 0, "stone");
  if (!b.low) b.box(0xc9b399, x, 0.223, z, 0.59, 0.042, 0.59);
  b.box(ivory, x, top - 0.38, z, 0.61, 0.27, 0.61);
  b.add("panel", 0xffffff, x, 0.132, z, 1.57, 0.003, 1.57, 0, "shadow");
}

function portalPier(b: Builder, x: number, z: number, eastFace: boolean) {
  const { width, beamBottom } = wallPortal;
  b.box(0xb2a692, x, 0, z, width - 0.028, beamBottom, width - 0.028, 0, "stone");
  for (let i = 0; i < 7; i++) b.box(0xd5ccbb, x, 0.12 + i * 0.59, z, width, 0.579, width);
  if (!eastFace) return;
  const face = x + width / 2;
  // Approximate the plaque proportions from the east front and north pier close-up.
  const plaqueWidth = revisedGround ? width * (z === wallPortal.south ? 0.48 : 0.41) : 0.39;
  const inscriptionScale = plaqueWidth / 0.39;
  b.box(0x996b44, face + 0.012, 0.42, z, 0.022, 3.43, plaqueWidth);
  // Foliage and the direction sign obscure the wording. Reconstruct the
  // placement and colour of the two inscriptions.
  for (let i = 0; i < 12; i++) {
    for (const side of [-1, 1]) {
      const v = z + side * 0.087 * inscriptionScale;
      const y = 0.59 + i * 0.267;
      b.box(0x1f8765, face + 0.027, y, v, 0.009, 0.081, 0.104 * inscriptionScale);
      b.box(
        0x449c79,
        face + 0.034,
        y + 0.07,
        v + 0.015 * Math.sin(i) * inscriptionScale,
        0.007,
        0.056,
        0.041 * inscriptionScale,
      );
    }
  }
}

function northResidenceFloor(b: Builder, { x, z, width, depth }: (typeof residencePaths)[number]) {
  // Surveyed paving stones (470178231) continue between the two flagstone margins.
  const west = x - width / 2;
  const east = x + width / 2;
  const route = line(470178231);
  function crossingAt(x: number): Point {
    const i = route.findIndex(([u]) => u >= x);
    const [startX, startZ] = route[i - 1]!;
    const [endX, endZ] = route[i]!;
    return [x, startZ + ((x - startX) * (endZ - startZ)) / (endX - startX)];
  }
  const start = crossingAt(west);
  const end = crossingAt(east);
  const crossing = [start, ...route.filter(([u]) => u > west && u < east), end];
  const halfWidth = (pathWidth("footway") / 2) * Math.hypot(1, (end[1] - start[1]) / width);
  const northEdge = crossing.map(([u, v]): Point => [u, v - halfWidth]);
  const southEdge = crossing.map(([u, v]): Point => [u, v + halfWidth]).reverse();
  const north = z - depth / 2;
  const south = z + depth / 2;
  const polygon = (points: Point[]) => new Shape(points.map(([u, v]) => new Vector2(u, -v)));
  const margins = [
    polygon([[west, north], ...northEdge, [east, north]]),
    polygon([[east, south], ...southEdge, [west, south]]),
  ];
  const paving = [polygon([...northEdge, ...southEdge])];
  for (const [finish, tint, slabs] of [
    ["flagstone", 0xc5b8a4, margins],
    ["path", 0xd3d1c8, paving],
  ] as const) {
    const geometry = new ExtrudeGeometry(slabs, { depth: linkLevel + 0.02, bevelEnabled: false })
      .rotateX(-Math.PI / 2)
      .translate(0, -0.02, 0);
    const mesh = new InstancedMesh(geometry, b.lib.materials[finish], 1);
    mesh.setColorAt(0, new Color(tint));
    mesh.castShadow = mesh.receiveShadow = true;
    b.root.add(mesh);
  }
}

export function coveredWalk(b: Builder) {
  for (const walk of walks) {
    const { x, z, half, step, bays } = walk;
    const south = step > 0;
    for (let i = 0; i <= bays; i++) {
      const portal = wallPortalPost(south, i);
      for (const sign of [-1, 1]) {
        if (!walkPost(south, sign, i)) continue;
        if (portal === undefined) pier(b, x + sign * half, z + i * step, 4.12);
        else portalPier(b, x + sign * half, portal, sign > 0);
      }
      if (portal === undefined) b.box(0xf4dcb9, x, 3.72, z + i * step, 4.37, 0.36, 0.52);
      if (i < bays && (south || !laterBend || i !== 4)) downlight(b, x, 3.97, z + (i + 0.5) * step);
    }
    for (const [from, to] of walkRoofRuns(walk, 0.425))
      b.box(0xffe4ba, x, 3.97, (from + to) / 2, 4.75, 0.36, to - from);
    for (const [from, to] of walkRoofRuns(walk, 0.615))
      b.add(
        "gable",
        0x666565,
        x,
        4.32,
        (from + to) / 2,
        to - from,
        0.93,
        5.27,
        Math.PI * 0.5,
        "roof",
      );
    if (laterBend && !south) {
      const { north, south: far, width, beamBottom, beamTop } = wallPortal;
      const span = far - north + width;
      const middle = (north + far) / 2;
      const copingHeight = 0.21;
      b.box(0xe2dccc, x, beamBottom, middle, 4.7, 0.36, span);
      b.box(
        0xc3bdad,
        x,
        beamBottom + 0.36,
        middle,
        5.12,
        beamTop - beamBottom - 0.36 - (revisedGround ? copingHeight : 0),
        span,
        0,
        "stone",
      );
      if (revisedGround) {
        // The aerial photos show the flat coping projecting beyond both wing eaves.
        b.box(
          0xe3dcd0,
          x,
          beamTop - copingHeight,
          middle,
          6.09,
          copingHeight,
          span + 0.09,
          0,
          "stone",
        );
        // The elevated east photo shows the open rail. Its precise setback is unmeasured.
        const railX = x + 2.49;
        const railColor = 0x4d5551;
        const railHeight = 0.3;
        const railSpan = span - 0.15;
        b.box(railColor, railX, beamTop + railHeight, middle, 0.058, 0.047, railSpan);
        for (let post = 0; post <= 6; post++)
          b.box(
            railColor,
            railX,
            beamTop,
            middle + (post / 6 - 0.5) * (railSpan - 0.1),
            0.05,
            railHeight,
            0.05,
          );
      } else {
        for (const side of [-1, 1])
          b.box(
            0xe3dcd0,
            x + side * 2.49,
            beamTop - copingHeight,
            middle,
            0.22,
            copingHeight,
            span + 0.09,
          );
      }
    }
    const length = Math.abs(step) * bays;
    const middle = z + (step * bays) / 2;
    if (laterBend) {
      const floorNorth = middle - (length + 1) / 2;
      const floorSouth = middle + (length + 1) / 2;
      const crossing = south ? southCrossFloor : wallCrossing;
      // 风24 shows cool grey rectangular slabs laid in staggered courses beside the north portal.
      const northSlabs = revisedGround && !south;
      const finish = northSlabs ? "path" : "flagstone";
      const tint = northSlabs ? 0xd4d7e0 : revisedGround ? 0xb9bcc5 : 0xc5b8a4;
      for (const [from, to] of [
        [floorNorth, crossing.north],
        [crossing.south, floorSouth],
      ] as const)
        b.box(tint, x, -0.02, (from + to) / 2, 4.17, 0.15, to - from, 0, finish);
    } else {
      b.box(0xc5b8a4, x, -0.02, middle, 4.17, 0.15, length + 1, 0, "flagstone");
    }
  }
  if (westOpening) {
    // Keep the girder and its bearing plates within the existing overhead
    // collision volume (3.69 m and up). Floor and benches use the same plan.
    const { x, z, span, sill } = westOpening;
    b.box(0xe1d3be, x, 3.7, z, 0.42, 0.61, span);
    b.box(ivory, x, 3.692, z, 0.54, 0.074, span + 0.01);
    b.box(0xc2ad95, x - 0.514, 3.928, z, 0.11, 0.161, span + 0.53);
    for (const side of [-1, 1])
      b.box(ivory, x, 3.699, z + side * (span / 2 - 0.21), 0.64, 0.18, 0.98);
    b.box(
      0xc5b8a4,
      sill.x,
      0.012,
      sill.z,
      sill.width,
      sill.height - 0.012,
      sill.length,
      0,
      "flagstone",
    );
  }
  for (const [i, path] of residencePaths.entries()) {
    if (i === 0 && revisedGround) {
      northResidenceFloor(b, path);
      continue;
    }
    b.box(
      0xc5b8a4,
      path.x,
      -0.02,
      path.z,
      path.width,
      linkLevel + 0.02,
      path.depth,
      0,
      "flagstone",
    );
  }
  for (const [left, right, north, south] of links) {
    const x = (left + right) / 2,
      z = (north + south) / 2,
      w = right - left,
      d = south - north;
    const cross = w > d;
    // Flat connecting roofs tuck under the pitched runs and the first
    // storey window sills. Overlapping eaves use different finish levels.
    b.box(0x665c53, x, 3.78, z, w, 0.155, d, 0, "roof");
    b.box(ivory, x, 3.53, z, w, 0.25, d);
    b.box(0xc5b8a4, x, -0.02, z, w, linkLevel + 0.02, d, 0, "flagstone");
    const span = Math.max(w, d),
      bays = Math.ceil(span / 5.9);
    for (let i = 0; i < bays; i++) {
      const mid = span * ((i + 0.5) / bays - 0.5);
      if (Math.min(w, d) > 2.3) downlight(b, x + (cross ? mid : 0), 3.53, z + (cross ? 0 : mid));
      if (i === 0) continue;
      const u = span * (i / bays - 0.5);
      b.box(
        ivory,
        x + (cross ? u : 0),
        3.32,
        z + (cross ? 0 : u),
        cross ? 0.36 : w,
        0.23,
        cross ? d : 0.36,
      );
    }
  }
  for (const [x, z] of linkPiers) pier(b, x, z, 3.56);
  if (laterBend) renderArtsSideShelter(b);
}
