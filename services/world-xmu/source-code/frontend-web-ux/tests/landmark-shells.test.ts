import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { hallDetails } from "../src/pages/home/hall-details";
import { auditorium, studentCentre } from "../src/pages/home/hall-shell";
import { plaza, wing } from "../src/pages/home/ziqin-frame";

const audit = new URL("../../../not-code/建模/建南与自钦/", import.meta.url);
const read = (path: string) => Bun.file(new URL(path, audit)).json();

for (const [site, name, plan] of [
  ["020-建南大会堂", "jiannan-hall", auditorium],
  ["048-自钦楼", "ziqin-centre", studentCentre],
] as const) {
  test(site + " · same five cameras, Blender bounds, normals and web anchor", async () => {
    const folder = site + "/";
    const info = (await read(folder + "exports.json"))[name];
    const white = await read(folder + "white/views.json"),
      detail = await read(folder + "detail/views.json");
    for (const key of ["center", "yaw", "size", "ortho_scale", "metres_per_unit", "views"])
      expect(white[key]).toEqual(detail[key]);
    expect(Object.keys(white.views).sort()).toEqual(["back", "front", "left", "right", "top"]);
    const bytes = await Bun.file(
      new URL("../public/assets/" + name + ".glb", import.meta.url),
    ).arrayBuffer();
    expect(bytes.byteLength).toBe(info.bytes);
    expect(new Bun.CryptoHasher("sha256").update(bytes).digest("hex")).toBe(info.sha256);
    const { scene } = await new GLTFLoader().parseAsync(bytes, "");
    expect(scene.children.length).toEqual(info.meshes);
    let triangles = 0;
    scene.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      const g = obj.geometry;
      triangles += g.index.count / 3;
      const normals = g.getAttribute("normal");
      expect(normals.count).toBe(g.getAttribute("color").count);
      expect(normals.count).toBe(g.getAttribute("position").count);
      let error = 0;
      for (let i = 0; i < normals.count; i++)
        error = Math.max(
          error,
          Math.abs(1 - Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i))),
        );
      expect(error).toBeLessThan(0.001);
    });
    expect(triangles).toBe(info.triangles);
    const box = new T.Box3().setFromObject(scene, true);
    for (const [point, reference] of [
      [box.min, [info.min[0], info.min[2], -info.max[1]]],
      [box.max, [info.max[0], info.max[2], -info.min[1]]],
    ] as const)
      expect(point.distanceTo(new T.Vector3(...reference))).toBeLessThan(0.001);
    const root = hallDetails(scene, name);
    const [x, z, yaw, y] = plan.frame as [number, number, number, number];
    expect(root.position.toArray()).toEqual([x, y, z]);
    expect(root.rotation.y).toBe(yaw);
    if (name === "ziqin-centre") {
      expect([wing.x, wing.z, wing.yaw]).toEqual([x, z, yaw]);
      const door = root.localToWorld(new T.Vector3(10.1, 0, 7.3));
      expect(door.x).toBeCloseTo(plaza.x, 4);
      expect(door.z).toBeCloseTo(plaza.z, 4);
      for (const part of ["Glass_drum", "Ziqin_lettering", "Plaza_dedication"])
        expect(root.getObjectByName(part)).toBeInstanceOf(T.Mesh);
      return;
    }
    const chairs: T.InstancedMesh[] = [];
    root.traverse((obj) => {
      if (obj instanceof T.InstancedMesh && obj.name.startsWith("Walnut ")) chairs.push(obj);
    });
    expect(chairs.reduce((s, o) => s + o.count, 0)).toBe(3130);
    for (const part of ["Gallery_benches", "Maple_boards", "House_lights", "Stage_blackout"])
      expect(root.getObjectByName(part)).toBeInstanceOf(T.Mesh);
    // Ignore the frame and the black backing. Measure the actual lit area on
    // the innermost face of the movable LED screen, not the total backdrop.
    const display = (root.getObjectByName("Stage_blackout") as T.Mesh).geometry.getAttribute(
      "position",
    );
    const screen = new T.Box3();
    const sides = [new T.Box3(), new T.Box3()];
    for (let i = 0; i < display.count; i++) {
      const p = new T.Vector3().fromBufferAttribute(display, i);
      if (Math.abs(p.z + 60.133) < 0.001) screen.expandByPoint(p);
      if (Math.abs(p.x) > 6 && Math.abs(p.x) < 11 && p.z < -59 && p.y > 2.9)
        sides[p.x < 0 ? 0 : 1]!.expandByPoint(p);
    }
    const size = screen.getSize(new T.Vector3());
    expect(size.x).toBeCloseTo(9, 3);
    expect(size.y).toBeCloseTo(5, 3);
    for (const side of sides) expect(side.getSize(new T.Vector3()).x).toBeGreaterThan(3);
  });
}
