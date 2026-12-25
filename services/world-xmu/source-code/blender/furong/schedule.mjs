import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { simingDetails } from "../../frontend-web-ux/src/pages/home/siming-details";
// Capture the four buildings in independent local Blender coordinates.
import { mkdir, writeFile } from "node:fs/promises";
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  Vector3,
  Scene,
} from "three";
import { Campus, cube } from "../../frontend-web-ux/src/pages/home/campus";
import { Game } from "../../frontend-web-ux/src/pages/home/game";
import { terrainHeight } from "../../frontend-web-ux/src/pages/home/relief";
import { furongHouses } from "../../frontend-web-ux/src/pages/home/furong-plan";
import { furongHouse } from "../../frontend-web-ux/src/pages/home/furong-houses";
// Record the same optional near-field instances as the live walk. The
// ordinary schedule stays independent of that download. Split by pigment
// before vertex welding so a timber mullion and a pane can share a corner.
const glb = new URL("../../frontend-web-ux/public/assets/furong-arcade.glb", import.meta.url);
const model = await new GLTFLoader().parseAsync(await Bun.file(glb).arrayBuffer(), "");
const close = simingDetails(model.scene, "furong-arcade");
const paints = new Map();
function separate(g) {
  if (paints.has(g)) return paints.get(g);
  const palette = new Map(),
    tint = new Color();
  const points = g.getAttribute("position"),
    colors = g.getAttribute("color");
  for (let j = 0; j < g.index.count; j += 3) {
    const t = [j, j + 1, j + 2].map((k) => g.index.getX(k));
    const shades = t.map((k) => "#" + tint.fromBufferAttribute(colors, k).getHexString());
    if (new Set(shades).size !== 1) throw Error("Interpolated pigment requires a separate layer");
    const paint = shades[0];
    if (!palette.has(paint)) palette.set(paint, []);
    const xyz = palette.get(paint);
    for (const k of t) xyz.push(points.getX(k), points.getY(k), points.getZ(k));
  }
  const layers = Array.from(palette, ([color, v]) => [
    color,
    new BufferGeometry().setAttribute("position", new Float32BufferAttribute(v, 3)),
  ]);
  paints.set(g, layers);
  return layers;
}
function details(c, level) {
  if (!level) return;
  const m = new Matrix4(),
    p = new Vector3(),
    q = new Quaternion(),
    s = new Vector3();
  for (const mesh of level.children[0].children) {
    const layers = separate(mesh.geometry);
    for (let id = 0; id < mesh.count; id++) {
      mesh.getMatrixAt(id, m);
      m.decompose(p, q, s);
      if (Math.abs(q.w - 1) > 1e-6) throw Error("Unaccounted fitting rotation");
      for (const [paint, g] of layers) c.add(g, p.x, p.y, p.z, s.x, s.y, s.z, paint);
    }
  }
}
const out = process.argv[2];
if (!out) throw Error("Expected output directory");
for (const [i, [x, z, yaw]] of furongHouses.entries()) {
  const key = "fr" + (i + 1),
    name = "335-芙蓉第" + "一二三四"[i] + "楼";
  const base = terrainHeight(x, z),
    parts = [],
    templates = new Map();
  const c = new Campus(new Scene(), new Game(), true);
  c.scene.userData.recordLot = true;
  c.base = base;
  const q = (v) => Math.round(v * 1e6) / 1e6;
  const transform = new Matrix4()
    .makeRotationX(Math.PI / 2)
    .multiply(new Matrix4().makeRotationY(-yaw))
    .multiply(new Matrix4().makeTranslation(-x, -base, -z));
  c.add = function (shape, u, y, v, w, h, d, color, ry = 0, rz = 0, rx = 0) {
    const at = this.project(u, v),
      obj = this.obj;
    obj.position.set(at.x, base + y, at.z);
    obj.scale.set(w, h, d);
    obj.rotation.set(rx, ry + this.axis, rz, "YXZ");
    obj.updateMatrix();
    const matrix = transform.clone().multiply(obj.matrix).elements.map(q);
    if (!templates.has(shape)) templates.set(shape, templates.size);
    const px = matrix[12];
    const region =
      Math.abs(px) < 5.54
        ? "Entrance"
        : (px < 0 ? "Left" : "Right") +
          (Math.abs(px) > furongHouses[i][3] / 2 - 11 ? " pavilion" : " loggia");
    const main =
      color === "#385769" ||
      shape.type === "ExtrudeGeometry" ||
      (shape !== cube && w > 3) ||
      (shape === cube &&
        ((w >= 1.28 && h > 1.45) || (d >= 1.28 && h > 1.45) || Math.min(w, h, d) > 0.19));
    parts.push([region, templates.get(shape), main, color.slice(1), matrix]);
  };
  furongHouse(c, i + 1);
  details(c, close.children[i]);
  const shapes = Array.from(templates.keys(), (s) => ({
    kind: s === cube ? "box" : s.type,
    vertices: Array.from(s.getAttribute("position").array, q),
    index: s.index ? Array.from(s.index.array) : null,
  }));
  const folder = out + "/" + key;
  await mkdir(folder, { recursive: true });
  await writeFile(
    folder + "/planes.json",
    JSON.stringify({ key, name, frame: [x, z, yaw, base], shapes, parts }),
  );
  console.log(
    key,
    parts.length,
    shapes.map((s) => s.kind),
  );
}
