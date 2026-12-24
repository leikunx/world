// The standalone campus file omits moving gates and off-site streets.
// Reproduce the existing game in its fully open pose, in the survey's north-up frame.
import * as T from "three";
import { Builder } from "../../frontend-web-ux/src/kit.ts";
import { avenue, walls } from "../../frontend-web-ux/src/grounds.ts";
import { southAssembly } from "../../frontend-web-ux/src/south-door-model.ts";
import { theta } from "../../frontend-web-ux/src/site.ts";
import { solidParts } from "../parts.ts";

export function siteFixtures(lib) {
  const north = new T.Matrix4().makeRotationY(-theta);
  const components = [];
  for (const [zone, make] of [
    ["approach", avenue],
    ["perimeter", walls],
  ]) {
    const b = new Builder(lib, false);
    make(b);
    components.push(...solidParts(b, north, zone));
  }
  const names = new Map(Array.from(lib.geometry, ([key, geo]) => [geo, key]));
  const gate = southAssembly(lib, false);
  gate.pose(1);
  gate.root.updateMatrixWorld(true);
  gate.root.traverse((mesh) => {
    if (!mesh.isInstancedMesh) return;
    const shape = names.get(mesh.geometry);
    if (!shape) throw Error("Unknown gate component");
    const part = { shape, mat: mesh.material, matrices: [], colors: [] };
    for (let i = 0; i < mesh.count; i++) {
      const m = new T.Matrix4(),
        tint = new T.Color();
      mesh.getMatrixAt(i, m);
      mesh.getColorAt(i, tint);
      part.matrices.push(m.premultiply(mesh.matrixWorld));
      part.colors.push(tint);
    }
    components.push(...solidParts({ items: new Map([[shape, part]]) }, north, "southGate"));
  });
  return components;
}
