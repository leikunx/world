import { type Campus, disk, post } from "./campus";
import { Mesh } from "three";
import type { Outline } from "./geography";
import { GradedPaving } from "./graded-paving";
import { granite, sill, timber } from "./living-palette";
import { canopy } from "./plants";
import { qinyeForecourtFinish } from "./qinye-gallery-finish";
import { qinyeFurniture, qinyeSlab, qinyeTables } from "./qinye-gallery-plan";
import { walls } from "./terrain";
import { walks } from "./walk-surfaces";

const outlineX = 21.12;
const outlineZ = 16.75;
const innerX = 14.74;
const innerZ = 11.48;

function arc(c: Campus, rx: number, rz: number, from: number, to: number, count: number): Outline {
  return Array.from({ length: count }, (_, i) => {
    const a = from + ((to - from) * i) / (count - 1);
    const { x, z } = c.project(rx * Math.sin(a), rz * Math.cos(a));
    return [x, z];
  });
}

function points(c: Campus, local: Outline): Outline {
  return local.map(([u, v]) => {
    const { x, z } = c.project(u, v);
    return [x, z];
  });
}

export function qinyeGallery(c: Campus) {
  // Keep the original outer collision on the back and both sides. The
  // photographed open colonnade meets the recessed glazing and the brick
  // return by the central front panel.
  const end = -Math.PI / 20;
  const enclosure = [
    ...arc(c, innerX, innerZ, -Math.PI / 2, (-5 * Math.PI) / 36, 14),
    ...points(c, [
      [-5.1, 12.86],
      [-3.22, 13.595],
    ]),
  ];
  walls(
    c.game,
    [
      ...arc(c, outlineX, outlineZ, 0, (3 * Math.PI) / 2, 31),
      ...enclosure,
      ...points(c, [[outlineX * Math.sin(end), outlineZ * Math.cos(end)]]),
    ],
    15,
  );
  if (c.scene.userData.recordLot) return;

  const { rx, rz, y, height } = qinyeSlab;
  const fullCircle = arc(c, rx, rz, 0, 2 * Math.PI, 49).slice(0, -1);
  walks(c).terrace(fullCircle, c.base! + y + height / 2);
  // Restore an older aisle save just beside its original position if
  // the newly registered pillar footprint covers its walking clearance.
  c.game.areas.push({
    name: "勤业餐厅",
    en: "Qinye Dining Hall",
    rebuilt: true,
    outline: [...enclosure, ...arc(c, rx + 0.5, rz + 0.5, end, -Math.PI / 2, 18)],
  });

  // The photographs show an outdoor paved forecourt past the columns.
  // Keep the inferred stone surface close to the survey grade and out of
  // the carriageway. It reaches under the lip of the original raised slab.
  const paving = new GradedPaving(c);
  const forecourt = [
    ...arc(c, rx - 0.5, rz - 0.35, -1.27, 0.235, 14),
    ...points(c, [
      [4.9, 24.31],
      [0.93, 24.59],
      [-16.1, 23.65],
      [-18.8, 20.3],
      [-22, 11.6],
    ]),
  ];
  paving.polygon(forecourt, 0.014, "#b8b7b0");
  const first = c.scene.children.length;
  paving.finish();
  const surface = c.scene.children[first];
  if (surface instanceof Mesh) surface.material = qinyeForecourtFinish;
  if (c.high) (c.scene.userData.pavedAreas ??= []).push(forecourt);
  qinyeGalleryPlants(c);
}

function qinyeGalleryPlants(c: Campus) {
  const { lot, base, seed } = c;
  c.lot = "";
  c.base = undefined;
  // The outer crowns line up with the arcade gaps from a person at
  // the first table and from the wider shoulder view.
  c.tree(-15.9, 17, false, 1.08);
  c.tree(-10.75, 18.45, false, 0.88);
  for (const [u, v, size] of [
    [-18.97, 13.85, 0.92],
    [-14.38, 15.91, 1.04],
    [-9.67, 17.86, 0.98],
    [-2.78, 17.87, 0.9],
  ] as const) {
    // Repeated clipped shrubs between the forecourt and brickwork.
    c.add(disk, u, 0.115, v, 0.46 * size, 0.23, 0.46 * size, "#62645b");
    c.add(post, u, 0.52, v, 0.09, 0.79, 0.09, "#665342");
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const h = (i < 3 ? 0.67 : 1.02) * size;
      const width = (i < 3 ? 1.24 : 0.98) * size;
      c.add(canopy, u, h, v, width, 0.77 * size, 1, i % 2 ? "#58714e" : "#425c40", a);
    }
    c.solid(u, v, 1.09 * size, 1.09 * size, 1.32 * size);
  }
  c.lot = lot;
  c.base = base;
  c.seed = seed;
}

export function qinyeGallerySolid(
  c: Campus,
  u: number,
  v: number,
  y: number,
  width: number,
  height: number,
  depth: number,
  angle = 0,
) {
  if (c.scene.userData.recordLot) return;
  const { x, z } = c.project(u, v);
  const { ox, oz, axis } = c;
  c.place(x, z, axis + angle);
  walks(c).wall(c, 0, 0, width, depth, c.base! + y - height / 2, c.base! + y + height / 2);
  c.place(ox, oz, axis);
}

export function qinyeGalleryFurniture(c: Campus) {
  const { tabletop, tableLeg, bench, benchBase } = qinyeFurniture;
  for (const { a, u, v } of qinyeTables) {
    // The same transforms drive the scene's visible packed furniture and
    // its height-aware colliders. The seat is solid below the seated body.
    function part(x: number, z: number, dimensions: typeof tabletop, color: string) {
      const { y, width, height, depth } = dimensions;
      c.box(x, y, z, width, height, depth, color, -a);
      qinyeGallerySolid(c, x, z, y, width, height, depth, -a);
    }
    part(u, v, tabletop, sill);
    for (const side of [-1, 1]) {
      part(
        u + side * tableLeg.offset * Math.cos(a),
        v + side * tableLeg.offset * Math.sin(a),
        tableLeg,
        timber,
      );
      const x = u + side * bench.offset * Math.sin(a);
      const z = v - side * bench.offset * Math.cos(a);
      part(x, z, bench, granite);
      part(x, z, benchBase, timber);
    }
  }
}
