import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Campus } from "../src/pages/home/campus";
import { campusGates } from "../src/pages/home/campus-gates";
import { gateDetails } from "../src/pages/home/danan-details";
import { entrances } from "../src/pages/home/entrances";
import { Game } from "../src/pages/home/game";
import { baichengWings, qunxianCourt } from "../src/pages/home/gate-courts";
import { gatePoint, gates } from "../src/pages/home/gates";
import { historic } from "../src/pages/home/historic";
import { installLandmark } from "../src/pages/home/landmark-models";
import { terrainHeight } from "../src/pages/home/relief";
import type { SignOutline } from "../src/pages/home/signs";

function courts() {
  const c = new Campus(new T.Scene(), new Game());
  c.lot = "大南校门";
  entrances(c);
  campusGates(c);
  gateDetails(c);
  c.lot = "群贤楼群 · 156122784";
  historic(c);
  return c;
}
const frame = (id: string) =>
  id === "luxun" ? { x: -977, z: -250, yaw: -0.437 } : gates.find((g) => g.id === id)!;

for (const [id, label, u, v, y, w, h, d] of [
  ["danan", "Danan", 0, 0.994, 11.13, 4.98, 1.16, 0.058],
  ["qunxian", "Qunxian", 0, 1.718, 7.075, 5.52, 1.21, 0.095],
  ["south", "South", 0, 12.274, 1.239, 5.22, 0.775, 0.056],
  ["baicheng", "Baicheng", 0, 2.048, 12.66, 5.5, 0.693, 0.042],
  ["luxun", "Luxun", 57.72, 0.318, 5.29, 5.57, 1.395, 0.043],
] as const) {
  test(
    label + " uses its own relief, matched to the projected brushwork and the correct face",
    async () => {
      const c = courts(),
        anchor = frame(id),
        p = gatePoint(anchor, u, v);
      const signs = c.scene.getObjectsByProperty("name", label);
      expect(signs).toHaveLength(1);
      const mesh = signs[0] as T.Mesh;
      expect(mesh.position.x).toBeCloseTo(p.x, 4);
      expect(mesh.position.z).toBeCloseTo(p.z, 4);
      expect(mesh.position.y).toBeCloseTo(y + terrainHeight(p.x, p.z), 1);
      expect(mesh.rotation.y).toBeCloseTo(anchor.yaw, 6);
      expect(mesh.material).toBeInstanceOf(T.MeshBasicMaterial);
      const plane = mesh.geometry as T.PlaneGeometry;
      expect([plane.parameters.width, plane.parameters.height]).toEqual([w, h]);
      const archive = Bun.file(new URL("../public/assets/" + id + "-plaque.glb", import.meta.url));
      expect(archive.size).toBeLessThan(100_000);
      mesh.updateMatrixWorld(true);
      const before = mesh.matrixWorld.clone();
      const bytes = await archive.arrayBuffer();
      await installLandmark(c.scene, id + "-plaque", bytes);
      mesh.updateMatrixWorld(true);
      expect(before.equals(mesh.matrixWorld)).toBe(true);
      expect(mesh.material).toBeInstanceOf(T.MeshPhongMaterial);
      const field: SignOutline = await Bun.file(
        new URL("../../../data/survey/inscriptions/" + label + ".json", import.meta.url),
      ).json();
      // Compare every vertex of the signed rings. The area check also
      // catches reversed caps and filled counters despite identical outlines.
      const [sw, sh] = field.size as [number, number];
      const loops = field.rings.map((r) =>
        r.map(([x, y]) => new T.Vector2(w * (x! / sw - 0.5), h * (0.5 - y! / sh))),
      );
      const ink = Math.abs(loops.reduce((acc, r) => acc + T.ShapeUtils.area(r), 0));
      const geo = mesh.geometry,
        pos = geo.attributes.position!;
      geo.computeBoundingBox();
      expect(geo.boundingBox!.min.z).toBeCloseTo(0, 5);
      expect(geo.boundingBox!.max.z).toBeCloseTo(d, 5);
      const face: T.Vector2[] = [];
      const back: T.Vector2[] = [];
      for (let i = 0; i < pos.count; i++) {
        const vertex = new T.Vector2(pos.getX(i), pos.getY(i));
        if (pos.getZ(i) > d * 0.99) face.push(vertex);
        else if (pos.getZ(i) < d * 0.01) back.push(vertex);
      }
      const outline = loops.flat();
      expect(outline.length).toBeGreaterThan(150);
      for (const v of outline) {
        expect(face.some((q) => v.distanceToSquared(q) < 1e-10)).toBe(true);
        expect(back.some((q) => v.distanceToSquared(q) < 1e-10)).toBe(true);
      }
      const at = (i: number) => new T.Vector3().fromBufferAttribute(pos, geo.index!.getX(i));
      let area = 0;
      let backArea = 0;
      for (let i = 0; i < geo.index!.count; i += 3) {
        const tri = new T.Triangle(at(i), at(i + 1), at(i + 2));
        const normal = tri.getNormal(new T.Vector3()).z;
        if (tri.a.z > 0.99 * d && normal > 0.999) area += tri.getArea();
        if (tri.a.z < 0.01 * d && normal < -0.999) backArea += tri.getArea();
      }
      expect(area / ink).toBeCloseTo(1, 4);
      expect(backArea / ink).toBeCloseTo(1, 4);
      if (id === "qunxian") {
        const { scene: source } = await new GLTFLoader().parseAsync(bytes, "");
        const original = source.getObjectByName(label) as T.Mesh;
        original.updateMatrixWorld(true);
        expect(original.matrixWorld.equals(new T.Matrix4())).toBe(true);
        original.geometry.computeBoundingBox();
        const archived = original.geometry.boundingBox!;
        expect(archived.min.x).toBeCloseTo(-2.731392, 5);
        expect(archived.max.x).toBeCloseTo(2.768082, 5);
        expect(archived.min.y).toBeCloseTo(-0.514706, 5);
        expect(archived.max.y).toBeCloseTo(0.576471, 5);

        const traced = new T.Box2().setFromPoints(outline);
        const installed = geo.boundingBox!;
        for (const [x, actualX] of [
          [traced.min.x, installed.min.x],
          [traced.max.x, installed.max.x],
        ] as const) {
          for (const [y, actualY] of [
            [traced.min.y, installed.min.y],
            [traced.max.y, installed.max.y],
          ] as const) {
            const fallback = new T.Vector3(x, y, 0).applyMatrix4(before);
            const relief = mesh.localToWorld(new T.Vector3(actualX, actualY, 0));
            expect(fallback.distanceTo(relief)).toBeLessThan(1e-5);
          }
        }
        // The two nearly frontal photos put the actual ink at 18.8–19.3%.
        const fraction = (installed.max.x - installed.min.x) / 27.86;
        expect(fraction).toBeGreaterThanOrEqual(0.188);
        expect(fraction).toBeLessThanOrEqual(0.193);
      }
      if (id === "luxun") {
        const mark = face.filter((v) => v.x > 1.98);
        expect(mark.length).toBeGreaterThan(65);
        expect(
          Math.max(...mark.map((v) => v.y)) - Math.min(...mark.map((v) => v.y)),
        ).toBeGreaterThan(0.6);
      }
    },
  );
}

test("the railings have contact and both Baicheng pavilions leave a through passage", () => {
  const { game } = courts();
  const hit = (id: string, x: number, z: number) => {
    const point = gatePoint(frame(id), x, z);
    return game.solid(point.x, point.z, 0.34);
  };
  for (const s of [-1, 1]) {
    expect(hit("baicheng", 13.74 * s, 0)).toBe(true);
    expect(hit("baicheng", 5 * s, 0)).toBe(true);
    expect(hit("qunxian", s * 2.51, 6.1)).toBe(true);
    expect(hit("qunxian", s * 10.62, 31.89 - s * 10.62 * 0.209)).toBe(true);
    expect(hit("danan", s * 3.2, 3.18)).toBe(true);
    for (let i = -28; i <= 28; i++) {
      expect(hit("baicheng", s * 8.66, i / 4)).toBe(false);
      expect(hit("baicheng", 0, i / 4)).toBe(false);
      expect(hit("danan", 0, i / 4)).toBe(false);
      expect(hit("qunxian", 0, i / 4)).toBe(false);
    }
  }
});

test("the palms flank the museum without obstructing its front view or walkway", () => {
  const c = courts();
  const hit = (x: number, z: number) => {
    const p = gatePoint(frame("luxun"), x, z);
    return c.game.solid(p.x, p.z, 0.34);
  };
  expect(hit(52.23, 2.46)).toBe(true);
  expect(hit(63.26, 2.71)).toBe(true);
  for (let x = 55.0; x <= 60.5; x += 0.25)
    for (let z = 0.75; z <= 10; z += 0.25) expect(hit(x, z)).toBe(false);
  const plate = c.scene.getObjectByName("Luxun")!;
  const camera = gatePoint(frame("luxun"), 57.72 - 4.35, 6.12);
  const eye = new T.Vector3(camera.x, terrainHeight(camera.x, camera.z) + 1.56, camera.z);
  plate.updateMatrixWorld();
  for (const x of [-2.2, -1.3, 0, 1.35, 2.2]) {
    const target = plate.localToWorld(new T.Vector3(x, 0, 0));
    const ray = new T.Raycaster(
      eye,
      target.clone().sub(eye).normalize(),
      0,
      eye.distanceTo(target) - 0.05,
    );
    for (const [shape, instances] of c.bins) {
      if (!shape.getAttribute("color")) continue;
      const mesh = new T.Mesh(shape, new T.MeshBasicMaterial({ side: T.DoubleSide }));
      mesh.matrixAutoUpdate = false;
      for (const { matrix } of instances) {
        const base = new T.Vector3().setFromMatrixPosition(matrix);
        if (base.distanceTo(plate.position) > 9) continue;
        mesh.matrixWorld.copy(matrix);
        expect(ray.intersectObject(mesh, false)).toHaveLength(0);
      }
      mesh.material.dispose();
    }
  }
});

test("the two local gate lights never replace the shared campus window material", () => {
  const lamps = new Set<T.Material>();
  for (const draw of [qunxianCourt, baichengWings]) {
    const c = new Campus(new T.Scene(), new Game());
    const plain = c.block;
    draw(c);
    expect(c.block).toBe(plain);
    expect(plain.userData.finish).toBeUndefined();
    for (const shape of c.bins.keys()) {
      if (shape instanceof T.BoxGeometry && shape.userData.finish) lamps.add(shape.userData.finish);
    }
  }
  expect(lamps.size).toBe(2);
});
