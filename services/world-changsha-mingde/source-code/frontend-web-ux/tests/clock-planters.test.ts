import { expect, test } from "bun:test";
import {
  Color,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  PerspectiveCamera,
  Raycaster,
  Triangle,
  Vector3,
} from "three";
import { clockGalleryInterior } from "../src/clock-gallery";
import { clockGallery, galleryLevel } from "../src/clock-gallery-plan";
import { Builder, normalizedSolid, type Library } from "../src/kit";
import { surface } from "../src/navigation";
import { scultaSolids } from "../src/sculta-solids";

const geometry = scultaSolids(
  await Bun.file(new URL("../src/assets/architecture.glb", import.meta.url)).arrayBuffer(),
);
for (const [name, solid] of geometry) geometry.set(name, normalizedSolid(solid));
const materials = Object.fromEntries(
  ["plain", "brick", "clear", "glass", "stone", "lantern", "bronze", "lacquer"].map((name) => [
    name,
    new MeshLambertMaterial({ name }),
  ]),
);

function plinthDistance(matrix: Matrix4, foot: Vector3) {
  const { index, attributes } = geometry.get("column")!;
  const tri = new Triangle();
  const nearest = new Vector3();
  const atTop = foot.clone().setY(foot.y + 0.14);
  let distance = Infinity;
  for (let i = 0; i < index!.count; i += 3) {
    const vertices = [tri.a, tri.b, tri.c];
    vertices.forEach((vertex, j) =>
      vertex.fromBufferAttribute(attributes.position!, index!.getX(i + j)).applyMatrix4(matrix),
    );
    if (vertices.every((vertex) => Math.abs(vertex.y - atTop.y) < 1e-8))
      distance = Math.min(distance, tri.closestPointToPoint(atTop, nearest).distanceTo(atTop));
  }
  return distance;
}

function fernRadiusAtOrBelow(ferns: InstancedMesh, matrix: Matrix4, foot: Vector3, height: number) {
  const { position } = ferns.geometry.attributes;
  const a = new Vector3(),
    c = new Vector3(),
    crossing = new Vector3();
  let radius = 0;
  for (let i = 0; i < position!.count; i += 3) {
    for (let j = 0; j < 3; j++) {
      a.fromBufferAttribute(position!, i + j).applyMatrix4(matrix);
      c.fromBufferAttribute(position!, i + ((j + 1) % 3)).applyMatrix4(matrix);
      if (a.y <= height) radius = Math.max(radius, Math.hypot(a.x - foot.x, a.z - foot.z));
      if ((a.y - height) * (c.y - height) < 0) {
        crossing.copy(a).lerp(c, (height - a.y) / (c.y - a.y));
        radius = Math.max(radius, Math.hypot(crossing.x - foot.x, crossing.z - foot.z));
      }
    }
  }
  return radius;
}

for (const low of [true, false]) {
  test(`the clock gallery pots clear the plinth and expose distinct rims (${low ? "low" : "high"})`, () => {
    const builder = new Builder(
      { materials, geometry, indexFeatures: true } as unknown as Library,
      low,
    );
    clockGalleryInterior(builder);
    const stone = builder.items.get("column:" + materials.stone!.id)!;
    const plinth =
      stone.matrices[stone.colors.findIndex((color) => color.equals(new Color(0x7c7064)))]!;
    const blocks = builder.items.get("block:" + materials.plain!.id)!;
    expect(blocks.colors.filter((color) => color.equals(new Color(0xf2eee2)))).toHaveLength(44);
    const model = builder.build("钟楼");
    model.updateMatrixWorld(true);
    const pots = model.getObjectByName("乐诚堂 · 展廊花盆");
    const ferns = model.getObjectByName("乐诚堂 · 展廊盆栽");
    if (!(pots instanceof InstancedMesh) || !(ferns instanceof InstancedMesh))
      throw Error("Missing clock gallery planter geometry");
    expect(pots.count).toBe(22);
    expect(ferns.count).toBe(pots.count);
    for (const mesh of [pots, ferns]) expect(mesh.userData.ranges).toEqual([["clock", 0, 22]]);
    const eye = new Vector3(77.1, surface(77.1, -34) + 1.69, -34);
    const pitch = (6 * Math.PI) / 180;
    const camera = new PerspectiveCamera(57, 1280 / 720, 0.12, 1070);
    camera.position.copy(eye);
    camera.lookAt(eye.clone().add(new Vector3(-Math.cos(pitch), Math.sin(pitch), 0)));
    camera.updateMatrixWorld();
    const ray = new Raycaster();
    const matrix = new Matrix4();
    const visible = new Set<number>();
    const potVertices = pots.geometry.attributes.position!;
    const radii = Array.from({ length: potVertices.count }, (_, i) =>
      Math.hypot(potVertices.getX(i), potVertices.getZ(i)),
    );
    const rimRadius = Math.max(...radii);
    const rimHeight = Math.max(
      ...Array.from({ length: potVertices.count }, (_, i) => potVertices.getY(i)),
    );
    for (let i = 0; i < pots.count; i++) {
      pots.getMatrixAt(i, matrix);
      const foot = new Vector3().setFromMatrixPosition(matrix);
      const angle = (i * Math.PI) / 11;
      expect(foot.x).toBeCloseTo(clockGallery.bronzeX + 0.546 * Math.sin(angle), 5);
      expect(foot.z).toBeCloseTo(clockGallery.bronzeZ - 0.664 * Math.cos(angle), 5);
      expect(foot.y).toBeCloseTo(galleryLevel, 5);
      const clearance = plinthDistance(plinth, foot);
      expect(Number.isFinite(clearance)).toBeTrue();
      expect(clearance).toBeGreaterThan(rimRadius);
      ferns.getMatrixAt(i, matrix);
      expect(fernRadiusAtOrBelow(ferns, matrix, foot, foot.y + rimHeight)).toBeLessThan(0.035);

      // Check the first opaque surface from the unchanged C034-01 pose.
      for (let j = 0; j < 12; j++) {
        const azimuth = (j * Math.PI) / 6;
        const point = foot
          .clone()
          .add(new Vector3(0.072 * Math.cos(azimuth), rimHeight - 0.01, 0.072 * Math.sin(azimuth)));
        const clip = point.clone().project(camera);
        if (Math.abs(clip.x) > 1 || Math.abs(clip.y) > 1) continue;
        const sight = point.sub(eye);
        ray.far = sight.length() + 0.002;
        ray.set(eye, sight.normalize());
        const hit = ray.intersectObject(model, true)[0];
        if (hit?.object === pots && hit.instanceId === i) visible.add(i);
      }
    }
    expect(visible.size).toBeGreaterThanOrEqual(3);
  });
}
