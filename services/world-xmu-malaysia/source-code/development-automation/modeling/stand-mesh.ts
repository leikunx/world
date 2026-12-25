// 051. Retain the part instances for an editable Blender study of the
// components used on the field. No textures or camera references are read.
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Matrix4 } from "three";
import { Model } from "../../frontend-web-ux/src/kit";
import { editableParts } from "./mesh-parts";
import { stand } from "../../frontend-web-ux/src/athletics";
import { grandstand } from "../../frontend-web-ux/src/sports";
import assert from "node:assert/strict";
const file = process.argv[2];
assert(file, "Expected a new file outside the client");
const model = new Model();
grandstand(model);
const local = new Matrix4().makeRotationY(stand.yaw).setPosition(stand.x, 0, stand.z).invert();
// Turn the lawn-facing direction into Blender -Y. Viewer right is -X
// in the stand frame. Both changes together preserve winding.
const space = new Matrix4().set(-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1).multiply(local);
const { solids, triangles, meshes } = editableParts(model, space);
await writeFile(resolve(file), JSON.stringify({ id: "051", stand, solids, triangles, meshes }), {
  flag: "wx",
});
console.log("051", solids, triangles, meshes.length);
