// Measure actual WebGL instance transforms, not the coordinates used to
// build them. Matching a projection does not establish survey accuracy.
import * as T from "three";
import ref from "../../../test/实景增补/2012西南健身区.json";

export function fitnessProjection(scene, camera) {
  const objects = [];
  const color = new T.Color();
  scene.traverseVisible((mesh) => {
    if (!mesh.isInstancedMesh || !mesh.name.startsWith("田径场与怀求体育馆 · ")) return;
    for (let i = 0; i < mesh.count; i++) {
      const m = new T.Matrix4();
      mesh.getMatrixAt(i, m);
      m.premultiply(mesh.matrixWorld);
      const [x, y, z] = new T.Vector3().setFromMatrixPosition(m).toArray();
      if (x < -140 || x > -128 || z < 26 || z > 34) continue;
      mesh.getColorAt(i, color);
      const [w, h, d] = new T.Vector3().setFromMatrixScale(m).toArray();
      objects.push({ x, y, z, w, h, d, tint: color.getHex(), m });
    }
  });
  const all = (tint, filter = () => true) => objects.filter((o) => o.tint === tint && filter(o));
  const one = (tint, filter) => {
    const group = all(tint, filter);
    if (group.length !== 1)
      throw Error("Ambiguous survey mark " + tint.toString(16) + ": " + group.length);
    return group[0];
  };
  const v = 0x7354aa;
  const tree = one(0xaf7c63, (o) => o.z < 30);
  const pillar = one(v, (o) => o.h > 2 && o.w > 0.18);
  const cap = one(0x433458, (o) => o.w > 0.5 && o.y > 2.7);
  const seats = all(0xe5d5a6, (o) => o.w > 0.36 && o.w < 0.4 && o.h < 0.07).sort(
    (a, b) => b.x - a.x,
  );
  const high = all(v, (o) => o.m.elements[5] > 2.2 && o.w < 0.14).sort((a, b) => a.z - b.z);
  const crossbars = all(0x2ba6ad, (o) => o.h > 1.8);
  const rails = all(v, (o) => o.h > 2 && Math.abs(o.m.elements[5]) < 0.001).sort(
    (a, b) => a.z - b.z,
  );
  const treads = all(0xb1b1a5).sort((a, b) => a.y - b.y);
  if (
    seats.length !== 2 ||
    high.length !== 2 ||
    rails.length !== 2 ||
    crossbars.length !== 2 ||
    treads.length !== 3
  )
    throw Error(
      "Missing step or equipment at the registered 2012 view " +
        [seats, high, rails, crossbars, treads].map((a) => a.length),
    );
  const p = (item, x = 0, y = 0, z = 0) => new T.Vector3(x, y, z).applyMatrix4(item.m);
  const points = [
    p(tree, 0, -0.5),
    p(high[0], 0, 0.5),
    p(high[1], 0, 0.5),
    p(cap, 0, 0.5),
    p(pillar, 0, -0.5),
    ...seats.map((o) => p(o, 0, -0.5)),
    p(rails[0], 0, -0.5),
    p(treads[2], 0.447, 0.5, -0.5),
    p(treads[0], 0.35, -0.5, -0.5),
  ];
  const [w, h] = ref.相机.分辨率;
  return ref.相机.锚点.map(([name, u, v], index) => {
    const { x, y } = points[index].project(camera);
    const observed = [((1 + x) * w) / 2, ((1 - y) * h) / 2];
    const error = Math.hypot(observed[0] - u, observed[1] - v);
    if (!(error <= ref.相机.误差上限像素)) throw Error("Y12 " + name + " error " + error);
    return { name, reference: [u, v], observed, error };
  });
}
