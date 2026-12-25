// Reuse the surveyed construction planes of the playable campus. Blender
// assembles independent, metre-scaled buildings in their own local frames.
import { mkdir, writeFile } from "node:fs/promises";
import { Scene, Matrix4 } from "three";
import { Campus, cube } from "../../frontend-web-ux/src/pages/home/campus";
import { Game } from "../../frontend-web-ux/src/pages/home/game";
import { apartmentCourts } from "../../frontend-web-ux/src/pages/home/apartment-courts";
import { residence } from "../../frontend-web-ux/src/pages/home/east-campus";
import {
  apartmentHall,
  residencePlan,
  galleries,
  pavedCourts,
} from "../../frontend-web-ux/src/pages/home/east-plan";
import { terrainHeight } from "../../frontend-web-ux/src/pages/home/relief";

import { enameledBox } from "../../frontend-web-ux/src/pages/home/apartment-details";
const folder = process.argv[2];
if (!folder) throw Error("Expected an output folder");
const { x, z, yaw } = apartmentHall;
const portal = [x, z, yaw];
const packagePlan = [
  ["portal", "097-教学楼南门厅", portal, [portal]],
  ...pavedCourts.map((court, i) => [
    "court" + (16 + i),
    "330-海韵" + (16 + i) + "号院",
    court,
    [
      ...residencePlan.slice(10 + 2 * i, 12 + 2 * i),
      ...galleries.filter((g) => g.number === 16 + i).map((g) => g.lot),
    ],
  ]),
  ["gable", "330-海韵旧楼北翼", residencePlan[1], [residencePlan[1]]],
];
for (const [key, name, [east, south, angle], sites] of packagePlan) {
  const base = terrainHeight(east, south);
  // Column-major WebGL to local Blender (right, in, up). Both transforms
  // are proper rotations. Do not reflect one facade without its neighbours.
  const local = new Matrix4()
    .makeRotationX(Math.PI / 2)
    .multiply(new Matrix4().makeRotationY(-angle))
    .multiply(new Matrix4().makeTranslation(-east, -base, -south));
  const site = new Campus(new Scene(), new Game(), true);
  site.scene.userData.recordLot = true;
  site.sign = () => {};
  const templates = new Map();
  const parts = [];
  const q = (v) => Math.round(v * 1e6) / 1e6;
  site.add = function (shape, u, y, v, w, h, d, color, ry = 0, rz = 0, rx = 0) {
    const n = sites.findIndex(([a, b]) => this.ox === a && this.oz === b);
    if (n < 0) return;
    if (key === "gable" && (v > 9.93 || this.base === undefined)) return;
    // The old flat-topped hip and straight verges are removed by
    // terrain/align.mjs before the game and sandbox build the pitched roof.
    if (key === "gable" && this.lot && y > 20.6) return;
    const p = this.project(u, v);
    const m = this.obj;
    m.position.set(p.x, y + (this.base ?? base), p.z);
    m.scale.set(w, h, d);
    m.rotation.set(rx, ry + this.axis, rz, "YXZ");
    m.updateMatrix();
    const matrix = local.clone().multiply(m.matrix).elements.map(q);
    if (shape === enameledBox) shape = cube;
    if (!templates.has(shape)) templates.set(shape, templates.size);
    const id = templates.get(shape);
    const large =
      shape === cube
        ? (Math.min(w, h, d) >= 0.13 && Math.max(w, h, d) >= 1.1) ||
          (h >= 1.4 && Math.max(w, d) >= 0.88)
        : shape.type === "ExtrudeGeometry" ||
          (shape.type === "CylinderGeometry" && w > 2 && h > 1) ||
          shape.parameters?.radialSegments === 4;
    const group =
      key === "portal"
        ? Math.abs(u) > 6.4
          ? u > 0
            ? "East"
            : "West"
          : "Axial"
        : key === "gable"
          ? "Gable wing"
          : ["North wing", "South wing", "West bridge", "East bridge"][n];
    parts.push([group, id, large, color.slice(1), matrix]);
  };
  if (key === "gable") residence(site, residencePlan[1], 2);
  apartmentCourts(site, terrainHeight);
  const shapes = Array.from(templates.keys(), (s) => ({
    kind: s === cube ? "box" : s.type,
    vertices: Array.from(s.getAttribute("position").array, q),
    index: s.index ? Array.from(s.index.array) : null,
  }));
  await mkdir(folder + "/" + key, { recursive: true });
  await writeFile(
    folder + "/" + key + "/planes.json",
    JSON.stringify({
      frame: [east, south, angle, base],
      name,
      key,
      shapes,
      parts,
    }),
  );
  console.log(
    key,
    sites.length,
    parts.filter((p) => p[2]).length,
    parts.length,
    shapes.map((s) => s.kind),
    base,
  );
}
