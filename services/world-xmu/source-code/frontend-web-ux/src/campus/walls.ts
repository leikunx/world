import { drawSails } from "../pages/home/sail-profile";
import { drawTemplePagodas } from "../pages/home/temple-pagodas";
import { furongHouse } from "../pages/home/furong-houses";
import { furongHouses } from "../pages/home/furong-plan";
import { coastalRows } from "../pages/home/coastal-row-plan";
import { coastalRow } from "../pages/home/coastal-rows";
import { northTowers } from "../pages/home/north-towers";
import { fieldStand, standOrigin } from "../pages/home/field-stand";
import { sandboxHalls } from "../pages/home/hall-shell";
import { stoneCourses } from "../pages/home/jiannan-seating";
import { hall } from "../pages/home/shangxian";
import { xiliWing } from "../pages/home/xili-front";
export { alignHousing } from "./housing";
import { apartmentCourts } from "../pages/home/apartment-courts";
import { terraceHouse } from "../pages/home/terrace-house";
import { hillsideHomes } from "../pages/home/hillside-homes";
import { residenceWalls } from "../pages/home/residence-walls";
import { arcadeRails } from "../pages/home/residence-lines";
import {
  BoxGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  Object3D,
  type BufferGeometry,
  type Material,
} from "three";
import { drawWalls, type WallPen } from "../pages/home/wall-geometry";
import { clippedRuns } from "../pages/home/perimeter-plan";
import type { wallGround } from "../../../development-automation/wall-ground";

type Ground = ReturnType<typeof wallGround>;
declare const __WALL_GROUND__: Ground;

export function sandboxHeight({ grid, spans }: Ground) {
  const { x, z, step, cols, rows } = grid,
    stride = cols + 1;
  const values = new Int16Array(stride * (rows + 1));
  for (const span of spans) values.set(span.slice(1), span[0]!);
  return (east: number, south: number) => {
    const a = (east - x) / step,
      b = (south - z) / step;
    if (a < 0 || b < 0 || a >= cols || b >= rows) return 0;
    const i = Math.floor(a),
      j = Math.floor(b),
      k = i + j * stride;
    const u = a - i,
      v = b - j,
      ne = values[k + 1]!,
      sw = values[k + stride]!;
    return (
      (u + v <= 1
        ? values[k]! * (1 - u - v) + ne * u + sw * v
        : values[k + stride + 1]! * (u + v - 1) + ne * (1 - v) + sw * (1 - u)) / 100
    );
  };
}

// Same spans, gates and detailing as the walk. No game engine or survey
// download in the sandbox. Keep batches local for the close-up cameras.
export function sandboxWalls(material: Material, data: Ground = __WALL_GROUND__) {
  const cube = new BoxGeometry();
  const obj = new Object3D();
  const batches = new Map<BufferGeometry, Map<number, { matrix: Matrix4; color: string }[]>>();
  let cos = 1,
    sin = 0;
  const pen: WallPen = {
    ox: 0,
    oz: 0,
    axis: 0,
    lot: "",
    rooftop: false,
    base: 0,
    place(east = 0, south = 0, angle = 0) {
      this.ox = east;
      this.oz = south;
      this.axis = angle;
      cos = Math.cos(angle);
      sin = Math.sin(angle);
    },
    project(u, v) {
      return { x: this.ox + cos * u + sin * v, z: this.oz - sin * u + cos * v };
    },
    add(shape, u, y, v, w, h, d, color, ry = 0, rz = 0, rx = 0) {
      const p = this.project(u, v);
      obj.position.set(p.x, (this.base ?? 0) + y, p.z);
      obj.scale.set(w, h, d);
      obj.rotation.set(rx, ry + this.axis, rz, "YXZ");
      obj.updateMatrix();
      const cell = Math.floor(p.x / 240) * 1024 + Math.floor(p.z / 240);
      let cells = batches.get(shape);
      if (!cells) batches.set(shape, (cells = new Map()));
      let batch = cells.get(cell);
      if (!batch) cells.set(cell, (batch = []));
      batch.push({ matrix: obj.matrix.clone(), color });
    },
    box(...args) {
      this.add(cube, ...args);
    },
    support(u, y, v, w, h, d, color, ry) {
      this.add(cube, u, y, v, w, h, d, color, ry);
    },
    solid() {
      /* The orbit viewer has no walking or vehicle simulation. */
    },
  };
  const height = sandboxHeight(data);
  function flush(finish: "perimeter" | "residences") {
    const meshes: InstancedMesh[] = [];
    const paint = new Color();
    for (const [shape, cells] of batches) {
      for (const batch of cells.values()) {
        const mesh = new InstancedMesh(shape, material, batch.length);
        for (const [i, { matrix, color }] of batch.entries()) {
          mesh.setMatrixAt(i, matrix);
          mesh.setColorAt(i, paint.set(color));
        }
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.userData.finish = finish;
        meshes.push(mesh);
      }
    }
    batches.clear();
    return meshes;
  }
  drawWalls(pen, clippedRuns(), height);
  residenceWalls(pen, height, arcadeRails());
  const walls = flush("perimeter");
  // Buildings must remain visible when the viewer hides the wall layer.
  hillsideHomes(pen, height);
  terraceHouse(pen, height);
  for (const row of coastalRows) coastalRow(pen, height, row);
  xiliWing(pen, height);
  apartmentCourts(pen, height);
  northTowers(pen, height);
  drawSails(pen, height);
  // The archival sandbox ground is flat around both mapped stone towers.
  drawTemplePagodas(pen, () => 0);
  furongHouses.forEach(([x, z], i) => {
    pen.base = height(x, z);
    furongHouse(pen, i + 1);
  });
  pen.place();
  pen.base = 0;
  sandboxHalls(pen);
  pen.place(standOrigin.x, standOrigin.z, standOrigin.yaw);
  pen.base = height(standOrigin.x, standOrigin.z);
  fieldStand(pen);
  pen.place(hall.x, hall.z, hall.yaw);
  pen.base = 0;
  stoneCourses(pen);
  return { walls, homes: flush("residences") };
}
