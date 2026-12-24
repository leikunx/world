import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function linJican(model: T.Group) {
  for (const mesh of [...model.children])
    if (mesh.name.startsWith("XA06_Lin_Jican")) model.remove(mesh);
  const parts = new Map<string, T.BufferGeometry[]>();
  function add(c: string, g: T.BufferGeometry) {
    if (!parts.has(c)) parts.set(c, []);
    parts.get(c)!.push(g);
  }
  function box(c: string, x: number, z: number, w: number, d: number, y: number, h: number) {
    add(c, new T.BoxGeometry(w, h, d).translate(x, y + h / 2, z));
  }
  const stone = "eeeae1",
    tile = "a84731",
    glass = "526875";
  const base = (c: string, x: number, z: number, w: number, d: number, y: number, h: number) =>
    box(c, 358 + x, -311 + z, w, d, y, h);
  base("d1cabe", 0, 0, 39, 102, 0, 0.38);
  base("d1cabe", 0, 51.35, 14, 0.7, 0, 0.19);
  base(stone, 0, -35.75, 18, 28.5, 0.38, 9.9);
  base(stone, 0, 4.75, 18, 38.5, 0.38, 9.9);
  base("f4ebdc", 0, -18, 18, 7, 4.78, 5.5);
  for (const x of [-19.85, 19.85]) base("d1cabe", x, -18, 0.7, 6, 0, 0.19);
  for (const x of [-14, 14]) {
    for (const z of [-36, 0]) {
      base(stone, x, z, 11, 29, 0.38, 11.8);
      for (const s of [-1, 1]) {
        add(
          tile,
          new T.BoxGeometry(8.5, 0.38, 31)
            .rotateZ(-s * Math.atan2(5.25, 6.6))
            .translate(358 + x + s * 3.3, 14.875, z - 311),
        );
        base(stone, x + s * 6.35, z, 0.48, 31, 11.95, 0.42);
        base(stone, x, z + s * 14.45, 1.5, 0.65, 12, 6.9);
        const g = new T.BufferGeometry();
        g.setAttribute(
          "position",
          new T.Float32BufferAttribute([-6.6, 0, 0, 6.6, 0, 0, 0, 5.25, 0], 3),
        );
        g.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
        g.setIndex(s === 1 ? [0, 1, 2] : [2, 1, 0]);
        g.computeVertexNormals();
        add(glass, g.translate(358 + x, 12.18, z - 311 + s * 14.5));
      }
      base(stone, x, z, 1.18, 29, 17.45, 0.54);
    }
    // Only the elevated connector spans the transverse passage.
    base("f4ebdc", x, -18, 9.6, 7, 4.78, 0.32);
    base("506c7e", x, -18, 9, 7, 5.1, 4.2);
    base("f4ebdc", x, -18, 9.6, 7, 9.3, 0.32);
  }
  for (const z of [-42, -30, -6, 6])
    for (const x of [-5, 5])
      add("86a6b5", new T.CylinderGeometry(2, 2, 0.62, 24).translate(358 + x, 10.59, z - 311));
  base("7799ab", 0, -18, 13, 10, 10.28, 1.4);
  // The curved hall opens toward the lake. The radial centre is on the east edge.
  function fan(c: string, r: number, R: number, y: number, Y: number, h: number) {
    const p: number[] = [],
      uv: number[] = [],
      idx: number[] = [];
    for (let i = 0; i <= 36; i++) {
      const a = (i * Math.PI) / 72;
      for (const [radius, height] of [
        [r, y],
        [R, Y],
        [R, Y + h],
        [r, y + h],
      ]) {
        p.push(375 - radius * Math.cos(a), height, -296 + radius * Math.sin(a));
        uv.push(i / 36, radius / R);
      }
      if (i === 36) continue;
      for (let k = 0; k < 4; k++) {
        const u = i * 4 + k,
          v = i * 4 + ((k + 1) % 4);
        idx.push(u, u + 4, v + 4, u, v + 4, v);
      }
    }
    idx.push(0, 1, 2, 0, 2, 3, 144, 146, 145, 144, 147, 146);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(c, g);
  }
  fan(glass, 0.08, 33, 0.38, 0.38, 9.35);
  fan(tile, 6, 35, 15, 9.8, 0.48);
  base(stone, 14, 18, 7, 7, 0.38, 14.3);
  const drum = new T.CylinderGeometry(1, 1, 1, 40);
  const p = drum.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = p.getZ(i);
    p.setXYZ(i, 341 + p.getX(i) * 5, p.getY(i) > 0 ? 17 - 2 * v : 0.38, -289.5 + 6 * v);
  }
  drum.computeVertexNormals();
  add("963e35", drum);
  const skylight = new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
  const q = skylight.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const v = q.getZ(i);
    q.setXYZ(i, 341 + q.getX(i) * 5, 17.025 - 2 * v, -289.5 + 6 * v);
  }
  skylight.computeVertexNormals();
  add("557788", skylight);
  base("f4ebdc", 0, 48, 14, 7, 5.5, 0.55);
  for (const x of [-6, 6]) base(stone, x, 50, 0.65, 0.65, 0, 5.5);
  base("263844", 0, 46.25, 5, 0.38, 0.38, 3.6);
  for (const x of [-2.5, 0, 2.5]) base(stone, x, 46.49, 0.1, 0.15, 0.38, 3.6);
  for (const [c, geos] of parts) {
    const mesh = new T.Mesh(
      mergeGeometries(geos),
      new T.MeshStandardMaterial({ color: "#" + c, name: c }),
    );
    mesh.name = "XA06_Lin_Jican_" + c;
    mesh.userData.visualProxy = c === "f4ebdc" || c === "506c7e" || c === "7799ab";
    mesh.castShadow = mesh.receiveShadow = true;
    model.add(mesh);
  }
}
