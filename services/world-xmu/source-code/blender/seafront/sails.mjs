// XMU 342. Keep the two irregular OSM perimeters and their relative
// orientation. From the sea, A is on the left and further inland.
import { mkdir, writeFile } from "node:fs/promises";
import { Matrix4 } from "three";
import { map, span } from "../../frontend-web-ux/src/pages/home/geography";
import { terrainHeight } from "../../frontend-web-ux/src/pages/home/relief";
import { sails, facade } from "../../frontend-web-ux/src/pages/home/sail-profile";

const out = process.argv[2];
if (!out) throw Error("Supply a destination");
const cx = (sails[0].x + sails[1].x) / 2;
const cz = (sails[0].z + sails[1].z) / 2;
const q = (n) => Math.round(n * 1e6) / 1e6;
const parts = [],
  shapes = [];
for (const tower of sails) {
  const { id, x, z, h, p } = tower;
  const [, height, points] = map.buildings.find(([n]) => n === id);
  const anchor = span(points);
  if (
    height !== h ||
    anchor.x !== x ||
    anchor.z !== z ||
    JSON.stringify(points) !== JSON.stringify(p)
  )
    throw Error("Sail outline differs from map " + id);
  const name = id === 564921671 ? "B" : "A";
  const matrix = new Matrix4()
    .makeRotationX(Math.PI / 2)
    .multiply(new Matrix4().makeTranslation(x - cx, terrainHeight(x, z), z - cz));
  const { glass, transoms, mullions } = facade(tower);
  for (const [tag, geom, major, paint] of [
    ["Curved glazing", glass, true, "285575"],
    ["Floor reveals", transoms, false, "9dc5d7"],
    ["Silver fins", mullions, false, "e3edf2"],
  ]) {
    parts.push([name + " · " + tag, shapes.length, major, paint, matrix.elements.map(q)]);
    shapes.push({
      kind: "Sail",
      vertices: Array.from(geom.getAttribute("position").array, q),
      index: Array.from(geom.index.array),
    });
  }
}
const key = "sails";
const data = { key, name: "342-世茂双子塔", frame: [q(cx), q(cz), 0, 0], parts, shapes };
await mkdir(out + "/" + key, { recursive: true });
await writeFile(out + "/" + key + "/planes.json", JSON.stringify(data), { flag: "wx" });
console.log(key, parts.length, data.frame);
