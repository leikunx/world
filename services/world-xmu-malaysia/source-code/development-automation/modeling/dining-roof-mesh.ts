import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Matrix4 } from "three";
import { d6, d6Entrance } from "../../frontend-web-ux/src/survey";
import { Model } from "../../frontend-web-ux/src/kit";
import { diningRoof } from "../../frontend-web-ux/src/residences";
import { editableParts } from "./mesh-parts";

const folder = process.argv[2];
assert(folder, "Provide a new output directory");
await mkdir(folder);
const frame = { place: "007", id: "D6", base: d6, front: d6Entrance };
await writeFile(resolve(folder, "frames.json"), JSON.stringify([frame], null, 2) + "\n", {
  flag: "wx",
});
// The local +X side of the survey faces the car park. Blender +Y is
// the rear of the study, and X follows the cross canopy to viewer right.
const space = new Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);
const model = new Model();
diningRoof(model);
const result = editableParts(model, space);
assert(result.meshes.every((row) => row.instanced));
await writeFile(resolve(folder, "007.json"), JSON.stringify({ frame, ...result }), { flag: "wx" });
console.log(frame.place, frame.id, result.solids, result.triangles);
