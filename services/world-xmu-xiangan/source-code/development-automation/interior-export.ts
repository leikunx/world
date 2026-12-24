import { interior } from "../frontend-web-ux/interior";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { Mesh, InstancedMesh, Matrix4 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
globalThis.FileReader = class {
  async readAsArrayBuffer(blob: Blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
  async readAsDataURL(blob: Blob) {
    this.result =
      "data:" + blob.type + ";base64," + Buffer.from(await blob.arrayBuffer()).toString("base64");
    this.onloadend();
  }
} as any;
for (const id of ["library", "arena"] as const) {
  const { scene } = interior(id);
  for (const mesh of [...scene.children]) {
    if (!(mesh instanceof InstancedMesh)) continue;
    const parts = [];
    for (let i = 0; i < mesh.count; i++) {
      const matrix = new Matrix4();
      mesh.getMatrixAt(i, matrix);
      parts.push(mesh.geometry.clone().applyMatrix4(matrix));
    }
    const batch = new Mesh(mergeGeometries(parts), mesh.material);
    batch.name = id + "_" + mesh.material.color.getHexString();
    scene.remove(mesh);
    scene.add(batch);
  }
  const data = await new GLTFExporter().parseAsync(scene, { binary: true });
  await Bun.write(Bun.argv[2] + "/" + id + "-rooms.glb", data as ArrayBuffer);
}
