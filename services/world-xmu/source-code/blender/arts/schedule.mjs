// Run with Bun from the service. The survey has no dependency on screenshots
// or a player save. The original GLB retains the earlier model for comparison.
import { Matrix4, Scene } from "three";
import { Campus, cube } from "../../frontend-web-ux/src/pages/home/campus.ts";
import { Game } from "../../frontend-web-ux/src/pages/home/game.ts";
import { artsBuildings } from "../../frontend-web-ux/src/pages/home/arts/index.ts";
import { base, north } from "../../frontend-web-ux/src/pages/home/arts/frame.ts";
const output = process.argv[2];
if (!output) throw Error("Usage: bun source-code/blender/arts/schedule.mjs <file.json>");
const site = new Campus(new Scene(), new Game(), true);
const shapes = new Map(),
  parts = [],
  titles = [];
const local = new Matrix4()
  .makeRotationX(Math.PI / 2)
  .multiply(new Matrix4().makeTranslation(-north.x, -base, -north.z));
let owner,
  detail = false;
site.scene.userData.artDetail = (on) => (detail = on);
site.scene.userData.artSection = (section) => (owner = section);
const q = (v) => Math.round(v * 1e6) / 1e6;
function matrix(x, y, z, w, h, d, ry, rz, rx) {
  const at = site.project(x, z),
    m = site.obj;
  m.position.set(at.x, y + site.base, at.z);
  m.rotation.set(rx, ry + site.axis, rz, "YXZ");
  m.scale.set(w, h, d);
  m.updateMatrix();
  if (Math.min(w, h, d) <= 0 || !Number.isFinite(m.matrix.determinant()) || !owner)
    throw Error([owner, x, z, w, h, d]);
  return local.clone().multiply(m.matrix).elements.map(q);
}
site.sign = (text, x, y, z, w, h, bg, ink, angle = 0) => {
  titles.push([owner, text, bg, ink, matrix(x, y, z, w, h, 0.012, angle, 0, 0)]);
};
site.add = (shape, x, y, z, w, h, d, col, ry = 0, rz = 0, rx = 0) => {
  if (!shapes.has(shape)) shapes.set(shape, shapes.size);
  const major =
    !detail && (Math.min(w, h, d) >= 0.119 || Math.max(w, h, d) > 2.18) && Math.max(w, h, d) > 0.48;
  parts.push([owner, shapes.get(shape), major, col.slice(1), matrix(x, y, z, w, h, d, ry, rz, rx)]);
};
artsBuildings(site);
const templates = Array.from(shapes.keys(), (s) => ({
  kind: s === cube ? "box" : s.type,
  vertices: Array.from(s.getAttribute("position").array, q),
  index: s.index ? Array.from(s.index.array) : null,
}));
const master = {
  name: "074 艺术学院",
  frame: [north.x, north.z, 0, base],
  shapes: templates,
  parts,
  titles,
};
await Bun.write(output, JSON.stringify(master));
console.log(
  "Construction planes",
  parts.length,
  "white",
  parts.filter((p) => p[2]).length,
  "labels",
  titles.length,
  "templates",
  templates.map((s) => s.kind),
);
