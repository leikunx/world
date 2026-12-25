import { writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { Matrix4 } from "three";
import { blocks } from "../../frontend-web-ux/src/survey";
import { Model } from "../../frontend-web-ux/src/kit";
import { wingArcade } from "../../frontend-web-ux/src/academic";
import { editableParts } from "./mesh-parts";

const folder = process.argv[2];
assert(folder, "Provide a new export directory outside the client");
await mkdir(folder);
const frames = blocks.map(({ front, id, width }, i) => ({
  front,
  id,
  width,
  place: String(14 + i).padStart(3, "0"),
}));
await writeFile(resolve(folder, "frames.json"), JSON.stringify(frames, null, 2) + "\n", {
  flag: "wx",
});
// In each local frame +X is the viewer's right, +Z faces the lawn.
// Rotating that frame onto Blender -Y preserves outward normals.
const space = new Matrix4().makeRotationX(Math.PI / 2);
for (const frame of frames) {
  const model = new Model();
  wingArcade(model, frame.width, true, true);
  const result = editableParts(model, space);
  assert(result.meshes.every((row) => row.instanced));
  await writeFile(resolve(folder, frame.place + ".json"), JSON.stringify({ frame, ...result }), {
    flag: "wx",
  });
  console.log(frame.place, frame.id, result.solids, result.triangles);
}
