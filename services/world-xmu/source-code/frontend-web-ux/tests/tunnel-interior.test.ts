import { expect, test } from "bun:test";
import { InstancedMesh, Matrix4, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { boreLength, borePoint } from "../src/pages/home/mural-space";
import { noise } from "../src/pages/home/noise";
import { tunnelYaw } from "../src/pages/home/relief";
import { tunnelFittings } from "../src/pages/home/tunnel-fittings";
import { tunnelEquipment, tunnelVaultMaterial } from "../src/pages/home/tunnel-interior";

const pitch = boreLength / 186;

function model(high: boolean) {
  const scene = new Scene();
  const game = new Game();
  const c = new Campus(scene, game, high);
  const [x, y, z] = borePoint(boreLength / 2, 0, 0);
  c.place(x, z, tunnelYaw);
  c.base = y;
  c.lot = "芙蓉隧道";
  return { c, scene, game };
}

for (const high of [false, true]) {
  test(`the new tunnel fittings stay overhead or behind the old curb line, high=${high}`, () => {
    const { c, scene, game } = model(high);
    tunnelEquipment(c, boreLength, pitch);
    const [group] = scene.children;
    const [lamp, rack, pipe, curb] = group!.children as InstancedMesh[];
    expect(group!.children).toHaveLength(4);
    expect([lamp!.count, rack!.count, pipe!.count, curb!.count]).toEqual([186, 560, 3, 2]);
    expect(game.obstacles).toHaveLength(0);
    expect(game.walks).toBeUndefined();
    const matrix = new Matrix4();
    const point = new Vector3();
    for (const index of [0, 17, 52, 58, 92, 129, 185]) {
      lamp!.getMatrixAt(index, matrix);
      point.setFromMatrixPosition(matrix);
      expect(point.x).toBeCloseTo(-boreLength / 2 + (index + 0.5) * pitch, 3);
      expect(point.y).toBeCloseTo(4.214, 5);
      expect(point.z).toBe(0);
    }
    for (const mesh of [lamp!, rack!, pipe!]) {
      const box = mesh.boundingBox!;
      expect(box.min.y).toBeGreaterThanOrEqual(4.18);
      expect(box.max.y).toBeLessThan(4.71);
      expect(Math.max(-box.min.z, box.max.z)).toBeLessThan(1);
      expect(Math.max(-box.min.x, box.max.x)).toBeLessThan(boreLength / 2);
    }
    const kerb = curb!.geometry;
    kerb.computeBoundingBox();
    for (let i = 0; i < curb!.count; i++) {
      curb!.getMatrixAt(i, matrix);
      const box = kerb.boundingBox!.clone().applyMatrix4(matrix);
      expect(Math.min(Math.abs(box.min.z), Math.abs(box.max.z))).toBeGreaterThan(3.44);
      expect(box.max.y).toBeLessThan(0.16);
    }
    const triangles = group!.children.reduce((sum, object) => {
      const mesh = object as InstancedMesh;
      return sum + (mesh.geometry.index!.count / 3) * mesh.count;
    }, 0);
    expect(triangles).toBeLessThan(9_200);
  });
}

test("opening survey and source recording do not collect the runtime lining", () => {
  for (const mode of ["recordLot", "localSurvey"]) {
    const { c, scene } = model(false);
    scene.userData[mode] = true;
    tunnelEquipment(c, boreLength, pitch);
    expect(scene.children).toHaveLength(0);
    expect(c.bins.size).toBe(0);
  }
  const material = tunnelVaultMaterial(boreLength, pitch);
  expect(material.uniforms.grain!.value).toBe(noise);
  expect(material.uniforms.halfLength!.value).toBe(boreLength / 2);
  expect(material.uniforms.pitch!.value).toBe(pitch);
});

test("the existing black gate, collar and speed crossing keep their original batches", () => {
  const fitted = tunnelFittings();
  expect(fitted.children.map((mesh) => [mesh.name, (mesh as InstancedMesh).count])).toEqual([
    ["西口黑门与拱肋", 163],
    ["减速带与箭头", 12],
  ]);
});
