import { InstancedMesh, MeshBasicMaterial } from "three";
import { roofMap } from "../src/pages/home/blender-buildings";
import type { Campus } from "../src/pages/home/campus";

export function registerArtsRoofs(campus: Campus) {
  const roofs = roofMap();
  const material = new MeshBasicMaterial();
  for (const [shape, items] of campus.bins) {
    const roof = items.filter((item) => item.rooftop);
    if (!roof.length) continue;
    const mesh = new InstancedMesh(shape, material, roof.length);
    roof.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
    roofs.index(mesh);
  }
  campus.game.roofHeight = roofs.height;
  campus.game.roofSurface = roofs.surfaces.height;
  return roofs;
}
