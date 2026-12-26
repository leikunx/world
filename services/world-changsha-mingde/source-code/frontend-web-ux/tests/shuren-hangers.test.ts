import { expect, test } from "bun:test";
import { Box3, InstancedMesh, Matrix4, MeshLambertMaterial, Raycaster, Vector3 } from "three";
import { earlyBend } from "../src/edition";
import { classroom } from "../src/architecture";
import { Builder, type Library } from "../src/kit";
import { surface } from "../src/navigation";
import { pendantZ } from "../src/shuren-plan";
import { wings } from "../src/site";
import cameras from "../../../test/dataset/005-四箴堂/02-标准视图/现状机位.json";

for (const low of [false, true]) {
  const detail = low ? "low" : "high";
  const name = earlyBend
    ? "the north entrance has two pierced cloud hangers"
    : "the current entrance omits the clock porch pendants";
  test(`${name} (${detail} detail)`, () => {
    const finishes = [
      "plain",
      "brick",
      "clear",
      "glass",
      "paving",
      "path",
      "stone",
      "lantern",
      "roof",
      "floor",
      "gallery",
      "shadow",
    ];
    const materials = Object.fromEntries(
      finishes.map((name) => [name, new MeshLambertMaterial({ name })]),
    );
    const b = new Builder({ materials } as unknown as Library, low);
    const wingIndex = wings.findIndex(([name]) => name === "四箴堂");
    classroom(b, wings[wingIndex]!, wingIndex);

    const hangers = b.root.getObjectByName("四箴堂 · 竖联卷云挂件");
    if (!earlyBend) {
      expect(hangers).toBeUndefined();
      return;
    }
    if (!(hangers instanceof InstancedMesh)) throw Error("missing the pair of hangers");
    expect(hangers.count).toBe(2);
    hangers.geometry.computeBoundingBox();
    const blocks = [...b.items.values()].flatMap((part) =>
      part.shape === "block" ? part.matrices : [],
    );
    const boards = blocks.filter(
      ({ elements: m }) => Math.abs(m[14]! - pendantZ) < 1e-6 && m[5]! > 2,
    );
    expect(boards).toHaveLength(2);
    const blockers = blocks.map((m) => ({ world: m, local: m.clone().invert() }));
    const unitBox = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
    const instance = new Matrix4();
    const north = new Vector3(0, 0, 1);

    for (const [i, { elements: board }] of boards.entries()) {
      hangers.getMatrixAt(i, instance);
      const pos = new Vector3().setFromMatrixPosition(instance);
      const box = hangers.geometry.boundingBox!.clone().applyMatrix4(instance);
      const top = board[13]! + board[5]! / 2;
      const widthRatio = (box.max.x - box.min.x) / board[0]!;
      expect(pos.x).toBeCloseTo(board[12]!, 5);
      expect(box.min.y).toBeLessThan(top);
      expect(box.max.y - top).toBeGreaterThan(0.07);
      expect(box.max.y - top).toBeLessThan(0.11);
      expect(widthRatio).toBeGreaterThan(0.31);
      expect(widthRatio).toBeLessThan(0.41);

      for (const dx of [-0.065, 0, 0.065]) {
        const cast = new Raycaster(new Vector3(pos.x + dx, pos.y + 0.022, pos.z - 1), north);
        expect(cast.intersectObject(hangers).length > 0).toBe(dx === 0);
      }
      for (const view of cameras.filter((c) => ["M005-02", "M005-03"].includes(c.编号))) {
        const [x, z] = view.站位XZ米 as [number, number];
        const eye = new Vector3(x, surface(x, z) + 1.7, z);
        const crest = new Vector3(pos.x, pos.y + 0.075, pos.z);
        const cast = new Raycaster(eye, crest.clone().sub(eye).normalize());
        const distance = cast.intersectObject(hangers)[0]?.distance;
        expect(distance, view.编号).toBeDefined();
        const blocked = (ray: Raycaster, range: number) =>
          blockers.some(({ world, local }) => {
            const hit = ray.ray.clone().applyMatrix4(local).intersectBox(unitBox, new Vector3());
            return hit !== null && hit.applyMatrix4(world).distanceTo(eye) < range - 0.002;
          });
        expect(blocked(cast, distance!), `${view.编号} crest at x=${pos.x}`).toBeFalse();
        for (const dx of [-0.065, 0.065]) {
          const hole = new Vector3(pos.x + dx, pos.y + 0.022, (box.min.z + box.max.z) / 2);
          const ray = new Raycaster(eye, hole.clone().sub(eye).normalize());
          expect(ray.intersectObject(hangers), view.编号).toHaveLength(0);
          expect(
            blocked(ray, eye.distanceTo(hole)),
            `${view.编号} opening at x=${hole.x}`,
          ).toBeFalse();
        }
      }
    }
  });
}
